import { afterEach, describe, expect, it, vi } from "vitest";
import { SourceClient, SourceReader } from "@/lib/source-client";

afterEach(() => vi.unstubAllGlobals());

const URL_A = "https://a.example/page";
const noWaiting = () => new SourceClient([0, 0]);

/** Gives each answer in turn; an Error is thrown. */
function answers(...list: Array<Response | Error>) {
  const mock = vi.fn(async () => {
    const next = list.shift()!;
    if (next instanceof Error) throw next;
    return next;
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}
const status = (code: number) => new Response("", { status: code });

describe("SourceReader", () => {
  it("tries again after a 502, a 503 and a network error, and counts the attempts", async () => {
    const http = new SourceReader(noWaiting());
    answers(status(502), new TypeError("fetch failed"), new Response("ok"));
    expect(await http.text("RBI", URL_A)).toBe("ok");
    expect(http.attempts).toBe(3);
  });

  it("gives up after three attempts with the last error", async () => {
    const http = new SourceReader(noWaiting());
    const mock = answers(status(502), status(502), status(503), new Response("too late"));
    await expect(http.text("RBI", URL_A)).rejects.toThrow("RBI answered HTTP 503");
    expect(mock).toHaveBeenCalledTimes(3);
    expect(http.attempts).toBe(3);
  });

  it("names the source of a timeout", async () => {
    const timeout = () => new DOMException("aborted", "TimeoutError");
    answers(timeout(), timeout(), timeout());
    await expect(new SourceReader(noWaiting()).text("FRED", URL_A)).rejects.toThrow("FRED did not answer within 25 seconds");
  });

  it("doesn't repeat a request that was refused for good", async () => {
    const mock = answers(status(403));
    await expect(new SourceReader(noWaiting()).text("IMF", URL_A)).rejects.toThrow("IMF answered HTTP 403");
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it("tries again after a gateway's HTML 400, but not an API's own", async () => {
    answers(new Response("<html>", { status: 400, headers: { "content-type": "text/html" } }), new Response("ok"));
    expect(await new SourceReader(noWaiting()).text("MoSPI", URL_A)).toBe("ok");
    const mock = answers(Response.json({ error: "Invalid limit" }, { status: 400 }), new Response("ok"));
    await expect(new SourceReader(noWaiting()).text("MoSPI", URL_A)).rejects.toThrow("HTTP 400");
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it("keeps trying a gateway that refuses half of the requests, up to eight times", async () => {
    vi.useFakeTimers();
    const refusal = () => new Response("<html>", { status: 400, headers: { "content-type": "text/html" } });
    const run = async (http: SourceReader) => {
      const page = http.text("MoSPI", URL_A).catch((e: Error) => e.message);
      await vi.runAllTimersAsync();
      return page;
    };
    const http = new SourceReader();
    answers(...Array.from({ length: 5 }, refusal), new Response("ok"));
    expect(await run(http)).toBe("ok");
    expect(http.attempts).toBe(6);
    const mock = answers(...Array.from({ length: 9 }, refusal));
    expect(await run(new SourceReader())).toBe("MoSPI answered HTTP 400");
    expect(mock).toHaveBeenCalledTimes(8);
    vi.useRealTimers();
  });

  it("doesn't take a firewall's refusal for the page", async () => {
    answers(new Response("<html><head><title>Request Rejected</title></head></html>"));
    await expect(new SourceReader(noWaiting()).text("RBI", URL_A)).rejects.toThrow("RBI refused the request");
  });

  it("asks for a page once per run, but keeps form posts apart", async () => {
    const client = noWaiting();
    const mock = answers(new Response("page"), new Response("2025"), new Response("2026"));
    expect(await new SourceReader(client).text("X", URL_A)).toBe("page");
    expect(await new SourceReader(client).text("X", URL_A)).toBe("page");
    expect(await new SourceReader(client).text("X", URL_A, { year: "2025" })).toBe("2025");
    expect(await new SourceReader(client).text("X", URL_A, { year: "2026" })).toBe("2026");
    expect(mock).toHaveBeenCalledTimes(3);
  });

  it("sends one site at most three requests at a time, without holding up others", async () => {
    let active = 0;
    let most = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.startsWith(URL_A)) most = Math.max(most, ++active);
      await new Promise((r) => setTimeout(r, 5));
      if (url.startsWith(URL_A)) active--;
      return new Response(url);
    }));
    const http = new SourceReader(noWaiting());
    const pages = Array.from({ length: 8 }, (_, i) => http.text("A", `${URL_A}?${i}`));
    expect(await http.text("B", "https://b.example/")).toBe("https://b.example/");
    expect(await Promise.all(pages)).toHaveLength(8);
    expect(most).toBe(3);
  });
});
