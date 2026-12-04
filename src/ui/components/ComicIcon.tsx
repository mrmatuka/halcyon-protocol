import type { ReactNode } from 'react';

const drawings = {
  home: (
    <>
      <path d="m3 10 9-7 9 7v11h-6v-7H9v7H3z" />
    </>
  ),
  book: (
    <>
      <path d="M12 6C9 3 5 3 2 4v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 2Z" />
      <path d="M12 6v15M5 8c2 0 3 0 4 1m6 0c1-1 2-1 4-1" />
    </>
  ),
  journal: (
    <>
      <rect x="5" y="3" width="15" height="18" rx="2" />
      <path d="M3 7h4m-4 5h4m-4 5h4m4-10h5m-5 5h5" />
    </>
  ),
  map: (
    <>
      <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15" />
    </>
  ),
  settings: (
    <>
      <path d="M10 3h4l1 3 3 .5 3 3-1.5 2.5L21 15l-3 3-3 .5-1 2.5h-4l-1-2.5-3-.5-3-3 1.5-3L3 9.5l3-3L9 6z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  filter: (
    <>
      <path d="M4 6h16M6 12h12m-9 6h6" />
      <circle cx="8" cy="6" r="1.5" fill="currentColor" />
      <circle cx="15" cy="12" r="1.5" fill="currentColor" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1.1-1.5 2.5m0 2.5v.1" />
    </>
  ),
  search: (
    <>
      <circle cx="10" cy="10" r="6" />
      <path d="m15 15 5 5" />
    </>
  ),
  download: <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />,
  play: <path d="m7 4 14 8-14 8z" fill="currentColor" />,
  back: <path d="m14 5-7 7 7 7" />,
  next: <path d="m9 5 7 7-7 7" />,
  turn: <path d="M9 18v-5a5 5 0 0 1 10 0v5M5 14l4 5 4-5" />,
  people: (
    <>
      <circle cx="12" cy="7" r="4" />
      <path d="M4 21v-3a8 8 0 0 1 16 0v3z" />
    </>
  ),
  bag: (
    <>
      <rect x="4" y="8" width="16" height="13" rx="2" />
      <path d="M8 8V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v3m-12 5h16m-9 0v3h2v-3" />
    </>
  ),
  save: (
    <>
      <path d="M5 3h11l4 4v14H5z" />
      <path d="M8 3v6h8V3M8 21v-7h8v7" />
    </>
  ),
  check: <path d="m4 12 5 5L20 6" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  star: <path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" />,
  steps: (
    <>
      <path d="M2 21h20M4 17h16M7 13h10m-8-4h6M11 5h2" />
      <path d="m2 21 9-16m11 16L13 5" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export function ComicIcon({ name }: { name: keyof typeof drawings }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="comic-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {drawings[name]}
    </svg>
  );
}
