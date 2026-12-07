import json, os, sys
from PIL import Image, ImageDraw
from common import *
import tiles as t
import eras as e
import ui

OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "art-pack")
os.makedirs(OUT_DIR, exist_ok=True)


def pack(items, width=256, pad=1):
    """shelf pack {name: img} -> sheet, rects"""
    order = sorted(items.items(), key=lambda kv: (-kv[1].height, kv[0]))
    x = y = shelf = 0
    rects = {}
    for name, im in order:
        if x + im.width > width:
            x, y, shelf = 0, y + shelf + pad, 0
        rects[name] = [x, y, im.width, im.height]
        x += im.width + pad
        shelf = max(shelf, im.height)
    sheet = Image.new("RGBA", (width, y + shelf), T)
    for name, im in items.items():
        r = rects[name]
        sheet.alpha_composite(im, (r[0], r[1]))
    return sheet, rects


sets = {}

# ---- 계절 지형 (모든 시대 공용) ----
common = {}
for s in t.SEASONS:
    common[f"grass_{s}_0"] = t.grass(s, 0)
    common[f"grass_{s}_1"] = t.grass(s, 1)
    common[f"tree_{s}"] = t.tree(s)
    common[f"bush_{s}"] = t.bush(s)
common.update({
    "dirt": t.dirt(), "tilled": t.tilled(), "water_0": t.water(0), "water_1": t.water(1),
    "rock": t.rock(), "sand": e.sand(),
})
for i in range(4):
    common[f"crop_{i}"] = t.crop(i)
sets["common"] = common

# ---- 시대별 ----
sets["stone"] = {
    "hut": e.thatch_hut(), "tent": e.hide_tent(), "campfire_0": e.campfire(0), "campfire_1": e.campfire(1),
    "menhir": e.menhir(), "totem": e.totem(),
}
sets["ancient"] = {
    "house": e.mud_house(), "temple": e.temple(), "column": e.column(), "amphora": e.amphora(),
    "statue": e.statue(), "pavement": e.pavement(), "well": t.well(),
}
med = {
    "house_red": t.building((190, 70, 56)), "house_blue": t.building((70, 110, 170)),
    "house_green": t.building((80, 140, 90)), "house_brown": t.building((130, 90, 60), wall="wood"),
    "workshop": t.building((110, 80, 60), wall="wood", sign_kind="hammer"),
    "clinic": t.building((236, 236, 226), sign_kind="cross"),
    "tavern": t.building((150, 60, 50), wall="stone", sign_kind="mug"),
    "shop": t.building((120, 82, 168), sign_kind="coin", awning=(200, 70, 70)),
    "tower": e.castle_tower(),
    "stall_red": t.market_stall((200, 70, 70)), "stall_blue": t.market_stall((70, 120, 200)),
    "well": t.well(), "bench": t.bench(), "lamp_on": t.lamp(True), "lamp_off": t.lamp(False),
    "fence_h": t.fence("h"), "fence_v": t.fence("v"), "sign": t.sign(), "crate": t.crate(),
    "path_stone": t.stone_path(), "floor_wood": t.wood_floor(),
}
for k in ["house_red", "house_blue", "house_green", "house_brown", "workshop", "clinic", "tavern", "shop"]:
    med[k + "_snow"] = t.snow_overlay(med[k])
sets["medieval"] = med
sets["industrial"] = {
    "rowhouse": e.rowhouse(), "factory_0": e.factory(0), "factory_1": e.factory(1), "station": e.train_station(),
    "loco": e.steam_loco(), "gaslamp_on": e.gas_lamp(True), "gaslamp_off": e.gas_lamp(False),
    "cobble": e.cobble(), "rail_h": e.rail(False), "rail_v": e.rail(True), "crate": t.crate(),
}
sets["modern"] = {
    "apartment": e.apartment(), "store": e.store(), "car_red": e.car((200, 60, 60)), "car_blue": e.car((60, 110, 200)),
    "car_white": e.car((236, 236, 236)), "streetlight": e.street_light(), "vending": e.vending(),
    "asphalt": e.asphalt(), "asphalt_line": e.asphalt("center"), "crosswalk": e.asphalt("cross"), "sidewalk": e.sidewalk(),
}
sets["future"] = {
    "dome": e.dome_house(), "dome_pink": e.dome_house((250, 120, 220)), "tower": e.glass_tower(),
    "hovercar": e.hover_car(), "hovercar_dark": e.hover_car((60, 64, 90), (250, 120, 220)),
    "holo": e.holo_sign(), "holo_cyan": e.holo_sign((90, 230, 240)), "podtree": e.pod_tree(),
    "floor": e.metal_floor(), "floor_pink": e.metal_floor((250, 120, 220)),
}

# ---- 판도라 지도용 32px 건물 (지붕은 마을 색으로 바꿔 칠함) ----
import town
sets["town"] = town.build()

# ---- UI ----
uis = {}
for st in ("classic", "parchment", "stone", "future"):
    uis["window_" + st] = ui.window(st)
for st in ("normal", "hover", "down"):
    uis["button_" + st] = ui.button(st)
for name, fn in ui.ICONS.items():
    uis["icon_" + name] = fn()
for b in ui.BALLOONS:
    uis["balloon_" + b] = ui.balloon(b)
uis["cursor"] = ui.cursor_right()
uis["next_0"] = ui.next_arrow(0)
uis["next_1"] = ui.next_arrow(1)
sets["ui"] = uis

atlas = {"tile": 16, "sheets": {}, "roofKey": [list(town.KEY), list(town.KEY_D), list(town.KEY_L)]}
for name, items in sets.items():
    sheet, rects = pack(items, 256 if name != "ui" else 160)
    sheet.save(f"{OUT_DIR}/{name}.png")
    atlas["sheets"][name] = {"file": f"{name}.png", "size": list(sheet.size), "frames": rects}
    print(name, sheet.size, len(rects))
json.dump(atlas, open(f"{OUT_DIR}/atlas.json", "w"), ensure_ascii=False, indent=1)
