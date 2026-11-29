import type { HudSessionSnapshot, RoomToClientMessage } from "@exile-hud/core";
import { vi } from "vitest";

export class MockWebSocket {
  sent: string[] = [];
  closed: { code?: number; reason?: string } | null = null;
  private attachment: unknown = null;
  accepted = false;

  accept(): void {
    this.accepted = true;
  }
  send(data: string): void {
    this.sent.push(data);
  }
  close(code?: number, reason?: string): void {
    this.closed = { code, reason };
  }
  serializeAttachment(val: unknown): void {
    this.attachment = val;
  }
  deserializeAttachment(): unknown {
    return this.attachment;
  }
  messages(): RoomToClientMessage[] {
    return this.sent.map((raw) => JSON.parse(raw) as RoomToClientMessage);
  }
}

export function createMockSqlStorage(): SqlStorage {
  let metaRow: Record<string, unknown> | null = null;
  let snapshotRow: Record<string, unknown> | null = null;
  const layouts = new Map<string, Record<string, unknown>>();

  return {
    exec(query: string, ...bindings: unknown[]) {
      const q = query.trim().toUpperCase();
      if (q.startsWith("SELECT ROOM_ID, HOST_SECRET")) return { toArray: () => (metaRow ? [metaRow] : []) };
      if (q.startsWith("INSERT INTO ROOM_META")) {
        metaRow = {
          room_id: bindings[0],
          host_secret: bindings[1],
          pin: bindings[2],
          created_at: bindings[3],
          updated_at: bindings[4],
        };
        return { toArray: () => [] };
      }
      if (q.startsWith("SELECT PAYLOAD_JSON FROM ROOM_SNAPSHOT")) {
        return { toArray: () => (snapshotRow ? [snapshotRow] : []) };
      }
      if (q.startsWith("INSERT INTO ROOM_SNAPSHOT")) {
        snapshotRow = { payload_json: bindings[0], updated_at: bindings[1] };
        return { toArray: () => [] };
      }
      if (q.startsWith("INSERT INTO ROOM_LAYOUTS")) {
        layouts.set(`${bindings[0]}::${bindings[1]}`, {
          device_form_factor: bindings[0],
          mode: bindings[1],
          items_json: bindings[2],
          updated_at: bindings[3],
        });
        return { toArray: () => [] };
      }
      if (q.startsWith("SELECT DEVICE_FORM_FACTOR, MODE, ITEMS_JSON FROM ROOM_LAYOUTS")) {
        return { toArray: () => [...layouts.values()] };
      }
      return { toArray: () => [] };
    },
  } as unknown as SqlStorage;
}

export function installCloudflareWsGlobals() {
  const sockets: Array<{ sock: MockWebSocket; tags: string[] }> = [];
  const state = {
    storage: { sql: createMockSqlStorage() },
    acceptWebSocket(sock: MockWebSocket, tags: string[] = []) {
      sock.accept();
      sockets.push({ sock, tags });
    },
    getWebSockets(tag?: string) {
      return sockets
        .filter((entry) => !entry.sock.closed && (!tag || entry.tags.includes(tag)))
        .map((entry) => entry.sock as unknown as WebSocket);
    },
  } as unknown as DurableObjectState;

  const pairQueue: Array<[MockWebSocket, MockWebSocket]> = [];
  vi.stubGlobal(
    "WebSocketPair",
    class {
      0: MockWebSocket;
      1: MockWebSocket;
      constructor() {
        this[0] = new MockWebSocket();
        this[1] = new MockWebSocket();
        pairQueue.push([this[0], this[1]]);
      }
    },
  );
  const OrigResponse = globalThis.Response;
  vi.stubGlobal(
    "Response",
    class extends OrigResponse {
      override readonly webSocket: WebSocket | null = null;
      private readonly _statusOverride?: number;
      constructor(body?: BodyInit | null, init?: ResponseInit & { webSocket?: unknown }) {
        if (init?.status === 101) {
          super(null, { status: 200 });
          this._statusOverride = 101;
          this.webSocket = (init.webSocket as WebSocket | undefined) ?? null;
        } else {
          super(body, init);
        }
      }
      override get status(): number {
        return this._statusOverride ?? super.status;
      }
    },
  );

  return { state, pairQueue };
}

export function makeSampleDoSnapshot(roomId = "ROOM01"): HudSessionSnapshot {
  return {
    version: 1,
    roomId,
    profileId: "p1",
    buildName: "Test",
    characterClass: "Monk",
    ascendancyName: "Invoker",
    characterName: "Tester",
    characterLevel: 10,
    isEndgameOnlyFallback: false,
    fallbackNotice: null,
    leagueStart: true,
    poeRunning: true,
    clientLogHooked: true,
    characterSyncStatus: "UNCONFIGURED",
    lastCharacterSyncAt: null,
    mode: "FIELD",
    currentAreaId: "G1_2",
    currentAreaName: "Clearfell",
    currentAreaLevel: 2,
    currentAreaSeed: null,
    currentAct: 1,
    highestUnlockedAct: 1,
    lastCombatZoneId: "G1_2",
    lastCombatZoneName: "Clearfell",
    recentDeath: false,
    resumeZoneBanner: null,
    activeVendorRegex: "",
    autoClipboardEnabled: false,
    runElapsedMs: 0,
    runTimerRunning: false,
    actSplitsMs: {},
    checkpoints: [
      {
        id: "cp-1",
        sectionAct: 1,
        areaId: "G1_2",
        areaName: "Clearfell",
        category: "MANDATORY_PATH",
        title: "Kill Beira",
        subNotes: [],
        directions: [],
        completed: false,
        softCompleted: false,
      },
    ],
    gemSteps: [],
    nextTownCurrencyBudget: { wisdom: 0, transmutation: 0, alteration: 0, chance: 0, alchemy: 0 },
    linkGroups: [],
    resistances: {
      source: "ACT_TARGET_FALLBACK",
      kitavaPenalty: 0,
      fire: { actual: 0, target: 30 },
      cold: { actual: 0, target: 30 },
      lightning: { actual: 0, target: 30 },
      chaos: { actual: 0, target: 0 },
      upcomingBossWarning: null,
    },
    gearHygiene: [],
    passiveTree: {
      specName: "Main",
      targetNodeCount: 0,
      allocatedTargetCount: 0,
      remainingNodeIds: [],
      remainingNotableNames: [],
      respecPointsNeeded: 0,
      targetNodesPreview: [],
    },
    lab: { hasDailyLayout: false, difficultyLabel: "Normal", currentRoomId: null, currentRoomName: null, rooms: [], completedTrialAreaIds: [] },
    zoneLayoutPaths: [],
  };
}
