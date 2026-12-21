"""Shape Arabic text with HarfBuzz and emit an SVG path (font units scaled)."""
import sys, json
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

def text_path(font_path, text, size, x=0, y=0, tracking=0):
    blob = hb.Blob.from_file_path(font_path)
    face = hb.Face(blob); font = hb.Font(face)
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
    hb.shape(font, buf, {})
    tt = TTFont(font_path); gs = tt.getGlyphSet(); order = tt.getGlyphOrder()
    upem = tt['head'].unitsPerEm; s = size / upem
    pen = SVGPathPen(gs)
    cx = 0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        name = order[info.codepoint]
        t = TransformPen(pen, (s, 0, 0, -s, x + (cx + pos.x_offset) * s, y - pos.y_offset * s))
        gs[name].draw(t)
        cx += pos.x_advance
    return pen.getCommands(), cx * s

if __name__ == '__main__':
    d, w = text_path(sys.argv[1], sys.argv[2], float(sys.argv[3]))
    print(json.dumps({'d': d, 'width': w}))
