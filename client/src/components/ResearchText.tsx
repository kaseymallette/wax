import { Fragment } from "react";

// Compare citation URLs without the tracking parameters added by web search.
function citationKey(href: string) {
  const url = new URL(href);
  for (const key of Array.from(url.searchParams.keys())) {
    if (key.startsWith("utm_")) url.searchParams.delete(key);
  }
  url.hostname = url.hostname.replace(/^www\./, "");
  return url.toString();
}

export function ResearchText({ text, sourceUrls = [], sources = [] }: { text: string; sourceUrls?: string[]; sources?: { title: string; url: string }[] }) {
  function sourceLabel(href: string) {
    const source = sources.find(source => citationKey(source.url) === citationKey(href));
    const publisher = source?.title.split(/ [—–] /)[0];
    return publisher && publisher.length <= 32 ? publisher : new URL(href).hostname.replace(/^www\./, "");
  }
  const citations = Array.from(text.matchAll(/\[([^\]\n]+)\]\((https?:\/\/[^\s<>]*?(?:\([^\s<>]*?\)[^\s<>]*?)?)\)/g))
    .filter(match => {
      try { new URL(match[2]); return true; }
      catch { return false; }
    });
  const inlineSources = new Set(citations.map(match => citationKey(match[2])));
  const additionalSources = Array.from(new Set(sourceUrls)).filter(url => !inlineSources.has(citationKey(url)));
  let offset = 0;
  return <>{citations.map(match => {
    const before = text.slice(offset, match.index);
    offset = match.index! + match[0].length;
    return <Fragment key={match.index}>{before}<a className="research-source-pill" href={match[2]} target="_blank" rel="noreferrer">{sourceLabel(match[2])}</a></Fragment>;
  })}{text.slice(offset)}{additionalSources.map(url => <Fragment key={url}>{" "}<a className="research-source-pill" href={url} target="_blank" rel="noreferrer">{sourceLabel(url)}</a></Fragment>)}</>;
}
