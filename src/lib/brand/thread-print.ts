/**
 * Production fingerprint: the brand's thread device drawn from real data.
 * Each day with approved pieces becomes one thread; busier days are thicker and dip deeper.
 * Days run right to left (the direction of Arabic writing) and every thread gathers at one stitch.
 */
export type ThreadPrintOptions = {
  width?: number;
  height?: number;
  /** "dark" draws light threads for dark surfaces; "light" draws indigo threads for paper. */
  tone?: "dark" | "light";
  title?: string;
};

const STITCH = "#E8553E";

export function threadPrint(days: number[], opts: ThreadPrintOptions = {}): string | null {
  const w = opts.width ?? 600;
  const h = opts.height ?? 200;
  const values = days.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
  const max = Math.max(0, ...values);
  if (max === 0) return null;

  const n = values.length;
  const end = { x: w * 0.06, y: h * 0.62 };
  const ink = opts.tone === "light" ? "28,35,102" : "255,255,255";
  const f = (x: number) => x.toFixed(1);
  const paths: string[] = [];
  values.forEach((v, i) => {
    if (v === 0) return;
    const t = n === 1 ? 0 : i / (n - 1); // 0 = first day, at the right edge
    const k = v / max; // linear, so a light day reads clearly lighter
    const sx = w * (1.02 - 0.78 * t);
    const sy = -h * 0.04;
    // Busy days hang low like heavy thread; light days stay close to the top.
    const dip = h * (0.2 + 0.78 * k);
    const c1 = { x: sx - w * 0.04, y: dip * 1.15 };
    const c2 = { x: end.x + w * (0.3 - 0.12 * t), y: end.y + (dip - end.y) * 0.25 };
    const width = 0.4 + 3.2 * k;
    const alpha = (0.3 + 0.6 * k).toFixed(2);
    paths.push(
      `<path d="M ${f(sx)} ${f(sy)} C ${f(c1.x)} ${f(c1.y)} ${f(c2.x)} ${f(c2.y)} ${f(end.x)} ${f(end.y)}" fill="none" ` +
        `stroke="rgba(${ink},${alpha})" stroke-width="${width.toFixed(2)}" stroke-linecap="round" pathLength="1"/>`,
    );
  });
  const dot = `<circle cx="${f(end.x - h * 0.06)}" cy="${f(end.y - h * 0.08)}" r="${f(Math.max(3, h * 0.03))}" fill="${STITCH}"/>`;
  const title = opts.title ? `<title>${opts.title.replace(/[<>&"]/g, "")}</title>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" role="img">${title}${paths.join("")}${dot}</svg>`;
}
