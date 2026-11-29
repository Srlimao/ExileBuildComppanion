import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("cloudflare:workers", () => ({
  DurableObject: class {
    constructor(
      public readonly ctx: unknown,
      public readonly env: unknown,
    ) {}
  },
}));

import { SessionRoomDurableObject } from "../src/features/session_room/session_room_durable_object.js";
import { installCloudflareWsGlobals, makeSampleDoSnapshot } from "./mock_cf_test_harness.js";

describe("SessionRoomDurableObject unit endpoints", () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => vi.unstubAllGlobals());

  it("validates /register, secret conflicts (403), /ws auth codes (426/4001/4003), and 404", async () => {
    const { state, pairQueue } = installCloudflareWsGlobals();
    const durableObj = new SessionRoomDurableObject(state, {});

    expect((await durableObj.fetch(new Request("https://session-room/unknown"))).status).toBe(404);
    expect(
      (await durableObj.fetch(new Request("https://session-room/register?access_token=bad", { method: "POST" }))).status,
    ).toBe(400);
    expect(
      (await durableObj.fetch(new Request("https://session-room/register", { method: "POST", body: "{" }))).status,
    ).toBe(400);
    expect(
      (
        await durableObj.fetch(
          new Request("https://session-room/register", {
            method: "POST",
            body: JSON.stringify({ hostSecret: "123456", pin: "12", snapshot: makeSampleDoSnapshot() }),
          }),
        )
      ).status,
    ).toBe(400);
    expect((await durableObj.fetch(new Request("https://session-room/ws"))).status).toBe(426);

    const noRoom = await durableObj.fetch(
      new Request("https://session-room/ws?role=viewer&pin=1234", { headers: { Upgrade: "websocket" } }),
    );
    expect(noRoom.status).toBe(101);
    expect(pairQueue.at(-1)![1].closed?.code).toBe(4001);

    const okReg = await durableObj.fetch(
      new Request("https://session-room/register", {
        method: "POST",
        body: JSON.stringify({ roomId: "ROOM01", hostSecret: "secret-1", pin: "5678", snapshot: makeSampleDoSnapshot() }),
      }),
    );
    expect(okReg.status).toBe(200);

    const conflictReg = await durableObj.fetch(
      new Request("https://session-room/register", {
        method: "POST",
        body: JSON.stringify({ roomId: "ROOM01", hostSecret: "other-secret", pin: "5678", snapshot: makeSampleDoSnapshot() }),
      }),
    );
    expect(conflictReg.status).toBe(403);

    for (const q of ["role=host&secret=wrong", "role=viewer&pin=0000", "role=admin"]) {
      await durableObj.fetch(new Request(`https://session-room/ws?${q}`, { headers: { Upgrade: "websocket" } }));
      expect(pairQueue.at(-1)![1].closed?.code).toBe(4003);
    }
  });

  it("relays host patches, viewer toggles, layout updates, pings, secret guard (1008), and close presence", async () => {
    const { state, pairQueue } = installCloudflareWsGlobals();
    const durableObj = new SessionRoomDurableObject(state, {});

    await durableObj.fetch(
      new Request("https://session-room/register", {
        method: "POST",
        body: JSON.stringify({ roomId: "ROOM01", hostSecret: "secret-1", pin: "5678", snapshot: makeSampleDoSnapshot() }),
      }),
    );

    await durableObj.fetch(
      new Request("https://session-room/ws?role=host&secret=secret-1", { headers: { Upgrade: "websocket" } }),
    );
    const hostSock = pairQueue.at(-1)![1];

    await durableObj.fetch(
      new Request("https://session-room/ws?role=viewer&pin=5678&device=Tablet", { headers: { Upgrade: "websocket" } }),
    );
    const viewerSock = pairQueue.at(-1)![1];

    expect(viewerSock.messages().some((m) => m.type === "room:hydrated_state")).toBe(true);

    await durableObj.webSocketMessage(hostSock as unknown as WebSocket, JSON.stringify({ type: "host:ping" }));
    expect(hostSock.messages().at(-1)?.type).toBe("room:pong");

    await durableObj.webSocketMessage(viewerSock as unknown as WebSocket, JSON.stringify({ type: "viewer:ping" }));
    expect(viewerSock.messages().at(-1)?.type).toBe("room:hydrated_state");

    await durableObj.webSocketMessage(
      viewerSock as unknown as WebSocket,
      JSON.stringify({ type: "viewer:toggle_checkpoint", checkpointId: "cp-1", completed: true }),
    );
    expect(hostSock.messages().some((m) => m.type === "room:command_forwarded")).toBe(true);
    expect(viewerSock.messages().some((m) => m.type === "room:state_patch" && m.snapshot.checkpoints[0]?.completed)).toBe(true);

    await durableObj.webSocketMessage(
      viewerSock as unknown as WebSocket,
      JSON.stringify({
        type: "viewer:save_widget_layout",
        gameId: "poe2",
        deviceFormFactor: "phone",
        mode: "FIELD",
        items: [{ widgetId: "active_checklist", colSpan: 1, rowSpan: 1, order: 0 }],
      }),
    );
    expect(viewerSock.messages().some((m) => m.type === "room:layout_updated")).toBe(true);

    await durableObj.webSocketClose(viewerSock as unknown as WebSocket);
    viewerSock.closed = { code: 1000, reason: "closed" };
    await durableObj.webSocketError(viewerSock as unknown as WebSocket);
    expect(hostSock.messages().some((m) => m.type === "room:viewer_presence")).toBe(true);

    await durableObj.webSocketMessage(
      hostSock as unknown as WebSocket,
      JSON.stringify({ access_token: "forbidden" }),
    );
    expect(hostSock.closed?.code).toBe(1008);
  });
});
