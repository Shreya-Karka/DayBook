/** Daybook's mark: a day column with one block of time claimed. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="2" y="2" width="28" height="28" rx="8" fill="var(--brand)" />
      <rect x="9" y="8" width="14" height="3" rx="1.5" fill="var(--brand-ink)" opacity="0.45" />
      <rect x="9" y="13.5" width="14" height="7" rx="2.5" fill="var(--accent)" />
      <rect x="9" y="23" width="9" height="3" rx="1.5" fill="var(--brand-ink)" opacity="0.45" />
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
