"""Sahab brand book, editorial edition.

Reuses the content pages from guidelines.py and adds the editorial frame: header strip and
page numbers on every page, numbered section openers, contents, the ghost-logo construction,
the brand pattern, tint ladders, type specs, realistic mockups and the closing page.

    python3 brand/scripts/book.py && node brand/scripts/render-guidelines.mjs --png
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
import guidelines as G  # noqa: E402
import identity as I  # noqa: E402

AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")


# ------------------------------------------------------------------ pieces
def mark_svg(style="mono-white", uid="mk", pad=4, cls="", extra=""):
    defs, body, (x0, y0, x1, y1) = I.symbol(uid, style)
    w, h = x1 - x0 + 2 * pad, y1 - y0 + 2 * pad
    return (f'<svg class="{cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.1f} {h:.1f}">'
            f'<defs>{defs}</defs><g transform="translate({pad - x0:.1f} {pad - y0:.1f})">{body}{extra}</g></svg>')


def construction_svg():
    """The mark as a ghost, with the lines it is built on."""
    defs, body, (x0, y0, x1, y1) = I.symbol("gh", "mono-white")
    pad = 60
    W, H = x1 - x0 + 2 * pad, y1 - y0 + 2 * pad
    L = 'stroke="rgba(143,168,242,.55)" stroke-width="0.8" fill="none"'
    lines = []
    for x, h in I.NEEDLES:
        lines.append(f'<line x1="{x}" y1="{y0 - pad}" x2="{x}" y2="{y1 + pad}" {L}/>')
        lines.append(f'<line x1="{x0 - pad}" y1="{I.BASE - h}" x2="{x1 + pad}" y2="{I.BASE - h}" {L} stroke-dasharray="3 5"/>')
    lines.append(f'<line x1="{x0 - pad}" y1="{I.BASE}" x2="{x1 + pad}" y2="{I.BASE}" {L}/>')
    tx, ty = I.TIP
    lines.append(f'<line x1="{x0 - pad}" y1="{ty}" x2="{x1 + pad}" y2="{ty}" {L} stroke-dasharray="3 5"/>')
    lines.append(f'<line x1="{tx}" y1="{y0 - pad}" x2="{tx}" y2="{y1 + pad}" {L}/>')
    cx, cy, r = I.DOT
    lines.append(f'<circle cx="{cx}" cy="{cy}" r="{r * 3}" {L}/>')
    # the bowl of the letter sits in one circle
    bx, by = (tx + I.NEEDLES[0][0]) / 2, I.BASE - 10
    br = (I.NEEDLES[0][0] - tx) / 2 + 12
    lines.append(f'<circle cx="{bx:.1f}" cy="{by:.1f}" r="{br:.1f}" {L}/>')
    labels = (f'<text x="{I.NEEDLES[0][0] + 8}" y="{I.BASE - I.NEEDLES[0][1] - 8}" class="cl">h</text>'
              f'<text x="{I.NEEDLES[1][0] + 8}" y="{I.BASE - I.NEEDLES[1][1] - 8}" class="cl">0.85h</text>'
              f'<text x="{I.NEEDLES[2][0] + 8}" y="{I.BASE - I.NEEDLES[2][1] - 8}" class="cl">0.7h</text>'
              f'<text x="{cx + r * 3 + 6}" y="{cy - r * 2}" class="cl">3r</text>')
    return (f'<svg class="ghost" xmlns="http://www.w3.org/2000/svg" viewBox="{x0 - pad:.1f} {y0 - pad:.1f} {W:.1f} {H:.1f}">'
            f'<defs>{defs}</defs><g opacity=".16">{body}</g>{"".join(lines)}{labels}</svg>')


_PAT = [0]


def pattern_svg(w, h, style="mono-white", opacity=1.0, scale=0.13):
    _PAT[0] += 1
    u = f"pt{_PAT[0]}"
    defs, body, (x0, y0, x1, y1) = I.symbol(u, style)
    sw, sh = (x1 - x0) * scale, (y1 - y0) * scale
    tw, th = sw * 1.9, sh * 2.1
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" class="field"><defs>{defs}'
            f'<g id="{u}g"><g transform="scale({scale}) translate({-x0:.1f} {-y0:.1f})">{body}</g></g>'
            f'<pattern id="{u}p" width="{tw:.1f}" height="{th * 2:.1f}" patternUnits="userSpaceOnUse">'
            f'<use href="#{u}g" x="{(tw - sw) / 2:.1f}" y="{(th - sh) / 2:.1f}"/>'
            f'<use href="#{u}g" x="{(tw - sw) / 2 - tw / 2:.1f}" y="{th + (th - sh) / 2:.1f}"/>'
            f'<use href="#{u}g" x="{(tw - sw) / 2 + tw / 2:.1f}" y="{th + (th - sh) / 2:.1f}"/></pattern></defs>'
            f'<rect width="{w}" height="{h}" fill="url(#{u}p)" opacity="{opacity}"/></svg>')


def glow(kind="light"):
    return f'<div class="glow {kind}"><i></i><i></i><i></i></div>'


# ------------------------------------------------------------------ new pages
SECTIONS = [
    ("01", "المقدمة", ["من نحن", "الرسالة والقيم"]),
    ("02", "الشعار", ["الفكرة", "البناء", "النسخ", "الاستخدام الخاطئ", "النمط"]),
    ("03", "الألوان", ["لوحة الألوان", "التدرج"]),
    ("04", "الخطوط", ["العائلتان", "المواصفات", "السلوغن"]),
    ("05", "النظام", ["العنصر الجرافيكي", "بصمة الإنتاج", "الحركة", "الأيقونات", "الرموز الرقمية"]),
    ("06", "التطبيقات", ["التطبيق", "القرطاسية", "بطاقات العاملين", "المشغل", "اللوحات"]),
]


def cover():
    return f'''<section class="pg night nochrome">{glow("cover")}{G.threads_field(1334, 750, n=22, dot=False)}
      <div class="meta tr"><small>الاسم</small><b>سحاب، مصنع خياطة</b></div>
      <div class="meta tl lat"><small>Year</small><b>2026</b></div>
      <div class="cv-logo">{G.inline("sahab-logo-reverse.svg")}</div>
      <div class="meta br"><b>دليل الهوية البصرية</b><small>الإصدار الثالث</small></div>
      <div class="meta bl lat"><small>Brand Guidelines</small><b>v3.0</b></div></section>'''


def contents(starts):
    rows = "".join(
        f'<div class="toc-i"><span class="lat n">{n}</span><div><b>{t}</b><small>{"، ".join(subs)}</small></div>'
        f'<span class="lat p">{starts[n]:02d}</span></div>' for n, t, subs in SECTIONS)
    return f'''<section class="pg sky-pg">{glow("onsky")}<div class="toc-h"><h1>المحتوى</h1><p>كل ما يلزم لاستخدام هوية سحاب بثقة: الشعار، والألوان، والخطوط، والنظام الذي يحرّكها، وأمثلة من المصنع</p></div>
      <div class="toc">{rows}</div></section>'''


def divider(n, title, subs):
    items = "".join(f"<li>{s}</li>" for s in subs)
    return f'''<section class="pg pp nochrome div">{glow("light")}<div class="div-ghost">{mark_svg("mono", f"dg{n}")}</div>
      <div class="div-n lat">{n}.</div><div class="div-t"><h1>{title}</h1><ul>{items}</ul></div></section>'''


def about():
    return '''<section class="pg pp"><div class="lbl lat">ABOUT</div><h1>من نحن</h1>
      <div class="about">
        <p class="lead">سحاب مصنع خياطة يعمل بالقطعة. كل قطعة يخيطها الخياط تُسجَّل، وتُراجَع، وتُحسب له بعدل ووضوح. الهوية مبنية على هذه الفكرة: الخيط الذي يجمع العمل اليومي في نقطة واحدة محسوبة</p>
        <div class="mv">
          <div class="mv-c"><span class="lat">Mission</span><h3>الرسالة</h3><p>أن يعرف كل خياط ما له بدقة، وأن يرى المصنع إنتاجه يومًا بيوم</p></div>
          <div class="mv-c dark"><span class="lat">Vision</span><h3>الرؤية</h3><p>مشغل خياطة سعودي يُعرف بالإتقان والعدل في الحساب</p></div>
        </div>
        <div class="values">
          <div><span class="lat">01</span><h3>الدقة</h3><p>كل غرزة محسوبة، وكل رقم له مصدر</p></div>
          <div><span class="lat">02</span><h3>العدل</h3><p>القرار واضح ومسبَّب، والحق يصل لصاحبه</p></div>
          <div><span class="lat">03</span><h3>الإتقان</h3><p>القطعة الجيدة تُصنع غرزة بعد غرزة</p></div>
        </div>
      </div></section>'''


def ghost():
    return f'''<section class="pg night">{glow("dark")}<div class="lbl lat">CONSTRUCTION</div>
      <div class="gh-wrap">{construction_svg()}</div>
      <div class="gh-text"><h1>هندسة الرمز</h1><p>ثلاث إبر على محاور ثابتة بارتفاعات <span class="lat">h</span> ثم <span class="lat">0.85h</span> ثم <span class="lat">0.7h</span>، وقاعدة واحدة تجلس عليها. ستة خيوط تحيط بقوس واحد وتنتهي في نقطة الالتقاء، والغرزة تقع داخل دائرة نصف قطرها ثلاثة أضعاف نصف قطرها</p></div></section>'''


def pattern():
    return f'''<section class="pg sky-pg"><div class="pat-full">{pattern_svg(820, 750, opacity=.9)}</div>
      <div class="pat-text"><div class="lbl lat" style="color:#fff">BRAND PATTERN</div><h1>النمط</h1>
      <p>الرمز يتكرر في صفوف متداخلة مثل غرز القماش. يُستخدم على الأغلفة، وبطاقات العاملين، وأكياس التغليف، وبطانة المنتجات. لا يُستخدم خلف نص طويل</p></div></section>'''


def tints(hexes):
    return "".join(f'<i style="background:{h}"></i>' for h in hexes)


def mix(hex_, t):
    r, g, b = (int(hex_[i:i + 2], 16) for i in (1, 3, 5))
    return "#%02X%02X%02X" % tuple(round(c + (255 - c) * t) for c in (r, g, b))


def palette():
    sc = G.TOKENS["color"]
    cols = [
        ("نيلي", "Indigo", I.INDIGO, "28 · 35 · 102", "100 90 15 20", [sc["indigo"][k] for k in ("600", "500", "400", "300", "200")], "dark"),
        ("سماوي", "Sky", I.SKY, "61 · 107 · 255", "78 58 0 0", [sc["sky"][k] for k in ("400", "300", "200", "100", "50")], "dark"),
        ("ليل", "Night", I.NIGHT, "7 · 11 · 36", "90 85 40 75", [mix(I.NIGHT, t) for t in (.15, .3, .45, .6, .75)], "dark"),
        ("ضباب", "Mist", I.MIST, "227 · 234 · 251", "10 5 0 0", [], "light"),
        ("غرزة", "Stitch", I.STITCH, "232 · 85 · 62", "0 78 78 0", [], "dark"),
    ]
    cards = "".join(f'''<div class="pc {tone}"><div class="pc-main" style="background:{hx}"><span class="lat">{en}</span><h3>{ar}</h3>
        <p class="lat">{hx}<br>RGB {rgb}<br>CMYK {cmyk}</p></div><div class="pc-t">{tints(t) if t else '<em>بلا درجات</em>'}</div></div>'''
                    for ar, en, hx, rgb, cmyk, t, tone in cols)
    return f'''<section class="pg pp"><div class="lbl lat">PRIMARY COLOUR</div><h1>لوحة الألوان</h1>
      <div class="pcs">{cards}</div>
      <p class="note">النسبة: ٦٠٪ ضباب وأبيض، ٣٠٪ نيلي وليل، ١٠٪ سماوي. الغرزة نقطة واحدة فقط، والضباب بلا درجات لأنه هو نفسه أخف درجة</p></section>'''


def type_specs():
    rows = [
        ("عنوان ١", "Gamila Arabic", "Bold 700", "64", "0", "1.15"),
        ("عنوان ٢", "Gamila Arabic", "Bold 700", "44", "0", "1.2"),
        ("عنوان ٣", "Gamila Arabic", "Medium 500", "28", "0", "1.3"),
        ("نص", "Gamila Arabic", "Regular 400", "18", "0", "1.7"),
        ("رقم بارز", "Outfit", "Medium 500", "40", "0", "1.1"),
        ("تسمية", "Outfit", "Regular 400", "13", "+30%", "1.4"),
    ]
    samples = ["كل غرزة محسوبة", "إنتاج اليوم", "رصيدك الحالي", "تم اعتماد إنتاجك وأضيفت القطع إلى رصيدك", "1,260", "SECTION LABEL"]
    body = ""
    for (name, fam, wt, size, sp, lh), smp in zip(rows, samples):
        lat = fam == "Outfit"
        st = f"font-family:{'O' if lat else 'G'};font-weight:{wt.split()[1]};font-size:{min(int(size), 52)}px;" + ("letter-spacing:.3em;" if sp != "0" else "")
        body += (f'<div class="ts-row"><div class="ts-s" style="{st}" {"dir=ltr" if lat else ""}>{smp}</div>'
                 f'<div class="ts-m lat"><span><small>Style</small>{name}</span><span><small>Weight</small>{wt}</span><span><small>Size</small>{size}px</span>'
                 f'<span><small>Spacing</small>{sp}</span><span><small>Line height</small>{lh}</span></div></div>')
    return f'''<section class="pg pp"><div class="lbl lat">TYPE SPECIFICATION</div><h1>مواصفات الخطوط</h1><div class="ts">{body}</div></section>'''


def stationery():
    fp = G.SYSTEM["fingerprints"]
    return f'''<section class="pg mock">{glow("mock")}<div class="mock-h"><h2>القرطاسية</h2><p>ورق رسمي، ومظروف، وبطاقات عمل. الوجه الداكن للبطاقة يحمل بصمة إنتاج حقيقية</p></div>
      <div class="st">
        <div class="lh">{G.inline("sahab-logo-tagline.svg", "", "height:46px")}<div class="lh-l"><i></i><i></i><i style="width:80%"></i><i></i><i style="width:60%"></i></div>
          <div class="lh-ttl">خطاب رسمي</div><div class="lh-f grad"></div></div>
        <div class="env grad">{pattern_svg(520, 300, opacity=.18, scale=.08)}<div class="env-flap"></div>{mark_svg("reverse", "env", cls="env-m")}</div>
        <div class="bcs">
          <div class="bc2 dark grad"><div class="bc-fp">{fp[0]["dark"]}</div>{mark_svg("reverse", "bc1", cls="bc-m")}</div>
          <div class="bc2 white">{G.inline("sahab-logo.svg", "", "height:30px")}<div class="who2"><b>سالم العتيبي</b><small>مشرف الإنتاج</small><small class="lat">+966 5X XXX XXXX</small></div></div>
        </div>
      </div></section>'''


def badges():
    def badge(cls, name, role):
        return f'''<div class="bd-wrap"><div class="strap {cls}"></div><div class="clip"></div><div class="bd {cls}">
          <div class="bd-top">{pattern_svg(240, 150, opacity=.22, scale=.07)}{mark_svg("reverse", "b" + cls, cls="bd-m")}</div>
          <div class="bd-ph"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7"/></svg></div>
          <b>{name}</b><small>{role}</small><div class="bd-b lat">SAHAB · ID 0042</div></div></div>'''
    return f'''<section class="pg mock">{glow("mock")}<div class="mock-h"><h2>بطاقات العاملين</h2><p>بطاقة لكل خياط ومشرف، والشريط بلون الدور: نيلي للخياط، وسماوي للمشرف</p></div>
      <div class="bds">{badge("ind", "أحمد الخياط", "خياط")}{badge("sky", "سالم العتيبي", "مشرف الإنتاج")}</div></section>'''


def workshop():
    apron = f'''<svg class="apron" viewBox="0 0 300 380"><defs><linearGradient id="ap" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1C2366"/><stop offset="1" stop-color="#070B24"/></linearGradient></defs>
      <path d="M95 8 Q150 30 205 8" stroke="#2A3170" stroke-width="10" fill="none"/>
      <path d="M95 10 L205 10 L210 120 Q262 128 270 150 L285 370 L15 370 L30 150 Q38 128 90 120 Z" fill="url(#ap)"/>
      <path d="M90 128 Q20 132 10 150 M210 128 Q280 132 290 150" stroke="#2A3170" stroke-width="8" fill="none"/>
      <rect x="90" y="235" width="120" height="70" rx="6" fill="none" stroke="#8FA8F2" stroke-width="2" stroke-dasharray="7 6" opacity=".7"/>
      <g transform="translate(118 50)">{mark_svg("reverse", "apr")}</g></svg>'''
    apron = apron.replace('<g transform="translate(118 50)"><svg ', '<g transform="translate(118 50)"><svg width="64" height="40" ')
    return f'''<section class="pg mock">{glow("mock")}<div class="mock-h"><h2>المشغل</h2><p>مريلة الخياط، وبطاقة المنتج المعلّقة، وملصق الخيط. الغرزة المتقطعة على الجيب تكرار للعنصر نفسه</p></div>
      <div class="ws">
        <div class="ws-apron">{apron}</div>
        <div class="tag-wrap"><div class="string"></div><div class="htag"><span class="hole"></span>{mark_svg("color", "tg", cls="tg-m")}<b>سحاب</b><small>مصنع خياطة</small>
          <div class="tg-l"><span>الصنف</span><span>ثوب رجالي</span></div><div class="tg-l"><span>المقاس</span><span class="lat">56</span></div></div></div>
        <div class="spool"><div class="sp-top"></div><div class="sp-body"><div class="sp-thread"></div><div class="sp-label grad">{mark_svg("reverse", "spl", cls="sp-m")}</div></div><div class="sp-bot"></div></div>
      </div></section>'''


def sign():
    return f'''<section class="pg night">{glow("sign")}<div class="wall"></div>
      <div class="sg"><div class="sg-box">{G.inline("sahab-logo-reverse.svg", "", "height:120px")}</div><div class="sg-light"></div></div>
      <div class="sg-txt"><h2>لوحة المشغل</h2><p>الشعار الأفقي بالأبيض على صندوق نيلي مضاء من الخلف. على الجدران الفاتحة يُستخدم الشعار الأساسي بلا صندوق</p></div></section>'''


def thanks():
    return f'''<section class="pg pp nochrome thx">{glow("light")}<div class="thx-mark">{mark_svg("color", "thx")}</div>
      <h1 class="thx-t">شكرًا</h1>
      <div class="thx-f"><div><small>الاسم</small><b>سحاب، مصنع خياطة</b></div><div><small>الشعار</small><b>كل غرزة محسوبة</b></div>
        <div><small>الإصدار</small><b class="lat">v3.0 · 2026</b></div></div></section>'''


# ------------------------------------------------------------------ assembly
def chrome(html, section, n, total):
    html = re.sub(r"<footer>.*?</footer>", "", html, flags=re.S)
    html = re.sub(r'(<div class="lbl lat">)\d\d · ', r"\1", html)  # old section numbers
    notes = {"التطبيق والواتساب": "شاشة الخياط بالهوية الكاملة، وأيقونة التطبيق، وإشعارات الواتساب التي تصل مع كل اعتماد وسند",
             "المطبوعات": "السند يُطبع بالشعار مع العبارة، وبطاقة المنتج تعلَّق على القطعة، وبطاقة العمل بوجهين"}
    html = re.sub(r'<div class="pill">([^<.]+?) \. [^<]+</div>',
                  lambda m: f'<div class="mock-h"><h2>{m.group(1)}</h2><p>{notes.get(m.group(1), "")}</p></div>', html)
    if "nochrome" in html.split(">", 1)[0]:
        return html
    head = (f'<header class="hd"><span class="hd-b">{mark_svg("mono", f"hd{n}", cls="hd-m")}سحاب</span>'
            f'<span>الهوية</span><span>الدليل</span><span class="lat">v3.0</span></header>')
    foot = f'<footer class="ft"><span>{section}</span><span class="lat">{n:02d} / {total:02d}</span></footer>'
    i = html.index(">") + 1
    return html[:i] + head + html[i:].rsplit("</section>", 1)[0] + foot + "</section>"


def build():
    old = G.build()
    (_, concept, primary, cons, vlight, vdark, misuse, _pal, gradient, typ, scale, slogan,
     element, finger, motion, icons, tokens, digital, printp, _close) = old
    plan = [
        (None, cover()), (None, "CONTENTS"),
        ("01", None), ("المقدمة", about()),
        ("02", None), ("الشعار", concept), ("الشعار", ghost()), ("الشعار", primary), ("الشعار", cons),
        ("الشعار", vlight), ("الشعار", vdark), ("الشعار", misuse), ("الشعار", pattern()),
        ("03", None), ("الألوان", palette()), ("الألوان", gradient),
        ("04", None), ("الخطوط", typ), ("الخطوط", type_specs()), ("الخطوط", scale), ("الخطوط", slogan),
        ("05", None), ("النظام", element), ("النظام", finger), ("النظام", motion), ("النظام", icons), ("النظام", tokens),
        ("06", None), ("التطبيقات", digital), ("التطبيقات", stationery()), ("التطبيقات", badges()),
        ("التطبيقات", workshop()), ("التطبيقات", printp), ("التطبيقات", sign()),
        (None, thanks()),
    ]
    sec = {n: (t, s) for n, t, s in SECTIONS}
    starts = {}
    for i, (k, _) in enumerate(plan, 1):
        if k in sec:
            starts[k] = i
    total = len(plan)
    pages = []
    for i, (k, html) in enumerate(plan, 1):
        if k in sec:
            html = divider(k, *sec[k])
        elif html == "CONTENTS":
            html = contents(starts)
        pages.append(chrome(html, k or "", i, total))
    return pages


CSS = """
.hd{position:absolute;top:30px;right:90px;left:90px;display:flex;gap:56px;align-items:center;font-size:14px;color:#7F8AB8;z-index:3}
.hd span:first-child{margin-left:auto}.hd-b{display:flex;align-items:center;gap:8px;color:#1C2366;font-weight:700}.hd-m{height:16px}
.night .hd,.dark .hd,.sky-pg .hd{color:#9DB0EE}.night .hd-b,.dark .hd-b,.sky-pg .hd-b{color:#fff}
.night .hd-m path,.dark .hd-m path,.sky-pg .hd-m path{fill:#fff;stroke:#fff}
.ft{position:absolute;bottom:34px;right:90px;left:90px;display:flex;justify-content:space-between;font-size:14px;color:#7F8AB8;z-index:3}
.night .ft,.dark .ft,.sky-pg .ft{color:#9DB0EE}
.pg{padding-top:96px}
.pg.pp{background:#F6F8FD}.pg.night{background:#070B24;color:#fff}.pg.sky-pg{background:#3D6BFF;color:#fff}
.pg.mock{background:linear-gradient(160deg,#EEF1FB,#D9E0F3)}
.night p,.sky-pg p{color:#DCE3FA}
.glow{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.glow i{position:absolute;border-radius:50%;filter:blur(90px)}
.glow.light i:nth-child(1){width:760px;height:560px;left:-80px;top:120px;background:#3D6BFF;opacity:.85}
.glow.light i:nth-child(2){width:520px;height:420px;left:320px;top:-160px;background:#8FA8F2;opacity:.8}
.glow.light i:nth-child(3){width:420px;height:380px;right:-120px;bottom:-200px;background:#3D6BFF;opacity:.55}
.glow.cover i:nth-child(1){width:900px;height:620px;left:-260px;bottom:-320px;background:#C8D5FF;opacity:.75}
.glow.cover i:nth-child(2){width:760px;height:560px;left:180px;bottom:-200px;background:#3D6BFF;opacity:.8}
.glow.cover i:nth-child(3){width:600px;height:400px;right:-200px;top:-220px;background:#1C2366;opacity:.9}
.glow.dark i:nth-child(1){width:700px;height:520px;left:-120px;bottom:-260px;background:#3D6BFF;opacity:.55}
.glow.dark i:nth-child(2){width:420px;height:420px;left:320px;top:-260px;background:#1C2366;opacity:.9}
.glow.onsky i:nth-child(1){width:760px;height:520px;right:-200px;bottom:-300px;background:#C8D5FF;opacity:.55}
.glow.onsky i:nth-child(2){width:600px;height:500px;left:-200px;top:-260px;background:#142259;opacity:.6}
.glow.mock i:nth-child(1){width:720px;height:520px;left:-200px;top:-200px;background:#fff;opacity:.9}
.glow.mock i:nth-child(2){width:600px;height:460px;right:-160px;bottom:-240px;background:#A8BCFF;opacity:.6}
.glow.sign i:nth-child(1){width:900px;height:300px;left:200px;top:420px;background:#3D6BFF;opacity:.45}
.cv-logo{position:absolute;right:90px;top:50%;transform:translateY(-58%);z-index:2}.cv-logo svg{height:150px}
.meta{position:absolute;display:flex;flex-direction:column;gap:2px;z-index:2;font-size:15px}.meta small{color:#8FA8F2;font-size:13px}
.meta.tr{top:52px;right:90px}.meta.tl{top:52px;left:90px;text-align:left}.meta.br{bottom:52px;right:90px}.meta.bl{bottom:52px;left:90px;text-align:left}
.meta.br b{font-size:22px}
.toc-h{position:relative;max-width:420px}.toc-h h1{color:#fff}
.toc{position:absolute;left:90px;top:96px;width:640px;display:flex;flex-direction:column}
.toc-i{display:flex;align-items:center;gap:26px;padding:11px 0;border-bottom:1px solid rgba(255,255,255,.28)}
.toc-i .n{font-size:30px;font-weight:300;width:56px}.toc-i b{font-size:24px;display:block}.toc-i small{color:#C8D5FF;font-size:14px}.toc-i>div{flex:1}
.toc-i .p{font-size:16px;color:#C8D5FF}
.div{padding:0}.div-ghost{position:absolute;left:36%;top:22%;width:520px;opacity:.13;z-index:1}.div-ghost svg{width:100%}
.div-n{position:absolute;left:84px;top:40px;font-size:210px;font-weight:300;line-height:1;color:#141938;z-index:2;letter-spacing:-.02em}
.div-t{position:absolute;right:90px;bottom:70px;z-index:2;text-align:right}.div-t h1{font-size:96px;margin:0;color:#141938}
.div-t ul{list-style:none;padding:0;margin:8px 0 0;display:flex;gap:22px;justify-content:flex-end;color:#1C2366;font-size:18px}
.about{display:grid;grid-template-columns:1.1fr 1fr;gap:24px 50px}
.about .lead{font-size:24px;line-height:1.8;color:#1C2366;grid-row:span 2}
.mv{display:grid;grid-template-columns:1fr 1fr;gap:16px}.mv-c{background:#fff;border:1px solid #DCE2F3;border-radius:16px;padding:20px}
.mv-c span{font-size:12px;letter-spacing:.3em;color:#3D6BFF}.mv-c.dark{background:#1C2366;color:#fff;border:0}.mv-c.dark p{color:#C8D5FF}.mv-c.dark span{color:#8FA8F2}
.mv-c p{font-size:16px}
.values{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.values>div{border-top:2px solid #1C2366;padding-top:12px}
.values span{font-size:13px;color:#3D6BFF}.values p{font-size:15px}
.gh-wrap{position:absolute;left:60px;top:90px;width:760px;height:600px;z-index:1}.ghost{width:100%;height:100%}
.ghost .cl{font:400 11px O;fill:#8FA8F2}
.gh-text{position:absolute;right:90px;top:200px;width:380px;z-index:2}
.pat-full{position:absolute;left:0;top:0;width:820px;height:750px;background:#2F45C8}
.pat-full .field{position:absolute;inset:0}
.pat-text{position:absolute;right:90px;top:200px;width:360px}.pat-text h1{color:#fff}
.pcs{display:grid;grid-template-columns:repeat(5,1fr);gap:16px}
.pc{border-radius:16px;overflow:hidden;background:#fff;border:1px solid #DCE2F3;display:flex;flex-direction:column}
.pc-main{height:300px;padding:18px;display:flex;flex-direction:column;justify-content:flex-end;color:#fff}
.pc.light .pc-main{color:#1C2366}.pc-main span{font-size:12px;letter-spacing:.3em;opacity:.8}.pc-main h3{font-size:30px;margin:2px 0 8px}
.pc-main p{font-size:12px;line-height:1.7;color:inherit;opacity:.9;text-align:right}
.pc-t{display:flex;height:70px}.pc-t i{flex:1}.pc-t em{margin:auto;font-size:13px;color:#7F8AB8;font-style:normal}
.ts{display:flex;flex-direction:column}.ts-row{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #DCE2F3;padding:6px 0;gap:30px}
.ts-s{color:#1C2366;line-height:1.25;white-space:nowrap}.ts-m{display:flex;gap:26px;font-size:13px;color:#141938}
.ts-m span{display:flex;flex-direction:column;min-width:74px}.ts-m small{color:#7F8AB8;font-size:11px}
.mock-h{position:absolute;right:90px;top:110px;width:330px;z-index:2}.mock-h h2{font-size:48px;margin:0 0 10px;color:#141938}.mock-h p{font-size:17px}
.st{position:absolute;left:70px;top:110px;width:820px;height:560px}
.lh{position:absolute;left:300px;top:0;width:330px;height:470px;background:#fff;box-shadow:0 30px 60px rgba(20,25,56,.2);padding:28px;transform:rotate(-3deg)}
.lh-ttl{margin-top:30px;font-size:20px;font-weight:700;color:#1C2366}.lh-l{position:absolute;top:150px;left:28px;right:28px;display:flex;flex-direction:column;gap:10px}
.lh-l i{height:7px;background:#E3EAFB;border-radius:4px;display:block}.lh-f{position:absolute;left:0;right:0;bottom:0;height:34px}
.env{position:absolute;left:0;top:250px;width:400px;height:240px;border-radius:6px;overflow:hidden;box-shadow:0 30px 60px rgba(7,11,36,.3);transform:rotate(4deg)}
.env .field{position:absolute;inset:0;width:100%;height:100%}
.env-flap{position:absolute;left:0;right:0;top:0;height:120px;background:linear-gradient(170deg,rgba(255,255,255,.14),transparent);clip-path:polygon(0 0,100% 0,50% 100%)}
.env-m{position:absolute;right:26px;bottom:24px;height:46px}
.bcs{position:absolute;left:560px;top:270px;display:flex;flex-direction:column;gap:18px}
.bc2{width:300px;height:172px;border-radius:10px;position:relative;overflow:hidden;box-shadow:0 24px 44px rgba(7,11,36,.25)}
.bc2.dark{transform:rotate(-6deg) translateX(-30px)}.bc2.white{background:#fff;padding:20px;transform:rotate(2deg)}
.bc-fp{position:absolute;inset:0;opacity:.8}.bc-fp svg{width:100%;height:100%}.bc-m{position:absolute;top:20px;right:20px;height:34px}
.who2{position:absolute;bottom:18px;right:20px;display:flex;flex-direction:column}.who2 b{font-size:18px}.who2 small{font-size:12px}
.bds{position:absolute;left:120px;top:60px;display:flex;gap:70px}
.bd-wrap{position:relative;width:250px;height:640px;display:flex;flex-direction:column;align-items:center}
.strap{width:34px;height:250px;border-radius:0 0 4px 4px}.strap.ind{background:linear-gradient(#141938,#1C2366)}.strap.sky{background:linear-gradient(#2847AC,#3D6BFF)}
.clip{width:46px;height:30px;background:linear-gradient(#C8CFE0,#8E97B0);border-radius:6px;margin-top:-6px}
.bd{width:250px;height:370px;background:#fff;border-radius:18px;margin-top:-4px;box-shadow:0 30px 60px rgba(7,11,36,.25);overflow:hidden;display:flex;flex-direction:column;align-items:center}
.bd:nth-child(odd){transform:rotate(-2deg)}
.bd-top{position:relative;width:100%;height:120px;background:linear-gradient(125deg,#070B24,#1C2366 55%,#2F45C8)}.bd.sky .bd-top{background:linear-gradient(125deg,#1C2366,#3D6BFF)}
.bd-top .field{position:absolute;inset:0;width:100%;height:100%}.bd-m{position:absolute;right:18px;top:18px;height:34px}
.bd-ph{width:96px;height:96px;border-radius:50%;background:#E3EAFB;color:#8FA8F2;margin-top:-48px;border:5px solid #fff;display:flex;align-items:center;justify-content:center;position:relative}
.bd-ph svg{width:56px}.bd b{font-size:24px;margin-top:12px;color:#141938}.bd small{font-size:15px}
.bd-b{margin-top:auto;width:100%;text-align:center;padding:12px;font-size:11px;letter-spacing:.3em;color:#7F8AB8;border-top:1px dashed #DCE2F3}
.ws{position:absolute;left:70px;top:90px;width:860px;height:600px}
.ws-apron{position:absolute;left:330px;top:20px;width:320px;filter:drop-shadow(0 30px 40px rgba(7,11,36,.35))}.apron{width:100%}
.tag-wrap{position:absolute;left:90px;top:40px;width:200px;transform:rotate(-8deg)}
.string{width:2px;height:90px;background:#8E97B0;margin:0 auto}
.htag{position:relative;background:#fff;border-radius:14px 14px 6px 6px;padding:40px 20px 22px;box-shadow:0 24px 40px rgba(7,11,36,.22);display:flex;flex-direction:column;align-items:center}
.hole{position:absolute;top:14px;width:14px;height:14px;border-radius:50%;background:#D9E0F3;box-shadow:inset 0 1px 2px rgba(0,0,0,.2)}
.tg-m{height:46px}.htag b{font-size:28px;color:#141938;margin-top:8px}.htag small{font-size:13px;margin-bottom:14px}
.tg-l{width:100%;display:flex;justify-content:space-between;font-size:13px;color:#525A7F;border-top:1px solid #E3EAFB;padding:6px 0}
.spool{position:absolute;left:110px;top:430px;width:130px;display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 20px 26px rgba(7,11,36,.3))}
.sp-top,.sp-bot{width:130px;height:18px;border-radius:50%;background:#C8CFE0}
.sp-body{position:relative;width:110px;height:130px;margin:-9px 0;overflow:hidden}
.sp-thread{position:absolute;inset:0;background:repeating-linear-gradient(170deg,#3D6BFF 0 3px,#2F45C8 3px 6px)}
.sp-label{position:absolute;left:0;right:0;top:40px;height:50px;display:flex;align-items:center;justify-content:center}.sp-m{height:28px}
.wall{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 30%,#1C2366 0,#0B1033 45%,#070B24 80%)}
.sg{position:absolute;left:120px;top:170px;z-index:2}
.sg-box{background:#1C2366;padding:44px 60px;border-radius:12px;box-shadow:0 0 80px rgba(61,107,255,.55),0 0 0 1px rgba(143,168,242,.35) inset}
.sg-light{position:absolute;left:-60px;right:-60px;bottom:-120px;height:120px;background:radial-gradient(ellipse at top,rgba(61,107,255,.45),transparent 70%)}
.sg-txt{position:absolute;right:90px;bottom:120px;width:360px;z-index:2}.sg-txt h2{font-size:44px;margin:0 0 10px}
.pg.mist .apps,.pg.mist .prints{justify-content:flex-start;padding:30px 360px 0 0;gap:34px;transform:scale(.92);transform-origin:left center}
.thx-mark{position:absolute;left:110px;top:150px;width:440px;z-index:2}.thx-mark svg{width:100%}
.thx-t{position:absolute;right:90px;top:170px;font-size:200px;margin:0;color:#141938;z-index:2;line-height:1.1}
.thx-f{position:absolute;right:90px;left:90px;bottom:56px;display:flex;gap:80px;border-top:1px solid #141938;padding-top:16px;z-index:2}
.thx-f div{display:flex;flex-direction:column}.thx-f small{color:#525A7F}.thx-f b{color:#141938;font-size:18px}
"""


def main():
    css = G.CSS % dict(INDIGO=I.INDIGO, NIGHT=I.NIGHT, SKY=I.SKY, CLOUD=I.CLOUD, STITCH=I.STITCH)
    html = ('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>هوية سحاب</title>'
            f"<style>{css}{CSS}</style></head><body>{''.join(build())}</body></html>")
    out = os.path.join(G.ROOT, "guidelines.html")
    open(out, "w").write(html)
    print("wrote", out)


if __name__ == "__main__":
    main()
