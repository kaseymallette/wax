import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import { registerWorkspaceRoutes } from "./workspaceRoutes";
import { workspaceFixture } from "./workspaceTestFixtures";
import fs from "node:fs";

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

test("summary API uses saved research, returns persisted summaries and rejects empty lyric input", async () => {
  const fixture = workspaceFixture(), app = express(), server = createServer(app), previousKey = process.env.OPENAI_API_KEY;
  app.use(express.json());
  const analysis = { summary: "A researched song.", facts: [], lyricsAndThemes: [], musicalQualities: [], interpretation: "", uncertainties: [], sources: [{ title: "Review", url: "https://example.com" }] };
  let summaryCalls = 0;
  const { research } = registerWorkspaceRoutes(app, { workspace: fixture.workspace, fetcher: (async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    const input = JSON.parse(body.input);
    if (!body.tools) {
      summaryCalls++;
      assert.equal(body.store, false);
      assert.equal(input.songs[0].notes, "");
      assert.equal("profileId" in input.songs[0], false);
    }
    return new Response(JSON.stringify({ status: "completed", usage: { input_tokens: 100, output_tokens: 50 }, output: [
      ...(body.tools ? [{ type: "web_search_call", action: { sources: [{ url: "https://example.com" }] } }] : []),
      { type: "message", content: [{ type: "output_text", text: JSON.stringify(body.tools ? analysis : { songs: [{ trackId: input.songs[0].trackId,
        sentences: ["The song explores an unsettled connection.", "It finds resolve in acknowledging the need for change."] }] }) }] },
    ] }), { status: 200 });
  }) as typeof fetch });
  try {
    process.env.OPENAI_API_KEY = "test-key";
    const chosen = fixture.workspace.sources().tracks[0];
    research.start(1, 5, [chosen.id]);
    for (let i = 0; research.isRunning() && i < 100; i++) await new Promise(resolve => setImmediate(resolve));
    assert.equal(research.isRunning(), false);
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/workspace`;
    const endpoint = `${base}/research/tracks/${chosen.id}/summary`;
    const send = (lyrics: string) => fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lyrics }) });
    assert.equal((await send("")).status, 422);
    assert.equal((await send("a".repeat(201))).status, 422);
    assert.equal(summaryCalls, 0);
    const response = await send("Private transient input sentinel");
    assert.equal(response.status, 200);
    const summary = await response.json();
    assert.equal(summary.trackId, chosen.id);
    assert.equal("lyrics" in summary, false);
    const workspace = await (await fetch(base)).json();
    assert.equal(workspace.executiveSummaries.length, 1);
    assert.equal(workspace.summarizing, false);
    assert.equal(summaryCalls, 1);
    assert.equal(fs.existsSync(fixture.workspace.file("selected-lyrics.json")), false);
  } finally {
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousKey;
    await new Promise<void>(resolve => server.close(() => resolve()));
    fixture.cleanup();
  }
});
