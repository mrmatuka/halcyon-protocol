const ICONS: Record<string, string> = {
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  people:
    'M8 11a3 3 0 100-6 3 3 0 000 6zM2 20c0-3 3-5 6-5s6 2 6 5M16 11a2.5 2.5 0 100-5M17 15c2.5 0 5 1.6 5 4.5',
  wait: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',
  journal: 'M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11M9 8h6',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
};

/** A jelenet alatti dokk egy gombja: ikon és rövid felirat, legalább 48 px magas. */
export function ToolButton({
  icon,
  label,
  onClick,
  pressed,
  badge,
}: {
  icon: keyof typeof ICONS;
  label: string;
  onClick: () => void;
  pressed?: boolean;
  badge?: boolean;
}) {
  return (
    <button type="button" className="scene-tool" aria-pressed={pressed} onClick={onClick}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path
          d={ICONS[icon]}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>{label}</span>
      {badge && <span className="scene-tool__badge" aria-hidden="true" />}
    </button>
  );
}
