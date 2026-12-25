const MODERN_ID = /^(\d{4}\.\d{4,5})(v\d+)?$/;
const LEGACY_ID = /^([a-z-]+(?:\.[A-Z]{2})?\/\d{7})(v\d+)?$/;
const URL_ID = /arxiv\.org\/(?:abs|pdf|html)\/([a-z-]+\/\d{7}(?:v\d+)?|\d{4}\.\d{4,5}(?:v\d+)?)/i;

/**
 * Extracts a safe arXiv ID from user input (ID or arxiv.org link).
 * Never returns a user-supplied URL; callers build the server URL from the ID.
 */
export function parseArxivId(raw: string): string | null {
  const trimmed = raw.trim().replace(/^arxiv:/i, "").replace(/\.pdf$/i, "");
  if (MODERN_ID.test(trimmed)) return trimmed;
  if (LEGACY_ID.test(trimmed)) return trimmed;
  const match = raw.match(URL_ID);
  if (match?.[1]) return match[1];
  return null;
}

export function buildArxivApiUrl(arxivId: string): string {
  const verified = parseArxivId(arxivId);
  if (!verified) {
    throw new Error("Invalid arXiv ID.");
  }
  return `https://export.arxiv.org/api/query?id_list=${encodeURIComponent(verified)}`;
}

export interface ArxivMetadata {
  arxivId: string;
  title: string;
  abstract: string;
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function pickTag(xml: string, tag: string): string {
  const match = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"));
  if (!match?.[1]) return "";
  return decodeXmlEntities(match[1]).replace(/\s+/g, " ").trim();
}

export function parseArxivAtomXml(xml: string, requestedId: string): ArxivMetadata | null {
  const entryMatch = xml.match(/<entry>([\s\S]*?)<\/entry>/i);
  if (!entryMatch?.[1]) return null;
  const entry = entryMatch[1];
  const title = pickTag(entry, "title");
  const abstract = pickTag(entry, "summary");
  if (!title || !abstract) return null;
  return { arxivId: requestedId, title, abstract };
}
