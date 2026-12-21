"""Generate Sahab logo concept routes as SVG."""
import os
from text2path import text_path
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
FONT = os.path.join(ROOT, '..', 'assets', 'fonts', 'GamilaArabic-{}.ttf')
INDIGO, THREAD, CREAM, MIST = '#1F2A55', '#E06A4E', '#F5F0E6', '#8C93A8'
SW = 40  # master stroke

def symbol_A(color=INDIGO, accent=THREAD, stitch=True):
    """س-cloud: three teeth = cloud puffs, bowl = thread loop, ending in a needle."""
    y = 300
    p = (f"M 446 {y} A 40 40 0 0 0 366 {y} A 58 58 0 0 0 250 {y} "
         f"A 44 44 0 0 0 162 {y} A 66 66 0 0 1 30 {y} L 30 150")
    g = f'<path d="{p}" fill="none" stroke="{color}" stroke-width="{SW}" stroke-linecap="round" stroke-linejoin="round"/>'
    # needle tip + eye (eye is a cut-out)
    g += f'<path d="M 10 150 L 30 70 L 50 150 Z" fill="{color}"/>'
    g += f'<rect x="25" y="112" width="10" height="34" rx="5" fill="{CREAM}"/>'
    if stitch:
        s = (f"M 412 {y-8} A 26 26 0 0 0 386 {y-26} M 344 {y-30} A 40 40 0 0 0 290 {y-40} "
             f"M 210 {y-28} A 26 26 0 0 0 184 {y-14}")
        g += f'<path d="{s}" fill="none" stroke="{accent}" stroke-width="10" stroke-linecap="round" stroke-dasharray="14 14"/>'
    return g

def symbol_C(color=INDIGO, accent=THREAD):
    """Thread-cloud: one continuous thread draws a cloud, passing through a needle."""
    p = ("M 90 340 L 400 340 A 70 70 0 0 0 420 205 A 95 95 0 0 0 250 150 "
         "A 80 80 0 0 0 110 215 A 64 64 0 0 0 90 340")
    g = f'<path d="{p}" fill="none" stroke="{color}" stroke-width="{SW}" stroke-linecap="round" stroke-linejoin="round"/>'
    g += f'<path d="M 120 420 L 380 400" stroke="{accent}" stroke-width="12" stroke-linecap="round" stroke-dasharray="18 16"/>'
    g += (f'<g transform="rotate(-35 400 400)"><path d="M 380 400 L 470 392 L 470 408 Z" fill="{color}"/>'
          f'<rect x="340" y="390" width="60" height="20" rx="10" fill="{color}"/>'
          f'<rect x="352" y="396" width="26" height="8" rx="4" fill="{CREAM}"/></g>')
    return g

def wordmark(size=200, weight='Bold', color=INDIGO, x=0, y=0):
    d, w = text_path(FONT.format(weight), 'سحاب', size, x, y)
    return f'<path d="{d}" fill="{color}"/>', w

def route_B(color=INDIGO, accent=THREAD):
    wm, w = wordmark(220, 'Bold', color, 40, 230)
    g = wm
    g += f'<path d="M {40+w} 300 L 120 300" stroke="{accent}" stroke-width="12" stroke-linecap="round" stroke-dasharray="22 16"/>'
    g += (f'<path d="M 120 300 L 40 300" stroke="{color}" stroke-width="16" stroke-linecap="round"/>'
          f'<path d="M 40 292 L 6 300 L 40 308 Z" fill="{color}"/>'
          f'<rect x="88" y="296" width="22" height="8" rx="4" fill="{CREAM}"/>')
    return g, 80 + w

def svg(body, w, h, bg=None):
    b = f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{b}{body}</svg>'

def write(name, content):
    os.makedirs(os.path.join(ROOT, 'concepts'), exist_ok=True)
    open(os.path.join(ROOT, 'concepts', name), 'w').write(content)

if __name__ == '__main__':
    write('A-symbol.svg', svg(symbol_A(), 480, 400, CREAM))
    bB, wB = route_B(); write('B-wordmark.svg', svg(bB, wB, 360, CREAM))
    write('C-symbol.svg', svg(symbol_C(), 512, 480, CREAM))
