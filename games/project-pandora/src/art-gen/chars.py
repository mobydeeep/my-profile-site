"""16x24 RPG walking sprites. Sheet = 3 frames (stepA, idle, stepB) x 4 dirs (down, left, right, up)."""
from common import *

FW, FH = 16, 24

HEAD_DOWN = [
    "................",
    ".....OOOOOO.....",
    "....OHHHHHHO....",
    "...OHHHHHHHHO...",
    "...OHHHHHHHHO...",
    "...OHHSSSSHHO...",
    "...OHSSSSSSHO...",
    "...OSSESSESSO...",
    "...OSSESSESSO...",
    "...OSRSSSSRSO...",
    "....OSSSSSSO....",
]
HEAD_UP = [
    "................",
    ".....OOOOOO.....",
    "....OHHHHHHO....",
    "...OHHHHHHHHO...",
    "...OHHHHHHHHO...",
    "...OHHHHHHHHO...",
    "...OHHHHHHHHO...",
    "...OHHHHHHHHO...",
    "...OHHHHHHHHO...",
    "...OSHHHHHHSO...",
    "....OSSSSSSO....",
]
HEAD_LEFT = [
    "................",
    ".....OOOOOO.....",
    "....OHHHHHHO....",
    "...OHHHHHHHHO...",
    "...OHHHHHHHHO...",
    "...OSSHHHHHHO...",
    "...OSSSSHHHHO...",
    "...OSESSSHHHO...",
    "..OSSESSSSHHO...",
    "..OSSRSSSSHO....",
    "...OOSSSSSO.....",
]
BODY_FRONT = [
    ".....OOOOOO.....",
    "...OOCCCCCCOO...",
    "..OCCCCCCCCCCO..",
    ".OCOCCCCCCCCOCO.",
    ".OCOCCCCCCCCOCO.",
    ".OSOCCCCCCCCOSO.",
    "..OOLLLLLLLLOO..",
]
LEGS_FRONT_IDLE = [
    "...OPPPPPPPPO...",
    "...OPPPOOPPPO...",
    "...OPPPOOPPPO...",
    "...OPPPOOPPPO...",
    "...OBBBOOBBBO...",
    "...OOOOOOOOOO...",
]
LEGS_FRONT_STEP = [
    "...OPPPPPPPPO...",
    "...OPPPOOPPPO...",
    "...OPPPOOPPPO...",
    "...OBBBOOPPPO...",
    "...OOOOOOBBBO...",
    "........OOOOO...",
]
BODY_SIDE = [
    "....OOOOOOO.....",
    "....OOCCCCOO....",
    "...OCCCCCCCCO...",
    "...OCCOCCCCCO...",
    "...OCCOCCCCCO...",
    "...OSSOCCCCCO...",
    "...OOLLLLLLLO...",
]
LEGS_SIDE_IDLE = [
    "....OPPPPPPO....",
    "....OPPPPPPO....",
    "....OPPPPPPO....",
    "....OPPPPPPO....",
    "...OBBBBBBBO....",
    "...OOOOOOOOO....",
]
LEGS_SIDE_A = [
    "....OPPPPPPO....",
    "...OPPPOOPPPO...",
    "..OPPPO..OPPPO..",
    ".OPPPO....OPPO..",
    "OBBBBO....OBBBO.",
    "OOOOO.....OOOOO.",
]
LEGS_SIDE_B = [
    "....OPPPPPPO....",
    "....OPPPPPPO....",
    "...OPPPOPPPO....",
    "..OPPPO.OPPPO...",
    ".OBBBBO.OBBBO...",
    ".OOOOO..OOOOO...",
]
# arm swing for side frames: hand moves forward/back
ARM_SIDE_A = [None] * 13 + ["..OCCO..........", "..OSSO..........", None]
ARM_SIDE_B = [None] * 13 + ["...OCCO.........", "...OCCO.........", "...OSSO........."]

SHADE_ROLES = {"H": "h", "S": "s", "C": "c", "P": "p", "A": "a", "Y": "y", "L": "l", "B": "b", "G": "g"}


def autoshade(rows):
    g = [list(r) for r in rows]
    h, w = len(g), len(g[0])
    out = [r[:] for r in g]
    for y in range(h):
        for x in range(w):
            ch = g[y][x]
            if ch in SHADE_ROLES:
                right = g[y][x + 1] if x + 1 < w else "."
                down = g[y + 1][x] if y + 1 < h else "."
                if right in "O." or down in "O.":
                    out[y][x] = SHADE_ROLES[ch]
    return ["".join(r) for r in out]


def frame_rows(direction, phase):
    """phase: 0 stepA, 1 idle, 2 stepB"""
    if direction in ("down", "up"):
        head = HEAD_DOWN if direction == "down" else HEAD_UP
        legs = LEGS_FRONT_IDLE if phase == 1 else (LEGS_FRONT_STEP if phase == 0 else mirror(LEGS_FRONT_STEP))
        body = list(BODY_FRONT)
        if phase != 1:  # tiny arm swing: one hand lifts
            body = overlay_rows(body, [None] * 5 + ([".OCO............"] if phase == 0 else ["............OCO."]) + [None])
            body = overlay_rows(body, [None] * 4 + ([".OSO............"] if phase == 0 else ["............OSO."]) + [None])
        rows = head + body + legs
    else:
        head = HEAD_LEFT
        legs = {0: LEGS_SIDE_A, 1: LEGS_SIDE_IDLE, 2: LEGS_SIDE_B}[phase]
        rows = head + BODY_SIDE + legs
        if phase == 0:
            rows = overlay_rows(rows, ARM_SIDE_A)
        elif phase == 2:
            rows = overlay_rows(rows, ARM_SIDE_B)
    assert len(rows) == FH, len(rows)
    return rows


# ---------- per-character overlays (keyed by "down"/"up"/"left") ----------
STRAW_HAT = [
    "....OOOOOOOO....",
    "...OAAAAAAAAO...",
    "...OAAAAAAAAO...",
    "..OYYYYYYYYYYO..",
    "OAAAAAAAAAAAAAAO",
    ".OOOOOOOOOOOOOO.",
]
HEADBAND = [None, None, None, "...OYYYYYYYYO...", None]
SPIKY = ["....O..O..O.....", "...OHOOHOOHO....", None]
APRON_DOWN = [None] * 12 + ["......AAAA......", ".....AAAAAA.....", ".....AAAAAA.....", ".....AAAAAA.....",
                            ".....AAAAAA.....", ".....AAAAAA.....", ".....AAAAAA....."]
APRON_LEFT = [None] * 13 + ["....A...........", "....A...........", "....A...........", "...OAA.........."]
BEARD_DOWN = [None] * 8 + ["...OHSSSSSSHO...", "...OHHSSSSHHO...", "....OHHHHHHO....", ".....OOOOOO....."]
BEARD_LEFT = [None] * 8 + [None, "..OHHHSSSSHO....", "...OHHHHSSO.....", "....OOOOOO......"]

LONG_DOWN = [None] * 6 + [
    "..OH........HO..",
    "..OH........HO..",
    "..OH........HO..",
    "..OHH......HHO..",
    "..OHHO....OHHO..",
    "..OHHO....OHHO..",
    "...OO......OO...",
]
LONG_UP = [None] * 9 + [
    "...OHHHHHHHHO...",
    "...OHHHHHHHHO...",
    "...OHHHHHHHHO...",
    "...OHHHHHHHHO...",
    "....OHHHHHHO....",
    ".....OOOOOO.....",
]
LONG_LEFT = [None] * 8 + [
    "..........HHO...",
    "..........HHO...",
    ".........OHHO...",
    ".........OHHHO..",
    "..........OHHO..",
    "...........OO...",
]
RIBBON = [None, None, "........YY......", ".......OYYO.....", None]
RIBBON_LEFT = [None, None, "..........YYO...", ".........OYYO...", None]

HOOD_DOWN = [
    "....OOOOOOOO....",
    "...OAAAAAAAAO...",
    "..OAAAAAAAAAAO..",
    "..OAA......AAO..",
    "..OA........AO..",
    "..OA........AO..",
    "..OA........AO..",
    "..OA........AO..",
    "..OA........AO..",
    "..OAA......AAO..",
    "..OAAA....AAAO..",
    "..OAAAA..AAAAO..",
]
HOOD_UP = [
    "....OOOOOOOO....",
    "...OAAAAAAAAO...",
    "..OAAAAAAAAAAO..",
    "..OAAAAAAAAAAO..",
    "..OAAAAAAAAAAO..",
    "..OAAAAAAAAAAO..",
    "..OAAAAAAAAAAO..",
    "..OAAAAAAAAAAO..",
    "..OAAAAAAAAAAO..",
    "..OAAAAAAAAAAO..",
    "..OAAAAAAAAAAO..",
    "..OAAAAAAAAAAO..",
    "...OAAAAAAAAO...",
]
HOOD_LEFT = [
    "....OOOOOOOO....",
    "...OAAAAAAAAO...",
    "..OAAAAAAAAAAO..",
    "..OA...AAAAAAO..",
    "..OA....AAAAAO..",
    "..O......AAAAO..",
    "..O......AAAAO..",
    "..O......AAAAO..",
    "..O.......AAAO..",
    "..O.......AAAO..",
    "...O.....AAAAO..",
    "....OAAAAAAAO...",
]
ROBE_DOWN = [None] * 18 + ["...OPPPPPPPPO...", "...OPPPPPPPPO...", "...OPPPPPPPPO..."]
CROSS_DOWN = [None] * 13 + ["......WW........", ".....WWWW.......", "......WW........"]
BALD_TOP = [None, ".....OOOOOO.....", "....OSSSSSSO....", "...OSSSSSSSSO...", "...OHSSSSSSHO..."]
BALD_LEFT = [None, ".....OOOOOO.....", "....OSSSSSSO....", "...OSSSSSSHHO...", "...OSSSSSHHHO..."]
CAP = [
    "................",
    ".....OOOOOO.....",
    "....OAAAAAAO....",
    "...OAAAAAAAAO...",
    "...OYYYYYYYYO...",
]
CAP_LEFT = [
    "................",
    ".....OOOOOO.....",
    "....OAAAAAAO....",
    "...OAAAAAAAAO...",
    ".OYYYYYYYYYYO...",
]
BUN = [".....OOOO.......", "....OHHHHO......", None]
BUN_UP = [".....OOOOOO.....", "....OHHHHHHO....", None]
BUN_LEFT = ["..........OOO...", ".........OHHHO..", None]

STYLES = {
    "hat": {"down": [STRAW_HAT], "up": [STRAW_HAT], "left": [STRAW_HAT]},
    "spiky_band": {"down": [SPIKY, HEADBAND], "up": [SPIKY, HEADBAND], "left": [SPIKY, HEADBAND]},
    "apron": {"down": [APRON_DOWN], "up": [], "left": [APRON_LEFT]},
    "beard": {"down": [BEARD_DOWN], "up": [], "left": [BEARD_LEFT]},
    "long": {"down": [LONG_DOWN], "up": [LONG_UP], "left": [LONG_LEFT]},
    "ribbon": {"down": [RIBBON], "up": [RIBBON], "left": [RIBBON_LEFT]},
    "hood": {"down": [HOOD_DOWN], "up": [HOOD_UP], "left": [HOOD_LEFT]},
    "robe": {"down": [ROBE_DOWN], "up": [ROBE_DOWN], "left": []},
    "cross": {"down": [CROSS_DOWN], "up": [], "left": []},
    "bald": {"down": [BALD_TOP], "up": [], "left": [BALD_LEFT]},
    "cap": {"down": [CAP], "up": [CAP], "left": [CAP_LEFT]},
    "bun": {"down": [BUN], "up": [BUN_UP], "left": [BUN_LEFT]},
}

SKIN = {"light": (250, 214, 176), "tan": (226, 172, 124), "deep": (172, 112, 76)}


def palette(c):
    p = {
        "O": OUT, "E": (40, 28, 38), "W": (255, 250, 236), "R": (240, 150, 140),
        "S": c["skin"], "H": c["hair"], "C": c["cloth"], "P": c["pants"], "L": c.get("belt", (92, 60, 44)),
        "B": c.get("boots", (78, 52, 40)), "A": c.get("acc", (220, 190, 110)), "Y": c.get("acc2", (200, 60, 60)),
        "G": (244, 196, 64), "Z": (226, 56, 80),
    }
    for k, v in list(p.items()):
        if k in SHADE_ROLES:
            p[SHADE_ROLES[k]] = shade(v)
    return p


def build_frame(c, direction, phase):
    src_dir = "left" if direction == "right" else direction
    rows = frame_rows(src_dir, phase)
    for st in c["styles"]:
        for ov in STYLES[st][src_dir]:
            rows = overlay_rows(rows, ov)
    rows = autoshade(rows)
    if direction == "right":
        rows = mirror(rows)
    im = paint(rows, palette(c))
    return im


def build_sheet(c):
    sheet = Image.new("RGBA", (FW * 3, FH * 4), T)
    for row, d in enumerate(["down", "left", "right", "up"]):
        for ph in range(3):
            sheet.paste(build_frame(c, d, ph), (ph * FW, row * FH))
    return sheet


CHARACTERS = {
    # main cast
    "david": dict(name="데이빗", job="농부", skin=SKIN["tan"], hair=(120, 78, 44), cloth=(76, 118, 186),
                  pants=(64, 92, 150), acc=(232, 200, 112), acc2=(196, 64, 56), styles=["hat"]),
    "tom": dict(name="톰", job="목수", skin=SKIN["light"], hair=(58, 44, 40), cloth=(186, 72, 58),
                pants=(88, 78, 70), acc=(150, 98, 58), acc2=(236, 226, 206), styles=["spiky_band", "apron", "beard"]),
    "anna": dict(name="안나", job="상인", skin=SKIN["light"], hair=(196, 92, 54), cloth=(120, 82, 168),
                 pants=(98, 64, 140), acc=(240, 200, 90), acc2=(244, 196, 72), belt=(232, 186, 80),
                 styles=["long", "ribbon"]),
    "mira": dict(name="미라", job="치료사", skin=SKIN["light"], hair=(226, 226, 238), cloth=(236, 236, 222),
                 pants=(222, 222, 206), acc=(84, 150, 112), belt=(84, 150, 112), boots=(70, 90, 80),
                 styles=["hood", "robe", "cross"]),
    # extra villagers (immigrants / newborns grown up)
    "villager_m1": dict(skin=SKIN["deep"], hair=(34, 30, 34), cloth=(214, 168, 64), pants=(96, 80, 60),
                        acc=(70, 120, 96), acc2=(236, 220, 170), styles=["cap"]),
    "villager_m2": dict(skin=SKIN["light"], hair=(212, 180, 96), cloth=(88, 150, 104), pants=(84, 76, 66),
                        styles=[]),
    "villager_f1": dict(skin=SKIN["tan"], hair=(44, 36, 40), cloth=(214, 104, 132), pants=(170, 80, 110),
                        acc2=(250, 240, 200), styles=["long"]),
    "villager_f2": dict(skin=SKIN["light"], hair=(150, 96, 60), cloth=(96, 160, 176), pants=(70, 120, 140),
                        styles=["bun"]),
    "elder_m": dict(skin=SKIN["light"], hair=(208, 208, 212), cloth=(128, 106, 84), pants=(92, 80, 70),
                    styles=["bald", "beard"]),
    "elder_f": dict(skin=SKIN["tan"], hair=(200, 200, 206), cloth=(150, 110, 150), pants=(120, 86, 120),
                    styles=["bun"]),
}


# ================= ERA OVERLAYS =================
FUR_DOWN = [None] * 12 + ["....Y..Y..Y.....", "......Y....Y....", "....Y....Y......", None, "...YLYLYLYLYLY..".replace("Y", "L")[:0] or None]
FUR_LEFT = [None] * 12 + [".....Y..Y.......", "......Y...Y.....", ".....Y..Y......."]
SASH_DOWN = [None] * 12 + [".....YY.........", "......YY........", ".......YY.......", "........YY......", ".........YY....."]
SASH_LEFT = [None] * 12 + [".....YY.........", "......YY........", ".......YY.......", "........YY......"]
LAUREL = [None, None, "...OAOAAAAOAO...", "...AA......AA...", None]
LAUREL_LEFT = [None, None, "....OAOAAAAOA...", "...AA...........", None]
MESSY = ["....O.OO.O......", "...OHOHHOHO.....", None, None, None, None,
         None, None, None, "..OH........HO..", "..OHH......HHO..", "...O........O..."]
MESSY_UP = ["....O.OO.O......", "...OHOHHOHO.....", None, None, None, None, None, None, None,
            "...OHHHHHHHHO...", "...OHHHHHHHHO...", "....OHHHHHHO...."]
TOPHAT = [
    ".....OOOOOO.....",
    ".....OAAAAO.....",
    ".....OAAAAO.....",
    ".....OYYYYO.....",
    "...OOAAAAAAOO...",
    "...OOOOOOOOOO...",
]
TOPHAT_LEFT = [
    ".....OOOOOO.....",
    ".....OAAAAO.....",
    ".....OAAAAO.....",
    ".....OYYYYO.....",
    "..OOAAAAAAAOO...",
    "..OOOOOOOOOOO...",
]
VEST_DOWN = [None] * 12 + ["......WW........", "......WYW.......", ".......Y........", "......WW........"]
VEST_DOWN = [None] * 12 + [".......WW.......", "......WYYW......", ".......YY.......", "........W......."]
BONNET = [
    "....OOOOOOOO....",
    "...OAAAAAAAAO...",
    "..OAAAAAAAAAAO..",
    "..OAAHHHHHHAAO..",
    "..OA........AO..",
    "..OA........AO..",
    "...O........O...",
    None, None, None,
    "......YYYY......",
]
BONNET_LEFT = [
    "....OOOOOOOO....",
    "...OAAAAAAAAO...",
    "..OAAAAAAAAAAO..",
    "..OAHHHAAAAAAO..",
    "..O....AAAAAAO..",
    "..O.....AAAAAO..",
    "...O.....AAAO...",
]
VISOR = [None] * 6 + ["...OYYYYYYYYO...", "...OYWYYYYYYO..."]
VISOR_LEFT = [None] * 6 + ["..OYYYYYO.......", "..OYWYYYO......."]
GLOW_DOWN = [None] * 12 + [None, "...Y........Y...", None, None, None, None, "....OYYYYYYO...."]
GLOW_LEFT = [None] * 12 + [None, "...........Y....", None, None, None]
SHORT_SLEEVE_DOWN = [None] * 14 + [".OSO........OSO.", ".OSO........OSO."]
SNEAKERS = [None] * 22 + ["...OWWWOOWWWO..."]
SNEAKERS_SIDE = [None] * 22 + ["...OWWWWWWWO...."]
GLASSES = [None] * 6 + ["....OOOOOOOO....", "....O.EOOE.O...."]
GLASSES_LEFT = [None] * 6 + ["...OOOO.........", "...O.EO........."]
BACKPACK_UP = [None] * 12 + ["....OAAAAAAO....", "....OAAAAAAO....", "....OAAAAAAO....", "....OOOOOOOO...."]

STYLES.update({
    "fur": {"down": [FUR_DOWN], "up": [FUR_DOWN], "left": [FUR_LEFT]},
    "messy": {"down": [MESSY], "up": [MESSY_UP], "left": [MESSY[:2]]},
    "sash": {"down": [SASH_DOWN], "up": [mirror(SASH_DOWN[12:]) and [None] * 12 + mirror(SASH_DOWN[12:])], "left": [SASH_LEFT]},
    "laurel": {"down": [LAUREL], "up": [LAUREL], "left": [LAUREL_LEFT]},
    "tophat": {"down": [TOPHAT], "up": [TOPHAT], "left": [TOPHAT_LEFT]},
    "vest": {"down": [VEST_DOWN], "up": [], "left": []},
    "bonnet": {"down": [BONNET], "up": [HOOD_UP[:7]], "left": [BONNET_LEFT]},
    "visor": {"down": [VISOR], "up": [], "left": [VISOR_LEFT]},
    "glow": {"down": [GLOW_DOWN], "up": [GLOW_DOWN], "left": [GLOW_LEFT]},
    "tshirt": {"down": [SHORT_SLEEVE_DOWN], "up": [SHORT_SLEEVE_DOWN], "left": []},
    "sneakers": {"down": [SNEAKERS], "up": [SNEAKERS], "left": [SNEAKERS_SIDE]},
    "glasses": {"down": [GLASSES], "up": [], "left": [GLASSES_LEFT]},
    "backpack": {"down": [], "up": [BACKPACK_UP], "left": []},
})

ERAS = ["stone", "ancient", "medieval", "industrial", "modern", "future"]
ERA_NAMES = {"stone": "원시", "ancient": "고대", "medieval": "중세", "industrial": "근대",
             "modern": "현대", "future": "미래"}

FUR, FURD = (156, 110, 66), (110, 74, 44)
ERA_CAST = {
    "stone": {
        "man": dict(skin=SKIN["tan"], hair=(60, 40, 30), cloth=FUR, pants=SKIN["tan"], boots=FURD, belt=FURD,
                    acc2=FURD, styles=["messy", "fur"]),
        "woman": dict(skin=SKIN["light"], hair=(110, 64, 40), cloth=(176, 132, 84), pants=SKIN["light"],
                      boots=FURD, belt=(220, 210, 190), acc2=FURD, styles=["long", "fur"]),
        "elder": dict(skin=SKIN["deep"], hair=(200, 200, 196), cloth=(120, 96, 70), pants=SKIN["deep"],
                      boots=FURD, belt=FURD, acc2=(70, 50, 36), styles=["messy", "fur", "beard"]),
    },
    "ancient": {
        "man": dict(skin=SKIN["tan"], hair=(48, 36, 30), cloth=(244, 240, 226), pants=SKIN["tan"],
                    boots=(150, 100, 60), belt=(190, 60, 50), acc=(110, 160, 70), acc2=(190, 60, 50),
                    styles=["laurel", "sash"]),
        "woman": dict(skin=SKIN["light"], hair=(40, 30, 30), cloth=(240, 236, 220), pants=(224, 220, 204),
                      boots=(150, 100, 60), belt=(60, 110, 170), acc2=(60, 110, 170), styles=["bun", "sash", "robe"]),
        "elder": dict(skin=SKIN["tan"], hair=(220, 220, 220), cloth=(214, 196, 160), pants=(196, 178, 142),
                      boots=(150, 100, 60), belt=(130, 70, 140), acc2=(130, 70, 140), styles=["bald", "beard", "robe", "sash"]),
    },
    "medieval": {
        "man": CHARACTERS["villager_m2"], "woman": CHARACTERS["villager_f2"], "elder": CHARACTERS["elder_m"],
    },
    "industrial": {
        "man": dict(skin=SKIN["light"], hair=(70, 50, 40), cloth=(70, 66, 80), pants=(56, 54, 62),
                    boots=(30, 28, 32), acc=(40, 38, 44), acc2=(150, 40, 40), belt=(56, 54, 62),
                    styles=["tophat", "vest"]),
        "woman": dict(skin=SKIN["light"], hair=(150, 90, 50), cloth=(140, 60, 80), pants=(120, 50, 70),
                      boots=(40, 32, 36), acc=(186, 204, 232), acc2=(140, 60, 80), belt=(240, 230, 210),
                      styles=["bonnet", "robe"]),
        "worker": dict(skin=SKIN["tan"], hair=(40, 34, 32), cloth=(96, 110, 140), pants=(70, 66, 60),
                       boots=(50, 40, 34), acc=(80, 74, 66), acc2=(80, 74, 66), styles=["cap", "beard"]),
    },
    "modern": {
        "man": dict(skin=SKIN["light"], hair=(36, 32, 36), cloth=(240, 240, 236), pants=(64, 90, 150),
                    boots=(240, 240, 240), belt=(64, 90, 150), styles=["tshirt", "sneakers", "glasses"]),
        "woman": dict(skin=SKIN["light"], hair=(80, 52, 40), cloth=(236, 120, 110), pants=(50, 50, 60),
                      boots=(240, 240, 240), belt=(50, 50, 60), acc=(80, 120, 170), styles=["long", "tshirt", "sneakers", "backpack"]),
        "student": dict(skin=SKIN["tan"], hair=(30, 28, 34), cloth=(120, 130, 146), pants=(60, 64, 76),
                        boots=(220, 80, 70), acc=(120, 130, 146), belt=(60, 64, 76), styles=["hood", "sneakers"]),
    },
    "future": {
        "man": dict(skin=SKIN["light"], hair=(230, 230, 240), cloth=(196, 204, 216), pants=(160, 168, 184),
                    boots=(70, 76, 96), belt=(70, 76, 96), acc2=(80, 230, 240), styles=["visor", "glow"]),
        "woman": dict(skin=SKIN["tan"], hair=(220, 110, 200), cloth=(60, 64, 90), pants=(48, 50, 72),
                      boots=(30, 32, 48), belt=(30, 32, 48), acc2=(250, 120, 220), styles=["bun", "glow"]),
        "android": dict(skin=(200, 210, 222), hair=(150, 160, 176), cloth=(236, 240, 246), pants=(210, 216, 226),
                        boots=(120, 130, 150), belt=(120, 130, 150), acc2=(110, 240, 160), styles=["visor", "glow", "bald"]),
    },
}

STYLES.update({
    "spiky": {"down": [SPIKY], "up": [SPIKY], "left": [SPIKY]},
    "headband": {"down": [HEADBAND], "up": [HEADBAND], "left": [HEADBAND]},
})

CROWN = [".....G.GG.G.....", ".....GGZGGG.....", "....OGGGGGGO...."]
CROWN_LEFT = [".....G.GG.G.....", ".....GGGGGG.....", "....OGGGGGGO...."]
STYLES["crown"] = {"down": [CROWN], "up": [CROWN_LEFT], "left": [CROWN_LEFT]}
