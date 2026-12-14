import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ExecutiveSummaries } from "./executiveSummaries";
import type { SongResearch } from "./songResearch";
import { workspaceFixture } from "./workspaceTestFixtures";

const analysis = { summary: "An uncertain relationship.", facts: [], lyricsAndThemes: [], musicalQualities: [], interpretation: "", uncertainties: [], sources: [{ title: "Review", url: "https://example.com" }] };
function allText(folder: string): string {
  return fs.readdirSync(folder, { withFileTypes: true }).map(entry => entry.isDirectory() ? allText(path.join(folder, entry.name)) : fs.readFileSync(path.join(folder, entry.name), "utf8")).join("\n");
}
test("executive summaries send transient lyrics with store:false and save no lyrics or playlist labels", async () => {
  const fixture = workspaceFixture(), previousKey = process.env.OPENAI_API_KEY;
  try {
    process.env.OPENAI_API_KEY = "test-key";
    const track = fixture.workspace.sources().tracks[0];
    const lyrics = "Private sentinel words violet satellite, autumn lantern";
    const research = { cached: () => ({ analysis }) } as unknown as SongResearch;
    const summaries = new ExecutiveSummaries(fixture.workspace, research, (async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      assert.equal(body.store, false);
      const input = JSON.parse(body.input).songs[0];
      assert.deepEqual(Object.keys(input).sort(), ["artists", "excerpts", "notes", "research", "title", "trackId"]);
      assert.deepEqual(input.excerpts, ["Private sentinel words violet satellite", "autumn lantern"]); assert.equal(input.notes, "");
      assert.deepEqual(input.research, analysis);
      assert.equal(summaries.active, true);
      await assert.rejects(() => summaries.generate(track.id, lyrics), /already being generated/);
      return new Response(JSON.stringify({ status: "completed", usage: { input_tokens: 100, output_tokens: 50 }, output: [{
        type: "message", content: [{ type: "output_text", text: JSON.stringify({ songs: [{ trackId: track.id, sentences: ["The song explores a difficult attachment.", "A need for change unsettles the connection."] }] }) }],
      }] }), { status: 200 });
    }) as typeof fetch);
    const summary = await summaries.generate(track.id, lyrics);
    assert.equal(summary.trackId, track.id);
    assert.equal("promptVersion" in summary, false);
    assert.ok(summary.model && summary.completedAt && summary.inputFingerprint && summary.basedOn);
    const exported = JSON.parse(fs.readFileSync(fixture.workspace.file("exports/summary.json"), "utf8"));
    assert.equal("promptVersion" in exported.songs[0], false);
    assert.equal(summaries.list().length, 1);
    assert.equal(summaries.active, false);
    assert.equal(allText(fixture.workspace.userDir).includes(lyrics), false);
    assert.equal(allText(fixture.workspace.userDir).includes("Private sentinel words violet satellite"), false);
    assert.equal(fs.existsSync(fixture.workspace.file("selected-lyrics.json")), false);
    const journalDir = fixture.workspace.file("research/runs");
    const journal = JSON.parse(fs.readFileSync(path.join(journalDir, fs.readdirSync(journalDir)[0]), "utf8"));
    assert.equal(journal.status, "completed"); assert.equal(journal.reservedUsd, 0);
  } finally { if (previousKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousKey; fixture.cleanup(); }
});
test("provider errors cannot expose or persist lyrics and a previous summary survives", async () => {
  const fixture = workspaceFixture(), previousKey = process.env.OPENAI_API_KEY;
  try {
    process.env.OPENAI_API_KEY = "test-key";
    const track = fixture.workspace.sources().tracks[0];
    const lyrics = "Private failure sentinel text";
    const file = fixture.workspace.file("exports/summary.json");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const original = { schemaVersion: 1, songs: [{ trackId: track.id, title: track.name, interpretation: "A previous summary.",
      basedOn: "Saved research.", model: "gpt-6.1-sol", reasoning: "medium", promptVersion: "test", completedAt: new Date().toISOString(), inputFingerprint: "test" }] };
    fs.writeFileSync(file, JSON.stringify(original));
    const summaries = new ExecutiveSummaries(fixture.workspace, { cached: () => ({ analysis }) } as unknown as SongResearch,
      (async () => { throw new Error(lyrics); }) as typeof fetch);
    await assert.rejects(() => summaries.generate(track.id, lyrics), error => {
      assert.equal((error as Error).message.includes(lyrics), false); return true;
    });
    assert.equal(summaries.active, false);
    assert.equal(summaries.list().length, 1);
    assert.equal(summaries.list()[0].interpretation, "A previous summary.");
    assert.equal("promptVersion" in summaries.list()[0], false);
    assert.equal(allText(fixture.workspace.userDir).includes(lyrics), false);
  } finally { if (previousKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousKey; fixture.cleanup(); }
});
