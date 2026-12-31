#!/usr/bin/env python3
"""サイトの画像を ../SCMON の素材から組む（生成物は public/media と src/lib/*.json。コミットする）。

決まり: キャラクターは アプリと同じ「原画の切り出し」を そのまま並べるだけ。描き直さない・色を変えない・縮めない。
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
    frames, meta = {}, {}
    for kind, src, out in clips:
        c = MAN[kind][src]
        for f in c["frames"]:
            frames.setdefault((kind, f), frame(kind, f))
    sheet, pos = pack([(k, v) for k, v in frames.items()])
    for kind, src, out in clips:
        c = MAN[kind][src]
        meta[out] = {
            "f": [pos[(kind, f)] for f in c["frames"]],
            "a": [round(v, 4) for v in c["anchor"]],
            "t": c["interval"],
            "s": round(c.get("scale", 1), 4),
        }
    save(sheet, f"{name}.webp")
    atlas[name] = meta

ACES = ("Speed", "Technique", "Power", "Balance")
for sx in ("boy", "girl"):
    clip_atlas(f"{sx}-kid", [(sx, c, c) for c in ("idle", "dribble", "run", "kick", "eat", "coneDribble", "celebrate")])
    clip_atlas(f"{sx}-night", [(sx, c, c) for c in ("sleep", "byeWave")])
    clip_atlas(f"{sx}-junior", [
        (sx, f"junior{j}_{c}", f"{j.lower()}_{c}")
        for j in ("Attacker", "Allround") for c in ("idle", "dribble", "kick", "evolve")
    ])
    for a in ACES:
        clip_atlas(f"{sx}-{a.lower()}", [(sx, f"ace{a}_{c}", c) for c in ("idle", "dribble", "run", "kick", "evolve", "celebrate", "shoot")])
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

# 背景（1024x1536）
BG = {"yard-morning": "bg_yard_morning", "yard-day": "bg_yard_day", "yard-evening": "bg_yard_evening", "yard-night": "bg_yard_night",
      "yard-rain": "bg_yard_cloudy_day", "yard-snow": "bg_yard_snow_day", "yard-snow-night": "bg_yard_snow_night", "yard-rainbow": "bg_yard_rainbow_day",
      "dining": "bg_room_dining", "park": "bg_pitch_tier1", "school": "bg_pitch_tier2", "town": "bg_pitch_tier3", "stadium": "bg_pitch_tier4", "evolution": "bg_evolution"}
for out, n in BG.items():
    save(Image.open(next((XC / f"{n}.imageset").glob("*.png"))).convert("RGB"), f"bg-{out}.webp", quality=78)

# ロゴ（「ン」の点 = ボールを 別にするための 位置は stage.ts）
logo = Image.open(next((XC / "logo_title.imageset").glob("*.png"))).convert("RGBA")
save(logo, "logo.webp")

# DOM で使う 並び（background-position で 1 枚から出す）
def strip(name, ims, cell):
    s = Image.new("RGBA", (cell[0] * len(ims), cell[1]), (0, 0, 0, 0))
    for i, im in enumerate(ims):
        if im.width > cell[0] or im.height > cell[1]: sys.exit(f"{name}: 枠より大きい {im.size}")
        s.paste(im, (i * cell[0] + (cell[0] - im.width) // 2, cell[1] - im.height))
    save(s, name)
crest_ids = [101, 102, 103, 104, 105, 201, 202, 203, 301, 302, 303, 304, 401, 402, 403, 404, 405, 406, 501, 502, 503, 504, 505, 506, 507]
crests = [prop(f"crest_{i}", "Crests") for i in crest_ids]
crests = [c.resize((112, round(c.height * 112 / c.width)), Image.LANCZOS) if c.width > 112 else c for c in crests]
cw = max(max(c.size) for c in crests)
strip("crests.webp", crests, (cw, cw))
forms = []
for sx in ("boy", "girl"):
    forms += [frame(sx, f"{sx}_{f}idle_0") for f in ("", "juniorAttacker_", "juniorAllround_", "aceSpeed_", "aceTechnique_", "acePower_", "aceBalance_")]
fw, fh = max(f.width for f in forms), max(f.height for f in forms)
strip("forms.webp", forms, (fw, fh))
packs = [frame("team", f"team_{k}_idle_0") for k in ("ayumu", "mio", "kenta", "riku", "kou", "hana", "hiro", "an")]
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
(LIB / "strips.json").write_text(json.dumps({"crest": [cw, len(crests)], "form": [fw, fh, len(forms)], "pack": [max(p.width for p in packs), max(p.height for p in packs), len(packs)], "icon": [iw, len(icons)], "icons": icons}))
print("atlas.json", (LIB / "atlas.json").stat().st_size)
[j.result() for j in jobs]
