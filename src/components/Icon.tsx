/**
 * Sahab icon set: 24 grid, 1.75 stroke, round caps and joins, drawn like thread.
 * Filled dots are the stitch; they use currentColor so icons stay one colour.
 */
const P = {
  menu: <><path d="M4 7h16M8 12h12M12 17h8" /></>,
  bell: <><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15Z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></>,
  home: <><path d="M4 11 12 4l8 7" /><path d="M6 9.5V20h12V9.5" /><path d="M10 20v-5h4v5" /></>,
  needle: <><path d="M20 4 9 15" /><path d="M17.6 6.4l1.2-1.2" strokeWidth={3} /><path d="M9 15c-2.5 2.5-5.5 3.5-5.5 1.5S7 13 9.5 13.5" /><circle cx="4.5" cy="19.5" r="1.1" fill="currentColor" stroke="none" /></>,
  list: <><path d="M10 7h10M10 12h10M10 17h10" /><circle cx="5.5" cy="7" r="1.1" fill="currentColor" stroke="none" /><circle cx="5.5" cy="12" r="1.1" fill="currentColor" stroke="none" /><circle cx="5.5" cy="17" r="1.1" fill="currentColor" stroke="none" /></>,
  statement: <><path d="M7 3h7l4 4v14H7Z" /><path d="M14 3v4h4" /><path d="M10 12h5M10 16h5" /></>,
  wallet: <><rect x="3" y="6.5" width="18" height="11" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6.5 9.5v5M17.5 9.5v5" /></>,
  megaphone: <><path d="M4 10v4h3l8 4V6L7 10Z" /><path d="M18 9.5a3.5 3.5 0 0 1 0 5" /><path d="M7 14l1 5h2.5l-1-4.5" /></>,
  review: <><path d="M9 4h6v3H9Z" /><path d="M7 5.5H5.5v15h13v-15H17" /><path d="M9 13.5l2 2 4-4" /></>,
  tailors: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><path d="M16 5a3 3 0 0 1 0 6" /><path d="M18 14.2c1.8.9 3 3 3 5.8" /></>,
  scissors: <><circle cx="6" cy="7" r="2.5" /><circle cx="6" cy="17" r="2.5" /><path d="M8.2 8.3 20 17M8.2 15.7 20 7" /></>,
  tag: <><path d="M3.5 12V4h8l9 9-8 8Z" /><circle cx="8" cy="8.5" r="1.3" fill="currentColor" stroke="none" /></>,
  gauge: <><path d="M4 17a8 8 0 1 1 16 0" /><path d="M12 17l4-5" /><circle cx="12" cy="17" r="1.3" fill="currentColor" stroke="none" /></>,
  chart: <><path d="M4 20h16" /><path d="M7 16v-4M12 16V7M17 16V9" /></>,
  shield: <><path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6Z" /><path d="M9 12l2 2 4-4" /></>,
  sliders: <><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></>,
  clock: <><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>,
  user: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7" /></>,
  logout: <><path d="M14 4h5v16h-5" /><path d="M9 8l-4 4 4 4" /><path d="M5 12h10" /></>,
  warning: <><path d="M12 4 21 20H3Z" /><path d="M12 10v4" /><circle cx="12" cy="17" r="1.1" fill="currentColor" stroke="none" /></>,
} as const;

export type IconName = keyof typeof P;
export const ICON_NAMES = Object.keys(P) as IconName[];

export function Icon({ name, size = 22, className = "", label }: { name: IconName; size?: number; className?: string; label?: string }) {
  return (
    <svg
      viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}
    >
      {P[name]}
    </svg>
  );
}
