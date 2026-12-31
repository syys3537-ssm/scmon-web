"""make-fonts.sh から呼ぶ。"""
import os, re, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.subset import Subsetter, Options
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(os.environ.get("SCMON_DIR", ROOT.parent / "SCMON")) / "store_screenshots/fonts"
OUT = ROOT / "public/fonts"

def used():
    """文言と部品に出てくる字（コメントの字も入るが 害は無い）+ ASCII + 名前の入力に使う かな"""
    text = "".join(p.read_text() for p in [ROOT / "src/lib/copy.ts", ROOT / "src/lib/site.ts", *ROOT.glob("src/components/*.astro")])
    text = re.sub(r"/\*.*?\*/|^\s*//.*$|<!--.*?-->", "", text, flags=re.S | re.M)
    kana = "".join(chr(c) for c in [*range(0x3041, 0x3097), *range(0x30A1, 0x30FB), 0x30FC])
    return sorted({c for c in text + kana + "".join(map(chr, range(32, 127))) + "、。！？「」・×○●→←↑↓…％" if ord(c) >= 32})

N, SUB, RIGHT, DOWN = 16, 4, 2, 1   # 1 点を 4 分割し、右へ 2/4・下へ 1/4 だけ太らせる（すき間は残る）
U = 1024 // (N * SUB)

def outline(cells):
    """塗った升の集まり → 外周と穴の輪郭（右回り = 塗り）"""
    edges = {}
    for x, y in cells:
        if (x, y - 1) not in cells: edges.setdefault((x, y), []).append((x + 1, y))
        if (x + 1, y) not in cells: edges.setdefault((x + 1, y), []).append((x + 1, y + 1))
        if (x, y + 1) not in cells: edges.setdefault((x + 1, y + 1), []).append((x, y + 1))
        if (x - 1, y) not in cells: edges.setdefault((x, y + 1), []).append((x, y))
    loops = []
    while edges:
        start = p = next(iter(edges)); prev = None; loop = []
        while True:
            outs = edges[p]
            q = outs[0]
            if len(outs) > 1 and prev:  # 角でふれ合う升: 右へ曲がって 別の輪に分ける
                dx, dy = p[0] - prev[0], p[1] - prev[1]
                q = next((o for o in outs if (o[0] - p[0], o[1] - p[1]) == (-dy, dx)), outs[0])
            outs.remove(q)
            if not outs: del edges[p]
            loop.append(p); prev, p = p, q
            if p == start: break
        k = len(loop)
        loops.append([loop[i] for i in range(k) if not (loop[i - 1][0] == loop[i][0] == loop[(i + 1) % k][0] or loop[i - 1][1] == loop[i][1] == loop[(i + 1) % k][1])])
    return loops

def dot(chars):
    path = SRC / "DotGothic16-Regular.ttf"
    have = TTFont(path).getBestCmap()
    face = ImageFont.truetype(str(path), N)
    glyphs, widths, cmap = {}, {}, {}
    def build(name, cells, adv):
        pen = TTGlyphPen(None)
        for loop in outline(cells):
            pts = [(x * U, (14 * SUB - y) * U) for x, y in loop]
            pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
        glyphs[name] = pen.glyph(); widths[name] = (adv, 0)
    build(".notdef", set(), 1024)
    for c in chars:
        if ord(c) not in have: continue
        im = Image.new("1", (N * 2, N * 2)); d = ImageDraw.Draw(im); d.fontmode = "1"
        d.text((0, 14), c, font=face, fill=1, anchor="ls")
        px = im.load()
        cells = {(x * SUB + i, y * SUB + j) for y in range(N * 2) for x in range(N * 2) if px[x, y] for i in range(SUB + RIGHT) for j in range(SUB + DOWN)}
        name = f"u{ord(c):04X}"; cmap[ord(c)] = name
        w = round(face.getlength(c))
        if 33 <= ord(c) < 127 and not c.isdigit() and cells:  # 英字と記号は 字の幅に合わせて詰める（i・l のまわりが空かないように）。数字は幅をそろえたまま
            left = min(x for x, _ in cells) // SUB; ink = max(x for x, _ in cells) // SUB - left
            cells = {(x + (1 - left) * SUB, y) for x, y in cells}
            pen_w = ink + 2; cmap[ord(c)] = name = f"u{ord(c):04X}"; build(name, cells, pen_w * 64); continue
        if c == " ": w = 5
        build(name, cells, (w + (1 if w <= N // 2 else 0)) * 64)  # 太らせた分、半角は 1 点 広げる（となりの字に触れない）
    fb = FontBuilder(1024, isTTF=True)
    fb.setupGlyphOrder(list(glyphs)); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
    lsb = {n: (w, getattr(glyphs[n], "xMin", 0) or 0) for n, (w, _) in widths.items()}
    fb.setupHorizontalMetrics(lsb); fb.setupHorizontalHeader(ascent=896, descent=-128)
    fb.setupNameTable({"familyName": "SCM Dot", "styleName": "Regular", "copyright": "Derived from DotGothic16. Copyright 2020 The DotGothic16 Project Authors", "licenseDescription": "SIL Open Font License 1.1"})
    fb.setupOS2(sTypoAscender=896, sTypoDescender=-128, usWinAscent=1024, usWinDescent=256); fb.setupPost()
    fb.font.flavor = "woff2"; fb.save(OUT / "scm-dot.woff2")

def text(args):
    chars, weight = args
    f = TTFont(SRC / f"MPLUSRounded1c-{weight}.ttf")
    o = Options(); o.flavor = "woff2"; o.layout_features = ["kern", "palt"]; o.hinting = False
    s = Subsetter(o); s.populate(text="".join(chars)); s.subset(f)
    f.flavor = "woff2"; f.save(OUT / f"scm-text-{weight.lower()}.woff2")

if __name__ == "__main__":
    chars = used()
    files = ["scm-dot.woff2", "scm-text-bold.woff2", "scm-text-extrabold.woff2"]
    if "--check" not in sys.argv:
        OUT.mkdir(parents=True, exist_ok=True)
        with ProcessPoolExecutor(3) as ex:
            jobs = [ex.submit(dot, chars), ex.submit(text, (chars, "Bold")), ex.submit(text, (chars, "ExtraBold"))]
            [j.result() for j in jobs]
        for n in ("DotGothic16", "MPLUSRounded1c"):
            (OUT / f"OFL-{n}.txt").write_text((SRC / f"OFL-{n}.txt").read_text())
    bad = 0
    for f in files:
        miss = [c for c in chars if ord(c) not in TTFont(OUT / f).getBestCmap()]
        print(f, f"{(OUT / f).stat().st_size / 1024:.0f} KB", "足りない字: " + "".join(miss) if miss else "OK")
        bad += bool([c for c in miss if c not in "\u3000"])
    sys.exit(1 if bad else 0)
