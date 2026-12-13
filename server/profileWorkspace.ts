import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import YAML from "yaml";
import Papa from "papaparse";
import { z } from "zod";
import { sequenceTracksNearestNeighbors } from "./dailyPlaylists";

export const workspaceConfigSchema = z.object({
  username: z.string().regex(/^[a-z0-9-]+$/),
  profileMix: z.object({
    name: z.string().min(1), coverArtPath: z.string(), spotifyPlaylistId: z.string().optional(),
    firstTrackId: z.string(), camelotWeight: z.number().min(0).max(5).default(0.5),
    harmonicPattern: z.literal("similar-similar-different").optional(),
  }),
  research: z.object({ model: z.literal("gpt-6.1-sol").default("gpt-6.1-sol"), reasoning: z.enum(["low", "medium", "high"]).default("medium") }),
  profiles: z.array(z.object({
    id: z.string().regex(/^[a-z0-9-]+$/), name: z.string().trim().min(1), color: z.string().regex(/^#[a-fA-F0-9]{6}$/),
    referenceCsvPath: z.string(), constraints: z.object({ femaleVocals: z.boolean().optional() }).optional(),
  })).length(5),
}).superRefine((config, ctx) => {
  if (new Set(config.profiles.map(p => p.id)).size !== 5) ctx.addIssue({ code: "custom", message: "Profile IDs must be unique." });
});
export type WorkspaceConfig = z.infer<typeof workspaceConfigSchema>;
export type ReferenceTrack = {
  id: string; name: string; artists: string; album: string; bpm: number; energy: number; dance: number; valence: number;
  mood: number; camelot: string | null; profileId: string; profileName: string; color: string; row: Record<string, string>;
};
export function atomicWrite(file: string, text: string) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.tmp`;
  fs.writeFileSync(temporary, text);
  fs.renameSync(temporary, file);
}
export function fingerprint(value: unknown) { return createHash("sha256").update(JSON.stringify(value)).digest("hex"); }
export class ProfileWorkspace {
  readonly userDir: string;
  readonly configPath: string;
  constructor(root = process.cwd()) {
    this.userDir = path.resolve(root, "users/kasey");
    this.configPath = path.join(this.userDir, "config.yaml");
  }
  file(relative: string) {
    const file = path.resolve(this.userDir, relative);
    if (!file.startsWith(this.userDir + path.sep)) throw new Error("Workspace paths must stay inside the user folder.");
    // Reject symlinks at any existing path segment, including the user folder.
    let current = this.userDir;
    for (const segment of ["", ...path.relative(this.userDir, file).split(path.sep)]) {
      current = segment ? path.join(current, segment) : current;
      if (fs.existsSync(current) && fs.lstatSync(current).isSymbolicLink()) throw new Error("Workspace paths cannot use symlinks.");
    }
    return file;
  }
  config() { return workspaceConfigSchema.parse(YAML.parse(fs.readFileSync(this.configPath, "utf8"))); }
  saveConfig(config: WorkspaceConfig) { atomicWrite(this.configPath, YAML.stringify(workspaceConfigSchema.parse(config))); }
  parseCsv(csv: string, profile: WorkspaceConfig["profiles"][number]): ReferenceTrack[] {
    const parsed = Papa.parse<Record<string, string>>(csv, { header: true, skipEmptyLines: "greedy", transformHeader: h => h.replace(/^\uFEFF/, "").trim() });
    if (parsed.errors.length) throw new Error(`CSV could not be parsed: ${parsed.errors[0].message}`);
    const required = ["Song", "Artist", "Spotify Track Id", "BPM", "Energy", "Dance", "Valence"];
    if (required.some(column => !parsed.meta.fields?.includes(column))) throw new Error(`Required columns: ${required.join(", ")}.`);
    if (parsed.data.length !== 10) throw new Error(`Each reference profile needs exactly 10 songs; found ${parsed.data.length}.`);
    const ids = new Set<string>();
    return parsed.data.map((row, index) => {
      const id = row["Spotify Track Id"]?.trim();
      if (!/^[A-Za-z0-9]{22}$/.test(id) || ids.has(id)) throw new Error(`Row ${index + 2}: invalid or duplicate Spotify track ID.`);
      ids.add(id);
      if (!row.Song?.trim() || !row.Artist?.trim()) throw new Error(`Row ${index + 2}: song and artist are required.`);
      for (const key of ["BPM", "Energy", "Dance", "Valence"]) {
        const value = Number(row[key]);
        if (!row[key]?.trim() || !Number.isFinite(value) || (key === "BPM" ? value <= 0 : value < 0 || value > 100)) throw new Error(`Row ${index + 2}: invalid ${key}.`);
      }
      const energy = Number(row.Energy), dance = Number(row.Dance), valence = Number(row.Valence);
      return { id, name: row.Song.trim(), artists: row.Artist.trim(), album: row.Album || "", bpm: Number(row.BPM), energy, dance, valence,
        mood: energy + dance + valence, camelot: row.Camelot?.trim() || null, profileId: profile.id, profileName: profile.name, color: profile.color, row };
    });
  }
  sources() {
    const config = this.config();
    const profiles = config.profiles.map(profile => {
      try { return { ...profile, tracks: this.parseCsv(fs.readFileSync(this.file(profile.referenceCsvPath), "utf8"), profile), error: null as string | null }; }
      catch (error) { return { ...profile, tracks: [] as ReferenceTrack[], error: (error as Error).message }; }
    });
    const tracks = profiles.flatMap(profile => profile.tracks);
    const errors = profiles.filter(p => p.error).map(p => `${p.name}: ${p.error}`);
    if (new Set(tracks.map(t => t.id)).size !== tracks.length) errors.push("A song appears in more than one reference profile. Choose 50 distinct songs.");
    return { config, profiles, tracks, errors, fingerprint: fingerprint(tracks.map(({ row, ...track }) => track)) };
  }
  assertReady() {
    const source = this.sources();
    if (source.errors.length) throw new Error(source.errors.join("\n"));
    if (source.tracks.length !== 50) throw new Error("Import all five ten-song profiles first.");
    return source;
  }
  mix() {
    const source = this.sources();
    const file = this.file("playlists/profile-mix.csv");
    if (!fs.existsSync(file)) return null;
    const parsed = Papa.parse<Record<string, string>>(fs.readFileSync(file, "utf8"), { header: true, skipEmptyLines: "greedy" });
    if (parsed.errors.length) throw new Error("The saved profile mix CSV is malformed.");
    const byId = new Map(source.tracks.map(track => [track.id, track]));
    const ids = parsed.data.map(row => row["Spotify Track Id"]?.trim());
    const stale = source.errors.length > 0 || ids.length !== 50 || new Set(ids).size !== 50 || parsed.data.some(row => {
      const track = byId.get(row["Spotify Track Id"]?.trim());
      return !track || row.Song?.trim() !== track.name || row.Artist?.trim() !== track.artists ||
        ["BPM", "Energy", "Dance", "Valence"].some(key => Number(row[key]) !== Number(track.row[key])) ||
        (row.Camelot?.trim() || null) !== track.camelot || row.Profile?.trim() !== track.profileName;
    });
    const revision = fingerprint({ ids, source: source.fingerprint });
    const receiptFile = this.file("state/profile-mix.spotify.json");
    const receipt = fs.existsSync(receiptFile) ? JSON.parse(fs.readFileSync(receiptFile, "utf8")) : null;
    const published = receipt?.verified === true && (receipt.revision === revision || receipt.sourceSha256 === createHash("sha256").update(fs.readFileSync(file)).digest("hex"));
    return { tracks: ids.map(id => byId.get(id)).filter((t): t is ReferenceTrack => !!t), stale, revision,
      spotifyUrl: receipt?.url || (source.config.profileMix.spotifyPlaylistId ? `https://open.spotify.com/playlist/${source.config.profileMix.spotifyPlaylistId}` : null), published };
  }
  generate(firstTrackId: string, camelotWeight: number, contrast: boolean) {
    const source = this.assertReady();
    const ordered = sequenceTracksNearestNeighbors(source.tracks, firstTrackId, { camelotWeight, harmonicPattern: contrast ? "similar-similar-different" : undefined });
    const csv = Papa.unparse(ordered.map((track, i) => ({ ...track.row, "#": i + 1, Profile: track.profileName })), { newline: "\n" }) + "\n";
    atomicWrite(this.file("playlists/profile-mix.csv"), csv);
    source.config.profileMix.firstTrackId = firstTrackId;
    source.config.profileMix.camelotWeight = camelotWeight;
    source.config.profileMix.harmonicPattern = contrast ? "similar-similar-different" : undefined;
    this.saveConfig(source.config);
    return this.mix()!;
  }
  importProfile(id: string, csv: string) {
    const source = this.sources();
    const profile = source.config.profiles.find(p => p.id === id);
    if (!profile) throw new Error("Profile not found.");
    const tracks = this.parseCsv(csv, profile);
    const otherIds = new Set(source.profiles.filter(p => p.id !== id).flatMap(p => p.tracks.map(t => t.id)));
    if (tracks.some(t => otherIds.has(t.id))) throw new Error("This CSV contains a song already assigned to another profile.");
    atomicWrite(this.file(profile.referenceCsvPath), csv);
  }
}
