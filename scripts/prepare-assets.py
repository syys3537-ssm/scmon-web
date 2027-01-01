#!/usr/bin/env python3
"""サイトの画像を ../SCMON の素材から組む（生成物は public/media と src/lib/*.json。コミットする）。

決まり: キャラクターは アプリと同じ「原画の切り出し」を そのまま並べるだけ。描き直さない・色を変えない。原画ごとの 背の違いは manifest の scale で そろえる（アプリと同じ）。
使い方: npm run assets   （要 Pillow。元の場所を変えるときは SCMON_DIR=...）
"""
import json, os, sys, glob
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(os.environ.get("SCMON_DIR", ROOT.parent / "SCMON"))
OUT = ROOT / "public/media"
LIB = ROOT / "src/lib"
XC = SRC / "App/Assets.xcassets"
OUT.mkdir(parents=True, exist_ok=True)

def manifest(kind):
    m = json.loads((SRC / f"art/sprites/{kind}/manifest.json").read_text())
    return m.get("clips", m)

MAN = {k: manifest(k) for k in ("boy", "girl", "match", "team")}

def frame(kind, name):
    return Image.open(SRC / f"art/sprites/{kind}/{name}.png").convert("RGBA")

def prop(name, atlas="Props"):
    d = XC / f"{atlas}.spriteatlas/{name}.imageset"
    return Image.open(sorted(d.glob("*.png"))[0]).convert("RGBA")

def pack(items, max_w=2048):
    """棚に並べる。items = [(key, image)] → (sheet, {key: [x, y, w, h]})"""
    order = sorted(items, key=lambda kv: -kv[1].height)
    x = y = shelf = width = 0
    pos = {}
    for key, im in order:
        if x + im.width > max_w:
            x, y, shelf = 0, y + shelf + 2, 0
        pos[key] = [x, y, im.width, im.height]
        x += im.width + 2
        width, shelf = max(width, x), max(shelf, im.height)
    sheet = Image.new("RGBA", (width, y + shelf), (0, 0, 0, 0))
    for key, im in items:
        sheet.paste(im, pos[key][:2])
    return sheet, pos

def save(im, name, quality=82):
    """透明は そのまま（alpha_quality 100）・色だけ 目で分からない所まで 軽くする（可逆だと 5 倍 重い）"""
    jobs.append(pool.submit(write, im, name, quality))

pool, jobs = ThreadPoolExecutor(4), []
def write(im, name, quality):
    im.save(OUT / name, "WEBP", quality=quality, alpha_quality=100, method=6)
    print(f"{(OUT / name).stat().st_size / 1024:7.0f} KB  {name}  {im.width}x{im.height}")

atlas = {}

def clip_atlas(name, clips):
    """clips = [(kind, manifest の名前, 出す名前)]"""
    frames, meta, strikes = {}, {}, {}
    for kind, src, out in clips:
        c = MAN[kind][src]
        if out.endswith("strike"):  # けりの 3・4 コマ目（ふり抜き → 立つ）の ボールなし
            c = {**c, "frames": [f"{f}#" for f in c["frames"][2:4]]}
            for f in c["frames"]: frames[(kind, f)] = without_ball(frame(kind, f[:-1]), c.get("scale", 1))
            strikes[(kind, src)] = c
            continue
        for f in c["frames"]:
            frames.setdefault((kind, f), frame(kind, f))
    sheet, pos = pack([(k, v) for k, v in frames.items()])
    for kind, src, out in clips:
        c = strikes[(kind, src)] if out.endswith("strike") else MAN[kind][src]
        meta[out] = {
            "f": [pos[(kind, f)] for f in c["frames"]],
            "a": [round(v, 4) for v in c["anchor"]],
            "t": c["interval"],
            "s": round(c.get("scale", 1), 4),
        }
    save(sheet, f"{name}.webp")
    atlas[name] = meta

BALL = 0.232  # 原画のボールの直径 ÷ 立ち姿の高さ（全タイプの けりの絵で測った。src/scripts/art.ts の BALL と同じ）
def without_ball(im, scale):
    """けりの絵から ボールだけを切り離す（残りは原画のまま）。画面のボールは 別に 1 個だけ描くので、
    描き込まれたボールが残ると 2 個に見える（2026-12-31 ユーザー）。足先に触れているボールは その円だけを外し、
    選手とつながっていない粒（離れたボール・光・線）も外す"""
    im = im.copy(); px = im.load(); w, h = im.size
    r = BALL * 254 / scale / 2
    def disc(cx, cy, k):
        return [(x, y) for x in range(max(0, int(cx - k)), min(w, int(cx + k) + 2)) for y in range(max(0, int(cy - k)), min(h, int(cy + k) + 2)) if (x - cx) ** 2 + (y - cy) ** 2 <= k * k]
    def fade():  # 透明な所に接している 灰色のにじみ（原画の動きの線の残り）を 外側から順に外す
        smoke = lambda v: v[3] > 0 and max(v[:3]) - min(v[:3]) < 20 and (v[3] < 200 or 40 < max(v[:3]) < 175)
        todo = [(x, y) for x in range(w) for y in range(h) if smoke(px[x, y])]
        while True:
            gone = [(x, y) for x, y in todo if any(not (0 <= x + i < w and 0 <= y + j < h) or px[x + i, y + j][3] == 0 for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
            if not gone: return
            for p in gone: px[p] = (0, 0, 0, 0)
            out = set(gone); todo = [p for p in todo if p not in out]
    grey = [[a > 200 and max(cr, g, b) - min(cr, g, b) < 32 for x in range(w) for cr, g, b, a in (px[x, y],)] for y in range(h)]
    ring = [(dx, dy) for dx in range(-int(r), int(r) + 1, 3) for dy in range(-int(r), int(r) + 1, 3) if dx * dx + dy * dy <= (r * 0.94) ** 2]
    def ballish(cx, cy):  # 円の中が ほぼ 白・灰・黒だけ（3px おきに見る）
        return sum(1 for dx, dy in ring if 0 <= cx + dx < w and 0 <= cy + dy < h and grey[cy + dy][cx + dx]) / len(ring)
    _, bx, by = max((ballish(x, y), x, y) for x in range(int(w * 0.45), int(w - r * 0.8), 4) for y in range(int(h * 0.45), int(h - r * 0.8), 4))
    near = [(ballish(x, y), x, y) for x in range(bx - 6, bx + 7) for y in range(by - 6, by + 7)]
    top = max(near)[0]
    if top > 0.95:  # ボールらしい所が あるときだけ。いちばん高い点の まん中を 中心にする
        tie = [(x, y) for v, x, y in near if v >= top - 0.003]
        cx, cy = sum(p[0] for p in tie) / len(tie), sum(p[1] for p in tie) / len(tie)
        cut = {p: px[p] for p in disc(cx, cy, r + 1.5)}
        for p in cut: px[p] = (0, 0, 0, 0)
        fade()
        # 靴とボールが 1 本の黒いふちを分け合っている。靴の側の 5px は 靴のふちとして戻す
        near5 = [(dx, dy) for dx in range(-5, 6) for dy in range(-5, 6) if dx * dx + dy * dy <= 26]
        lit = lambda x, y: 0 <= x < w and 0 <= y < h and (x, y) not in cut and px[x, y][3] > 200 and max(px[x, y][:3]) > 90
        back = [p for p, v in cut.items() if v[3] > 200 and max(v[:3]) < 60 and any(lit(p[0] + dx, p[1] + dy) for dx, dy in near5)]
        for p in back: px[p] = cut[p]
    fade()
    seen, body = set(), []
    for sy in range(h):
        for sx in range(w):
            if px[sx, sy][3] <= 40 or (sx, sy) in seen: continue
            stack, part = [(sx, sy)], []; seen.add((sx, sy))
            while stack:
                x, y = stack.pop(); part.append((x, y))
                for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= q[0] < w and 0 <= q[1] < h and q not in seen and px[q][3] > 40: seen.add(q); stack.append(q)
            if len(part) > len(body): body = part
    keep = set(body)
    for x in range(w):
        for y in range(h):
            if (x, y) not in keep: px[x, y] = (0, 0, 0, 0)
    return im

ACES = ("Speed", "Technique", "Power", "Balance")
for sx in ("boy", "girl"):
    clip_atlas(f"{sx}-kid", [(sx, c, c) for c in ("idle", "dribble", "run", "eat", "coneDribble", "celebrate")] + [(sx, "kick", "strike")])
    clip_atlas(f"{sx}-night", [(sx, c, c) for c in ("sleep", "byeWave")])
    clip_atlas(f"{sx}-junior", [
        (sx, f"junior{j}_{c}", f"{j.lower()}_{c}")
        for j in ("Attacker", "Allround") for c in ("idle", "dribble", "run", "evolve")
    ] + [(sx, f"junior{j}_kick", f"{j.lower()}_strike") for j in ("Attacker", "Allround")])
    for a in ACES:
        clip_atlas(f"{sx}-{a.lower()}", [(sx, f"ace{a}_{c}", c) for c in ("idle", "dribble", "run", "celebrate")] + [(sx, f"ace{a}_kick", "strike")])
clip_atlas("team", [("match", "mob_boy_run", "mobBoy"), ("match", "mob_girl_run", "mobGirl"), ("boy", "gk_walk", "gk"),
                    ("match", "rival1df_idle", "rival"), ("match", "rival1df_run", "rivalRun")])
clip_atlas("keeper", [("match", "rival4gk_ready", "ready"), ("match", "rival4gk_dive", "dive"), ("match", "rival4gk_catch", "catch")])

# 効果・小物（原画の切り出し）
fx = {}
def add_fx(out, names):
    fx[out] = names
seq = lambda base, n: [f"{base}_{i}" for i in range(n)]
def exists(n): return (XC / f"Props.spriteatlas/{n}.imageset").exists()
def series(base):
    s = [n for n in seq(base, 10) if exists(n)] or [n for n in (f"{base}_{i}" for i in range(1, 10)) if exists(n)]
    if not s: sys.exit(f"無い: {base}")
    return s
for out, base in {"ball": "fx_ball_roll", "dust": "fx_dust", "impact": "fx_impact", "sparkle": "fx_sparkle", "confetti": "fx_lv_confetti",
                  "ring": "fx_lv_ring", "burst": "fx_evo_burst", "pillar": "fx_evo_pillar", "petal": "fx_petal", "leaf": "fx_leaf",
                  "snow": "fx_snow", "rain": "fx_rain", "firework": "fx_firework_a", "firework2": "fx_firework_b"}.items():
    add_fx(out, series(base))
for n in ("prop_cone", "food_onigiri", "food_banana", "drink_milk", "food_curry", "icon_confidence", "item_cleats", "fx_emo_exclaim", "fx_emo_heart",
          "fx_firefly", "fx_shadow_l", "deco_kadomatsu", "deco_koinobori", "deco_tanabata", "deco_pumpkin", "deco_tree", "item_trophy"):
    add_fx(n.split("_", 1)[1], [n])
def small(im, k=0.6):  # 効果と小物は 画面で小さくしか出さない
    return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
sheet, pos = pack([(n, prop(n) if n.startswith("fx_ball") else small(prop(n))) for names in fx.values() for n in names], 1400)
save(sheet, "fx.webp")
atlas["fx"] = {k: {"f": [pos[n] for n in names], "a": [0.5, 0.5], "t": 0.08, "s": 1} for k, names in fx.items()}

# 地面の線。原画は 1 枚で 1 つのコートなので、鏡で横につなぐ・別の向きのゴールを置く と 線が合わなくなる（2026-12-31 ユーザー）。
# 場面と合わない線は まわりの地面で埋め、合う線だけ残す:
#   park = 線なし（奥のゴールは コートの外） / school = 奥のゴールの前の ゴールエリアだけ / town・stadium = 奥のタッチラインだけ
#   ハーフラインと センターサークルは 原画の切り出しを MARK として 1 場面に 1 回だけ置く（src/scripts/art.ts の MARK と同じ位置）
#   PK のゴールエリアは 奥のゴールに合わせて src/scripts/pk.ts が引く
GROUND = {"park": (655, None, None, 13), "school": (655, (660, 684), (268, 660, 756, 722)), "town": (886, (886, 906), None), "stadium": (858, (858, 874), None)}
MARK = {"town": (360, 906, 664, 1236), "stadium": (368, 874, 656, 1196)}
def plain_ground(im, top, line, keep, pad=5):
    """top より下の白い線を 近くの地面の色で埋める。line の帯は 端から端まで つなげ、keep の枠は そのまま残す"""
    src = im.load(); w, h = im.size; out = im.copy(); px = out.load()
    held = lambda x, y: bool(keep) and keep[0] <= x < keep[2] and keep[1] <= y < keep[3]
    end = 1250  # 線は ここより上にしか無い
    white = {(x, y) for y in range(top, end) for x in range(w) if src[x, y][2] > 125 and max(src[x, y]) - min(src[x, y]) < 95}
    mask = {(x + i, y + j) for x, y in white for i in range(-5, 6) for j in range(-pad, pad + 1) if 0 <= x + i < w and top <= y + j < h}
    for x, y in mask:
        if held(x, y): continue
        for k in range(1, 200):
            spot = next(((a, b) for a, b in ((x + k, y), (x - k, y), (x, y + k), (x, y - k)) if 0 <= a < w and top <= b < h and (a, b) not in mask), None)
            if spot: px[x, y] = src[spot]; break
    if line:
        for y in range(*line):
            for x in range(w):
                if not held(x, y): px[x, y] = src[w // 2 - 30 + x % 24, y] if not keep else src[200 + x % 48, y]
    return out

# 背景（1024x1536）
BG = {"yard-morning": "bg_yard_morning", "yard-day": "bg_yard_day", "yard-evening": "bg_yard_evening", "yard-night": "bg_yard_night",
      "yard-rain": "bg_yard_cloudy_day", "yard-snow": "bg_yard_snow_day", "yard-snow-night": "bg_yard_snow_night", "yard-rainbow": "bg_yard_rainbow_day",
      "dining": "bg_room_dining", "park": "bg_pitch_tier1", "school": "bg_pitch_tier2", "town": "bg_pitch_tier3", "stadium": "bg_pitch_tier4", "evolution": "bg_evolution"}
for out, n in BG.items():
    im = Image.open(next((XC / f"{n}.imageset").glob("*.png"))).convert("RGB")
    if out in MARK: save(im.crop(MARK[out]), f"mark-{out}.webp", quality=86)
    save(plain_ground(im, *GROUND[out]) if out in GROUND else im, f"bg-{out}.webp", quality=78)

# ロゴ（「ン」の点 = ボールを 別にするための 位置は stage.ts）
# アプリの logo_title は 切り出しで 下の濃紺のふちが 12px 落ちている（2026-12-31 ユーザー）ので、原画から 余白つきで切り出す
logo = Image.open(SRC / "assets_src/generated/20261119_logo/logo_a.png").convert("RGBA").crop((28, 122, 1504, 898)).resize((960, 505), Image.LANCZOS)
save(logo, "logo.webp")

# DOM で使う 並び（background-position で 1 枚から出す）
def strip(name, ims, cell):
    s = Image.new("RGBA", (cell[0] * len(ims), cell[1]), (0, 0, 0, 0))
    for i, im in enumerate(ims):
        if im.width > cell[0] or im.height > cell[1]: sys.exit(f"{name}: 枠より大きい {im.size}")
        s.paste(im, (i * cell[0] + (cell[0] - im.width) // 2, cell[1] - im.height))
    save(s, name)
crest_ids = [101, 102, 103, 104, 105, 201, 202, 203, 301, 302, 303, 304, 401, 402, 403, 404, 405, 406, 501, 502, 503, 504, 505, 506, 507, 714, 716, 720, 718, 713]  # 大会で対戦する相手（公開中の版の CompetitionCatalog の順）
crests = [prop(f"crest_{i}", "Crests") for i in crest_ids]
crests = [c.resize((112, round(c.height * 112 / c.width)), Image.LANCZOS) if c.width > 112 else c for c in crests]
cw = max(max(c.size) for c in crests)
strip("crests.webp", crests, (cw, cw))
def jersey(col, row):
    """ごほうびの ユニフォームの絵（SCMON の generate_kits.sh。2×2・地は緑）。緑を抜き、ふちに残った まざり色は 輪郭の色にする。
    アプリの シャツの印は Apple の SF Symbols で、サイトでは使えない（Xcode and Apple SDKs Agreement 2.10）"""
    im = Image.open(SRC / "assets_src/generated/kits/sheet_1.png").convert("RGBA"); w, h = im.width // 2, im.height // 2
    im = im.crop((col * w, row * h, (col + 1) * w, (row + 1) * h))
    im.putdata([(0, 0, 0, 0) if g > 170 and g > r + 60 and g > b + 60 else (72, 0, 40, 255) if g > r + 12 and g > b + 12 else (r, g, b, 255) for r, g, b, _ in im.getdata()])
    return im.crop(im.getbbox())
crest = lambda k: prop(f"crest_own_{k}", "Crests")
# レジェンドリーグの ごほうび（LegendReward。1・3・5・7・10 段の順 = About.astro・copy.ts と同じ）
rewards = [(jersey(0, 0), 132), (crest("wings"), 112), (jersey(0, 1), 132), (crest("lion"), 112), (crest("champion"), 112)]
rewards = [c.resize((w, round(c.height * w / c.width)), Image.LANCZOS) for c, w in rewards]
rw = max(max(c.size) for c in rewards)
strip("rewards.webp", rewards, (rw, rw))
def stand(kind, clip, grow=1.0):
    """立ち姿 1 枚。原画の背は 形態ごとに違う（エースのスピードは 224px・パワーは 264px）ので、manifest の scale を必ず掛ける"""
    c = MAN[kind][clip]; im = frame(kind, c["frames"][0]); k = c.get("scale", 1) * grow
    return im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
GROW = {"": 1 / 1.1, "juniorAttacker_": 1.05 / 1.1, "juniorAllround_": 1.05 / 1.1}  # 育つと 背がのびる（stage.ts の grow と同じ比）
forms = []
for sx in ("boy", "girl"):
    forms += [stand(sx, f"{f}idle", GROW.get(f, 1)) for f in ("", "juniorAttacker_", "juniorAllround_", "aceSpeed_", "aceTechnique_", "acePower_", "aceBalance_")]
fw, fh = max(f.width for f in forms), max(f.height for f in forms)
strip("forms.webp", forms, (fw, fh))
packs = [stand("team", f"{k}_idle") for k in ("ayumu", "mio", "kenta", "riku", "kou", "hana", "hiro", "an")]
strip("packs.webp", packs, (max(p.width for p in packs), max(p.height for p in packs)))
icons = ["food_onigiri", "food_curry", "food_banana", "drink_milk", "icon_run", "icon_pass", "icon_shoot", "icon_dribble", "item_trophy", "prop_note", "prop_whistle", "icon_know"]
ims = [small(prop(n), 0.5) for n in icons]
iw = max(max(i.size) for i in ims)
strip("icons.webp", ims, (iw, iw))

save(prop("fx_ball_roll_0"), "ball.webp")

# 本物の画面（端末の 1320x2868 → 幅 660）
SHOT = {"match": "05_goal", "bracket": "13_bracket", "note": "07_note", "home": "01_home", "strength": "08_strength"}
for out, n in SHOT.items():
    im = Image.open(SRC / f"store_screenshots/raw/{n}.png").convert("RGB")
    save(im.resize((660, round(im.height * 660 / im.width)), Image.LANCZOS), f"shot-{out}.webp", quality=82)

icon = Image.open(sorted((XC / "AppIcon.appiconset").glob("*.png"), key=lambda p: -p.stat().st_size)[0]).convert("RGB")
save(icon.resize((256, 256), Image.LANCZOS), "app-icon.webp", quality=88)
icon.resize((180, 180), Image.LANCZOS).save(ROOT / "public/apple-touch-icon.png")
icon.resize((64, 64), Image.LANCZOS).save(ROOT / "public/favicon.png")

(LIB / "atlas.json").write_text(json.dumps(atlas, separators=(",", ":")))
(LIB / "strips.json").write_text(json.dumps({"crest": [cw, len(crests)], "reward": [rw, len(rewards)], "form": [fw, fh, len(forms)], "pack": [max(p.width for p in packs), max(p.height for p in packs), len(packs)], "icon": [iw, len(icons)], "icons": icons}))
print("atlas.json", (LIB / "atlas.json").stat().st_size)
[j.result() for j in jobs]
