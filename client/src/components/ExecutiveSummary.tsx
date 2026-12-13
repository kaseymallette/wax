import { useState } from "react";
import type { ExecutiveSummary as SavedSummary } from "../../../server/executiveSummaries";

export function ExecutiveSummary({ trackId, title, saved, disabled, onSaved }: {
  trackId: string; title: string; saved?: SavedSummary; disabled: boolean; onSaved: () => Promise<unknown>;
}) {
  const [lyrics, setLyrics] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function generate(event: React.FormEvent) {
    event.preventDefault();
    if (!lyrics.trim() || pending || disabled) return;
    const body = JSON.stringify({ lyrics });
    setLyrics(""); setPending(true); setError("");
    try {
      const response = await fetch(`/api/workspace/research/tracks/${encodeURIComponent(trackId)}/summary`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body,
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Could not generate the executive summary.");
      }
      await onSaved();
    } catch (error) { setError((error as Error).message); }
    finally { setPending(false); }
  }
  return <section className="executive-summary">
    <h4>Executive summary</h4>
    {saved ? <p>{saved.interpretation}</p> : <p className="muted">Turn selected lyrics and this song’s research into a short takeaway.</p>}
    <details open={saved ? undefined : true}>
      <summary>{saved ? "Generate a new summary" : "Add lyrics to generate"}</summary>
      <form onSubmit={generate}>
        <label htmlFor={`summary-lyrics-${trackId}`}>Selected lyrics from {title}</label>
        <textarea id={`summary-lyrics-${trackId}`} value={lyrics} onChange={event => setLyrics(event.target.value)}
          rows={4} maxLength={200} disabled={pending || disabled} autoComplete="off" spellCheck={false}
          placeholder="Use short excerpts, not full verses or choruses. Separate excerpts with commas." aria-describedby={`summary-excerpts-note-${trackId} summary-note-${trackId}`} />
        <p id={`summary-excerpts-note-${trackId}`} className="muted">Use short excerpts, not full verses or choruses. Separate excerpts with commas. {lyrics.length}/200 characters.</p>
        <p id={`summary-note-${trackId}`} className="muted">Lyrics are sent to OpenAI for this request and cleared from this form. Only the summary is saved. Each generation has a $0.25 ceiling.</p>
        <button className="studio-button secondary" disabled={pending || disabled || !lyrics.trim()}>{pending ? "Generating…" : "Generate executive summary"}</button>
        {pending && <p role="status" className="muted">Writing 2–3 sentences…</p>}
        {error && <p role="alert" className="song-research-error">{error}</p>}
      </form>
    </details>
  </section>;
}
