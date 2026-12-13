/** Clean search terms without losing the recording identity used for validation. */
export function buildSongSearchPlan(title: string, artists: string) {
  const featured: string[] = [];
  const cleanTitle = title.replace(/\s*[([](?:with|feat(?:uring)?\.?|ft\.?)\s+([^\])]+)[)\]]/gi, (_match, artist: string) => {
    featured.push(artist.trim());
    return "";
  }).trim();
  const names = [...artists.split(","), ...featured].map(name => name.trim()).filter(Boolean);
  const distinct = names.filter((name, i) => names.findIndex(other => other.toLowerCase() === name.toLowerCase()) === i);
  const quote = (value: string) => `"${value.replace(/"/g, "")}"`;
  const entity = [quote(cleanTitle), ...distinct.map(quote)].join(" ");
  const original = [quote(cleanTitle), quote(distinct[0] || artists)].join(" ");
  return [
    { purpose: "Songwriting and interview context", query: `${entity} songwriting meaning interview` },
    { purpose: "Recording-specific sound and arrangement", query: `${entity} review production arrangement sound` },
    { purpose: "Targeted gap or broader original-song context if results are thin", query: `${original} review interview production` },
  ];
}
