export const MAX_SPEECH_CHARS = 800;
export const MAX_VOICE_BYTES = 2 * 1024 * 1024;
export const RECORD_SECONDS = 27;

// Keep list numbers, labels and cell contents for speech and translation.
export function answerText(markdown: string) {
  const lines = markdown
    .replace(/^ *(?:```|~~~).*$/gm, "")
    .replace(/!?\[([^\]\n]*)\]\([^)\n]*\)/g, "$1")
    .replace(/^ *(?:#{1,6}|>|[-*+]) +/gm, "")
    .replace(/\*\*|__|`/g, "")
    .replace(/\*(\S(?:[^*\n]*\S)?)\*/g, "$1")
    .split("\n");
  const separator = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)+\|?\s*$/;
  let table = false;
  return lines.flatMap((line, index) => {
    if (table && separator.test(line)) return [];
    table = line.includes("|") && (table || separator.test(lines[index + 1] ?? ""));
    return table ? line.replace(/^\s*\||\|\s*$/g, "").trim().replace(/\s*\|\s*/g, ", ") : line;
  }).join("\n").trim();
}

export function speechParts(text: string): string[] {
  const parts: string[] = [];
  let rest = text.trim();
  while (rest.length > MAX_SPEECH_CHARS) {
    const window = rest.slice(0, MAX_SPEECH_CHARS);
    const breaks = [...window.matchAll(/[.!?।](?=\s)|\n/gu)];
    const stop = breaks.at(-1)?.index ?? -1;
    let cut = stop >= 300 ? stop + 1 : window.lastIndexOf(" ");
    if (cut < 200) cut = MAX_SPEECH_CHARS;
    if (/[\uD800-\uDBFF]/.test(rest[cut - 1])) cut--;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trimStart();
  }
  if (rest) parts.push(rest);
  return parts;
}

export function recordingType(bytes: Uint8Array, declared: string) {
  const mime = declared.split(";")[0].trim().toLowerCase();
  if (bytes.length < 12 || bytes.length > MAX_VOICE_BYTES) return null;
  const tag = (start: number) => String.fromCharCode(...bytes.slice(start, start + 4));
  if (mime === "audio/webm" && tag(0) === "\x1a\x45\xdf\xa3") return "webm";
  if (mime === "audio/mp4" && tag(4) === "ftyp") return "mp4";
  if (mime === "audio/ogg" && tag(0) === "OggS") return "ogg";
  if (mime === "audio/wav" && tag(0) === "RIFF" && tag(8) === "WAVE") return "wav";
  return null;
}
