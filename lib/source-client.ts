/**
 * HTTP for the automatic fetchers: retries, one shared request per page and a
 * limit on how many requests one site gets at a time.
 */

const REQUEST_TIMEOUT_MS = 25_000;
/** Waits before the second and third attempt. */
const RETRY_DELAYS_MS = [1_000, 4_000];
/**
 * MoSPI's address leads to several servers, one of which refuses every GDP
 * request with an HTML 400 page. About half of the attempts land on it, so
 * it takes more of them, but no long wait.
 */
const GATEWAY_ATTEMPTS = 8;
const GATEWAY_DELAY_MS = 300;
/** RBI's site stops answering when it gets many requests at once. */
const REQUESTS_PER_HOST = 3;
const RETRY_STATUS = new Set([408, 429, 500, 502, 503, 504]);

/**
 * Indian government sites turn away clients that don't look like a browser.
 * FRED does the opposite: it stalls a browser name that comes from a server.
 */
const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9",
};

const headersFor = (url: string): Record<string, string> => (new URL(url).hostname.endsWith(".in") ? BROWSER_HEADERS : {});

/** A source's answer with an HTTP error status. */
export class HttpError extends Error {
  constructor(source: string, readonly status: number) {
    super(`${source} answered HTTP ${status}`);
  }
}

type Outcome = { attempts: number } & ({ body: string } | { error: unknown });

/** What the fetchers of one refresh run share. Pages are kept until the run ends. */
export class SourceClient {
  private pages = new Map<string, Promise<Outcome>>();
  private hosts = new Map<string, { active: number; waiting: Array<() => void> }>();

  constructor(private retryDelays: number[] = RETRY_DELAYS_MS) {}

  /** `form` turns the request into a form post. */
  load(source: string, url: string, form?: Record<string, string>): Promise<Outcome> {
    const body = form && new URLSearchParams(form).toString();
    const key = `${url}\n${body ?? ""}`;
    let page = this.pages.get(key);
    if (!page) {
      page = this.withRetries(source, url, body);
      this.pages.set(key, page);
    }
    return page;
  }

  private async withRetries(source: string, url: string, body?: string): Promise<Outcome> {
    for (let attempts = 1; ; attempts++) {
      const result = await this.inTurn(new URL(url).host, () => attempt(source, url, body));
      if ("body" in result || !result.retry) return { ...result, attempts };
      const delay = result.retry === "gateway" ? (attempts < GATEWAY_ATTEMPTS ? GATEWAY_DELAY_MS : undefined) : this.retryDelays[attempts - 1];
      if (delay === undefined) return { ...result, attempts };
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  private async inTurn<T>(host: string, work: () => Promise<T>): Promise<T> {
    const queue = this.hosts.get(host) ?? { active: 0, waiting: [] };
    this.hosts.set(host, queue);
    if (queue.active >= REQUESTS_PER_HOST) await new Promise<void>((resolve) => queue.waiting.push(resolve));
    else queue.active++;
    try {
      return await work();
    } finally {
      // A waiting request takes over this one's place.
      const next = queue.waiting.shift();
      if (next) next();
      else queue.active--;
    }
  }
}

async function attempt(source: string, url: string, body?: string): Promise<{ body: string } | { error: unknown; retry: boolean | "gateway" }> {
  try {
    const res = await fetch(url, {
      cache: "no-store",
      headers: { ...headersFor(url), ...(body !== undefined && { "Content-Type": "application/x-www-form-urlencoded" }) },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      ...(body !== undefined && { method: "POST", body }),
    });
    if (res.ok) {
      const text = await res.text();
      // RBI's firewall refuses a request with an ordinary 200 answer.
      if (/<title>Request Rejected<\/title>/i.test(text)) return { error: new Error(`${source} refused the request`), retry: false };
      return { body: text };
    }
    // MoSPI's API sends its own refusals as JSON, so an HTML page is from the gateway in front of it.
    const gatewayRefusal = res.status === 400 && Boolean(res.headers.get("content-type")?.includes("text/html"));
    return { error: new HttpError(source, res.status), retry: gatewayRefusal ? "gateway" : RETRY_STATUS.has(res.status) };
  } catch (e) {
    const timedOut = e instanceof Error && e.name === "TimeoutError";
    return { error: timedOut ? new Error(`${source} did not answer within ${REQUEST_TIMEOUT_MS / 1000} seconds`) : e, retry: true };
  }
}

/** One fetcher's view of the client. It counts the attempts behind that fetcher's own result. */
export class SourceReader {
  /** The most attempts that any page needed. */
  attempts = 0;

  constructor(private client = new SourceClient()) {}

  async text(source: string, url: string, form?: Record<string, string>): Promise<string> {
    const outcome = await this.client.load(source, url, form);
    this.attempts = Math.max(this.attempts, outcome.attempts);
    if ("error" in outcome) throw outcome.error;
    return outcome.body;
  }

  async json(source: string, url: string): Promise<unknown> {
    const body = await this.text(source, url);
    try {
      return JSON.parse(body);
    } catch {
      throw new Error(`${source} did not answer with JSON`);
    }
  }
}
