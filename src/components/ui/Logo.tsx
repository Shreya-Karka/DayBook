/**
 * Daybook's mark: a D-shaped day holding one block of claimed time, with a
 * clock badge for scheduling. Colours are fixed so the mark looks the same in
 * light and dark themes and matches the app icons in src/app.
 */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7.25" fill="#c9dcb5" />
      <path d="M8 7H15.25A9 9 0 0 1 15.25 25H8Z" fill="#00463c" />
      <rect x="11" y="14" width="8.75" height="4" rx="1.25" fill="#b6e04a" />
      <circle cx="23.75" cy="8.63" r="3.63" fill="#ff6b4a" stroke="#c9dcb5" strokeWidth="1.13" />
      <path
        d="M23.75 8.63V6.63M23.75 8.63L25.19 9.56"
        stroke="#f6f3ea"
        strokeWidth="0.81"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <Logo />
      <span className="font-display text-[19px] font-bold tracking-tight">Daybook</span>
    </span>
  );
}
