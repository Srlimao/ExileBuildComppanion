export function createFullMockD1(): D1Database {
  const catalog = new Map<string, Record<string, unknown>>();
  let syncState: Record<string, unknown> | null = null;

  const prepare = (sql: string) => {
    const makeStmt = (args: unknown[]) => ({
      bind(...b: unknown[]) {
        return makeStmt(b);
      },
      async first<T>() {
        if (sql.includes("FROM exile_catalog_sync_state")) return syncState as T;
        return null;
      },
      async all<T>() {
        if (sql.includes("SELECT source_key, pob_url")) {
          return {
            results: [...catalog.values()]
              .filter((r) => r.source === args[0] && r.game_id === args[1])
              .map((r) => ({
                source_key: r.source_key,
                pob_url: r.pob_url,
                source_updated_at: r.source_updated_at,
                detail_checked_at: r.detail_checked_at,
              })) as T[],
          };
        }
        if (sql.includes("FROM exile_build_catalog") && sql.includes("GROUP BY game_id")) {
          const counts = new Map<string, number>();
          for (const row of catalog.values()) {
            const g = String(row.game_id);
            counts.set(g, (counts.get(g) ?? 0) + 1);
          }
          return { results: [...counts.entries()].map(([game_id, cnt]) => ({ game_id, cnt })) as T[] };
        }
        if (sql.includes("FROM exile_build_catalog")) {
          const gameId = args[0];
          let idx = 1;
          const baseClass = sql.includes("LOWER(base_class)") ? String(args[idx++]).toLowerCase() : null;
          const ascendancy = sql.includes("LOWER(ascendancy)") ? String(args[idx++]).toLowerCase() : null;
          const source = sql.includes("source = ?") ? String(args[idx++]) : null;
          const pobOnly = sql.includes("has_pob_import = 1");
          const searchRaw = sql.includes("title LIKE ?") ? String(args[idx]).replace(/%/g, "").toLowerCase() : null;

          const results = [...catalog.values()].filter((r) => {
            if (r.game_id !== gameId) return false;
            if (baseClass && String(r.base_class).toLowerCase() !== baseClass) return false;
            if (ascendancy && String(r.ascendancy).toLowerCase() !== ascendancy) return false;
            if (source && r.source !== source) return false;
            if (pobOnly && r.has_pob_import !== 1) return false;
            if (searchRaw) {
              const hay = `${r.title} ${r.author} ${r.ascendancy} ${r.main_skill} ${r.excerpt}`.toLowerCase();
              if (!hay.includes(searchRaw)) return false;
            }
            return true;
          });
          return { results: results as T[] };
        }
        return { results: [] as T[] };
      },
      async run() {
        if (sql.startsWith("INSERT INTO exile_catalog_sync_state")) {
          syncState = {
            id: 1,
            active_league_name: args[0],
            active_league_start_at: args[1],
            next_league_override_name: args[2],
            next_league_override_start_at: args[3],
            latest_detected_patch_poe1: args[4],
            latest_detected_patch_poe2: args[5],
            cadence_mode: args[6],
            last_synced_at: args[7],
            last_sync_status: args[8],
            last_sync_summary_json: args[9],
            updated_at: args[10],
          };
        } else if (sql.startsWith("INSERT INTO exile_build_catalog")) {
          const key = `${args[2]}:${args[1]}:${args[3]}`;
          catalog.set(key, {
            id: args[0], game_id: args[1], source: args[2], source_key: args[3], title: args[4],
            author: args[5], base_class: args[6], ascendancy: args[7], main_skill: args[8],
            patch_version: args[9], league_name: args[10], playstyle_tags_json: args[11],
            goal_tags_json: args[12], damage_tags_json: args[13], excerpt: args[14],
            guide_url: args[15], video_url: args[16], pob_url: args[17], pob_kind: args[18],
            has_pob_import: args[19], popularity_score: args[20], source_published_at: args[21],
            source_updated_at: args[22], detail_checked_at: args[23], scraped_at: args[24], is_active: 1,
          });
        }
        return { success: true };
      },
    });
    return makeStmt([]);
  };

  return {
    prepare,
    async batch(stmts: Array<{ run: () => Promise<unknown> }>) {
      for (const s of stmts) await s.run();
      return [];
    },
  } as unknown as D1Database;
}
