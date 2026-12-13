import type { Express, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { ProfileWorkspace, atomicWrite } from "./profileWorkspace";
import { SongResearch } from "./songResearch";
import { ExecutiveSummaries } from "./executiveSummaries";
import { createSpotifyPublisher, type SpotifyPublisher } from "./spotifyPublisher";

export function registerWorkspaceRoutes(app: Express, options: { workspace?: ProfileWorkspace; publisher?: () => SpotifyPublisher; fetcher?: typeof fetch } = {}) {
  const workspace = options.workspace ?? new ProfileWorkspace();
  const research = new SongResearch(workspace, options.fetcher);
  const summaries = new ExecutiveSummaries(workspace, research, options.fetcher);
  const publisher = options.publisher ?? (() => createSpotifyPublisher(options.fetcher));
  let publishing = false;
  const handle = (fn: (req: Request, res: Response) => unknown) => (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve().then(() => fn(req, res)).catch(error => res.status(422).json({ error: error.message }));
  };
  app.use("/api/workspace", (req, res, next) => {
    const origin = req.headers.origin;
    if (req.method !== "GET" && origin && new URL(origin).host !== req.headers.host) return res.status(403).json({ error: "Open the local app to make changes." });
    next();
  });
  const editable = () => { if (publishing || research.isRunning() || summaries.active) throw new Error("Wait for publishing or research to finish before changing reference profiles."); };
  app.get("/api/workspace", handle((_req, res) => {
    const source = workspace.sources();
    res.json({ ...source, mix: workspace.mix(), research: research.status(), publishing, executiveSummaries: summaries.list(), summarizing: summaries.active });
  }));
  app.get("/api/workspace/cover", handle((_req, res) => res.sendFile(workspace.file(workspace.config().profileMix.coverArtPath))));
  app.patch("/api/workspace/profiles/:id", handle((req, res) => {
    editable();
    const patch = z.object({ name: z.string().trim().min(1).max(80), color: z.string().regex(/^#[a-fA-F0-9]{6}$/) }).parse(req.body);
    const config = workspace.config(), profile = config.profiles.find(p => p.id === req.params.id);
    if (!profile) return res.status(404).json({ error: "Profile not found." });
    Object.assign(profile, patch);
    workspace.saveConfig(config);
    res.json({ saved: true });
  }));
  app.post("/api/workspace/mix", handle((req, res) => {
    if (publishing || summaries.active) throw new Error("Wait for publishing or summary generation to finish before generating another mix.");
    const input = z.object({ firstTrackId: z.string().min(1), camelotWeight: z.number().min(0).max(5), contrast: z.boolean() }).parse(req.body);
    res.json(workspace.generate(input.firstTrackId, input.camelotWeight, input.contrast));
  }));
  app.get("/api/workspace/mix.csv", handle((_req, res) => res.download(workspace.file("playlists/profile-mix.csv"), "profile-mix.csv")));
  app.get("/api/workspace/spotify/account", handle(async (_req, res) => {
    const account = await publisher().account();
    res.json({ id: account.id, name: account.display_name || account.id });
  }));
  app.post("/api/workspace/mix/publish", handle(async (req, res) => {
    if (summaries.active) throw new Error("Wait for summary generation to finish before publishing.");
    if (publishing) return res.status(409).json({ error: "Publishing is already in progress." });
    const input = z.object({ revision: z.string(), accountId: z.string().min(1) }).parse(req.body);
    const mix = workspace.mix();
    if (!mix || mix.stale || input.revision !== mix.revision) return res.status(409).json({ error: "The references or mix changed. Generate and review the latest mix before publishing." });
    publishing = true;
    try {
      let authorization = "";
      const fetcher: typeof fetch = async (url, init) => {
        if (String(url).startsWith("https://api.spotify.com/v1")) authorization = new Headers(init?.headers).get("Authorization") || "";
        return (options.fetcher ?? fetch)(url, init);
      };
      const spotify = options.publisher ? publisher() : createSpotifyPublisher(fetcher);
      const account = await spotify.account();
      if (account.id !== input.accountId) throw new Error("The connected Spotify account changed. Check the account again.");
      const config = workspace.config();
      const playlistId = await spotify.findOrCreate(config.profileMix.name, "WAX Profile Mix · 50 reference songs · BPM, mood and Camelot sequencing", account.id);
      const receipt = { playlistId, name: config.profileMix.name, url: `https://open.spotify.com/playlist/${playlistId}`, accountId: account.id,
        revision: mix.revision, verified: false, publishedAt: new Date().toISOString() };
      const receiptFile = workspace.file("state/profile-mix.spotify.json");
      atomicWrite(receiptFile, JSON.stringify(receipt, null, 2) + "\n");
      await spotify.replace(playlistId, mix.tracks.map(t => t.id));
      if (!options.publisher) {
        const response = await fetcher(`https://api.spotify.com/v1/playlists/${encodeURIComponent(playlistId)}/items?limit=100`, { headers: { Authorization: authorization }, signal: AbortSignal.timeout(20000) });
        if (!response.ok) throw new Error(`Playlist uploaded, but verification failed (${response.status}). Check Spotify before retrying.`);
        const data = await response.json();
        const ids = data.items.map((entry: any) => { const track = entry.item ?? entry.track; return track?.linked_from?.id ?? track?.id; });
        if (data.next || JSON.stringify(ids) !== JSON.stringify(mix.tracks.map(t => t.id))) throw new Error("Spotify's saved order could not be verified. Check the playlist before retrying.");
      }
      receipt.verified = true;
      atomicWrite(receiptFile, JSON.stringify(receipt, null, 2) + "\n");
      config.profileMix.spotifyPlaylistId = playlistId;
      workspace.saveConfig(config);
      res.json(receipt);
    } finally { publishing = false; }
  }));
  app.post("/api/workspace/research", handle((req, res) => {
    if (publishing || summaries.active) throw new Error("Wait for publishing or summary generation to finish before starting research.");
    const input = z.object({ trackIds: z.array(z.string().min(1)).min(1).max(50).optional(), refresh: z.boolean().default(false), budgetUsd: z.number().min(0.01).max(100).default(5) }).parse(req.body);
    res.status(202).json(research.start(50, input.budgetUsd, input.trackIds, input.refresh));
  }));
  app.post("/api/workspace/research/profiles/:id", handle(async (req, res) => {
    if (publishing || summaries.active) throw new Error("Wait for publishing or summary generation to finish before research.");
    const input = z.object({ budgetUsd: z.number().min(0.01).max(100).default(5) }).parse(req.body);
    res.json(await research.synthesize(String(req.params.id), input.budgetUsd));
  }));
  app.post("/api/workspace/research/tracks/:id/summary", handle(async (req, res) => {
    if (publishing || research.isRunning()) throw new Error("Wait for publishing or research to finish before generating a summary.");
    const input = z.object({ lyrics: z.string().min(1).max(200).refine(value => value.trim().length > 0) }).strict().safeParse(req.body);
    if (!input.success) throw new Error("Enter short lyric excerpts (up to 200 characters), separated by commas.");
    res.json(await summaries.generate(String(req.params.id), input.data.lyrics));
  }));
  app.post("/api/workspace/research/pause", handle((_req, res) => { research.stop(); res.json({ pausing: true }); }));
  return { workspace, research };
}
