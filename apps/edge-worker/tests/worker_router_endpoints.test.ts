import { describe, expect, it, vi } from "vitest";

vi.mock("cloudflare:workers", () => ({
  DurableObject: class {
    constructor(
      public readonly ctx: unknown,
      public readonly env: unknown,
    ) {}
  },
}));

import worker, { type WorkerEnv } from "../src/worker_http_and_ws_router.js";

function createStubEnv(overrides: Partial<WorkerEnv> = {}): WorkerEnv {
  const stubFetch = vi.fn(async (req: Request) => {
    const u = new URL(req.url);
    return Response.json({ forwardedPath: u.pathname, forwardedSearch: u.search, method: req.method });
  });
  return {
    SESSION_ROOMS: {
      idFromName: vi.fn((name: string) => ({ name }) as unknown as DurableObjectId),
      get: vi.fn(() => ({ fetch: stubFetch }) as unknown as DurableObjectStub),
    } as unknown as DurableObjectNamespace,
    ASSETS: {
      fetch: vi.fn(async (req: Request) => new Response(`asset:${new URL(req.url).pathname}`, { status: 200 })),
    } as unknown as Fetcher,
    ...overrides,
  };
}

describe("worker_http_and_ws_router endpoints", () => {
  it("handles OPTIONS CORS preflight and security headers on /api/* routes", async () => {
    const env = createStubEnv();
    for (const path of ["/api/health", "/api/builds/catalog", "/api/session/ABC123/register"]) {
      const res = await worker.fetch(new Request(`https://exile.dunhas.com${path}`, { method: "OPTIONS" }), env);
      expect(res.status).toBe(204);
      expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
      expect(res.headers.get("Access-Control-Allow-Methods")).toContain("PUT");
      expect(res.headers.get("X-Frame-Options")).toBe("DENY");
      expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(res.headers.get("Referrer-Policy")).toBe("no-referrer");
    }
  });

  it("blocks auth token query params on any route with HTTP 400", async () => {
    const env = createStubEnv();
    for (const param of ["access_token=a", "refresh_token=b", "client_secret=c", "code_verifier=d"]) {
      const res = await worker.fetch(new Request(`https://exile.dunhas.com/api/health?${param}`), env);
      expect(res.status).toBe(400);
      expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    }
  });

  it("serves /api/health, /api/download/desktop, and /api/oauth/callback redirects", async () => {
    const env = createStubEnv();

    const health = await worker.fetch(new Request("https://exile.dunhas.com/api/health"), env);
    expect(health.status).toBe(200);
    expect(health.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(await health.json()).toEqual({ ok: true, service: "exile-build-companion" });

    const portable = await worker.fetch(new Request("https://exile.dunhas.com/api/download/desktop"), env);
    expect(portable.status).toBe(302);
    expect(portable.headers.get("location")).toBe(
      "https://github.com/Srlimao/ExileBuildComppanion/releases/latest/download/ExileRelay.exe",
    );

    const setup = await worker.fetch(
      new Request("https://exile.dunhas.com/api/download/desktop?variant=setup"),
      env,
    );
    expect(setup.status).toBe(302);
    expect(setup.headers.get("location")).toBe(
      "https://github.com/Srlimao/ExileBuildComppanion/releases/latest/download/ExileRelay-Setup.exe",
    );

    const oauth = await worker.fetch(
      new Request("https://exile.dunhas.com/api/oauth/callback?code=c1&state=s1"),
      env,
    );
    expect(oauth.status).toBe(302);
    expect(oauth.headers.get("location")).toBe("https://exile.dunhas.com/oauth/callback?code=c1&state=s1");
  });

  it("routes /api/builds/*, /api/session/:id/(register|ws), unknown /api/* 404, and static ASSETS", async () => {
    const env = createStubEnv();

    const buildsMissingDb = await worker.fetch(
      new Request("https://exile.dunhas.com/api/builds/catalog?gameId=poe2"),
      env,
    );
    expect(buildsMissingDb.status).toBe(503);
    expect(buildsMissingDb.headers.get("Access-Control-Allow-Origin")).toBe("*");

    const reg = await worker.fetch(
      new Request("https://exile.dunhas.com/api/session/ab_12/register", {
        method: "POST",
        body: JSON.stringify({ hello: "world" }),
      }),
      env,
    );
    expect(reg.status).toBe(200);
    expect(env.SESSION_ROOMS.idFromName).toHaveBeenCalledWith("AB_12");
    expect(await reg.json()).toEqual({
      forwardedPath: "/register",
      forwardedSearch: "",
      method: "POST",
    });

    // Status 101 WebSocket upgrades must bypass withCors header rewriting
    const wsUpgradeEnv = createStubEnv({
      SESSION_ROOMS: {
        idFromName: vi.fn(() => "id" as unknown as DurableObjectId),
        get: vi.fn(() => ({ fetch: vi.fn(async () => ({ status: 101 } as unknown as Response)) }) as unknown as DurableObjectStub),
      } as unknown as DurableObjectNamespace,
    });
    const wsRes = await worker.fetch(
      new Request("https://exile.dunhas.com/api/session/room99/ws?role=viewer&pin=1234"),
      wsUpgradeEnv,
    );
    expect(wsRes.status).toBe(101);

    const notFound = await worker.fetch(new Request("https://exile.dunhas.com/api/unknown-route"), env);
    expect(notFound.status).toBe(404);
    expect(notFound.headers.get("Access-Control-Allow-Origin")).toBe("*");

    const asset = await worker.fetch(new Request("https://exile.dunhas.com/manifest.webmanifest"), env);
    expect(asset.status).toBe(200);
    expect(await asset.text()).toBe("asset:/manifest.webmanifest");
  });

  it("wires scheduled cron handler via ctx.waitUntil", async () => {
    const env = createStubEnv();
    const waitUntil = vi.fn();
    await worker.scheduled({} as ScheduledController, env, { waitUntil } as unknown as ExecutionContext);
    expect(waitUntil).toHaveBeenCalledTimes(1);
    const pending = waitUntil.mock.calls[0]?.[0] as Promise<unknown>;
    await expect(pending).resolves.toMatchObject({ executed: false, reason: "missing_d1_binding" });
  });
});
