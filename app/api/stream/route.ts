// Server-Sent Events endpoint. The browser opens an EventSource("/api/stream")
// and receives indicator-update / checked / fetch-failed / ping events as the
// scheduler ticks. One-way push, auto-reconnect on the browser side.

import { subscribe, subscriberCount, type StreamEvent } from "@/lib/broadcaster";
import { startScheduler } from "@/lib/scheduler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PING_MS = 25_000;

export async function GET(req: Request) {
  startScheduler();

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      let pingId: ReturnType<typeof setInterval> | null = null;
      let unsub: (() => void) | null = null;

      const send = (event: StreamEvent, dataJson: string) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${dataJson}\n\n`)
          );
        } catch {
          cleanup();
        }
      };

      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (pingId) clearInterval(pingId);
        if (unsub) unsub();
        try {
          controller.close();
        } catch {
          // ignore
        }
      };

      // Greeting frame so the client knows the channel is alive.
      send(
        "hello",
        JSON.stringify({
          ts: new Date().toISOString(),
          subscribers: subscriberCount() + 1,
        })
      );

      unsub = subscribe(send);

      pingId = setInterval(
        () => send("ping", JSON.stringify({ ts: new Date().toISOString() })),
        PING_MS
      );

      // Browser disconnect → abort signal fires → tear down.
      req.signal.addEventListener("abort", cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      // Disable Nginx buffering if ever deployed behind it.
      "X-Accel-Buffering": "no",
    },
  });
}
