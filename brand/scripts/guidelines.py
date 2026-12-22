"""Build the Sahab brand book: brand/guidelines.html (render with brand/scripts/render-guidelines.mjs)."""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import identity as I  # noqa: E402
import json  # noqa: E402

SYSTEM = json.load(open(os.path.join(I.ROOT, "system.json")))
TOKENS = json.load(open(os.path.join(I.ROOT, "tokens.json")))
AR_DIGITS = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")


def icon(name, size=40):
    s = open(os.path.join(I.ROOT, "icons", f"{name}.svg")).read().strip()
    return s.replace('width="24" height="24"', f'width="{size}" height="{size}"', 1)


ROOT = I.ROOT
LOGO = os.path.join(ROOT, "logo")


def svg_file(name):
    s = open(os.path.join(LOGO, name)).read().strip()
    return s


def inline(name, cls="", style=""):
    s = svg_file(name)
    return s.replace("<svg ", f'<svg class="{cls}" style="{style}" ', 1)


def threads_field(w, h, n=26, light=True, dot=True, uid="tf"):
    """The graphic device: a bundle of threads sweeping right to left, gathering at the stitch."""
    import math
    out = []
    gx, gy = w * 0.18, h * 0.62
    for i in range(n):
        t = i / (n - 1)
        sx = w * (0.38 + 0.66 * t)
        sy = -10 + h * 0.15 * math.sin(t * 3.1)
        c1 = (sx - w * 0.18, h * (0.55 + 0.4 * t))
        c2 = (gx + w * 0.12 + w * 0.2 * t, gy + h * (0.25 + 0.15 * t))
        col = "rgba(255,255,255,.55)" if light else "rgba(28,35,102,.28)"
        out.append(f'<path d="M {sx:.1f} {sy:.1f} C {c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {gx:.1f} {gy:.1f}" '
                   f'fill="none" stroke="{col}" stroke-width="{1.1 if light else 1}"/>')
    if dot:
        out.append(f'<circle cx="{gx - 16:.1f}" cy="{gy - 14:.1f}" r="7" fill="{I.STITCH}"/>')
    return f'<svg viewBox="0 0 {w} {h}" preserveAspectRatio="xMidYMid slice" class="field">' + "".join(out) + "</svg>"


SWATCHES = [
    ("ليل", "Night", I.NIGHT, "7, 11, 36", "90 85 40 75", "أعمق درجة، للخلفيات الكبيرة والنصوص الطويلة على الفاتح"),
    ("نيلي", "Indigo", I.INDIGO, "28, 35, 102", "100 90 15 20", "اللون الأساسي للعلامة والنصوص والعناوين"),
    ("سماوي", "Sky", I.SKY, "61, 107, 255", "78 58 0 0", "لون الحركة: الأزرار والروابط ورؤوس الإبر"),
    ("غيمي", "Cloud", I.CLOUD, "143, 168, 242", "42 28 0 0", "الخيوط على الخلفيات الداكنة، والرسوم المساندة"),
    ("ضباب", "Mist", I.MIST, "227, 234, 251", "10 5 0 0", "خلفيات الصفحات والبطاقات"),
    ("غرزة", "Stitch", I.STITCH, "232, 85, 62", "0 78 78 0", "للغرزة فقط: نقطة واحدة في التصميم، ولا تتجاوز ٢٪ من مساحته"),
]


def page(cls, body, foot_r="", foot_l="SAHAB", num=None):
    n = f'<span>{foot_r}</span>' if foot_r else "<span></span>"
    lc = "lat" if foot_l.isascii() else "ar"
    return f'<section class="pg {cls}">{body}<footer>{n}<span class="{lc}">{foot_l}</span></footer></section>'


def build():
    P = []
    # 1 cover
    P.append(page("dark cover", threads_field(1334, 750, dot=False) +
                  f'<div class="cover-in">{inline("sahab-logo-vertical-reverse.svg", "cov-logo")}'
                  f'<p class="cov-sub">دليل الهوية البصرية</p></div>',
                  "", "SAHAB · BRAND GUIDELINES · 2026"))
    # 2 concept
    P.append(page("light", f'''
      <div class="lbl lat">01 · CONCEPT</div>
      <h1>الفكرة</h1>
      <div class="concept">
        <div class="c-mark">{inline("sahab-mark.svg")}</div>
        <div class="c-text">
          <div class="idea"><h3>ثلاث إبر</h3><p>أسنان حرف السين في «سحاب» هي ثلاث إبر، تكبر من اليمين إلى اليسار مثل إنتاج يزيد يومًا بعد يوم</p></div>
          <div class="idea"><h3>خيوط تكتب الحرف</h3><p>من كل إبرة خيطان، والخيوط الستة غرز جارية: تظهر فوق القماش وتختفي تحته، ثم تُشدّ معًا قبل الغرزة. الحرف كله مخيط</p></div>
          <div class="idea"><h3>الغرزة</h3><p>كل الخيوط تلتقي في نقطة واحدة مرجانية: الغرزة. هي القطعة التي تُحسب، وهي النقطة الوحيدة الملونة في كل تصميم</p></div>
        </div>
      </div>''', "الفكرة . ٢"))
    # 3 primary logo
    P.append(page("light center", f'''
      <div class="lbl lat">02 · LOGO</div>
      <div class="hero-logo">{inline("sahab-logo.svg")}</div>
      <p class="cap">الشعار الأفقي الأساسي: الرمز، ثم خط فاصل رفيع، ثم الاسم بالعربي فوق اللاتيني بعرض واحد</p>''',
                  "الشعار . ٣"))
    # 4 construction
    P.append(page("light", f'''
      <div class="lbl lat">CONSTRUCTION</div>
      <h1>البناء والمساحة</h1>
      <div class="cons">
        <div class="cons-box">
          <div class="clear">{inline("sahab-logo.svg")}</div>
          <span class="x x1">x</span><span class="x x2">x</span><span class="x x3">x</span><span class="x x4">x</span>
        </div>
        <div class="cons-notes">
          <div><h3>وحدة القياس x</h3><p>x هي ارتفاع حرف الحاء في الاسم. المساحة الخالية حول الشعار لا تقل عن x من كل جهة</p></div>
          <div><h3>ثلاث إبر وستة خيوط</h3><p>الإبر بعرض واحد، والخيوط بسماكة واحدة، وكل الخيوط تنتهي في نقطة واحدة تحت الغرزة</p></div>
          <div><h3>أصغر مقاس</h3>
            <div class="mins">
              <div>{inline("sahab-logo.svg", "", "height:30px")}<small>الأفقي: 120px · 30mm</small></div>
              <div>{inline("sahab-mark.svg", "", "height:32px")}<small>الرمز: 32px · 9mm</small></div>
              <div>{inline("sahab-mark-small.svg", "", "height:20px")}<small>أصغر من 32px: النسخة المبسطة</small></div>
            </div></div>
        </div>
      </div>''', "الشعار . ٤"))
    # 5 versions light
    P.append(page("light", f'''
      <div class="lbl lat">VERSIONS · LIGHT</div>
      <h1>النسخ على الخلفيات الفاتحة</h1>
      <div class="grid g3">
        <div class="tile w"><div class="tv">{inline("sahab-logo.svg", "", "width:80%")}</div><small>أفقي أساسي</small></div>
        <div class="tile w"><div class="tv">{inline("sahab-logo-vertical.svg", "", "height:84%")}</div><small>عمودي</small></div>
        <div class="tile w"><div class="tv">{inline("sahab-logo-tagline.svg", "", "width:80%")}</div><small>مع العبارة، للسندات والتقارير</small></div>
        <div class="tile w"><div class="tv">{inline("sahab-mark.svg", "", "height:56%")}</div><small>الرمز</small></div>
        <div class="tile w"><div class="tv">{inline("sahab-mark-small.svg", "", "height:30%")}</div><small>الرمز الصغير</small></div>
        <div class="tile w"><div class="tv">{inline("sahab-logo-mono.svg", "", "width:80%")}</div><small>لون واحد، للأختام والطباعة الحرارية</small></div>
      </div>''', "الشعار . ٥"))
    # 6 versions dark
    P.append(page("light", f'''
      <div class="lbl lat">VERSIONS · DARK</div>
      <h1>النسخ على الخلفيات الداكنة</h1>
      <div class="grid g3">
        <div class="tile grad"><div class="tv">{inline("sahab-logo-reverse.svg", "", "width:80%")}</div><small>على التدرج</small></div>
        <div class="tile" style="background:{I.NIGHT}"><div class="tv">{inline("sahab-logo-reverse.svg", "", "width:80%")}</div><small>على الليل</small></div>
        <div class="tile" style="background:{I.INDIGO}"><div class="tv">{inline("sahab-logo-reverse.svg", "", "width:80%")}</div><small>على النيلي</small></div>
        <div class="tile" style="background:{I.SKY}"><div class="tv">{inline("sahab-logo-mono-white.svg", "", "width:80%")}</div><small>على السماوي: أبيض فقط</small></div>
        <div class="tile" style="background:{I.STITCH}"><div class="tv">{inline("sahab-logo-mono-white.svg", "", "width:80%")}</div><small>على المرجاني: أبيض فقط</small></div>
        <div class="tile" style="background:#3a3f55"><div class="tv">{inline("sahab-logo-vertical-reverse.svg", "", "height:84%")}</div><small>عمودي على الرمادي</small></div>
      </div>''', "الشعار . ٦"))
    # 7 don'ts
    lg = lambda st: inline("sahab-logo.svg", "", f"width:78%;{st}")
    P.append(page("light", f'''
      <div class="lbl lat">MISUSE</div>
      <h1>الاستخدامات الخاطئة</h1>
      <div class="grid g3 donts">
        <div class="tile w"><div class="tv">{lg("transform:scaleX(1.35)")}</div><small>لا تمطّه</small></div>
        <div class="tile w"><div class="tv">{lg("filter:hue-rotate(140deg)")}</div><small>لا تغيّر ألوانه</small></div>
        <div class="tile w"><div class="tv">{lg("transform:rotate(-12deg)")}</div><small>لا تدوّره</small></div>
        <div class="tile busy"><div class="tv">{lg("")}</div><small>لا تضعه على خلفية مزدحمة</small></div>
        <div class="tile w"><div class="tv">{lg("filter:drop-shadow(6px 8px 4px rgba(0,0,0,.45))")}</div><small>لا تضف ظلالًا</small></div>
        <div class="tile w"><div class="tv"><span class="retype">سحاب SAHAB</span></div><small>لا تكتب الاسم بخط آخر</small></div>
      </div>''', "الشعار . ٧"))
    # 8 palette
    sw = "".join(
        f'<div class="sw"><div class="chip" style="background:{h}{";border:1px solid #d5dbef" if h == I.MIST else ""}"></div>'
        f'<h3>{ar} <span class="lat">{en}</span></h3><p class="lat code">{h}<br>RGB {rgb}<br>CMYK {cmyk}</p><p class="use">{use}</p></div>'
        for ar, en, h, rgb, cmyk, use in SWATCHES)
    P.append(page("light", f'''
      <div class="lbl lat">03 · COLOUR</div>
      <h1>الألوان</h1>
      <div class="pal">{sw}</div>
      <p class="note">قيم CMYK تقريبية، وتُعتمد بعد تجربة طباعة. النسبة: ٦٠٪ ضباب وأبيض، ٣٠٪ نيلي وليل، ١٠٪ سماوي وغيمي، والغرزة نقطة واحدة فقط</p>''',
                  "الألوان . ٨"))
    # 9 gradient
    P.append(page("light", f'''
      <h1>تدرج سحاب</h1>
      <div class="gbar"><span>{I.NIGHT}</span><span>{I.INDIGO}</span><span>{I.SKY}</span><span>{I.CLOUD}</span></div>
      <p class="body">تدرج من الليل إلى النيلي ثم السماوي، كأن الغيمة تضيء. يُستخدم للأغلفة وشاشة الدخول ورأس التطبيق والواجهات الكبيرة، وفوقه الشعار بالأبيض</p>''',
                  "الألوان . ٩", "SIGNATURE GRADIENT · 125°"))
    # 10 type
    P.append(page("dark plain", f'''
      <div class="types">
        <div class="tcol"><div class="lbl lat">ARABIC · GAMILA ARABIC</div><div class="big">سحاب</div>
          <p>أ ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي ٠١٢٣٤٥٦٧٨٩</p><small>خفيف · عادي · متوسط · عريض</small></div>
        <div class="tcol lat-col"><div class="lbl lat">LATIN · OUTFIT</div><div class="big lat">Aa</div>
          <p class="lat">ABCDEFGHIJKLMNOPQRSTUVWXYZ<br>abcdefghijklmnopqrstuvwxyz 0123456789</p><small class="lat">Light · Regular · Medium · SemiBold</small></div>
      </div>''', "الخطوط . ١٠", "جميلة للعربي دائمًا، وأوتفت للاتيني فقط لأن جميلة بلا حروف لاتينية"))
    # 11 type scale
    P.append(page("light", '''
      <div class="lbl lat">TYPE SCALE</div>
      <div class="scale">
        <div><span class="lat">H1 · Bold · 88 / 1.1</span><b style="font-size:88px;font-weight:700">كل غرزة محسوبة</b></div>
        <div><span class="lat">H2 · Bold · 56 / 1.15</span><b style="font-size:56px;font-weight:700">إنتاج اليوم</b></div>
        <div><span class="lat">H3 · Medium · 36 / 1.3</span><b style="font-size:36px;font-weight:500">رصيدك ٤٢٠ قطعة</b></div>
        <div><span class="lat">Body · Regular · 24 / 1.7</span><b style="font-size:24px;font-weight:400">تم اعتماد إنتاجك، وأضيفت القطع إلى رصيدك</b></div>
        <div><span class="lat">Label · Outfit · 18 · +6</span><b class="lat lab">SECTION LABEL</b></div>
      </div>''', "الخطوط . ١١"))
    # 12 slogan
    P.append(page("light center", '''
      <div class="lbl lat">SLOGAN</div>
      <h2 class="slogan">كل غرزة محسوبة<i class="sdot"></i></h2>
      <p class="sub2">سحاب، مصنع خياطة</p>
      <p class="cap">الأول شعار العلامة، والثاني سطر للسندات والمنشورات</p>''', "السلوغن . ١٢"))
    # 13 graphic element
    P.append(page("dark plain", f'''
      <div class="ge">
        <div class="ge-art grad">{threads_field(560, 520, n=22)}</div>
        <div class="ge-text"><div class="lbl lat">GRAPHIC ELEMENT</div><h1>الخيوط الجارية</h1>
          <div class="ln"></div><h3>حزمة خيوط</h3><p>خيوط رفيعة تجري من اليمين إلى اليسار مثل اتجاه الكتابة، وتلتقي حيث يكون العنوان أو الرقم المهم</p>
          <div class="ln red"></div><h3>الغرزة</h3><p>نقطة مرجانية واحدة عند الالتقاء في كل تصميم، ولا تتجاوز ٢٪ من المساحة</p></div>
      </div>''', "العنصر الجرافيكي . ١٣"))
    # 14 generative fingerprint
    fp = SYSTEM["fingerprints"]
    cards = "".join(f'<div class="fp"><div class="fp-art grad">{f["dark"]}</div><small>{f["label"]}</small></div>' for f in fp)
    P.append(page("light", f'''
      <div class="lbl lat">GENERATIVE · PRODUCTION FINGERPRINT</div>
      <h1>بصمة الإنتاج</h1>
      <p class="body" style="margin:-10px 0 30px">العنصر الجرافيكي يُرسم من بيانات الخياط الحقيقية: كل يوم عمل خيط، وسماكة الخيط وعمق انحنائه بعدد القطع المعتمدة، وكل الخيوط تلتقي عند الغرزة. فلا تتشابه بصمتان، وتظهر في بطاقة الرصيد وفي التقرير الشهري</p>
      <div class="fps">{cards}</div>''', "النظام . ١٤"))
    # 15 motion
    frames = "".join(f'<div class="fr"><img src="pages/motion-{i}.png"><small class="lat">{t}</small><small>{c}</small></div>'
                     for i, (t, c) in enumerate([("0.25s", "الإبر تنهض"), ("0.8s", "الخيوط تُسحب"), ("1.25s", "القوس يكتمل"), ("1.55s", "الغرزة تُعقد"), ("2.4s", "الاسم يصل")], 1))
    P.append(page("dark plain", f'''
      <div class="lbl lat">MOTION</div>
      <h1>الحركة</h1>
      <div class="frames">{frames}</div>
      <div class="mo-notes">
        <div><h3>مرة واحدة</h3><p>الشعار يُبنى مرة واحدة عند فتح التطبيق، ثم يسكن</p></div>
        <div><h3>منحنيان فقط</h3><p class="lat" style="text-align:right">thread: cubic-bezier(.65,0,.35,1)<br>stitch: cubic-bezier(.34,1.56,.64,1)</p></div>
        <div><h3>احترام الإعداد</h3><p>من يطلب تقليل الحركة في جهازه يرى الشعار ثابتًا مباشرة</p></div>
      </div>''', "النظام . ١٥"))
    # 16 icons
    names = {"menu": "القائمة", "bell": "الإشعارات", "home": "الرئيسية", "needle": "سجّل إنتاج", "list": "تسجيلاتي", "statement": "كشف الحساب",
             "wallet": "السحبيات", "megaphone": "القرارات", "review": "المراجعة", "tailors": "الخياطون", "scissors": "تالف وغرامة", "tag": "الأصناف",
             "gauge": "لوحة المتابعة", "chart": "التقارير", "shield": "الصلاحيات", "sliders": "الإعدادات", "clock": "سجل العمليات", "user": "حسابي",
             "logout": "خروج", "warning": "تنبيه"}
    grid = "".join(f'<div class="ico">{icon(n)}<small>{names.get(n, n)}</small></div>' for n in SYSTEM["icons"])
    P.append(page("light", f'''
      <div class="lbl lat">ICONOGRAPHY</div>
      <h1>الأيقونات</h1>
      <div class="icons-grid">{grid}</div>
      <p class="note">شبكة 24، سماكة 1.75، أطراف مستديرة مثل الخيط، والنقاط الممتلئة غرز صغيرة. لون واحد دائمًا، يأخذ لون النص المحيط (<span class="lat">currentColor</span>)</p>''', "النظام . ١٦"))
    # 17 tokens
    def scale_row(name):
        cells = "".join(f'<div class="cell" style="background:{h};color:{"#fff" if int(k) >= 500 else "#1C2366"}"><b class="lat">{k}</b><span class="lat">{h}</span></div>'
                        for k, h in TOKENS["color"][name].items())
        return f'<div class="srow"><h3 class="lat">{name}</h3><div class="cells">{cells}</div></div>'
    checks = "".join(f'<div class="chk" style="background:{c["bgHex"]};color:{c["fgHex"]}"><b>نص</b><span class="lat">{c["ratio"]}:1 ✓</span></div>'
                     for c in SYSTEM["contrast"][:10])
    P.append(page("light", f'''
      <div class="lbl lat">DESIGN TOKENS</div>
      <h1>الرموز الرقمية</h1>
      {scale_row("indigo")}{scale_row("sky")}
      <div class="checks">{checks}</div>
      <p class="note">مصدر واحد: <span class="lat">brand/tokens.json</span> يولّد متغيرات التطبيق، واختبار آلي يرفض أي لون نص تباينه أقل من <span class="lat">4.5:1 (WCAG AA)</span></p>''', "النظام . ١٧"))
    # 18 digital applications
    P.append(page("mist", f'''
      <div class="pill">التطبيق والواتساب . ١٨</div>
      <div class="apps">
        <div class="phone"><div class="scr">
          <div class="app-h grad">{inline("sahab-logo-reverse.svg", "", "height:30px")}<div class="th"></div></div>
          <div class="app-b"><p class="hi">مساء الخير يا سالم</p>
            <div class="card"><div class="card-fp">{fp[1]["dark"]}</div><small>رصيدك الحالي</small><b class="lat">420</b><small>قطعة · <span class="lat">1,260</span> ريال</small></div>
            <div class="btn">سجّل إنتاج اليوم</div>
            <div class="row"><span>ثوب رجالي</span><span class="ok">معتمد</span></div>
            <div class="row"><span>عباية</span><span class="wait">بانتظار المراجعة</span></div></div></div></div>
        <div class="icons">
          <div class="ic">{inline("sahab-symbol.svg", "", "width:132px")}<small>أيقونة التطبيق</small></div>
          <div class="ic">{inline("sahab-symbol-small.svg", "", "width:48px")}<small>المقاس الصغير</small></div>
        </div>
        <div class="wa"><div class="wa-h">{inline("sahab-symbol.svg", "", "width:38px")}<b>سحاب</b></div>
          <div class="bub">✅ تم اعتماد إنتاجك<br>ثوب رجالي: <span class="lat">24</span> قطعة<br>رصيدك الآن <span class="lat">420</span> قطعة</div>
          <div class="bub">🧾 سند صرف رقم ص-<span class="lat">0042</span><br>المبلغ <span class="lat">500</span> ريال</div></div>
      </div>''', "", "SAHAB"))
    # 19 print applications
    P.append(page("mist", f'''
      <div class="pill">المطبوعات . ١٩</div>
      <div class="prints">
        <div class="paper">{inline("sahab-logo-tagline.svg", "", "height:60px")}
          <div class="ph"><b>سند صرف</b><span class="lat">ص-0042</span></div><div class="pl"></div>
          <div class="trow"><span>الخياط</span><span>سالم العتيبي</span></div><div class="trow"><span>المبلغ</span><span class="lat">500.00</span></div>
          <div class="trow"><span>التاريخ</span><span class="lat">2026/12/22</span></div>
          <div class="lines"><i></i><i></i><i style="width:70%"></i></div>
          <div class="pfoot grad"><span>الرياض · المملكة العربية السعودية</span></div></div>
        <div class="cards">
          <div class="bc dark grad">{threads_field(380, 220, n=16, dot=False)}{inline("sahab-mark-reverse.svg", "bcm", "height:44px")}</div>
          <div class="bc white">{inline("sahab-logo.svg", "", "height:42px")}<div class="who"><b>سالم العتيبي</b><small>مشرف الإنتاج</small><small class="lat">+966 5X XXX XXXX</small></div></div>
        </div>
        <div class="label grad">{inline("sahab-mark-reverse.svg", "", "height:46px")}<b>سحاب</b><small class="lat">SAHAB</small></div>
      </div>''', "", "SAHAB"))
    # 20 closing
    P.append(page("dark cover", threads_field(1334, 750, n=30, dot=False) +
                  f'<div class="cover-in">{inline("sahab-mark-reverse.svg", "", "height:150px")}'
                  f'<p class="cov-slogan">كل غرزة محسوبة</p></div><div class="thanks">شكرًا</div>', "", "SAHAB · 2026"))
    return P


CSS = """
@font-face{font-family:G;src:url(../assets/fonts/GamilaArabic-Light.ttf);font-weight:300}
@font-face{font-family:G;src:url(../assets/fonts/GamilaArabic-Regular.ttf);font-weight:400}
@font-face{font-family:G;src:url(../assets/fonts/GamilaArabic-Medium.ttf);font-weight:500}
@font-face{font-family:G;src:url(../assets/fonts/GamilaArabic-Bold.ttf);font-weight:700}
@font-face{font-family:O;src:url(../assets/fonts/outfit/Outfit-Light.ttf);font-weight:300}
@font-face{font-family:O;src:url(../assets/fonts/outfit/Outfit-Regular.ttf);font-weight:400}
@font-face{font-family:O;src:url(../assets/fonts/outfit/Outfit-Medium.ttf);font-weight:500}
@page{size:1334px 750px;margin:0}
*{box-sizing:border-box}
body{margin:0;font-family:G,sans-serif;direction:rtl;color:%(INDIGO)s;background:#888}
.lat{font-family:O,sans-serif;direction:ltr;unicode-bidi:isolate}
.pg{width:1334px;height:750px;position:relative;overflow:hidden;padding:84px 90px;page-break-after:always;background:#F6F8FD}
.pg.dark{background:%(NIGHT)s;color:#fff}.pg.mist{background:#E6EBF7}
.grad,.cover{background:linear-gradient(125deg,%(NIGHT)s 0%%,%(INDIGO)s 55%%,#2F45C8 100%%)}
footer{position:absolute;bottom:44px;left:90px;right:90px;display:flex;justify-content:space-between;font-size:16px;color:#7F8AB8}
footer .lat{letter-spacing:.3em;font-size:13px}
.dark footer{color:#8FA8F2}
.lbl{font-size:14px;letter-spacing:.3em;color:%(STITCH)s;margin-bottom:10px}
h1{font-size:62px;margin:0 0 30px;font-weight:700;line-height:1.2}
h3{margin:0 0 6px;font-size:24px;font-weight:700}
p{margin:0;font-size:20px;line-height:1.65;color:#4B5585}
.dark p{color:#C9D3F2}
.field{position:absolute;inset:0;width:100%%;height:100%%}
.cover-in{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px}
.cov-logo{height:300px}.cov-sub{font-size:26px;color:#E3EAFB;font-weight:300}
.cov-slogan{font-size:38px;color:#fff;font-weight:500}
.thanks{position:absolute;right:90px;bottom:80px;font-size:74px;font-weight:300}
.concept{display:flex;gap:70px;align-items:center}
.c-mark svg{width:420px}
.c-text{display:flex;flex-direction:column;gap:26px;flex:1}
.idea{border-top:1px solid #C9D3F2;padding-top:16px}
.center{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.center .lbl{position:absolute;top:84px;right:90px}
.hero-logo svg{width:760px}.cap{margin-top:46px;font-size:19px;color:#7F8AB8}
.cons{display:flex;gap:56px}
.cons-box{position:relative;width:640px;height:420px;border:1px dashed #9DACDD;display:flex;align-items:center;justify-content:center;background:repeating-linear-gradient(90deg,transparent 0 39px,rgba(61,107,255,.08) 39px 40px),repeating-linear-gradient(0deg,transparent 0 39px,rgba(61,107,255,.08) 39px 40px)}
.clear{padding:58px;outline:1.5px solid %(SKY)s}.clear svg{width:440px;display:block}
.x{position:absolute;font:500 18px O;color:%(SKY)s}.x1{top:70px;left:50%%}.x2{bottom:70px;left:50%%}.x3{right:62px;top:50%%}.x4{left:62px;top:50%%}
.cons-notes{flex:1;display:flex;flex-direction:column;gap:24px}
.mins{display:flex;gap:28px;align-items:flex-end;margin-top:10px}.mins div{display:flex;flex-direction:column;gap:8px;align-items:flex-start}
small{font-size:15px;color:#7F8AB8}
.grid{display:grid;gap:18px}.g3{grid-template-columns:repeat(3,1fr)}
.tile{height:220px;border-radius:14px;position:relative;display:flex;flex-direction:column;overflow:hidden}
.tile.w{background:#fff;border:1px solid #DCE2F3}
.tv{flex:1;display:flex;align-items:center;justify-content:center;min-height:0}
.tv svg{max-height:150px}
.tile small{position:absolute;bottom:10px;right:14px}
.tile:not(.w) small{color:#DCE3FA}
.donts .tile::after{content:"";position:absolute;top:12px;left:12px;width:26px;height:26px;border-radius:50%%;background:%(STITCH)s;
  -webkit-mask:linear-gradient(45deg,transparent 45%%,#000 45%% 55%%,transparent 55%%),linear-gradient(-45deg,transparent 45%%,#000 45%% 55%%,transparent 55%%)}
.donts .tile::before{content:"✕";position:absolute;top:10px;left:16px;font:700 20px O;color:%(STITCH)s}
.busy{background:repeating-linear-gradient(35deg,#E8553E 0 14px,#3D6BFF 14px 28px,#F3D36B 28px 42px)}
.retype{font-family:Georgia,serif;font-size:46px;font-style:italic;color:%(INDIGO)s}
.pal{display:grid;grid-template-columns:repeat(6,1fr);gap:18px}
.chip{height:200px;border-radius:14px;margin-bottom:14px}
.sw h3{font-size:22px}.sw h3 .lat{font-size:13px;letter-spacing:.2em;color:#7F8AB8;font-weight:400}
.code{font-size:13px;line-height:1.7;color:#4B5585;text-align:right}.use{font-size:14px;line-height:1.5;margin-top:6px}
.note{margin-top:22px;font-size:15px;color:#7F8AB8}
.gbar{height:300px;border-radius:6px;background:linear-gradient(90deg,%(NIGHT)s,%(INDIGO)s 35%%,%(SKY)s 72%%,%(CLOUD)s);display:flex;justify-content:space-between;align-items:flex-end;padding:22px;direction:ltr}
.gbar span{font:400 16px O;color:#fff}.gbar span:last-child{color:%(INDIGO)s}
.body{margin-top:30px;max-width:720px}
.plain{padding-top:110px}
.types{display:flex;gap:70px}.tcol{flex:1;border-top:1px solid #2A3170;padding-top:20px}
.big{font-size:170px;font-weight:700;line-height:1.1;margin:0 0 70px}.big.lat{font-weight:500;text-align:right}
.lat-col{text-align:left}.lat-col p,.lat-col small{text-align:left;display:block}
.tcol p{font-size:20px;color:#DCE3FA;line-height:1.6}
.scale{display:flex;flex-direction:column}.scale div{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #DCE2F3;padding:8px 0}
.scale span{font-size:15px;color:#7F8AB8;order:2}.scale b{line-height:1.25}.lab{font-size:18px;letter-spacing:.3em;color:%(STITCH)s;font-weight:400}
.slogan{font-size:104px;margin:0;font-weight:700;position:relative;display:inline-block}
.sdot{display:inline-block;width:20px;height:20px;border-radius:50%%;background:%(STITCH)s;margin-right:14px;vertical-align:middle}
.sub2{font-size:32px;margin-top:18px;color:#4B5585}
.ge{display:flex;gap:70px;align-items:center;margin-top:-26px}
.ge-art{width:560px;height:520px;position:relative;border-radius:4px;overflow:hidden;flex:none}
.ge-text{flex:1}.ln{height:1px;background:%(SKY)s;margin:18px 0}.ln.red{background:%(STITCH)s}
.pill{position:absolute;top:40px;right:60px;background:#F6F8FD;border-radius:22px;padding:8px 26px;font-size:20px}
.apps{display:flex;gap:56px;align-items:center;justify-content:center;height:100%%;padding-top:30px}
.phone{width:300px;height:600px;border-radius:44px;background:#0b0f2a;padding:12px;box-shadow:0 30px 60px rgba(7,11,36,.3)}
.scr{width:100%%;height:100%%;border-radius:34px;overflow:hidden;background:#F2F4FA}
.app-h{padding:44px 18px 0}.th{height:10px;margin:14px -18px 0;background:linear-gradient(to left,#3D6BFF,#8FA8F2) 0 3px/100%% 1.5px no-repeat,linear-gradient(to left,#3D6BFF,#8FA8F2) 0 7px/100%% 1.5px no-repeat}
.app-b{padding:16px;display:flex;flex-direction:column;gap:12px}.hi{font-size:17px;color:%(INDIGO)s;font-weight:500}
.card{position:relative;overflow:hidden;background:linear-gradient(125deg,%(NIGHT)s,%(INDIGO)s 55%%,#2F45C8);color:#fff;border-radius:16px;padding:14px;display:flex;flex-direction:column}.card b{font:500 44px O;line-height:1.1;position:relative}.card small{color:#C9D3F2;position:relative}
.card-fp{position:absolute;inset:0;opacity:.7}.card-fp svg,.fp-art svg{width:100%%;height:100%%;display:block}
.btn{background:%(SKY)s;color:#fff;border-radius:14px;text-align:center;padding:14px;font-size:18px;font-weight:700}
.row{background:#fff;border-radius:12px;padding:12px;display:flex;justify-content:space-between;font-size:15px}
.ok{color:#127a4a}.wait{color:%(SKY)s}
.icons{display:flex;flex-direction:column;gap:30px;align-items:center}.ic{display:flex;flex-direction:column;align-items:center;gap:10px}
.wa{width:330px;background:#E9E2D8;border-radius:18px;overflow:hidden;box-shadow:0 20px 40px rgba(7,11,36,.15)}
.wa-h{background:#0d4a3f;color:#fff;display:flex;align-items:center;gap:12px;padding:12px 16px;font-size:20px}
.wa-h svg{border-radius:50%%}
.bub{background:#fff;margin:14px;border-radius:12px;padding:12px 14px;font-size:16px;line-height:1.7;color:#1c1e21}
.prints{display:flex;gap:44px;align-items:center;justify-content:center;height:100%%;padding-top:30px}
.paper{width:380px;height:540px;background:#fff;box-shadow:0 30px 50px rgba(7,11,36,.18);padding:30px 30px 0;position:relative;transform:rotate(2deg)}
.ph{display:flex;justify-content:space-between;align-items:baseline;margin-top:26px;font-size:24px}.ph .lat{font-size:16px;color:#7F8AB8}
.pl{height:2px;background:%(INDIGO)s;margin:10px 0 16px}
.trow{display:flex;justify-content:space-between;font-size:16px;padding:8px 0;border-bottom:1px solid #E3EAFB;color:#4B5585}
.lines{margin-top:22px;display:flex;flex-direction:column;gap:10px}.lines i{height:8px;background:#E3EAFB;border-radius:4px;display:block}
.pfoot{position:absolute;left:0;right:0;bottom:0;padding:14px 24px;color:#DCE3FA;font-size:13px}
.cards{display:flex;flex-direction:column;gap:26px}
.bc{width:380px;height:220px;border-radius:10px;position:relative;overflow:hidden;box-shadow:0 20px 40px rgba(7,11,36,.18)}
.bc.dark{transform:rotate(-3deg)}.bcm{position:absolute;top:26px;right:26px}
.bc.white{background:#fff;padding:24px;border-right:6px solid %(SKY)s}
.who{position:absolute;bottom:22px;right:24px;display:flex;flex-direction:column}.who b{font-size:22px}
.label{width:150px;height:300px;border-radius:6px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:#fff;box-shadow:0 20px 40px rgba(7,11,36,.2)}
.fps{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}.fp{display:flex;flex-direction:column;gap:10px}.fp-art{height:260px;border-radius:14px;overflow:hidden}
.frames{display:grid;grid-template-columns:repeat(5,1fr);gap:14px}.fr{display:flex;flex-direction:column;gap:6px}.fr img{width:100%%;border-radius:10px;display:block}
.fr small{color:#8FA8F2}.mo-notes{display:grid;grid-template-columns:repeat(3,1fr);gap:40px;margin-top:40px}.mo-notes>div{border-top:1px solid #2A3170;padding-top:14px}
.icons-grid{display:grid;grid-template-columns:repeat(10,1fr);gap:14px}.ico{background:#fff;border:1px solid #DCE2F3;border-radius:14px;height:118px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:%(INDIGO)s}
.srow{display:flex;align-items:center;gap:20px;margin-bottom:12px}.srow h3{width:70px;font-size:16px;letter-spacing:.2em}.cells{display:flex;flex:1}
.cell{flex:1;height:84px;padding:8px;display:flex;flex-direction:column;justify-content:space-between}.cell b{font-size:14px}.cell span{font-size:10px}
.cell:first-child{border-radius:0 10px 10px 0}.cell:last-child{border-radius:10px 0 0 10px}
.checks{display:grid;grid-template-columns:repeat(10,1fr);gap:8px;margin-top:24px}.chk{border-radius:10px;height:74px;display:flex;flex-direction:column;align-items:center;justify-content:center;border:1px solid #DCE2F3}.chk span{font-size:12px}
.label b{font-size:34px}.label small{color:#8FA8F2;letter-spacing:.4em}
"""


def main():
    css = CSS % dict(INDIGO=I.INDIGO, NIGHT=I.NIGHT, SKY=I.SKY, CLOUD=I.CLOUD, STITCH=I.STITCH)
    html = ('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>هوية سحاب</title>'
            f"<style>{css}</style></head><body>{''.join(build())}</body></html>")
    out = os.path.join(ROOT, "guidelines.html")
    open(out, "w").write(html)
    print("wrote", out)


if __name__ == "__main__":
    import book  # the editorial edition wraps these pages
    book.main()
