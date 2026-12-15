import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

/**
 * Runs public/sw.js (DB-227) with a stand-in for the browser's worker scope,
 * so its rules can be checked without a browser. A browser test can't do this
 * part: Playwright's offline switch cuts the page's network, but not the
 * service worker's, so the worker would still reach the server.
 */
type FetchEvent = {
  request: Request;
  respondWith: (response: Promise<Response> | Response) => void;
};

function loadWorker({ online, language = "en-US" }: { online: boolean; language?: string }) {
  const handlers = new Map<string, (event: FetchEvent) => void>();
  const store = new Map<string, Response>();
  const cache = {
    match: vi.fn(async (req: Request) => store.get(req.url)?.clone()),
    put: vi.fn(async (req: Request, res: Response) => void store.set(req.url, res)),
    add: vi.fn(async () => undefined),
  };
  const scope = {
    location: new URL("https://daybook.test/"),
    navigator: { language },
    addEventListener: (type: string, handler: (event: FetchEvent) => void) =>
      handlers.set(type, handler),
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
  };
  const network = vi.fn(async (req: Request) => {
    if (!online) throw new TypeError("Failed to fetch");
    return new Response(`from the server: ${new URL(req.url).pathname}`, { status: 200 });
  });
  const caches = { open: vi.fn(async () => cache), keys: vi.fn(async () => []) };

  const code = readFileSync(join(process.cwd(), "public/sw.js"), "utf8");
  new Function("self", "caches", "fetch", code)(scope, caches, network);

  /** Sends a request through the worker; undefined when it lets the browser handle it. */
  async function request(url: string, init: { mode?: "navigate"; method?: string } = {}) {
    let answer: Promise<Response> | Response | undefined;
    const req = new Request(`https://daybook.test${url}`, { method: init.method ?? "GET" });
    // Request's mode can't be set to "navigate" in Node, so describe it here.
    const event: FetchEvent = {
      request: new Proxy(req, {
        get: (target, prop) =>
          prop === "mode" ? (init.mode ?? "cors") : Reflect.get(target, prop, target),
      }),
      respondWith: (r) => {
        answer = r;
      },
    };
    handlers.get("fetch")?.(event);
    return answer ? await answer : undefined;
  }

  return { request, network, store };
}

describe("service worker (DB-227)", () => {
  it("loads pages from the network when online", async () => {
    const sw = loadWorker({ online: true });
    const res = await sw.request("/privacy", { mode: "navigate" });
    expect(await res?.text()).toBe("from the server: /privacy");
  });

  it("shows a clear offline page when a page can't load", async () => {
    const sw = loadWorker({ online: false });
    const res = await sw.request("/privacy", { mode: "navigate" });
    expect(res?.status).toBe(503);
    expect(res?.headers.get("cache-control")).toBe("no-store");
    const html = await res!.text();
    expect(html).toContain("<h1>You're offline</h1>");
    expect(html).toContain("Try again");
  });

  it("writes the offline page in Spanish for Spanish phones", async () => {
    const sw = loadWorker({ online: false, language: "es-MX" });
    const html = await (await sw.request("/app", { mode: "navigate" }))!.text();
    expect(html).toContain('lang="es"');
    expect(html).toContain("Estás sin conexión");
  });

  it("caches built files, and never pages or API answers", async () => {
    const sw = loadWorker({ online: true });
    await sw.request("/_next/static/chunks/app.js");
    await sw.request("/icons/icon-192.png");
    expect(await sw.request("/api/workspaces/w1/tickets")).toBeUndefined();
    expect(await sw.request("/api/workspaces/w1/tickets", { method: "POST" })).toBeUndefined();
    await sw.request("/app", { mode: "navigate" });
    expect([...sw.store.keys()].map((u) => new URL(u).pathname)).toEqual([
      "/_next/static/chunks/app.js",
      "/icons/icon-192.png",
    ]);
  });

  it("serves a cached built file without the network", async () => {
    const sw = loadWorker({ online: true });
    await sw.request("/_next/static/chunks/app.js");
    sw.network.mockClear();
    const res = await sw.request("/_next/static/chunks/app.js");
    expect(await res?.text()).toBe("from the server: /_next/static/chunks/app.js");
    expect(sw.network).not.toHaveBeenCalled();
  });
});
