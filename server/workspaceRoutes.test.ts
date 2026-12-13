import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import { registerWorkspaceRoutes } from "./workspaceRoutes";
import { workspaceFixture } from "./workspaceTestFixtures";

test("workspace API saves colors, rejects unsafe edits and stale publishing, and preserves the selected order", async () => {
  const fixture = workspaceFixture(), app = express(), server = createServer(app);
  const uploaded: string[][] = [];
  app.use(express.json());
  registerWorkspaceRoutes(app, { workspace: fixture.workspace, publisher: () => ({
    account: async () => ({ id: "test-account", display_name: "Test account" }),
    findOrCreate: async () => "playlist-id", replace: async (_id, tracks) => { uploaded.push(tracks); },
  }) });
  try {
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    const address = server.address() as { port: number };
    const base = `http://127.0.0.1:${address.port}/api/workspace`;
    const send = (path: string, body: unknown, method = "POST", origin?: string) => fetch(base + path, { method, headers: { "Content-Type": "application/json", ...(origin ? { Origin: origin } : {}) }, body: JSON.stringify(body) });
    const initial = await (await fetch(base)).json();
    assert.equal(initial.tracks.length, 50); assert.equal(initial.mix, null);
    assert.equal((await send("/profiles/feminist", { name: "Feminist", color: "#aa55cc" }, "PATCH", "https://unrelated.example")).status, 403);
    assert.equal((await send("/profiles/feminist", { name: "Feminist", color: "#aa55cc" }, "PATCH")).status, 200);
    assert.equal(fixture.workspace.config().profiles[0].color, "#aa55cc");
    assert.equal((await send("/mix", { firstTrackId: "missing", camelotWeight: 0.5, contrast: true })).status, 422);
    const response = await send("/mix", { firstTrackId: initial.tracks[0].id, camelotWeight: 0.5, contrast: true });
    assert.equal(response.status, 200);
    const mix = await response.json();
    assert.equal((await send("/mix/publish", { revision: "stale", accountId: "test-account" })).status, 409);
    assert.equal((await send("/mix/publish", { revision: mix.revision, accountId: "wrong-account" })).status, 422);
    assert.equal(uploaded.length, 0);
    const published = await send("/mix/publish", { revision: mix.revision, accountId: "test-account" });
    assert.equal(published.status, 200);
    assert.deepEqual(uploaded[0], mix.tracks.map((t: { id: string }) => t.id));
    assert.equal((await (await fetch(base)).json()).mix.published, true);
    assert.equal((await fetch(base + "/mix.csv")).status, 200);
    assert.equal((await send("/research", { songs: 3, budgetUsd: 0 })).status, 422);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    fixture.cleanup();
  }
});
