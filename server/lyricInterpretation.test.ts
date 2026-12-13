import { test } from "node:test";
import assert from "node:assert/strict";
import { interpretSelectedLyrics } from "./lyricInterpretation";

const song = { trackId: "test-track", title: "Test song", artists: "Test artist", excerpts: ["Imaginary amber lanterns drift beneath forgotten windows"], notes: "",
  research: { summary: "An uncertain relationship.", facts: [], lyricsAndThemes: [], musicalQualities: [{ text: "Clipped vocals ride a buoyant groove beneath spacious synths.", sourceUrls: ["https://example.com"] }], interpretation: "", uncertainties: [], sources: [{ title: "Review", url: "https://example.com" }] } };
const settings = { model: "gpt-6.1-sol", reasoning: "medium" };
function response(sentences: string[], trackId = song.trackId) {
  return new Response(JSON.stringify({ status: "completed", usage: { input_tokens: 100, output_tokens: 60 }, output: [
    { type: "message", content: [{ type: "output_text", text: JSON.stringify({ songs: [{ trackId, sentences }] }) }] },
  ] }), { status: 200 });
}
test("interpretation sends excerpts and research without web search and requests short original prose", async () => {
  const result = await interpretSelectedLyrics([song], settings, "test-key", (async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    assert.equal(body.store, false);
    assert.equal(body.tools, undefined);
    assert.deepEqual(JSON.parse(body.input), { songs: [song] });
    assert.match(body.instructions, /Do NOT quote/);
    assert.match(body.instructions, /2–3 complete sentences/);
    assert.match(body.instructions, /biggest emotional or thematic takeaway/);
    assert.match(body.instructions, /Do not mention passages, excerpts/);
    return response(["The passage suggests emotional distance.", "It leaves the relationship unresolved."]);
  }) as typeof fetch);
  assert.equal(result.songs[0].interpretation, "The passage suggests emotional distance. It leaves the relationship unresolved.");
  assert.equal("excerpts" in result.songs[0], false);
});
test("interpretation rejects copied wording, including punctuation changes", async () => {
  await assert.rejects(() => interpretSelectedLyrics([song], settings, "test-key", (async () => response([
    "Imaginary, amber lanterns drift beneath forgotten windows.", "This is a second sentence.",
  ])) as typeof fetch), /repeated wording/);
});
test("interpretation rejects wrong song identities and invalid sentence counts", async () => {
  await assert.rejects(() => interpretSelectedLyrics([song], settings, "test-key", (async () => response(["First sentence.", "Second sentence."], "wrong")) as typeof fetch), /requested songs/);
  await assert.rejects(() => interpretSelectedLyrics([song], settings, "test-key", (async () => response(["Only one sentence."])) as typeof fetch));
});
test("missing excerpts prevent any model call", async () => {
  await assert.rejects(() => interpretSelectedLyrics([{ ...song, excerpts: [] }], settings, "test-key", (async () => {
    assert.fail("Must not call the API");
  }) as typeof fetch), /supplied excerpts/);
});
