import { config } from "../config.js";

export class RobotsDisallowedError extends Error {
  constructor(url: string) {
    super(`robots.txt disallows fetching ${url}`);
    this.name = "RobotsDisallowedError";
  }
}

/** Minimal robots.txt matcher checking Disallow rules for User-agent: *. */
function isAllowedByRobots(robotsTxt: string, pathname: string): boolean {
  const lines = robotsTxt.split(/\r?\n/);
  let applies = false;
  const disallows: string[] = [];
  const allows: string[] = [];

  for (const raw of lines) {
    const line = raw.split("#")[0].trim();
    if (!line) continue;
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const val = line.slice(colon + 1).trim();
    if (key === "user-agent") {
      applies = val === "*" || val.toLowerCase() === "ipolensbot";
    } else if (applies && key === "disallow" && val) {
      disallows.push(val);
    } else if (applies && key === "allow" && val) {
      allows.push(val);
    }
  }

  for (const allow of allows) {
    if (pathname.startsWith(allow)) return true;
  }
  for (const dis of disallows) {
    if (pathname.startsWith(dis)) return false;
  }
  return true;
}

export class RespectfulHttpClient {
  private lastRequestByDomain = new Map<string, number>();
  private robotsCache = new Map<string, { expiresAt: number; text: string }>();

  constructor(
    private options: {
      respectRobots?: boolean;
      minIntervalMs?: number;
      timeoutMs?: number;
      fetchImpl?: typeof fetch;
    } = {}
  ) {}

  private get fetchFn(): typeof fetch {
    return this.options.fetchImpl || globalThis.fetch;
  }

  async getText(url: string, headers: Record<string, string> = {}): Promise<{ status: number; text: string }> {
    const parsed = new URL(url);
    const origin = parsed.origin;
    const respectRobots = this.options.respectRobots ?? config.scraperRespectRobots;
    const minIntervalMs = this.options.minIntervalMs ?? config.scraperMinIntervalMs;
    const timeoutMs = this.options.timeoutMs ?? config.scraperTimeoutMs;

    if (respectRobots) {
      let cached = this.robotsCache.get(origin);
      if (!cached || Date.now() > cached.expiresAt) {
        let robotsText = "";
        try {
          const rResp = await this.fetchFn(`${origin}/robots.txt`, {
            headers: { "User-Agent": config.scraperUserAgent },
            signal: AbortSignal.timeout(timeoutMs),
          });
          if (rResp.ok) robotsText = await rResp.text();
        } catch {
          robotsText = "";
        }
        cached = { expiresAt: Date.now() + 3600_000, text: robotsText };
        this.robotsCache.set(origin, cached);
      }
      if (cached.text && !isAllowedByRobots(cached.text, parsed.pathname)) {
        throw new RobotsDisallowedError(url);
      }
    }

    if (minIntervalMs > 0) {
      const last = this.lastRequestByDomain.get(origin);
      if (last !== undefined) {
        const wait = minIntervalMs - (Date.now() - last);
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      }
      this.lastRequestByDomain.set(origin, Date.now());
    }

    const resp = await this.fetchFn(url, {
      headers: {
        "User-Agent": config.scraperUserAgent,
        Accept: "application/json,text/html;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-IN,en;q=0.9",
        ...headers,
      },
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} fetching ${url}`);
    }
    return { status: resp.status, text: await resp.text() };
  }
}
