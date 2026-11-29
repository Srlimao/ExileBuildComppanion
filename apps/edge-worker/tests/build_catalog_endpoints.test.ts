import { describe, expect, it } from "vitest";
import { upsertCatalogEntries } from "../src/features/build_catalog/build_catalog_d1_repository.js";
import { handleBuildCatalogRequest } from "../src/features/build_catalog/build_catalog_http_handler.js";
import { createFullMockD1 } from "./mock_d1_test_harness.js";

describe("build_catalog HTTP endpoints complete coverage", () => {
  it("handles /api/builds/resolve-pob for maxroll, pobb.in, missing/invalid URLs, and upstream 502s", async () => {
    const missing = await handleBuildCatalogRequest(
      new Request("https://exile.dunhas.com/api/builds/resolve-pob"),
      {},
    );
    expect(missing.status).toBe(400);

    const nonAllowlisted = await handleBuildCatalogRequest(
      new Request("https://exile.dunhas.com/api/builds/resolve-pob?url=https://evil.example/pob"),
      {},
    );
    expect(nonAllowlisted.status).toBe(400);

    const maxrollOk = await handleBuildCatalogRequest(
      new Request("https://exile.dunhas.com/api/builds/resolve-pob?url=https://maxroll.gg/poe/pob/abc123"),
      {},
      async () => Response.json({ data: JSON.stringify({ pobCode: "  MAXROLL_CODE  " }) }),
    );
    expect(maxrollOk.status).toBe(200);
    expect(maxrollOk.headers.get("Cache-Control")).toBe("public, max-age=1800");
    expect(await maxrollOk.json()).toEqual({ pobCode: "MAXROLL_CODE", sourceKind: "maxroll_pob" });

    const pobbinOk = await handleBuildCatalogRequest(
      new Request("https://exile.dunhas.com/api/builds/resolve-pob?url=https://pobb.in/xyz999"),
      {},
      async () => new Response("  POBBIN_CODE\n"),
    );
    expect(pobbinOk.status).toBe(200);
    expect(await pobbinOk.json()).toEqual({ pobCode: "POBBIN_CODE", sourceKind: "pobbin" });

    const pobbin502 = await handleBuildCatalogRequest(
      new Request("https://exile.dunhas.com/api/builds/resolve-pob?url=https://pobb.in/xyz999"),
      {},
      async () => new Response("err", { status: 500 }),
    );
    expect(pobbin502.status).toBe(502);

    const maxroll502 = await handleBuildCatalogRequest(
      new Request("https://exile.dunhas.com/api/builds/resolve-pob?url=https://maxroll.gg/poe/pob/abc123"),
      {},
      async () => {
        throw new Error("network down");
      },
    );
    expect(maxroll502.status).toBe(502);
  });

  it("handles catalog queries, sorting/clamping, facets, status, league-window, sync, and 404", async () => {
    const db = createFullMockD1();
    await upsertCatalogEntries(db, [
      {
        id: "maxroll:poe2:1",
        gameId: "poe2",
        source: "maxroll",
        sourceKey: "1",
        title: "Invoker Ice Strike",
        author: "CrouchingTuna",
        baseClass: "Monk",
        ascendancy: "Invoker",
        mainSkill: "Ice Strike",
        patchVersion: "0.4",
        leagueName: "Fate of the Vaal",
        playstyleTags: ["melee"],
        goalTags: ["league_starter", "bosser"],
        damageTags: ["cold"],
        excerpt: "Fast campaign melee",
        guideUrl: "https://maxroll.gg/poe2/build-guides/invoker",
        videoUrl: null,
        pobUrl: "https://pobb.in/invoker1",
        pobKind: "pobbin",
        hasPobImport: true,
        popularityScore: 9000,
        sourcePublishedAt: 100,
        sourceUpdatedAt: 200,
        detailCheckedAt: 300,
        scrapedAt: 300,
      },
      {
        id: "poebuilds:poe2:2",
        gameId: "poe2",
        source: "poebuilds",
        sourceKey: "2",
        title: "Stormweaver Spark",
        author: "Tester",
        baseClass: "Sorceress",
        ascendancy: "Stormweaver",
        mainSkill: "Spark",
        patchVersion: "0.4",
        leagueName: "Fate of the Vaal",
        playstyleTags: ["caster"],
        goalTags: ["mapper"],
        damageTags: ["lightning"],
        excerpt: "Screen clear",
        guideUrl: "https://poebuilds.cc/spark",
        videoUrl: null,
        pobUrl: null,
        pobKind: "none",
        hasPobImport: false,
        popularityScore: 20000,
        sourcePublishedAt: 100,
        sourceUpdatedAt: 500,
        detailCheckedAt: 300,
        scrapedAt: 300,
      },
    ]);

    const qRes = await handleBuildCatalogRequest(
      new Request(
        "https://exile.dunhas.com/api/builds/catalog?gameId=poe2&baseClass=Monk&ascendancy=Invoker&playstyle=melee,invalid&goal=league_starter&damage=cold&source=maxroll&search=Ice&sort=popular&limit=500&offset=-5",
      ),
      { BUILD_CATALOG_DB: db },
    );
    expect(qRes.status).toBe(200);
    expect(qRes.headers.get("Cache-Control")).toBe("public, max-age=300");
    const qBody = (await qRes.json()) as { limit: number; offset: number; total: number; items: Array<{ title: string }> };
    expect(qBody.limit).toBe(100);
    expect(qBody.offset).toBe(0);
    expect(qBody.total).toBe(1);
    expect(qBody.items[0]!.title).toBe("Invoker Ice Strike");

    const sortUpdated = await handleBuildCatalogRequest(
      new Request("https://exile.dunhas.com/api/builds/catalog?gameId=poe2&sort=updated"),
      { BUILD_CATALOG_DB: db },
    );
    const updatedBody = (await sortUpdated.json()) as { items: Array<{ title: string }> };
    expect(updatedBody.items.map((i) => i.title)).toEqual(["Stormweaver Spark", "Invoker Ice Strike"]);

    const facets = await handleBuildCatalogRequest(
      new Request("https://exile.dunhas.com/api/builds/facets?gameId=poe2&pobOnly=1"),
      { BUILD_CATALOG_DB: db },
    );
    expect(facets.status).toBe(200);
    expect(facets.headers.get("Cache-Control")).toBe("public, max-age=300");

    const badJsonLeague = await handleBuildCatalogRequest(
      new Request("https://exile.dunhas.com/api/builds/league-window", {
        method: "PUT",
        headers: { Authorization: "Bearer adm1n" },
        body: "{not-json",
      }),
      { BUILD_CATALOG_DB: db, CATALOG_ADMIN_KEY: "adm1n" },
    );
    expect(badJsonLeague.status).toBe(400);

    const setLeague = await handleBuildCatalogRequest(
      new Request("https://exile.dunhas.com/api/builds/league-window", {
        method: "PUT",
        headers: { Authorization: "Bearer adm1n", "Content-Type": "application/json" },
        body: JSON.stringify({
          nextLeagueOverrideName: "Next League 0.5",
          nextLeagueOverrideStartAt: "2027-01-15T20:00:00Z",
        }),
      }),
      { BUILD_CATALOG_DB: db, CATALOG_ADMIN_KEY: "adm1n" },
    );
    expect(setLeague.status).toBe(200);

    const statusRes = await handleBuildCatalogRequest(
      new Request("https://exile.dunhas.com/api/builds/status"),
      { BUILD_CATALOG_DB: db },
    );
    expect(statusRes.status).toBe(200);
    expect(statusRes.headers.get("Cache-Control")).toBe("public, max-age=60");
    const statusJson = (await statusRes.json()) as { nextLeagueOverrideName: string; totalBuildsPoe2: number };
    expect(statusJson.nextLeagueOverrideName).toBe("Next League 0.5");
    expect(statusJson.totalBuildsPoe2).toBe(2);

    const syncRes = await handleBuildCatalogRequest(
      new Request("https://exile.dunhas.com/api/builds/sync?source=maxroll&force=0", {
        method: "POST",
        headers: { Authorization: "Bearer adm1n" },
      }),
      { BUILD_CATALOG_DB: db, CATALOG_ADMIN_KEY: "adm1n" },
      async () => new Response("[]", { status: 200 }),
    );
    expect(syncRes.status).toBe(200);
    expect(await syncRes.json()).toMatchObject({ executed: true });

    const unknown = await handleBuildCatalogRequest(
      new Request("https://exile.dunhas.com/api/builds/unknown"),
      { BUILD_CATALOG_DB: db },
    );
    expect(unknown.status).toBe(404);
  });
});
