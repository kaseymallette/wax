import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Disc3, RefreshCw, ArrowRight, Download, ExternalLink, Play, Search, Moon, Sun, Check, Loader2 } from "lucide-react";
import { useTheme } from "@/lib/theme";
import { ExecutiveSummary } from "@/components/ExecutiveSummary";
import type { ExecutiveSummary as SavedSummary } from "../../../server/executiveSummaries";
import { ResearchText } from "@/components/ResearchText";
import type { ProfileWorkspace } from "../../../server/profileWorkspace";
import type { SongResearch } from "../../../server/songResearch";
import "./profile-workspace.css";

type Workspace = ReturnType<ProfileWorkspace["sources"]> & {
  mix: ReturnType<ProfileWorkspace["mix"]>; research: ReturnType<SongResearch["status"]>; publishing: boolean; executiveSummaries: SavedSummary[]; summarizing: boolean;
};
async function request<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(url, { method, headers: body === undefined ? {} : { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "The request could not be completed.");
  return data;
}
const tabs = ["Profiles", "Profile mix", "Research", "Summary"] as const;
export default function ProfileWorkspacePage() {
  const { theme, toggle } = useTheme();
  const [tab, setTab] = useState<typeof tabs[number]>("Profiles");
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [opener, setOpener] = useState("");
  const [weight, setWeight] = useState(0.5);
  const [contrast, setContrast] = useState(true);
  const [account, setAccount] = useState<{ id: string; name: string } | null>(null);
  const [viewedResearchId, setViewedResearchId] = useState<string | null>(null);
  const [budget, setBudget] = useState(5);
  const [viewedSummaryId, setViewedSummaryId] = useState<string | null>(null);
  const query = useQuery<Workspace>({ queryKey: ["/api/workspace"], queryFn: () => request("/api/workspace"), refetchOnWindowFocus: true, staleTime: 0,
    refetchInterval: q => q.state.data?.research.active || q.state.data?.publishing || q.state.data?.summarizing ? 2000 : false });
  const data = query.data;
  useEffect(() => {
    if (!data) return;
    setOpener(data.config.profileMix.firstTrackId);
    setWeight(data.config.profileMix.camelotWeight);
    setContrast(!!data.config.profileMix.harmonicPattern);
  }, [data?.config.profileMix.firstTrackId, data?.config.profileMix.camelotWeight, data?.config.profileMix.harmonicPattern]);
  async function action(name: string, fn: () => Promise<unknown>, message: string) {
    setPending(name); setError(""); setNotice("");
    try { await fn(); await query.refetch(); setNotice(message); }
    catch (error) { setError((error as Error).message); }
    finally { setPending(""); }
  }
  const locked = !!pending || !!data?.research.active || !!data?.publishing || !!data?.summarizing;
  const ready = data?.tracks.length === 50 && !data.errors.length;
  const summaryCount = data?.tracks.filter(track => data.executiveSummaries?.some(summary => summary.trackId === track.id)).length ?? 0;
  const remainingResearch = data ? data.tracks.length - data.research.analyses.length : 0;
  const mixPositions = new Map((data?.mix?.tracks ?? []).map((track, index) => [track.id, index]));
  const researchTracks = [...(data?.tracks ?? [])].sort((a, b) =>
    (mixPositions.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (mixPositions.get(b.id) ?? Number.MAX_SAFE_INTEGER));
  const profile = data?.profiles.find(p => p.id === selected);
  const tracks = tab === "Profile mix" ? data?.mix?.tracks ?? [] : profile?.tracks ?? [];
  return <div className="workspace">
    <header className="workspace-header"><a href="#/" className="workspace-brand"><Disc3 size={30} /><span>WAX<span className="brand-subtitle"> / LOCAL STUDIO</span></span></a><div className="header-right"><span className="local-badge"><span /> Saved on this computer</span><button className="icon-button" onClick={toggle} aria-label="Toggle theme">{theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}</button></div></header>
    <main className="workspace-main">
      <div className="studio-intro"><div><p className="studio-eyebrow">KASEY’S LISTENING ROOM</p><h1>Five profiles.<br /><span>One personal soundtrack.</span></h1><p className="studio-description">Bring your reference songs together, find their flow, and explore what connects them.</p></div><div className="intro-count"><strong>{data?.tracks.length ?? "—"}</strong><span>REFERENCE SONGS</span></div></div>
      <nav className="studio-tabs" aria-label="Profile workflow">{tabs.map((name, i) => <button key={name} onClick={() => setTab(name)} aria-current={tab === name ? "page" : undefined}><span>0{i + 1}</span>{name}{name === "Research" && data?.research.analyses.length ? <small>{data.research.analyses.length}/50</small> : name === "Summary" ? <small>{summaryCount}/50</small> : null}</button>)}</nav>
      {error && <div role="alert" className="studio-alert error">{error}</div>}
      {notice && <div role="status" className="studio-alert success"><Check size={16} />{notice}</div>}
      {query.isLoading && <p role="status" className="studio-loading"><Loader2 className="spin" size={20} /> Opening your workspace…</p>}
      {query.error && <div role="alert" className="studio-alert error">{query.error.message}<button onClick={() => query.refetch()}>Try again</button></div>}
      {data && <>
        {data.errors.length > 0 && <div role="alert" className="studio-alert error">{data.errors.map(text => <p key={text}>{text}</p>)}</div>}
        {tab === "Profiles" && <>
          <div className="section-heading"><div><p className="studio-eyebrow">YOUR REFERENCE COLLECTION</p><h2>The songs that define your profiles.</h2></div><button className="studio-button secondary" disabled={query.isFetching || !!pending} onClick={() => query.refetch()}><RefreshCw size={14} className={query.isFetching ? "spin" : ""} />Refresh profiles</button></div>
          <p className="muted profile-source-note">Loaded from the CSV paths in your YAML. Edit files in <code>users/kasey/profiles/</code>, then refresh to load the changes.</p>
          <div className="profile-grid">{data.profiles.map(p => <article className={`studio-profile ${selected === p.id ? 'selected' : ''}`} key={p.id} style={{ "--profile-color": p.color } as React.CSSProperties}>
            <button className="profile-record-button" onClick={() => setSelected(selected === p.id ? null : p.id)} aria-label={`Explore ${p.name}`} aria-expanded={selected === p.id}><span className="profile-record"><span className="record-label">WAX<span /></span></span></button>
            <div className="profile-card-heading"><h3 style={{ color: p.color }}>{p.name}</h3><span>{p.tracks.length}/10</span></div><p className="profile-card-copy">{p.error ? "Check the configured CSV file" : p.constraints?.femaleVocals ? "Female vocals · Your reference songs" : "Your reference songs"}</p>
            <details className="profile-settings"><summary>Name & color</summary><form onSubmit={event => { event.preventDefault(); const values = new FormData(event.currentTarget); void action(`settings-${p.id}`, () => request(`/api/workspace/profiles/${p.id}`, "PATCH", { name: values.get("name"), color: values.get("color") }), "Profile name and color saved to YAML."); }}><label>Profile name<input name="name" defaultValue={p.name} required maxLength={80} disabled={locked} /></label><label>Label color<input type="color" name="color" defaultValue={p.color} aria-label={`${p.name} label color`} disabled={locked} /></label><button className="studio-button secondary" disabled={locked}>Save profile</button></form></details>
          </article>)}</div>
          {profile && <div className="profile-tracks"><div className="section-heading"><h2 style={{ color: profile.color }}>{profile.name}</h2><span className="muted">Reference tracks</span></div><TrackTable tracks={tracks} /></div>}
          <div className="workflow-footer"><p>{ready ? "All five profiles are ready. Give the 50 songs a shared flow." : "Each configured CSV needs ten distinct reference songs before you can build the mix."}</p><button className="studio-button primary" disabled={!ready} onClick={() => setTab("Profile mix")}>Open profile mix <ArrowRight size={16} /></button></div>
        </>}
        {tab === "Profile mix" && <>
          <div className="mix-grid"><aside className="mix-cover"><img src="/api/workspace/cover" alt="Wax Weekly - Kasey - Profile Mix cover" /><p className="studio-eyebrow">YOUR FIVE PROFILES, TOGETHER</p><h2>{data.config.profileMix.name}</h2>{data.mix?.spotifyUrl && <a className="spotify-link" href={data.mix.spotifyUrl} target="_blank" rel="noreferrer">Open on Spotify <ExternalLink size={14} /></a>}</aside>
          <div className="mix-controls"><p className="studio-eyebrow">MAKE IT FLOW</p><h2>Set the opening. Find the sequence.</h2><p className="muted">Nearest neighbors balances tempo, mood, and Camelot keys. The contrast pattern leaves room for the jumps you enjoy.</p>
            <label>Opening song<select value={opener} onChange={e => setOpener(e.target.value)} disabled={locked || !ready}><option value="">Choose a song</option>{data.tracks.map(t => <option value={t.id} key={t.id}>{t.name} — {t.artists}</option>)}</select></label>
            <div className="mix-options"><label>Camelot weight<input type="number" min="0" max="5" step="0.1" value={weight} disabled={locked} onChange={e => setWeight(Number(e.target.value))} /></label><label className="checkbox-control"><input type="checkbox" checked={contrast} disabled={locked} onChange={e => setContrast(e.target.checked)} /><span>Similar → similar → different<small>Favor a 3–4-position jump after two similar transitions.</small></span></label></div>
            <button className="studio-button primary" disabled={locked || !ready || !data.tracks.some(t => t.id === opener)} onClick={() => action("generate", () => request("/api/workspace/mix", "POST", { firstTrackId: opener, camelotWeight: weight, contrast }), "Profile mix generated and saved locally.")}>{pending === "generate" ? <Loader2 className="spin" size={16} /> : <Play size={16} />}Generate profile mix</button>
            {data.mix?.stale && <p role="alert" className="studio-alert error">Your references changed. Generate a new mix before publishing.</p>}
            <div className="publish-panel"><h3>Take it to Spotify.</h3><p className="muted">Review the saved order below, then publish to your connected account.</p><div className="button-row"><button className="studio-button secondary" disabled={!!pending || data.publishing} onClick={() => action("account", async () => setAccount(await request("/api/workspace/spotify/account")), "Spotify account checked.")}>Check Spotify account</button>{data.mix && <a className="studio-button secondary" href="/api/workspace/mix.csv"><Download size={15} /> CSV</a>}</div>{account && <><p className="account-label">Connected as <strong>{account.name}</strong></p><button className="studio-button spotify" disabled={locked || !data.mix || data.mix.stale} onClick={() => action("publish", () => request("/api/workspace/mix/publish", "POST", { accountId: account.id, revision: data.mix!.revision }), "Published to Spotify. All 50 tracks and their order were verified.")}>{pending === "publish" ? "Publishing…" : `Publish to ${account.name}`}</button></>}{data.mix?.published && <p className="saved-label"><Check size={14} /> This saved order is published.</p>}</div>
          </div></div>
          {data.mix && <><div className="section-heading tracklist-heading"><h2>Your profile mix</h2><span className="muted">{data.mix.tracks.length} songs · Mood = Energy + Dance + Valence</span></div><TrackTable tracks={tracks} /></>}
        </>}
        {tab === "Research" && <>
          <div className="section-heading"><div><p className="studio-eyebrow">UNDERSTAND YOUR REFERENCES</p><h2>Explore the stories behind the songs.</h2></div><span className={`research-badge ${data.research.configured ? 'connected' : ''}`}>{data.research.configured ? "API key detected" : "Not configured"}</span></div>
          <div className="research-panel"><div><h3>{data.research.analyses.length} of {data.tracks.length} songs researched</h3><p className="muted">Research is saved per song. Review completed findings, research an individual song, or work through everything that remains. Completed songs are automatically skipped.</p><p className="model-label">{data.research.model} · {data.research.reasoning} reasoning · OpenAI web search</p>{!data.research.configured && <p className="config-hint">Add <code>OPENAI_API_KEY</code> to your ignored <code>.env</code> file, then restart the local app. Your key stays on the server.</p>}</div><div className="research-controls"><label>Run budget (USD)<input type="number" min="4.4" max="100" step="0.1" value={budget} disabled={locked} onChange={e => setBudget(Number(e.target.value))} /></label><button className="studio-button primary" disabled={locked || !ready || !data.research.configured || !remainingResearch || budget < data.research.requestReservationUsd} onClick={() => action("research", () => request("/api/workspace/research", "POST", { budgetUsd: budget }), "Researching the remaining songs. Each completed analysis is saved automatically.")}><Search size={16} />{remainingResearch ? `Research remaining songs (${remainingResearch})` : "All songs researched"}</button>{data.research.active && <button className="studio-button secondary" disabled={!!pending} onClick={() => action("pause", () => request("/api/workspace/research/pause", "POST", {}), "Research will pause after the current song.")}>Pause after current song</button>}</div></div>
          <p className="research-note">Each song is researched independently without its profile label. Results persist between sessions. Each request allows at most {data.research.maxToolCalls} web-search tool calls and 6,000 output tokens. A conservative ${data.research.requestReservationUsd.toFixed(2)} is reserved before each request; the budget can pause a run, and completed songs stay saved.</p>
          {data.research.run && <div className="research-progress" role="status"><div className="section-heading"><strong>{data.research.run.status === "running" ? "Research in progress" : `Run ${data.research.run.status}`}</strong><span>{data.research.run.completed}/{data.research.run.requested} saved</span></div><progress value={data.research.run.completed} max={data.research.run.requested} />{data.research.run.currentTrack && <p>{data.research.run.currentTrack}</p>}<p className="muted">{data.research.run.inputTokens.toLocaleString()} input tokens · {data.research.run.outputTokens.toLocaleString()} output tokens · {data.research.run.searches} search calls · ${data.research.run.estimatedUsd.toFixed(3)} estimated{data.research.run.reservedUsd ? ` · $${data.research.run.reservedUsd.toFixed(2)} reserved` : ""}</p>{data.research.run.error && <p>{data.research.run.error}</p>}</div>}
          <div className="song-research-list" aria-label="Research status by song">
            {researchTracks.map(track => {
              const status = data.research.trackStatuses.find(item => item.trackId === track.id);
              const result = data.research.analyses.find((item: any) => item.trackId === track.id);
              const state = status?.status ?? "not_started";
              const labels = { not_started: "Not researched", queued: "Queued", researching: "Researching", completed: "Researched", failed: "Needs retry", interrupted: "Interrupted" };
              return <article className="song-research-item" key={track.id}>
                <div className="song-research-row"><div className="song-research-identity"><strong>{track.name}</strong><small>{track.artists}</small></div><span className="profile-tag" style={{ "--profile-color": track.color } as React.CSSProperties}>{track.profileName}</span><span className={`song-research-status ${state}`}>{state === "researching" && <Loader2 className="spin" size={12} />}{labels[state]}</span>
                  {result ? <div className="song-research-actions"><button className="studio-button secondary" aria-expanded={viewedResearchId === track.id} aria-controls={`findings-${track.id}`} onClick={() => setViewedResearchId(viewedResearchId === track.id ? null : track.id)}>{viewedResearchId === track.id ? "Close findings" : "View findings"}</button>{result.promptVersion !== data.research.promptVersion && <small>Updated prompt available</small>}</div> : <button className="studio-button secondary" disabled={locked || !ready || !data.research.configured || budget < data.research.requestReservationUsd} onClick={() => action(`research-${track.id}`, () => request("/api/workspace/research", "POST", { trackIds: [track.id], budgetUsd: budget }), `Research started for ${track.name}.`)}>{state === "failed" || state === "interrupted" ? "Retry research" : state === "researching" ? "Researching…" : state === "queued" ? "Queued" : "Research song"}</button>}
                </div>
                {status?.error && <p className="song-research-error">{status.error}</p>}
                {result && viewedResearchId === track.id && <div id={`findings-${track.id}`}><ResearchFindings analysis={result.analysis} /></div>}
              </article>;
            })}
          </div>
          <div className="profile-synthesis"><div className="section-heading"><div><p className="studio-eyebrow">THE BIGGER PICTURE</p><h2>Build your profile descriptions.</h2></div></div><p className="muted">Once a profile’s ten songs have independent research, synthesize the shared qualities, variation, and discovery directions.</p><div className="synthesis-grid">{data.profiles.map(p => { const completed = p.tracks.filter(t => data.research.analyses.some((a: any) => a.trackId === t.id)).length; const description = data.research.descriptions.find((d: any) => d.profileId === p.id); return <section key={p.id}><h3 style={{ color: p.color }}>{p.name}</h3><p className="muted">{completed}/10 songs researched</p>{description ? <details><summary>Read profile description</summary><p>{description.analysis.description}</p>{[["Shared qualities", description.analysis.sharedQualities], ["Internal variation", description.analysis.internalVariation], ["Discovery directions", description.analysis.discoveryDirections], ["Uncertainties", description.analysis.uncertainties]].map(([name, items]: any) => <div key={name}><h4>{name}</h4><ul>{items.map((item: string) => <li key={item}>{item}</li>)}</ul></div>)}</details> : <button className="studio-button secondary" disabled={locked || !data.research.configured || completed !== 10} onClick={() => action(`synthesize-${p.id}`, () => request(`/api/workspace/research/profiles/${p.id}`, "POST", { budgetUsd: budget }), `${p.name} profile description saved.`)}>Build description</button>}</section>; })}</div></div>

        </>}
        {tab === "Summary" && <>
          <div className="section-heading"><div><p className="studio-eyebrow">THE BIGGEST TAKEAWAY</p><h2>What the songs mean.</h2></div><span className="muted">{summaryCount}/{data.tracks.length} summaries saved</span></div>
          <p className="muted">Add a few lines from a researched song to generate its executive summary. Your lyrics are used for this request only; the summary stays saved.</p>
          <div className="song-research-list" aria-label="Summary status by song">
            {researchTracks.map(track => {
              const saved = data.executiveSummaries?.find(summary => summary.trackId === track.id);
              const researched = data.research.analyses.some((item: any) => item.trackId === track.id);
              const expanded = viewedSummaryId === track.id;
              return <article className="song-research-item" key={track.id}>
                <div className="song-research-row">
                  <div className="song-research-identity"><strong>{track.name}</strong><small>{track.artists}</small></div>
                  <span className="profile-tag" style={{ "--profile-color": track.color } as React.CSSProperties}>{track.profileName}</span>
                  <span className={`song-research-status ${saved ? "completed" : "not_started"}`}>{saved ? "Saved" : "Not summarized"}</span>
                  <button className="studio-button secondary" disabled={!researched} aria-expanded={expanded} aria-controls={`summary-${track.id}`} onClick={() => setViewedSummaryId(expanded ? null : track.id)}>{expanded ? "Close summary" : saved ? "View summary" : researched ? "Add excerpts" : "Research first"}</button>
                </div>
                {expanded && <div id={`summary-${track.id}`} className="analysis-content"><ExecutiveSummary trackId={track.id} title={track.name} saved={saved} disabled={locked || !data.research.configured} onSaved={() => query.refetch()} /></div>}
              </article>;
            })}
          </div>
        </>}
      </>}
      <footer className="studio-footer">WAX / LOCAL STUDIO<span>Reference music → profile mix → research</span></footer>
    </main>
  </div>;
}
function TrackTable({ tracks }: { tracks: Workspace["tracks"] }) {
  return <div className="studio-table-wrap"><table className="studio-table"><caption className="sr-only">Reference songs in the displayed order</caption><thead><tr><th>#</th><th>Song / artist</th><th>Year</th><th>BPM</th><th>Camelot</th><th>Mood</th><th>Profile</th></tr></thead><tbody>{tracks.map((track, i) => <tr key={track.id}><td>{String(i + 1).padStart(2, "0")}</td><td><a href={`https://open.spotify.com/track/${track.id}`} target="_blank" rel="noreferrer">{track.name}</a><small>{track.artists}</small></td><td>{track.row["Album Date"]?.trim().match(/^(\d{4})(?:-|$)/)?.[1] ?? "—"}</td><td>{track.bpm}</td><td>{track.camelot || "—"}</td><td>{track.mood}</td><td><span className="profile-tag" style={{ "--profile-color": track.color } as React.CSSProperties}>{track.profileName}</span></td></tr>)}</tbody></table></div>;
}

function ResearchFindings({ analysis }: { analysis: any }) {
  const sources = analysis.sources;
  const renderFinding = (finding: any, index: number) => <p key={index}><ResearchText text={finding.text} sourceUrls={finding.sourceUrls} sources={sources} /></p>;
  return <div className="analysis-content">
    <p className="research-summary"><ResearchText text={analysis.summary} sources={sources} /></p>
    {[["Lyrics & themes", analysis.lyricsAndThemes], ["Sound, rhythm & texture", analysis.musicalQualities]].map(([name, findings]: any) => <section key={name}>
      <h4>{name}</h4>
      {findings.length ? findings.slice(0, 3).map(renderFinding) : <p className="muted">No supported findings saved.</p>}
      {findings.length > 3 && <details className="research-more"><summary>More {name.toLowerCase()} ({findings.length - 3})</summary>{findings.slice(3).map(renderFinding)}</details>}
    </section>)}
    <details className="research-supporting"><summary>Background, interpretation & research gaps</summary>
      <section><h4>Documented facts</h4>{analysis.facts.length ? analysis.facts.map(renderFinding) : <p className="muted">No supported findings saved.</p>}</section>
      <h4>Interpretation</h4><p><ResearchText text={analysis.interpretation} sources={sources} /></p>
      <h4>Uncertainties</h4><ul>{analysis.uncertainties.map((text: string) => <li key={text}><ResearchText text={text} sources={sources} /></li>)}</ul>
      <h4>All sources</h4><ul>{sources.map((source: any) => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></li>)}</ul>
    </details>
  </div>;
}
