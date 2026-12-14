/**
 * Splits plain text into text and link pieces, so notes can show web
 * addresses as links without ever rendering the note as HTML. Only http and
 * https addresses become links; a trailing full stop, comma or bracket that
 * ends a sentence is left out of the link.
 */
export type TextPiece =
  | { kind: "text"; text: string }
  | { kind: "link"; text: string; href: string };

const URL_RE = /\bhttps?:\/\/[^\s<>"']+/gi;
const TRAILING = /[.,;:!?)\]}'"]+$/;

export function splitLinks(input: string): TextPiece[] {
  const pieces: TextPiece[] = [];
  let last = 0;
  for (const match of input.matchAll(URL_RE)) {
    const start = match.index ?? 0;
    let url = match[0];
    const trail = url.match(TRAILING)?.[0] ?? "";
    // Keep a closing bracket that belongs to the address, e.g. Wikipedia links.
    if (trail.startsWith(")") && url.includes("("))
      url = url.slice(0, url.length - trail.length + 1);
    else url = url.slice(0, url.length - trail.length);
    if (start > last) pieces.push({ kind: "text", text: input.slice(last, start) });
    pieces.push({ kind: "link", text: url, href: url });
    last = start + url.length;
  }
  if (last < input.length) pieces.push({ kind: "text", text: input.slice(last) });
  return pieces;
}
