"""Build final Sahab logo family from route B (wordmark + running stitch + needle)."""
import os
from text2path import text_path
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
FONT = os.path.join(ROOT, '..', 'assets', 'fonts', 'GamilaArabic-{}.ttf')
INDIGO, THREAD, CREAM, INK = '#1F2A55', '#E06A4E', '#F5F0E6', '#111111'
OUT = os.path.join(ROOT, 'logo'); os.makedirs(OUT, exist_ok=True)

def needle(x_tip, y, length, color, eye):
    """Horizontal needle pointing left; tip at x_tip."""
    t = length * 0.32
    return (f'<path d="M {x_tip} {y} L {x_tip+t} {y-8} L {x_tip+length-8} {y-8} '
            f'A 8 8 0 0 1 {x_tip+length-8} {y+8} L {x_tip+t} {y+8} Z" fill="{color}"/>'
            f'<rect x="{x_tip+length-34}" y="{y-3.5}" width="22" height="7" rx="3.5" fill="{eye}"/>')

def stitch(x1, x2, y, color, w=12):
    return f'<path d="M {x1} {y} L {x2} {y}" stroke="{color}" stroke-width="{w}" stroke-linecap="round" stroke-dasharray="24 18"/>'

def lockup(fg, accent, eye, tagline=False):
    size = 220
    d, w = text_path(FONT.format('Bold'), 'سحاب', size, 130, 230)
    body = f'<path d="{d}" fill="{fg}"/>'
    right = 130 + w
    body += stitch(right - 6, 150, 300, accent)
    body += needle(20, 300, 128, fg, eye)
    h = 340
    if tagline:
        td, tw = text_path(FONT.format('Medium'), 'مصنع خياطة', 64, 0, 0)
        tx = right - tw
        body += f'<path transform="translate({tx} 410)" d="{td}" fill="{fg}"/>'
        h = 450
    return body, right + 20, h

def symbol(bg, fg, accent, eye, rounded=True, with_stitch=True):
    d, w = text_path(FONT.format('Bold'), 'س', 250, 0, 0)
    body = f'<rect width="512" height="512" rx="{112 if rounded else 0}" fill="{bg}"/>'
    x = (512 - w) / 2 + 8
    body += f'<path transform="translate({x} 262)" d="{d}" fill="{fg}"/>'
    if with_stitch:
        body += stitch(432, 176, 404, accent, 16)
        body += needle(76, 404, 120, fg, bg)
    else:
        body += f'<path d="M 420 404 L 92 404" stroke="{accent}" stroke-width="22" stroke-linecap="round"/>'
    return body

def svg(body, w, h):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{body}</svg>\n'

def save(name, s): open(os.path.join(OUT, name), 'w').write(s)

if __name__ == '__main__':
    b, w, h = lockup(INDIGO, THREAD, CREAM); save('sahab-logo.svg', svg(b, w, h))
    b, w, h = lockup(CREAM, THREAD, INDIGO); save('sahab-logo-reverse.svg', svg(b, w, h))
    b, w, h = lockup(INK, INK, '#FFFFFF'); save('sahab-logo-mono.svg', svg(b, w, h))
    b, w, h = lockup(INDIGO, THREAD, CREAM, tagline=True); save('sahab-logo-tagline.svg', svg(b, w, h))
    save('sahab-symbol.svg', svg(symbol(INDIGO, CREAM, THREAD, INDIGO), 512, 512))
    save('sahab-symbol-maskable.svg', svg(symbol(INDIGO, CREAM, THREAD, INDIGO, rounded=False), 512, 512))
    save('sahab-symbol-small.svg', svg(symbol(INDIGO, CREAM, THREAD, INDIGO, with_stitch=False), 512, 512))
