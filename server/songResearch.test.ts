import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { SongResearch } from "./songResearch";
import { workspaceFixture } from "./workspaceTestFixtures";
async function finished(research: SongResearch) {
  for (let i=0; i<100; i++) { if (!research.isRunning()) return; await new Promise(resolve => setImmediate(resolve)); }
  throw new Error("Research did not finish");
}
const analysis = { summary: "A source-grounded summary.", facts: [{ text: "A fact.", sourceUrls: ["https://example.com/review"] }], lyricsAndThemes: [], musicalQualities: [], interpretation: "An interpretation.", uncertainties: ["No artist interview found."], sources: [{ title: "Review", url: "https://example.com/review" }] };
function result(value = analysis) { return { status: "completed", usage: { input_tokens: 100, output_tokens: 200 }, output: [{ type: "web_search_call", action: { type: "search", queries: ["Song Artist review production"], sources: [{ url: "https://example.com/review" }] } }, { type: "message", content: [{ type: "output_text", text: JSON.stringify(value) }] }] }; }
test("research needs an explicit start and key, validates budget, hides profile labels and caches completed songs", async () => {
  const fixture = workspaceFixture(), previousKey = process.env.OPENAI_API_KEY;
  let calls = 0;
  try {
    delete process.env.OPENAI_API_KEY;
    const research = new SongResearch(fixture.workspace, (async (_url, init) => {
      calls++;
      const body = JSON.parse(String(init?.body));
      assert.equal(body.model, "gpt-6.1-sol"); assert.equal(body.reasoning.effort, "medium");
      assert.equal(body.max_tool_calls, 3); assert.equal(body.store, false);
      assert.deepEqual(Object.keys(JSON.parse(body.input)).sort(), ["album", "artist", "isrc", "releaseDate", "song"]);
      assert.equal(body.input.includes("Feminist"), false);
      assert.match(body.instructions, /sound and arrangement a dedicated research focus/);
      assert.match(body.instructions, /Do not claim to have listened/);
      assert.match(body.instructions, /listener is a dancer/);
      assert.match(body.instructions, /kick-drum and bass relationship/);
      assert.match(body.instructions, /Do NOT spend a dedicated search/);
      assert.match(body.instructions, /Do not include ISRC/);
      return new Response(JSON.stringify(result()), { status: 200 });
    }) as typeof fetch);
    assert.equal(research.status().configured, false); assert.equal(calls, 0);
    assert.throws(() => research.start(3, 5), /OPENAI_API_KEY/);
    process.env.OPENAI_API_KEY = "fake-test-key";
    assert.throws(() => research.start(3, 1), /Reserve at least/);
    research.start(3, 5); await finished(research);
    assert.equal(calls, 3); assert.equal(research.status().analyses.length, 3);
    assert.equal(research.status().run?.inputTokens, 300);
    assert.equal(research.status().run?.status, "completed");
    research.start(1, 5); await finished(research);
    assert.equal(calls, 4); assert.equal(research.status().analyses.length, 4);
  } finally { if (previousKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousKey; fixture.cleanup(); }
});
test("unverified source claims fail without being cached and still retain recorded usage", async () => {
  const fixture = workspaceFixture(), previousKey = process.env.OPENAI_API_KEY;
  try {
    process.env.OPENAI_API_KEY = "fake-test-key";
    const research = new SongResearch(fixture.workspace, (async () => new Response(JSON.stringify(result({ ...analysis, sources: [{ title: "Invented", url: "https://example.com/invented" }] })), { status: 200 })) as typeof fetch);
    research.start(1, 5); await finished(research);
    assert.equal(research.status().run?.status, "failed");
    assert.equal(research.status().analyses.length, 0);
    assert.equal(research.status().run?.inputTokens, 100);
    assert.ok(research.status().run!.estimatedUsd > 0);
  } finally { if (previousKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousKey; fixture.cleanup(); }
});
test("profile synthesis waits for ten independent analyses, saves results and reuses them", async () => {
  const fixture = workspaceFixture(), previousKey = process.env.OPENAI_API_KEY;
  let synthesisCalls = 0;
  try {
    process.env.OPENAI_API_KEY = "fake-test-key";
    const research = new SongResearch(fixture.workspace, (async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      if (body.tools) return new Response(JSON.stringify(result()), { status: 200 });
      synthesisCalls++;
      const input = JSON.parse(body.input);
      assert.equal(input.profile, "Feminist"); assert.equal(input.songs.length, 10);
      const description = { description: "The reference songs share these qualities.", sharedQualities: ["A supported theme"], internalVariation: ["A difference"], discoveryDirections: ["Explore a direction"], uncertainties: [] };
      return new Response(JSON.stringify({ status: "completed", usage: { input_tokens: 200, output_tokens: 100 }, output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(description) }] }] }), { status: 200 });
    }) as typeof fetch);
    await assert.rejects(() => research.synthesize("feminist", 5), /all ten songs/);
    research.start(10, 5); await finished(research);
    assert.equal(research.status().analyses.length, 10);
    await research.synthesize("feminist", 5);
    assert.equal(research.descriptions().length, 1);
    await research.synthesize("feminist", 5);
    assert.equal(synthesisCalls, 1);
    const config = fixture.workspace.config(); config.profiles[0].name = "Renamed"; fixture.workspace.saveConfig(config);
    assert.equal(research.descriptions().length, 0);
  } finally { if (previousKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousKey; fixture.cleanup(); }
});
test("individual song research reports progress and persists completion across sessions", async () => {
  const fixture = workspaceFixture(), previousKey = process.env.OPENAI_API_KEY;
  try {
    process.env.OPENAI_API_KEY = "fake-test-key";
    const tracks = fixture.workspace.assertReady().tracks;
    const chosen = tracks[42].id, next = tracks[18].id;
    let release!: (response: Response) => void;
    const research = new SongResearch(fixture.workspace, (() => new Promise<Response>(resolve => { release = resolve; })) as typeof fetch);
    const run = research.start(50, 5, [chosen]);
    assert.deepEqual(run.trackIds, [chosen]);
    assert.equal(research.status().trackStatuses.find(status => status.trackId === chosen)?.status, "researching");
    assert.equal(research.status().trackStatuses.filter(status => status.status === "not_started").length, 49);
    assert.throws(() => research.start(50, 5, [next]), /already running/);
    release(new Response(JSON.stringify(result()), { status: 200 }));
    await finished(research);
    let calls = 0;
    const restarted = new SongResearch(fixture.workspace, (async () => { calls++; return new Response(JSON.stringify(result()), { status: 200 }); }) as typeof fetch);
    assert.equal(restarted.status().trackStatuses.find(status => status.trackId === chosen)?.status, "completed");
    assert.throws(() => restarted.start(50, 5, ["missing"]), /valid reference songs/);
    assert.throws(() => restarted.start(50, 5, [next, next]), /valid reference songs/);
    const resumed = restarted.start(50, 5, [chosen, next]);
    assert.deepEqual(resumed.trackIds, [next]);
    await finished(restarted);
    assert.equal(calls, 1);
    assert.equal(restarted.status().trackStatuses.filter(status => status.status === "completed").length, 2);
  } finally { if (previousKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousKey; fixture.cleanup(); }
});
test("a failed song keeps a persistent retry status and can complete without redoing other songs", async () => {
  const fixture = workspaceFixture(), previousKey = process.env.OPENAI_API_KEY;
  try {
    process.env.OPENAI_API_KEY = "fake-test-key";
    const chosen = fixture.workspace.assertReady().tracks[17].id;
    const failed = new SongResearch(fixture.workspace, (async () => new Response("{}", { status: 429 })) as typeof fetch);
    failed.start(50, 5, [chosen]); await finished(failed);
    const retried = new SongResearch(fixture.workspace, (async () => new Response(JSON.stringify(result()), { status: 200 })) as typeof fetch);
    const status = retried.status().trackStatuses.find(status => status.trackId === chosen);
    assert.equal(status?.status, "failed"); assert.match(status?.error ?? "", /429/);
    assert.equal(retried.status().analyses.length, 0);
    retried.start(50, 5, [chosen]); await finished(retried);
    assert.equal(retried.status().trackStatuses.find(status => status.trackId === chosen)?.status, "completed");
    assert.equal(retried.status().analyses.length, 1);
  } finally { if (previousKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousKey; fixture.cleanup(); }
});
test("a stopped run leaves queued songs unfinished and resumes only missing analyses", async () => {
  const fixture = workspaceFixture(), previousKey = process.env.OPENAI_API_KEY;
  try {
    process.env.OPENAI_API_KEY = "fake-test-key";
    const chosen = fixture.workspace.assertReady().tracks.slice(0, 2).map(track => track.id);
    let release!: (response: Response) => void;
    const research = new SongResearch(fixture.workspace, (() => new Promise<Response>(resolve => { release = resolve; })) as typeof fetch);
    research.start(50, 5, chosen);
    assert.equal(research.status().trackStatuses.find(status => status.trackId === chosen[1])?.status, "queued");
    research.stop(); release(new Response(JSON.stringify(result()), { status: 200 })); await finished(research);
    assert.equal(research.status().run?.status, "paused");
    assert.equal(research.status().trackStatuses.find(status => status.trackId === chosen[0])?.status, "completed");
    assert.equal(research.status().trackStatuses.find(status => status.trackId === chosen[1])?.status, "not_started");
  } finally { if (previousKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousKey; fixture.cleanup(); }
});
test("remaining-song research follows the saved profile mix order", async () => {
  const fixture = workspaceFixture(), previousKey = process.env.OPENAI_API_KEY;
  try {
    process.env.OPENAI_API_KEY = "fake-test-key";
    const mix = fixture.workspace.generate(fixture.workspace.assertReady().tracks[23].id, 0.5, true);
    const research = new SongResearch(fixture.workspace, (async () => new Response(JSON.stringify(result()), { status: 200 })) as typeof fetch);
    const first = research.start(2, 5);
    assert.deepEqual(first.trackIds, mix.tracks.slice(0, 2).map(track => track.id));
    await finished(research);
    const next = research.start(2, 5);
    assert.deepEqual(next.trackIds, mix.tracks.slice(2, 4).map(track => track.id));
    await finished(research);
  } finally { if (previousKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousKey; fixture.cleanup(); }
});
test("prompt refinements preserve completed work; explicit refresh logs queries and archives the previous analysis", async () => {
  const fixture = workspaceFixture(), previousKey = process.env.OPENAI_API_KEY;
  let calls = 0;
  try {
    process.env.OPENAI_API_KEY = "fake-test-key";
    const chosen = fixture.workspace.assertReady().tracks[0];
    const fetcher = (async () => { calls++; return new Response(JSON.stringify(result()), { status: 200 }); }) as typeof fetch;
    const research = new SongResearch(fixture.workspace, fetcher);
    research.start(1, 5, [chosen.id]); await finished(research);
    const folder = fixture.workspace.file("research/tracks");
    const file = folder + "/" + fs.readdirSync(folder)[0];
    const saved = JSON.parse(fs.readFileSync(file, "utf8"));
    assert.deepEqual(saved.searchTrace[0].action.queries, ["Song Artist review production"]);
    assert.equal(saved.searchPlan.length, 3);
    saved.promptVersion = "song-research-v2-sound";
    fs.writeFileSync(file, JSON.stringify(saved));
    const restarted = new SongResearch(fixture.workspace, fetcher);
    assert.equal(restarted.status().analyses.length, 1);
    assert.equal(restarted.status().trackStatuses.find(status => status.trackId === chosen.id)?.status, "completed");
    assert.throws(() => restarted.start(1, 5, [chosen.id]), /already have saved research/);
    assert.throws(() => restarted.start(1, 5, undefined, true), /individual songs/);
    restarted.start(1, 5, [chosen.id], true); await finished(restarted);
    assert.equal(calls, 2);
    assert.equal(restarted.status().analyses.length, 1);
    assert.equal(restarted.cached(chosen).promptVersion, restarted.status().promptVersion);
    const history = fixture.workspace.file(`research/history/${chosen.id}`);
    const archives = fs.readdirSync(history);
    assert.equal(archives.length, 1);
    assert.equal(JSON.parse(fs.readFileSync(history + "/" + archives[0], "utf8")).promptVersion, "song-research-v2-sound");
    const current = fs.readFileSync(file, "utf8");
    const failedRefresh = new SongResearch(fixture.workspace, (async () => new Response("{}", { status: 500 })) as typeof fetch);
    failedRefresh.start(1, 5, [chosen.id], true); await finished(failedRefresh);
    assert.equal(fs.readFileSync(file, "utf8"), current);
    assert.equal(failedRefresh.status().trackStatuses.find(status => status.trackId === chosen.id)?.status, "completed");
    assert.match(failedRefresh.status().trackStatuses.find(status => status.trackId === chosen.id)?.error ?? "", /Update failed/);

  } finally { if (previousKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousKey; fixture.cleanup(); }
});

test("tracked export retains full findings without run data and restores research in a fresh checkout", async () => {
  const fixture = workspaceFixture(), previousKey = process.env.OPENAI_API_KEY;
  try {
    process.env.OPENAI_API_KEY = "fake-test-key";
    const research = new SongResearch(fixture.workspace, (async () => new Response(JSON.stringify(result()), { status: 200 })) as typeof fetch);
    research.start(2, 5); await finished(research);
    const file = fixture.workspace.file("exports/song-research.json");
    const exported = JSON.parse(fs.readFileSync(file, "utf8"));
    assert.equal(exported.schemaVersion, 1);
    assert.equal(exported.songs.length, 2);
    assert.deepEqual(exported.songs.map((song: any) => song.trackId), exported.songs.map((song: any) => song.trackId).sort());
    for (const song of exported.songs) {
      assert.deepEqual(song.analysis, analysis);
      assert.ok(song.title && song.artists && song.profileId && song.promptVersion && song.completedAt);
      for (const key of ["usage", "searchTrace", "searchPlan", "budgetUsd", "estimatedUsd"]) assert.equal(key in song, false);
    }
    const before = fs.readFileSync(file, "utf8");
    research.exportCompleted();
    assert.equal(fs.readFileSync(file, "utf8"), before);
    fs.rmSync(fixture.workspace.file("research"), { recursive: true });
    const restored = new SongResearch(fixture.workspace, (async () => { throw new Error("Must not call the API"); }) as typeof fetch);
    assert.equal(restored.status().analyses.length, 2);
    restored.exportCompleted();
    assert.equal(fs.readFileSync(file, "utf8"), before);
    const chosen = fixture.workspace.sources().tracks.find(track => track.id === exported.songs[0].trackId)!;
    assert.deepEqual(restored.cached(chosen).analysis, analysis);
    assert.equal(restored.cached({ ...chosen, name: "A different recording" }), null);
    // A refresh replaces just one exported entry and archives the exported original.
    const refreshed = new SongResearch(fixture.workspace, (async () => new Response(JSON.stringify(result({ ...analysis, summary: "Updated summary." })), { status: 200 })) as typeof fetch);
    refreshed.start(1, 5, [chosen.id], true); await finished(refreshed);
    const updated = JSON.parse(fs.readFileSync(file, "utf8"));
    assert.equal(updated.songs.length, 2);
    assert.equal(updated.songs.find((song: any) => song.trackId === chosen.id).analysis.summary, "Updated summary.");
    assert.equal(fs.readdirSync(fixture.workspace.file(`research/history/${chosen.id}`)).length, 1);
  } finally { if (previousKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousKey; fixture.cleanup(); }
});
