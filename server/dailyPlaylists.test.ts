import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildDailyPlaylists, sequenceTracksNearestNeighbors } from "./dailyPlaylists";
import { loadPreflight, readProfileTracks } from "./profileConfig";
function tracks(n: number) { return Array.from({length:n},(_,i) => ({ id:String(i), name:`Song ${i}`, artists:"Artist", album:"", bpm:60+i%140, energy:i%101, dance:(i*3)%101, valence:(i*7)%101 })); }
test("the optional harmonic pattern follows actual transitions and accepts A/B contrast jumps", () => {
  for (const contrastKey of ["12A", "12B", "1A", "1B"]) {
    const source = tracks(6).map((track, i) => ({ ...track, bpm: 100, energy: 50, dance: 50, valence: 50, camelot: ["8A", "8A", "9A", "9A", contrastKey, contrastKey][i] }));
    const ordered = sequenceTracksNearestNeighbors(source, "0", { harmonicPattern: "similar-similar-different" });
    assert.deepEqual(ordered.slice(0,5).map(t => t.id), ["0", "1", "2", "4", "5"]);
    assert.equal(new Set(ordered.map(t => t.id)).size, source.length);
    assert.deepEqual(sequenceTracksNearestNeighbors(source, "0").slice(0,4).map(t => t.id), ["0", "1", "2", "3"]);
    const expensiveContrast = source.map((t, i) => i < 4 ? t : { ...t, bpm: 240, energy: 100, dance: 100, valence: 100 });
    assert.deepEqual(sequenceTracksNearestNeighbors(expensiveContrast, "0", { harmonicPattern: "similar-similar-different" }).slice(0,4).map(t => t.id), ["0", "1", "2", "3"]);
    const missing = source.map(t => ({ ...t, camelot: null }));
    assert.deepEqual(sequenceTracksNearestNeighbors(missing, "0", { harmonicPattern: "similar-similar-different" }), sequenceTracksNearestNeighbors(missing, "0"));
    assert.deepEqual(sequenceTracksNearestNeighbors(source, "0", { harmonicPattern: "similar-similar-different", camelotWeight: 0 }), sequenceTracksNearestNeighbors(source, "0", { camelotWeight: 0 }));
  }
});
test("Camelot changes the next choice, can be disabled, and falls back for incomplete coverage", () => {
  const source = tracks(3).map((track, i) => ({ ...track, bpm: 100, energy: 50, dance: 50, valence: 50, camelot: ["8A", "2A", "9A"][i] }));
  assert.deepEqual(sequenceTracksNearestNeighbors(source, "0").map(t => t.id), ["0", "2", "1"]);
  const original = sequenceTracksNearestNeighbors(source, "0", { camelotWeight: 0 });
  assert.deepEqual(original.map(t => t.id), ["0", "1", "2"]);
  for (const key of [null, "invalid"]) {
    const incomplete = source.map(t => ({ ...t, camelot: t.id === "2" ? key : t.camelot }));
    assert.deepEqual(sequenceTracksNearestNeighbors(incomplete, "0").map(t => t.id), original.map(t => t.id));
  }
  for (const weight of [-1, NaN, Infinity]) {
    assert.throws(() => sequenceTracksNearestNeighbors(source, "0", { camelotWeight: weight }), /Camelot weight/);
  }
});
test("a combined pool keeps all 50 tracks, honors the opener, and follows weighted nearest neighbors", () => {
  const source = tracks(50).map((track, i) => ({ ...track, camelot: `${i % 12 + 1}${i % 2 ? 'A' : 'B'}` }));
  const snapshot = structuredClone(source);
  const ordered = sequenceTracksNearestNeighbors(source, "23");
  assert.equal(ordered[0].id, "23");
  assert.deepEqual(ordered.map(t => t.id).sort(), source.map(t => t.id).sort());
  assert.deepEqual(source, snapshot);
  const moods = source.map(t => t.energy + t.dance + t.valence);
  const sd = (values: number[]) => {
    const avg = values.reduce((a,b) => a+b, 0) / values.length;
    return Math.sqrt(values.reduce((s,v) => s+(v-avg)**2, 0) / values.length) || 1;
  };
  const bpmSd = sd(source.map(t => t.bpm)), moodSd = sd(moods);
  const distance = (a: typeof source[number], b: typeof source[number]) => Math.hypot(
    (a.bpm-b.bpm)/bpmSd,
    (a.energy+a.dance+a.valence-b.energy-b.dance-b.valence)/moodSd,
    0.5 * (Math.min(Math.abs(parseInt(a.camelot)-parseInt(b.camelot)), 12-Math.abs(parseInt(a.camelot)-parseInt(b.camelot))) + (a.camelot.slice(-1) === b.camelot.slice(-1) ? 0 : 1)),
  );
  for (let i=0; i<ordered.length-1; i++) {
    assert.ok(ordered.slice(i+1).every(t => distance(ordered[i], ordered[i+1]) <= distance(ordered[i], t)+1e-10));
  }
});
test("combined sequencing handles ties and rejects invalid inputs", () => {
  const source = tracks(3).map(t => ({ ...t, bpm: 100, energy: 50, dance: 50, valence: 50 }));
  assert.deepEqual(sequenceTracksNearestNeighbors(source, "2").map(t => t.id), ["2", "0", "1"]);
  assert.deepEqual(sequenceTracksNearestNeighbors([]), []);
  assert.throws(() => sequenceTracksNearestNeighbors(source, "unknown"), /opening song/);
  assert.throws(() => sequenceTracksNearestNeighbors([source[0], source[0]]), /unique/);
  assert.throws(() => sequenceTracksNearestNeighbors([{ ...source[0], bpm: NaN }]), /Missing audio features/);
});
test("every song appears exactly once with balanced sizes at boundaries and uneven totals", () => {
  for (const n of [70,193,245,700]) {
    const source = tracks(n);
    const result = buildDailyPlaylists(source);
    const sizes = result.playlists.map(p => p.trackCount);
    assert.equal(result.playlists.length,7);
    assert.equal(Math.max(...sizes)-Math.min(...sizes) <= 1,true);
    assert.deepEqual(result.playlists.flatMap(p => p.tracks.map(t => t.id)).sort(), source.map(t => t.id).sort());
    assert.deepEqual(buildDailyPlaylists(source),result);
  }
});
test("identical points still balance and first-song changes preserve membership", () => {
  const source = tracks(70).map(t => ({...t,bpm:100,energy:50,dance:50,valence:50}));
  const original = buildDailyPlaylists(source);
  const chosen = original.playlists[0].tracks.at(-1)!.id;
  const updated = buildDailyPlaylists(source,{firstTrackByPlaylist:{1:chosen}});
  assert.equal(updated.playlists[0].tracks[0].id,chosen);
  assert.deepEqual(updated.playlists[0].tracks.map(t=>t.id).sort(),original.playlists[0].tracks.map(t=>t.id).sort());
  assert.deepEqual(updated.playlists.slice(1),original.playlists.slice(1));
});
test("each step follows the nearest remaining song in normalized BPM/Mood space", () => {
  const source = tracks(193);
  const bpmMean=source.reduce((s,t)=>s+t.bpm,0)/source.length;
  const moods=source.map(t=>t.energy+t.dance+t.valence);
  const moodMean=moods.reduce((a,b)=>a+b,0)/source.length;
  const bpmStd=Math.sqrt(source.reduce((s,t)=>s+(t.bpm-bpmMean)**2,0)/source.length);
  const moodStd=Math.sqrt(moods.reduce((s,m)=>s+(m-moodMean)**2,0)/source.length);
  for(const p of buildDailyPlaylists(source).playlists) {
    const center={bpm:p.tracks.reduce((s,t)=>s+t.bpm,0)/p.trackCount,mood:p.tracks.reduce((s,t)=>s+t.mood,0)/p.trackCount};
    const dist=(a:{bpm:number;mood:number},b:{bpm:number;mood:number})=>Math.hypot((a.bpm-b.bpm)/bpmStd,(a.mood-b.mood)/moodStd);
    assert.ok(p.tracks.every(t=>dist(center,p.tracks[0])<=dist(center,t)+1e-10));
    for(let i=0;i<p.trackCount-1;i++) assert.ok(p.tracks.slice(i+1).every(t=>dist(p.tracks[i],p.tracks[i+1])<=dist(p.tracks[i],t)+1e-10));
  }
});
test("three temporary CSV collections generate all 700 songs", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "wax-collections-"));
  try {
    const dir = path.join(root, "users", "test");
    fs.mkdirSync(dir, { recursive: true });
    const profiles = [245, 245, 210].map((count, i) => {
      const masterCsvPath = `collection-${i}.csv`;
      const rows = tracks(count).map(t => `${t.name},${t.artists},${String(i * 1000 + Number(t.id)).padStart(22, "0")},${t.bpm},${t.energy},${t.dance},${t.valence}`);
      fs.writeFileSync(path.join(dir, masterCsvPath), "Song,Artist,Spotify Track Id,BPM,Energy,Dance,Valence\n" + rows.join("\n"));
      return { id: `collection-${i}`, name: `Collection ${i}`, masterCsvPath };
    });
    fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ username: "test", profiles }));
    const report = loadPreflight("test", root);
    assert.equal(report.valid, true);
    assert.deepEqual(report.profiles.map(p => buildDailyPlaylists(readProfileTracks(p.path)).playlists.map(d => d.trackCount)), [Array(7).fill(35), Array(7).fill(35), Array(7).fill(30)]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("weekday ranks follow mean BPM and saved opening songs follow their clusters", async () => {
  const { remapOpeningSongs } = await import("./dailyPlaylists");
  const result = buildDailyPlaylists(tracks(193));
  const ranked = [...result.playlists].sort((a,b)=>b.averageBpm-a.averageBpm);
  assert.deepEqual(result.playlists.map(p=>p.bpmRank).sort((a,b)=>a-b),[1,2,3,4,5,6,7]);
  assert.deepEqual(buildDailyPlaylists(tracks(193), { grouping: "kmeans" }).playlists.map(p=>p.bpmRank),[1,3,6,4,2,5,7]);
  for (const p of result.playlists) {
    assert.equal(p.averageBpm,p.tracks.reduce((sum,t)=>sum+t.bpm,0)/p.trackCount);
    assert.equal(p.averageBpm,ranked[p.bpmRank-1].averageBpm);
  }
  const saved = Object.fromEntries(result.playlists.map((p,i)=>[String(7-i),p.tracks.at(-1)!.id]));
  const migrated=remapOpeningSongs(result,saved);
  const rebuilt=buildDailyPlaylists(tracks(193),{firstTrackByPlaylist:migrated});
  for(const p of rebuilt.playlists) assert.equal(p.tracks[0].id,result.playlists[p.index-1].tracks.at(-1)!.id);
});
