import { splitLinks } from "@/lib/linkify";

/** A note's text with line breaks kept and web addresses as links. Never renders HTML. */
export function NoteText({ text }: { text: string }) {
  return (
    <p className="text-[15px] break-words whitespace-pre-wrap">
      {splitLinks(text).map((piece, i) =>
        piece.kind === "link" ? (
          <a
            key={i}
            href={piece.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-brand-text underline underline-offset-2"
          >
            {piece.text}
          </a>
        ) : (
          <span key={i}>{piece.text}</span>
        ),
      )}
    </p>
  );
}
