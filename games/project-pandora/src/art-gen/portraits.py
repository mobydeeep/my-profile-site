"""32x32 dialogue portraits with 6 moods: normal, happy, sad, angry, tired, sick."""
from PIL import Image, ImageDraw
from common import *
from chars import CHARACTERS

MOODS = ["normal", "happy", "sad", "angry", "tired", "sick"]
S = 32


def px(d, pts, col):
    for x, y in pts:
        d.point((x, y), fill=col)


def eyes(d, mood, col=(40, 28, 38, 255)):
    L, R, y = 11, 19, 15
    white = (255, 250, 240, 255)
    if mood == "happy":
        for cx in (L, R):
            px(d, [(cx, y), (cx + 1, y - 1), (cx + 2, y)], col)
    elif mood == "tired":
        for cx in (L, R):
            px(d, [(cx, y), (cx + 1, y), (cx + 2, y)], col)
            px(d, [(cx, y + 1), (cx + 2, y + 1)], (120, 90, 110, 255))
    else:
        for cx in (L, R):
            d.rectangle([cx, y - 1, cx + 2, y + 1], fill=col)
            d.point((cx + 1, y - 1), fill=white)
        if mood == "sad":
            px(d, [(L, y - 3), (L + 1, y - 3), (L + 2, y - 4), (R + 2, y - 3), (R + 1, y - 3), (R, y - 4)], col)
        if mood == "angry":
            px(d, [(L, y - 4), (L + 1, y - 3), (L + 2, y - 3), (R + 2, y - 4), (R + 1, y - 3), (R, y - 3)], col)
        if mood == "sick":
            px(d, [(L, y - 3), (L + 2, y - 3), (R, y - 3), (R + 2, y - 3)], (110, 140, 110, 255))


def mouth(d, mood, col=(120, 50, 60, 255)):
    cx, y = 15, 21
    if mood == "happy":
        d.rectangle([cx - 2, y, cx + 2, y + 1], fill=col)
        px(d, [(cx - 3, y - 1), (cx + 3, y - 1)], col)
        px(d, [(cx - 1, y + 1), (cx, y + 1), (cx + 1, y + 1)], (220, 110, 110, 255))
    elif mood == "sad":
        px(d, [(cx - 2, y + 1), (cx - 1, y), (cx, y), (cx + 1, y), (cx + 2, y + 1)], col)
    elif mood == "angry":
        d.rectangle([cx - 2, y, cx + 2, y + 1], fill=col)
        px(d, [(cx - 1, y), (cx + 1, y)], (255, 250, 240, 255))
    elif mood == "tired":
        d.rectangle([cx - 1, y, cx, y + 1], fill=col)
    elif mood == "sick":
        px(d, [(cx - 2, y), (cx - 1, y + 1), (cx, y), (cx + 1, y + 1), (cx + 2, y)], col)
    else:
        px(d, [(cx - 1, y), (cx, y), (cx + 1, y)], col)


def hair_back(d, c, style):
    H = rgba(c["hair"])
    if "long" in style:
        d.rectangle([6, 10, 25, 28], fill=H)
    if "hood" in style:
        d.ellipse([4, 2, 27, 30], fill=rgba(c["acc"]))
    if "bun" in style:
        d.ellipse([12, 0, 19, 6], fill=H)


def hair_front(d, c, style):
    H = rgba(c["hair"])
    Hs = shade(c["hair"], 0.78)
    if "bald" in style:
        d.rectangle([8, 9, 9, 15], fill=H)
        d.rectangle([22, 9, 23, 15], fill=H)
    else:
        d.chord([7, 3, 24, 20], 180, 360, fill=H)
        d.rectangle([7, 10, 9, 16], fill=H)
        d.rectangle([22, 10, 24, 16], fill=H)
        # fringe strands
        for x in range(10, 22, 3):
            d.polygon([(x, 10), (x + 2, 10), (x + 1, 12)], fill=H)
        d.line([(9, 7), (14, 5)], fill=light(c["hair"], 0.35))
        d.line([(16, 11), (21, 11)], fill=Hs)
    if "spiky_band" in style:
        for x in (9, 13, 17, 21):
            d.polygon([(x - 2, 6), (x + 2, 6), (x, 1)], fill=H)
        d.rectangle([7, 8, 24, 9], fill=rgba(c["acc2"]))
    if "hat" in style:
        A = rgba(c["acc"])
        d.ellipse([1, 7, 30, 12], fill=A)
        d.rectangle([8, 1, 23, 8], fill=A)
        d.rectangle([8, 6, 23, 7], fill=rgba(c["acc2"]))
        d.line([(3, 11), (28, 11)], fill=shade(c["acc"]))
        for x in range(9, 23, 3):
            d.point((x, 3), fill=shade(c["acc"], 0.85))
    if "cap" in style:
        A = rgba(c["acc"])
        d.chord([7, 1, 24, 16], 180, 360, fill=A)
        d.rectangle([4, 8, 24, 9], fill=rgba(c["acc2"]))
    if "hood" in style:
        A = rgba(c["acc"])
        d.arc([4, 2, 27, 30], 180, 360, fill=shade(c["acc"]))
        d.chord([5, 2, 26, 12], 180, 360, fill=A)
    if "ribbon" in style:
        Y = rgba(c["acc2"])
        d.polygon([(19, 2), (23, 0), (23, 5)], fill=Y)
        d.polygon([(23, 2), (27, 0), (27, 5)], fill=Y)
        d.point((23, 2), fill=shade(c["acc2"]))
    if "messy" in style:
        for x in (8, 12, 17, 22):
            d.polygon([(x - 2, 5), (x + 2, 5), (x + 1, 0)], fill=H)
        d.rectangle([6, 12, 8, 22], fill=H); d.rectangle([23, 12, 25, 22], fill=H)
    if "laurel" in style:
        A = rgba(c["acc"])
        for x in range(7, 25, 3):
            d.ellipse([x, 5 + abs(15 - x) // 4, x + 2, 7 + abs(15 - x) // 4], fill=A)
    if "tophat" in style:
        A = rgba(c["acc"])
        d.rectangle([10, 0, 21, 8], fill=A)
        d.rectangle([10, 6, 21, 7], fill=rgba(c["acc2"]))
        d.rectangle([5, 8, 26, 9], fill=A)
        d.line([(11, 1), (11, 5)], fill=light(c["acc"], 0.3))
    if "bonnet" in style:
        A = rgba(c["acc"])
        d.chord([4, 1, 27, 22], 180, 360, fill=A)
        d.rectangle([4, 11, 7, 20], fill=A); d.rectangle([24, 11, 27, 20], fill=A)
        d.line([(9, 24), (15, 26)], fill=rgba(c["acc2"])); d.line([(22, 24), (16, 26)], fill=rgba(c["acc2"]))
    if "visor" in style:
        Y = rgba(c["acc2"])
        d.rectangle([7, 13, 24, 17], fill=Y)
        d.line([(8, 14), (13, 14)], fill=(255, 255, 255, 255))
        d.rectangle([5, 14, 6, 16], fill=(120, 130, 150, 255)); d.rectangle([25, 14, 26, 16], fill=(120, 130, 150, 255))
    if "beard" in style:
        d.chord([8, 13, 23, 28], 0, 180, fill=H)
        d.rectangle([8, 15, 9, 21], fill=H)
        d.rectangle([22, 15, 23, 21], fill=H)
        d.rectangle([12, 19, 19, 20], fill=H)  # moustache
        d.rectangle([13, 21, 18, 22], fill=rgba(c["skin"]))  # keep mouth area open


def portrait(c, mood):
    im = Image.new("RGBA", (S, S), T)
    d = ImageDraw.Draw(im)
    st = c["styles"]
    hair_back(d, c, st)
    # shoulders
    C = rgba(c["cloth"])
    d.chord([2, 24, 29, 40], 180, 360, fill=C)
    d.rectangle([2, 30, 29, 31], fill=C)
    d.line([(4, 30), (27, 30)], fill=shade(c["cloth"], 0.85))
    if "apron" in st:
        d.rectangle([11, 27, 20, 31], fill=rgba(c["acc"]))
    if "fur" in st:
        for x, y in [(6, 28), (12, 30), (19, 27), (25, 29), (9, 25)]:
            d.point((x, y), fill=shade(c["cloth"], 0.6)); d.point((x + 1, y), fill=shade(c["cloth"], 0.6))
    if "sash" in st:
        d.line([(8, 25), (20, 31)], fill=rgba(c["acc2"]), width=2)
    if "vest" in st:
        d.polygon([(13, 26), (18, 26), (15, 31)], fill=(250, 248, 240, 255))
        d.line([(15, 27), (15, 30)], fill=rgba(c["acc2"]))
    if "tshirt" in st:
        d.chord([11, 22, 20, 28], 0, 180, fill=shade(c["cloth"], 0.85))
    if "glow" in st:
        d.line([(4, 29), (27, 29)], fill=rgba(c["acc2"]))
    if "cross" in st:
        d.rectangle([14, 26, 17, 31], fill=(200, 64, 64, 255))
        d.rectangle([12, 28, 19, 29], fill=(200, 64, 64, 255))
    # neck + face
    skin = c["skin"]
    if mood == "sick":
        skin = tuple(int(a * 0.8 + b * 0.2) for a, b in zip(skin, (150, 200, 150)))
    Sk = rgba(skin)
    d.rectangle([13, 22, 18, 26], fill=shade(skin, 0.85))
    d.ellipse([8, 5, 23, 25], fill=Sk)
    d.ellipse([6, 13, 9, 18], fill=Sk)
    d.ellipse([22, 13, 25, 18], fill=Sk)
    # jaw shading
    d.arc([8, 5, 23, 25], 20, 160, fill=shade(skin, 0.85))
    if mood in ("happy", "normal"):
        px(d, [(10, 18), (11, 18), (20, 18), (21, 18)], (240, 150, 140, 255))
    if mood == "angry":
        px(d, [(10, 18), (11, 18), (20, 18), (21, 18)], (230, 110, 100, 255))
    hair_front(d, c, st)
    if "visor" not in st:
        eyes(d, mood)
    if "glasses" in st:
        G = (40, 28, 38, 255)
        d.rectangle([9, 13, 14, 17], outline=G); d.rectangle([17, 13, 22, 17], outline=G)
        d.line([(14, 14), (17, 14)], fill=G)
    mouth(d, mood)
    if mood == "sad":
        px(d, [(21, 17), (21, 18), (22, 19)], (120, 180, 240, 255))
    if mood == "tired":
        px(d, [(10, 17), (11, 17), (20, 17), (21, 17)], (190, 150, 170, 255))
    if mood == "sick":
        d.rectangle([24, 4, 25, 7], fill=(120, 180, 240, 255))
        d.point((24, 8), fill=(120, 180, 240, 255))
    if mood == "angry":
        px(d, [(26, 3), (28, 3), (27, 4), (26, 5), (28, 5)], (220, 50, 50, 255))
    return auto_outline(im)


def build_sheet(c):
    sheet = Image.new("RGBA", (S * len(MOODS), S), T)
    for i, m in enumerate(MOODS):
        sheet.paste(portrait(c, m), (i * S, 0))
    return sheet
