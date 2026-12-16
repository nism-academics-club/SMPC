// Singleton pub/sub for the live indicator stream. Survives HMR by stashing
// the subscriber set on globalThis. Used by lib/scheduler.ts (publisher) and
// app/api/stream/route.ts (per-connection subscriber).

export type StreamEvent =
  | "hello"
  | "ping"
  | "indicator-update"
  | "checked"
  | "fetch-failed";

export type StreamSubscriber = (event: StreamEvent, dataJson: string) => void;

type GlobalRef = typeof globalThis & {
  __smpcStreamSubs?: Set<StreamSubscriber>;
};

function getSubs(): Set<StreamSubscriber> {
  const g = globalThis as GlobalRef;
  if (!g.__smpcStreamSubs) g.__smpcStreamSubs = new Set();
  return g.__smpcStreamSubs;
}

export function subscribe(sub: StreamSubscriber): () => void {
  const subs = getSubs();
  subs.add(sub);
  return () => {
    subs.delete(sub);
  };
}

export function broadcast(event: StreamEvent, data: unknown): void {
  const payload = typeof data === "string" ? data : JSON.stringify(data);
  for (const sub of getSubs()) {
    try {
      sub(event, payload);
    } catch {
      // Drop a broken subscriber silently; the consumer's stream is gone.
      getSubs().delete(sub);
    }
  }
}

export function subscriberCount(): number {
  return getSubs().size;
}
