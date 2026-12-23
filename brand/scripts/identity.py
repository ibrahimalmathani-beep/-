"""Sahab identity v2: «س» spun from threads.

Three needles are the teeth of the letter س; each unspools two threads that
form the bowl of the letter and gather into one point, the stitch (the single
coral dot of the identity). Everything is generated from geometry; letters are
converted to outlines (Gamila Arabic for Arabic, Outfit for Latin).

    python3 brand/scripts/identity.py      # writes brand/logo/*.svg
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from text2path import text_path  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
REPO = os.path.abspath(os.path.join(ROOT, ".."))
GAMILA = os.path.join(REPO, "assets", "fonts", "GamilaArabic-{}.ttf")
OUTFIT = os.path.join(REPO, "assets", "fonts", "outfit", "Outfit-{}.ttf")
OUT = os.path.join(ROOT, "logo")

# Palette (see brand/README.md)
NIGHT = "#070B24"   # ليل
INDIGO = "#1C2366"  # نيلي
SKY = "#3D6BFF"     # سماوي
CLOUD = "#8FA8F2"   # غيمي
MIST = "#E3EAFB"    # ضباب
STITCH = "#E8553E"  # مرجان الغرزة
WHITE = "#FFFFFF"

# ---------------------------------------------------------------- geometry
BASE = 300.0
NEEDLE_W = 38.0           # wider needles carry more of the mark's weight in its upper half
NEEDLES = [(470.0, 182.0), (402.0, 154.0), (334.0, 126.0)]  # (x, height), right to left: rising production
TIP = (44.0, 262.0)        # where all threads meet
DOT = (30.0, 224.0, 13.0)  # the stitch: cx, cy, r
D_OUTER, D_INNER = 158.0, 58.0
# stroke and scale per size: the full mark, and the simplified one for 24px and below
SW, SW_SMALL = 11.0, 17.0
NEEDLE_SMALL, DOT_SMALL = 1.35, 1.55
THREAD_OFFSET = 10.0
RUN, RUN_SMALL = (28.0, 11.0), (44.0, 20.0)   # running stitch: visible length, hidden length
GATHER = 140.0                                # within this distance of the meeting point the threads are pulled tight
H_SCALE, H_RAISE = 0.96, 0.035   # horizontal lockup: mark size and lift, as a share of the name height
V_SHIFT = 0.04                   # vertical lockup: optical shift of the mark to the left, share of width
K, K2, LIFT = 150.0, 40.0, 0.9


def needle_path(cx, h, w=NEEDLE_W, eye=True):
    top = BASE - h
    p = (f"M {cx:.2f} {top:.2f} C {cx + w * .16:.2f} {top + h * .22:.2f} {cx + w / 2:.2f} {BASE - h * .38:.2f} {cx + w / 2:.2f} {BASE - w / 2:.2f} "
         f"A {w / 2:.2f} {w / 2:.2f} 0 0 1 {cx - w / 2:.2f} {BASE - w / 2:.2f} "
         f"C {cx - w / 2:.2f} {BASE - h * .38:.2f} {cx - w * .16:.2f} {top + h * .22:.2f} {cx:.2f} {top:.2f} Z")
    if eye:  # rounded slot, cut out with evenodd
        ew, eh = w * .22, h * .15
        x0, y0, r = cx - ew / 2, top + h * .2, ew / 2
        p += (f" M {x0:.2f} {y0 + r:.2f} A {r:.2f} {r:.2f} 0 0 1 {x0 + ew:.2f} {y0 + r:.2f} L {x0 + ew:.2f} {y0 + eh - r:.2f} "
              f"A {r:.2f} {r:.2f} 0 0 1 {x0:.2f} {y0 + eh - r:.2f} Z")
    return p


def thread_curves(per_needle):
    offs = [-THREAD_OFFSET, THREAD_OFFSET] if per_needle == 2 else [0.0]
    starts = sorted([x + o for x, _ in NEEDLES for o in offs], reverse=True)
    n = len(starts)
    curves = []
    for i, sx in enumerate(starts):
        t = i / (n - 1)
        depth = D_OUTER - t * (D_OUTER - D_INNER)
        p0 = (sx, BASE - NEEDLE_W * .3)
        p1 = (sx - K * (.55 + .45 * (1 - t)), BASE + depth)
        p2 = (TIP[0] + K2, BASE + depth * LIFT)
        curves.append((p0, p1, p2, TIP))
    return curves


def bez(c, t):
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = c
    u = 1 - t
    return (u ** 3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3,
            u ** 3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3)


def split(c, t):
    """de Casteljau: the cubic c cut at t into two cubics."""
    p0, p1, p2, p3 = c
    lerp = lambda p, q: (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
    a, b, e = lerp(p0, p1), lerp(p1, p2), lerp(p2, p3)
    f, g = lerp(a, b), lerp(b, e)
    m = lerp(f, g)
    return (p0, a, f, m), (m, g, e, p3)


def curve_length(c, n=200):
    pts = [bez(c, k / n) for k in range(n + 1)]
    return sum(math.dist(pts[k], pts[k + 1]) for k in range(n))


def symbol_bbox(small=False):
    sw = SW_SMALL if small else SW
    xs, ys = [], []
    for c in thread_curves(1 if small else 2):
        for k in range(101):
            x, y = bez(c, k / 100)
            xs += [x - sw / 2, x + sw / 2]
            ys += [y - sw / 2, y + sw / 2]
    w = NEEDLE_W * (NEEDLE_SMALL if small else 1)
    for x, h in NEEDLES:
        xs += [x - w / 2, x + w / 2]
        ys += [BASE - h, BASE]
    cx, cy, r = DOT
    r = r * (DOT_SMALL if small else 1)
    xs += [cx - r, cx + r]
    ys += [cy - r, cy + r]
    return min(xs), min(ys), max(xs), max(ys)


def symbol(uid, style, small=False):
    """style: 'color' (on light), 'reverse' (on dark), 'mono' (one ink), 'mono-white'."""
    x0, y0, x1, y1 = symbol_bbox(small)
    defs, out = "", []
    if style == "color":
        defs = (f'<linearGradient id="{uid}n" x1="0" y1="{y0:.1f}" x2="0" y2="{BASE:.1f}" gradientUnits="userSpaceOnUse">'
                f'<stop offset="0" stop-color="{SKY}"/><stop offset="1" stop-color="{INDIGO}"/></linearGradient>'
                f'<linearGradient id="{uid}t" x1="{x1:.1f}" y1="0" x2="{x0:.1f}" y2="0" gradientUnits="userSpaceOnUse">'
                f'<stop offset="0" stop-color="{INDIGO}"/><stop offset="1" stop-color="{SKY}"/></linearGradient>')
        nf, ts, dot = f"url(#{uid}n)", f"url(#{uid}t)", STITCH
    elif style == "reverse":
        defs = (f'<linearGradient id="{uid}n" x1="0" y1="{y0:.1f}" x2="0" y2="{BASE:.1f}" gradientUnits="userSpaceOnUse">'
                f'<stop offset="0" stop-color="{WHITE}"/><stop offset="1" stop-color="{CLOUD}"/></linearGradient>'
                f'<linearGradient id="{uid}t" x1="{x1:.1f}" y1="0" x2="{x0:.1f}" y2="0" gradientUnits="userSpaceOnUse">'
                f'<stop offset="0" stop-color="{CLOUD}"/><stop offset="1" stop-color="{WHITE}"/></linearGradient>')
        nf, ts, dot = f"url(#{uid}n)", f"url(#{uid}t)", STITCH
    else:
        ink = INDIGO if style == "mono" else WHITE
        nf = ts = dot = ink
    sw = SW_SMALL if small else SW
    # Running stitch: each thread shows above the cloth, dips under, shows again. Every stitch has the same
    # length, and every thread ends on a whole stitch at the meeting point. A solid copy of the threads is
    # the mask that the drawing animation runs on.
    dash, gap = RUN_SMALL if small else RUN
    vis, msk = [], []
    for c in thread_curves(1 if small else 2):
        r = GATHER * (1.25 if small else 1)
        at = lambda R: next(k / 600 for k in range(600, 0, -1) if math.dist(bez(c, k / 600), TIP) >= R)
        t_gather, t_last = at(r), at(r + gap * 2)   # a clear stretch between the last stitch and the gathered threads
        a_, b_ = split(c, t_gather)
        a_ = split(c, t_last)[0]
        # the small version keeps solid threads: below 32px the stitches turn into noise
        for part, dashed in (((c, False),) if small else ((a_, True), (b_, False))):
            (a, b), (c1x, c1y), (c2x, c2y), (ex, ey) = part
            d = f"M {a:.2f} {b:.2f} C {c1x:.2f} {c1y:.2f} {c2x:.2f} {c2y:.2f} {ex:.2f} {ey:.2f}"
            attrs = f'fill="none" stroke="{ts}" stroke-width="{sw}" stroke-linecap="round"'
            if dashed:
                L = curve_length(part)
                off = (dash - L) % (dash + gap)  # the last stitch ends a clear stretch before the gathered threads
                attrs += f' stroke-dasharray="{dash - sw:.2f} {gap + sw:.2f}" stroke-dashoffset="{off - sw / 2:.2f}"'
            vis.append(f'<path d="{d}" {attrs}/>')
        (a, b), (c1x, c1y), (c2x, c2y), (ex, ey) = c
        msk.append(f'<path d="M {a:.2f} {b:.2f} C {c1x:.2f} {c1y:.2f} {c2x:.2f} {c2y:.2f} {ex:.2f} {ey:.2f}" fill="none" '
                   f'stroke="#fff" stroke-width="{sw + 4}" stroke-linecap="round" pathLength="1" class="t"/>')
    defs += (f'<mask id="{uid}m" maskUnits="userSpaceOnUse" x="{x0 - 50:.0f}" y="{y0 - 50:.0f}" width="{x1 - x0 + 100:.0f}" '
             f'height="{y1 - y0 + 100:.0f}">{"".join(msk)}</mask>')
    out.append(f'<g mask="url(#{uid}m)">{"".join(vis)}</g>')
    for i, (x, h) in enumerate(NEEDLES):
        out.append(f'<path d="{needle_path(x, h, NEEDLE_W * (NEEDLE_SMALL if small else 1), eye=not small)}" fill="{nf}" fill-rule="evenodd" class="n n{i + 1}"/>')
    cx, cy, r = DOT
    out.append(f'<circle cx="{cx}" cy="{cy}" r="{r * (DOT_SMALL if small else 1):.2f}" fill="{dot}" class="s"/>')
    return defs, "".join(out), (x0, y0, x1, y1)


# ---------------------------------------------------------------- type
def word(text, font, size, tracking=0.0):
    """Outline path at origin (baseline y=0) + advance width. Tracking only for Latin."""
    if not tracking:
        return text_path(font, text, size)
    d, total = "", 0.0
    for i, ch in enumerate(text):
        dd, w = text_path(font, ch, size, total, 0)
        d += dd
        total += w + (tracking * size if i < len(text) - 1 else 0)
    return d, total


AR_SIZE = 200.0
LAT_SIZE = 74.0


def name_block(ink, latin_ink, tagline=None):
    """«سحاب» over «SAHAB», same width. Returns (svg, width, height). Origin top-left."""
    ad, aw = word("سحاب", GAMILA.format("Bold"), AR_SIZE)
    # pick tracking so SAHAB matches the Arabic width
    _, plain = word("SAHAB", OUTFIT.format("Medium"), LAT_SIZE)
    tr = (aw - plain) / (4 * LAT_SIZE)
    ld, lw = word("SAHAB", OUTFIT.format("Medium"), LAT_SIZE, tr)
    ar_top = AR_SIZE * 0.62  # Gamila ascent above baseline for these letters
    svg = f'<path transform="translate(0 {ar_top:.1f})" d="{ad}" fill="{ink}"/>'
    lat_base = ar_top + AR_SIZE * 0.36 + LAT_SIZE * 0.72 + 26
    svg += f'<path transform="translate({(aw - lw) / 2:.1f} {lat_base:.1f})" d="{ld}" fill="{latin_ink}"/>'
    h = lat_base + 6
    if tagline:
        td, tw = word(tagline, GAMILA.format("Medium"), 52)
        h = lat_base + 30 + 52 * 0.9
        svg += f'<path transform="translate({aw - tw:.1f} {h:.1f})" d="{td}" fill="{latin_ink}"/>'
        h += 16
    return svg, aw, h


def horizontal(uid, style, tagline=None, small=False):
    ink = {"color": INDIGO, "reverse": WHITE, "mono": INDIGO, "mono-white": WHITE}[style]
    sub = {"color": INDIGO, "reverse": MIST, "mono": INDIGO, "mono-white": WHITE}[style]
    defs, sym, (x0, y0, x1, y1) = symbol(uid, style, small)
    nb, nw, nh = name_block(ink, sub, tagline)
    sh = y1 - y0
    # The mark's weight sits low (the bowl) and the name's sits high, so the mark is set a little smaller
    # and raised: its needle tips overshoot the top of «سحاب», as pointed forms need to look aligned.
    scale = (nh * H_SCALE) / sh if not tagline else (nh * 0.86) / sh
    sw = (x1 - x0) * scale
    gap = 64
    div_x = sw + gap
    text_x = div_x + gap
    sy = -nh * H_RAISE if not tagline else (nh - sh * scale) / 2
    top = min(0.0, sy)
    H = max(nh, sy + sh * scale) - top
    body = f'<g transform="translate(0 {sy - top:.1f}) scale({scale:.4f}) translate({-x0:.1f} {-y0:.1f})">{sym}</g>'
    body += f'<rect x="{div_x - 1.5:.1f}" y="{-top + nh * .04:.1f}" width="3" height="{nh * .92:.1f}" fill="{sub}" opacity=".45" class="d"/>'
    body += f'<g transform="translate({text_x:.1f} {-top:.1f})"><g class="w">{nb}</g></g>'
    return svg(defs, body, text_x + nw, H)


def vertical(uid, style):
    ink = {"color": INDIGO, "reverse": WHITE, "mono": INDIGO, "mono-white": WHITE}[style]
    sub = {"color": INDIGO, "reverse": MIST, "mono": INDIGO, "mono-white": WHITE}[style]
    defs, sym, (x0, y0, x1, y1) = symbol(uid, style)
    nb, nw, nh = name_block(ink, sub)
    scale = nw * 0.78 / (x1 - x0)
    sw, sh = (x1 - x0) * scale, (y1 - y0) * scale
    W = max(nw, sw)
    # optical centring: the heavy needles sit right of the bbox centre, so the mark moves left
    body = f'<g transform="translate({(W - sw) / 2 - W * V_SHIFT:.1f} 0) scale({scale:.4f}) translate({-x0:.1f} {-y0:.1f})">{sym}</g>'
    body += f'<g transform="translate({(W - nw) / 2:.1f} {sh + 70:.1f})">{nb}</g>'
    return svg(defs, body, W, sh + 70 + nh)


def mark(uid, style, small=False, pad=0.0):
    defs, sym, (x0, y0, x1, y1) = symbol(uid, style, small)
    w, h = x1 - x0, y1 - y0
    body = f'<g transform="translate({pad - x0:.1f} {pad - y0:.1f})">{sym}</g>'
    return svg(defs, body, w + 2 * pad, h + 2 * pad)


def tile(uid, rounded=True, small=False):
    """App icon: the reverse symbol on the night→indigo gradient."""
    defs, sym, (x0, y0, x1, y1) = symbol(uid, "reverse", small)
    S = 512
    fill = 0.70 if not rounded else 0.74
    scale = S * fill / (x1 - x0)
    sw, sh = (x1 - x0) * scale, (y1 - y0) * scale
    defs += (f'<linearGradient id="{uid}bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{NIGHT}"/>'
             f'<stop offset=".55" stop-color="{INDIGO}"/><stop offset="1" stop-color="{SKY}"/></linearGradient>')
    body = f'<rect width="{S}" height="{S}" rx="{112 if rounded else 0}" fill="url(#{uid}bg)"/>'
    body += f'<g transform="translate({(S - sw) / 2:.1f} {(S - sh) / 2 + 6:.1f}) scale({scale:.4f}) translate({-x0:.1f} {-y0:.1f})">{sym}</g>'
    return svg(defs, body, S, S)


MOTION = """
.n{transform-box:fill-box;transform-origin:50% 100%;animation:rise .6s cubic-bezier(.34,1.56,.64,1) both}
.n1{animation-delay:0s}.n2{animation-delay:.12s}.n3{animation-delay:.24s}
.t{stroke-dasharray:1;animation:draw 1s cubic-bezier(.65,0,.35,1) .45s both}
.t:nth-of-type(2n){animation-delay:.53s}
.s{transform-box:fill-box;transform-origin:center;animation:pop .36s cubic-bezier(.34,1.56,.64,1) 1.35s both}
.d{transform-box:fill-box;transform-origin:50% 50%;animation:grow .4s cubic-bezier(.65,0,.35,1) 1.45s both}
.w{animation:show .6s cubic-bezier(.65,0,.35,1) 1.55s both}
@keyframes rise{from{transform:translateY(30%) scaleY(.2);opacity:0}to{transform:none;opacity:1}}
@keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes pop{from{transform:scale(0)}to{transform:scale(1)}}
@keyframes grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes show{from{opacity:0;transform:translateX(-24px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.n,.t,.s,.d,.w{animation:none}}
"""


def animated(static_svg):
    """The reverse lockup with its build-up motion: needles rise, threads draw, the stitch lands, the name arrives."""
    return static_svg.replace("<defs>", f"<style>{MOTION}</style><defs>", 1)


def svg(defs, body, w, h):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.1f} {h:.1f}" role="img" aria-label="سحاب">'
            f'<defs>{defs}</defs>{body}</svg>\n')


def main():
    os.makedirs(OUT, exist_ok=True)
    files = {
        "sahab-logo.svg": horizontal("sl", "color"),
        "sahab-logo-reverse.svg": horizontal("slr", "reverse"),
        "sahab-logo-animated.svg": animated(horizontal("sla", "reverse")),
        "sahab-logo-mono.svg": horizontal("slm", "mono"),
        "sahab-logo-mono-white.svg": horizontal("slw", "mono-white"),
        "sahab-logo-compact-reverse.svg": horizontal("slc", "reverse", small=True),  # app header, ~40px tall
        "sahab-logo-tagline.svg": horizontal("slt", "color", tagline="مصنع خياطة"),
        "sahab-logo-vertical.svg": vertical("sv", "color"),
        "sahab-logo-vertical-reverse.svg": vertical("svr", "reverse"),
        "sahab-mark.svg": mark("sm", "color", pad=4),
        "sahab-mark-reverse.svg": mark("smr", "reverse", pad=4),
        "sahab-mark-small.svg": mark("sms", "color", small=True, pad=4),
        "sahab-symbol.svg": tile("st"),
        "sahab-symbol-maskable.svg": tile("stm", rounded=False),
        "sahab-symbol-small.svg": tile("sts", small=True),
    }
    for name, content in files.items():
        with open(os.path.join(OUT, name), "w") as f:
            f.write(content)
    print(f"wrote {len(files)} files to {OUT}")


if __name__ == "__main__":
    main()
