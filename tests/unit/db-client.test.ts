import net from "node:net";
import { sql } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getDb, withBuildFallback } from "@/lib/db";
import { pgConnectionString } from "@/lib/db/url";

const int32 = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeInt32BE(n);
  return b;
};
const message = (type: string, body: Buffer) => Buffer.concat([Buffer.from(type), int32(body.length + 4), body]);
const ready = message("Z", Buffer.from("I"));

const servers: net.Server[] = [];

/** Starts a throwaway TCP server and points DATABASE_URL at it. */
async function listen(onConnection: (socket: net.Socket) => void) {
  const server = net.createServer((socket) => {
    socket.on("error", () => {});
    onConnection(socket);
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as net.AddressInfo;
  vi.stubEnv("DATABASE_URL", `postgres://u:p@127.0.0.1:${port}/db`);
}

afterEach(async () => {
  await getDb()?.$client.end();
  delete (globalThis as { __smpcDb?: unknown }).__smpcDb;
  for (const s of servers.splice(0)) s.close();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("getDb", () => {
  it("never sends a query while another is running on the same connection", async () => {
    let maxInFlight = 0;
    // Speaks just enough of the Postgres protocol to answer every query with no rows.
    await listen((socket) => {
      let started = false;
      let inFlight = 0;
      let buffer = Buffer.alloc(0);
      socket.on("data", (chunk) => {
        if (!started) {
          started = true;
          socket.write(Buffer.concat([message("R", int32(0)), ready]));
          return;
        }
        buffer = Buffer.concat([buffer, chunk]);
        while (buffer.length >= 5 && buffer.length > buffer.readInt32BE(1)) {
          const type = String.fromCharCode(buffer[0]!);
          buffer = buffer.subarray(buffer.readInt32BE(1) + 1);
          // Sync or a simple query: the client now expects an answer.
          if (type !== "S" && type !== "Q") continue;
          maxInFlight = Math.max(maxInFlight, ++inFlight);
          setTimeout(() => {
            inFlight--;
            const none = Buffer.alloc(0);
            socket.write(
              Buffer.concat([message("1", none), message("2", none), message("n", none), message("C", Buffer.from("SELECT 0\0")), ready]),
            );
          }, 5);
        }
      });
    });

    const db = getDb()!;
    await Promise.all(Array.from({ length: 12 }, () => db.execute(sql`select 1`)));
    expect(maxInFlight).toBe(1);
  });
});

describe("withBuildFallback", () => {
  it("gives up on a database that never answers: bundled data in a build, an error at runtime", async () => {
    await listen(() => {});
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const read = () =>
      withBuildFallback(
        async () => String((await getDb()!.execute(sql`select 1`)).rowCount),
        () => "bundled",
      );

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      vi.stubEnv("NEXT_PHASE", "phase-production-build");
      const built = read();
      await vi.advanceTimersByTimeAsync(10_000);
      await expect(built).resolves.toBe("bundled");
      expect(log).toHaveBeenCalledOnce();

      vi.stubEnv("NEXT_PHASE", "");
      const served = expect(read()).rejects.toThrow();
      await vi.advanceTimersByTimeAsync(10_000);
      await served;
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("pgConnectionString", () => {
  it("only changes URLs that set sslmode", () => {
    expect(pgConnectionString("postgres://u:p%40@h:6543/db")).toBe("postgres://u:p%40@h:6543/db");
    expect(pgConnectionString("postgres://u:p@h/db?sslmode=require")).toBe("postgres://u:p@h/db?sslmode=require&uselibpqcompat=true");
  });
});
