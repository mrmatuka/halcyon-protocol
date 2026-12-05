import { useEffect, useRef, type ReactNode } from 'react';

export interface GameMenuItem {
  label: string;
  onClick: () => void;
  /** Akadálymentes név, ha eltér a felirattól. */
  ariaLabel?: string;
}

/**
 * Egységes játéksáv minden könyvtípushoz (álló telefonon alul, a hüvelykujj alatt, máshol felül): ‹ Vissza (egy szinttel feljebb), a könyv címe, Menü.
 * A Menü lenyíló panel; egy menüpont után, vagy a menün kívüli koppintásra becsukódik.
 */
export function GameToolbar({
  title,
  backLabel,
  onBack,
  menuLabel,
  menu,
  menuExtra,
  children,
}: {
  title: ReactNode;
  backLabel: string;
  onBack: () => void;
  menuLabel: string;
  menu?: GameMenuItem[];
  /** A menü alján megjelenő további tartalom (pl. haladás). */
  menuExtra?: ReactNode;
  /** A cím és a Menü közötti kiegészítő vezérlők (pl. betűméret). */
  children?: ReactNode;
}) {
  const menuRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      const el = menuRef.current;
      if (el?.open && !el.contains(event.target as Node)) el.open = false;
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  return (
    <div className="game-toolbar">
      <button
        type="button"
        className="game-toolbar__icon"
        aria-label={backLabel}
        title={backLabel}
        data-android-back
        onClick={onBack}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" />
        </svg>
      </button>
      <p className="game-toolbar__title">{title}</p>
      {children}
      {menu && menu.length > 0 && (
        <details className="game-menu" ref={menuRef}>
          <summary className="game-toolbar__menu">{menuLabel}</summary>
          {/* Telefonon a nyitott menü mögötti elsötétítés; koppintásra bezárja a menüt. */}
          <div
            className="game-menu__scrim"
            aria-hidden="true"
            onClick={() => {
              if (menuRef.current) menuRef.current.open = false;
            }}
          />
          <div className="game-menu__panel">
            {menu.map((item) => (
              <button
                key={item.label}
                type="button"
                className="btn btn--secondary"
                aria-label={item.ariaLabel}
                onClick={() => {
                  if (menuRef.current) menuRef.current.open = false;
                  item.onClick();
                }}
              >
                {item.label}
              </button>
            ))}
            {menuExtra}
          </div>
        </details>
      )}
    </div>
  );
}
