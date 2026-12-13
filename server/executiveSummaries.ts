import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { atomicWrite, fingerprint, ProfileWorkspace } from "./profileWorkspace";
import { SongResearch } from "./songResearch";
import { interpretSelectedLyrics, lyricInterpretationPromptVersion } from "./lyricInterpretation";

const entrySchema = z.object({
  trackId: z.string(), title: z.string(), interpretation: z.string(), basedOn: z.string(),
  model: z.string(), reasoning: z.string(), promptVersion: z.string(), completedAt: z.string(), inputFingerprint: z.string(),
});
export type ExecutiveSummary = z.infer<typeof entrySchema>;

export class ExecutiveSummaries {
  active = false;
  constructor(private workspace: ProfileWorkspace, private research: SongResearch, private fetcher: typeof fetch = fetch) {}
  private file() { return this.workspace.file("exports/summary.json"); }
  list(): ExecutiveSummary[] {
    return fs.existsSync(this.file()) ? z.object({ schemaVersion: z.literal(1), songs: z.array(entrySchema) })
      .parse(JSON.parse(fs.readFileSync(this.file(), "utf8"))).songs : [];
  }
  async generate(trackId: string, lyrics: string) {
    if (!lyrics.trim() || lyrics.length > 200) throw new Error("Enter short lyric excerpts (up to 200 characters), separated by commas.");
    const excerpts = lyrics.split(",").map(excerpt => excerpt.trim()).filter(Boolean);
    if (!excerpts.length) throw new Error("Enter at least one short lyric excerpt.");
    if (this.active) throw new Error("An executive summary is already being generated.");
    if (!process.env.OPENAI_API_KEY) throw new Error("Add OPENAI_API_KEY to .env before generating a summary.");
    const track = this.workspace.sources().tracks.find(track => track.id === trackId);
    if (!track) throw new Error("Choose a valid reference song.");
    const saved = this.research.cached(track);
    if (!saved) throw new Error("Research this song before generating an executive summary.");
    const settings = this.workspace.config().research;
    const input = [{ trackId, title: track.name, artists: track.artists, excerpts, notes: "", research: saved.analysis }];
    const reservation = (Buffer.byteLength(JSON.stringify(input), "utf8") + 4000) * 4 / 1e6 + 1800 * 15 / 1e6;
    if (reservation > 0.25) throw new Error("This request exceeds the $0.25 summary budget. Use a shorter excerpt.");
    // Only a fingerprint is persisted. Never write or log the request body or lyrics.
    const inputFingerprint = fingerprint({ input, settings, promptVersion: lyricInterpretationPromptVersion });
    const journal = this.workspace.file(`research/runs/${randomUUID()}.json`);
    const record = { kind: "executive-summary", trackId, startedAt: new Date().toISOString(),
      status: "running", reservedUsd: reservation, estimatedUsd: null as number | null };
    this.active = true;
    try {
      atomicWrite(journal, JSON.stringify(record, null, 2) + "\n");
      // interpretSelectedLyrics explicitly sets store:false and makes no web searches.
      const result = await interpretSelectedLyrics(input, settings, process.env.OPENAI_API_KEY, this.fetcher);
      const summary: ExecutiveSummary = { ...result.songs[0], title: track.name,
        basedOn: "Listener-selected excerpts and saved research; model interpretation, not confirmed artist intent.",
        ...settings, promptVersion: lyricInterpretationPromptVersion, completedAt: new Date().toISOString(), inputFingerprint };
      const songs = [...this.list().filter(song => song.trackId !== trackId), summary].sort((a, b) => a.trackId.localeCompare(b.trackId));
      atomicWrite(this.file(), JSON.stringify({ schemaVersion: 1, songs }, null, 2) + "\n");
      record.status = "completed"; record.reservedUsd = 0;
      record.estimatedUsd = result.usage.input_tokens * 2 / 1e6 + result.usage.output_tokens * 10 / 1e6;
      return summary;
    } catch {
      record.status = "failed";
      // Provider/validation errors can contain input or model text. Do not expose or persist them.
      throw new Error("The executive summary could not be generated or failed validation. Any previous summary is still saved. Try again with a short excerpt.");
    } finally {
      this.active = false;
      atomicWrite(journal, JSON.stringify(record, null, 2) + "\n");
    }
  }
}
