"""16x16 terrain tiles (4 seasons), props, and 48x48 buildings."""
import random
from PIL import Image, ImageDraw
from common import *

TS = 16
SEASONS = ["spring", "summer", "autumn", "winter"]
GRASS = {
    "spring": [(126, 196, 86), (98, 166, 70), (166, 220, 110)],
    "summer": [(84, 164, 74), (60, 130, 62), (116, 192, 92)],
    "autumn": [(194, 164, 82), (164, 126, 64), (222, 194, 108)],
    "winter": [(230, 238, 246), (196, 210, 230), (255, 255, 255)],
}
LEAF = {
    "spring": [(110, 186, 90), (78, 146, 72), (250, 190, 210)],
    "summer": [(62, 142, 66), (40, 104, 54), (96, 176, 84)],
    "autumn": [(220, 120, 50), (170, 74, 42), (240, 180, 70)],
    "winter": [(232, 240, 248), (180, 196, 216), (255, 255, 255)],
}


def rnd(seed):
    return random.Random(seed)


def grass(season, variant=0):
    base, dark, lite = GRASS[season]
    im = Image.new("RGBA", (TS, TS), rgba(base))
    p = im.load()
    r = rnd(hash((season, variant)) & 0xFFFF)
    for _ in range(10 if season != "winter" else 6):
        x, y = r.randrange(1, 15), r.randrange(2, 15)
        p[x, y] = rgba(dark)
        p[x - 1, y - 1] = rgba(dark) if season != "winter" else rgba(dark)
        p[x + 1, y - 1] = rgba(dark)
    for _ in range(5):
        p[r.randrange(16), r.randrange(16)] = rgba(lite)
    if variant == 1 and season != "winter":  # flowers
        fl = {"spring": [(255, 220, 90), (250, 160, 200)], "summer": [(255, 255, 255), (240, 90, 90)],
              "autumn": [(250, 200, 70), (200, 90, 50)]}[season]
        for i in range(4):
            x, y = r.randrange(2, 14), r.randrange(2, 14)
            c = rgba(fl[i % 2])
            for dx, dy in ((0, -1), (-1, 0), (1, 0), (0, 1)):
                p[x + dx, y + dy] = c
            p[x, y] = (255, 236, 120, 255)
    return im


def dirt(seed=0, base=(186, 146, 98), dark=(150, 112, 74), lite=(210, 176, 128)):
    im = Image.new("RGBA", (TS, TS), base + (255,))
    p = im.load()
    r = rnd(seed + 77)
    for _ in range(14):
        p[r.randrange(16), r.randrange(16)] = dark + (255,)
    for _ in range(8):
        x, y = r.randrange(15), r.randrange(16)
        p[x, y] = lite + (255,)
    return im


def stone_path():
    im = dirt(3, (150, 140, 128), (110, 102, 96), (180, 172, 160))
    d = ImageDraw.Draw(im)
    for (x, y, w, h) in [(1, 1, 6, 5), (9, 1, 5, 6), (2, 8, 5, 6), (8, 9, 6, 5)]:
        d.rounded_rectangle([x, y, x + w, y + h], 2, fill=(198, 190, 176, 255), outline=(112, 104, 98, 255))
        d.line([(x + 1, y + 1), (x + w - 2, y + 1)], fill=(226, 220, 208, 255))
    return im


def tilled():
    im = dirt(5, (120, 82, 56), (92, 60, 42), (146, 104, 72))
    d = ImageDraw.Draw(im)
    for y in (3, 8, 13):
        d.line([(0, y), (15, y)], fill=(84, 54, 38, 255))
        d.line([(0, y - 1), (15, y - 1)], fill=(150, 108, 76, 255))
    return im


def crop(stage):
    im = tilled()
    d = ImageDraw.Draw(im)
    g, gd = (110, 190, 80, 255), (64, 130, 56, 255)
    for cx, cy in [(4, 6), (11, 6), (4, 12), (11, 12)]:
        if stage == 0:
            d.point((cx, cy - 1), fill=(226, 204, 140, 255))
        elif stage == 1:
            d.line([(cx, cy - 1), (cx, cy - 3)], fill=g)
            d.point((cx - 1, cy - 3), fill=g)
            d.point((cx + 1, cy - 4), fill=g)
        elif stage == 2:
            d.line([(cx, cy - 1), (cx, cy - 5)], fill=gd)
            d.line([(cx - 2, cy - 4), (cx, cy - 2)], fill=g)
            d.line([(cx + 2, cy - 5), (cx, cy - 3)], fill=g)
        else:  # ripe wheat
            gold, gdk = (240, 200, 80, 255), (196, 150, 56, 255)
            d.line([(cx, cy - 1), (cx, cy - 4)], fill=(176, 160, 70, 255))
            d.rectangle([cx - 1, cy - 7, cx + 1, cy - 4], fill=gold)
            d.point((cx + 1, cy - 4), fill=gdk)
            d.point((cx, cy - 8), fill=gold)
    return im


def water(frame):
    im = Image.new("RGBA", (TS, TS), (74, 140, 210, 255))
    d = ImageDraw.Draw(im)
    r = rnd(11)
    for i in range(5):
        x, y = r.randrange(0, 12), r.randrange(1, 15)
        x = (x + frame * 3) % 13
        d.line([(x, y), (x + 3, y)], fill=(150, 200, 240, 255))
    d.line([(0, 0), (15, 0)], fill=(60, 116, 186, 255))
    return im


def wood_floor():
    im = Image.new("RGBA", (TS, TS), (176, 120, 72, 255))
    d = ImageDraw.Draw(im)
    for y in (3, 7, 11, 15):
        d.line([(0, y), (15, y)], fill=(122, 80, 50, 255))
    for x, y in [(5, 0), (12, 4), (3, 8), (10, 12)]:
        d.line([(x, y), (x, y + 2)], fill=(122, 80, 50, 255))
    return im


def tree(season):
    im = Image.new("RGBA", (TS * 2, TS * 2), T)
    d = ImageDraw.Draw(im)
    trunk, trunkd = (124, 84, 56, 255), (90, 60, 42, 255)
    d.ellipse([7, 26, 25, 31], fill=(0, 0, 0, 60))
    d.rectangle([13, 18, 18, 29], fill=trunk)
    d.rectangle([17, 18, 18, 29], fill=trunkd)
    base, dark, lite = LEAF[season]
    if season == "winter":
        d.line([(15, 18), (9, 9)], fill=trunk, width=2)
        d.line([(17, 17), (24, 8)], fill=trunk, width=2)
        d.line([(16, 18), (16, 5)], fill=trunk, width=2)
        for x, y in [(9, 8), (16, 4), (24, 7)]:
            d.ellipse([x - 3, y - 1, x + 3, y + 2], fill=rgba(base))
    else:
        for bx, by, r_ in [(16, 11, 10), (9, 15, 6), (23, 15, 6), (16, 5, 7)]:
            d.ellipse([bx - r_, by - r_, bx + r_, by + r_], fill=rgba(dark))
        for bx, by, r_ in [(15, 10, 8), (9, 13, 5), (22, 13, 5), (15, 5, 6)]:
            d.ellipse([bx - r_, by - r_, bx + r_, by + r_], fill=rgba(base))
        rr = rnd(hash(season) & 0xFF)
        for _ in range(12):
            x, y = rr.randrange(8, 22), rr.randrange(2, 14)
            d.point((x, y), fill=rgba(lite))
            d.point((x + 1, y), fill=rgba(lite))
    return auto_outline(im)


def bush(season):
    im = Image.new("RGBA", (TS, TS), T)
    d = ImageDraw.Draw(im)
    base, dark, lite = LEAF[season]
    d.ellipse([1, 5, 14, 15], fill=rgba(dark))
    d.ellipse([2, 4, 13, 13], fill=rgba(base))
    d.point((5, 7), fill=rgba(lite)); d.point((9, 6), fill=rgba(lite)); d.point((6, 6), fill=rgba(lite))
    if season == "summer":
        for x, y in [(4, 10), (10, 9), (7, 12)]:
            d.point((x, y), fill=(220, 60, 70, 255))
    return auto_outline(im)


def rock():
    im = Image.new("RGBA", (TS, TS), T)
    d = ImageDraw.Draw(im)
    d.ellipse([2, 6, 14, 15], fill=(128, 124, 122, 255))
    d.ellipse([3, 6, 12, 12], fill=(160, 156, 150, 255))
    d.line([(5, 8), (8, 7)], fill=(196, 192, 186, 255))
    return auto_outline(im)


def fence(kind):
    im = Image.new("RGBA", (TS, TS), T)
    d = ImageDraw.Draw(im)
    w, wd = (186, 140, 92, 255), (130, 92, 60, 255)
    if kind == "h":
        d.rectangle([0, 6, 15, 7], fill=w); d.rectangle([0, 11, 15, 12], fill=w)
        d.line([(0, 8), (15, 8)], fill=wd); d.line([(0, 13), (15, 13)], fill=wd)
        for x in (1, 12):
            d.rectangle([x, 3, x + 2, 15], fill=w); d.line([(x + 2, 4), (x + 2, 15)], fill=wd)
    else:
        d.rectangle([6, 0, 9, 15], fill=w); d.line([(9, 0), (9, 15)], fill=wd)
        d.rectangle([5, 2, 10, 4], fill=w)
    return auto_outline(im)


def well():
    im = Image.new("RGBA", (TS * 2, TS * 2), T)
    d = ImageDraw.Draw(im)
    d.ellipse([3, 24, 29, 31], fill=(0, 0, 0, 60))
    d.rectangle([4, 16, 27, 28], fill=(150, 146, 140, 255))
    for y in (19, 23, 27):
        d.line([(4, y), (27, y)], fill=(110, 106, 102, 255))
    for x, y0 in [(10, 16), (18, 20), (12, 24), (22, 16)]:
        d.line([(x, y0), (x, y0 + 3)], fill=(110, 106, 102, 255))
    d.ellipse([4, 12, 27, 20], fill=(176, 172, 166, 255))
    d.ellipse([7, 13, 24, 19], fill=(40, 60, 100, 255))
    d.rectangle([5, 3, 7, 16], fill=(130, 92, 60, 255)); d.rectangle([24, 3, 26, 16], fill=(130, 92, 60, 255))
    d.polygon([(2, 4), (16, -2), (29, 4)], fill=(170, 70, 56, 255))
    d.line([(8, 7), (23, 7)], fill=(130, 92, 60, 255))
    d.line([(16, 7), (16, 12)], fill=(200, 190, 170, 255))
    d.rectangle([14, 11, 18, 14], fill=(140, 100, 66, 255))
    return auto_outline(im)


def bench():
    im = Image.new("RGBA", (TS * 2, TS), T)
    d = ImageDraw.Draw(im)
    w, wd = (180, 126, 80, 255), (126, 86, 56, 255)
    d.rectangle([2, 3, 29, 5], fill=w); d.line([(2, 6), (29, 6)], fill=wd)
    d.rectangle([2, 8, 29, 10], fill=w); d.line([(2, 11), (29, 11)], fill=wd)
    for x in (4, 26):
        d.rectangle([x, 11, x + 1, 15], fill=(70, 66, 70, 255))
    return auto_outline(im)


def lamp(on):
    im = Image.new("RGBA", (TS, TS * 2), T)
    d = ImageDraw.Draw(im)
    if on:
        d.ellipse([0, 0, 15, 15], fill=(255, 220, 120, 70))
    d.rectangle([7, 10, 8, 30], fill=(60, 60, 70, 255))
    d.rectangle([5, 29, 10, 31], fill=(60, 60, 70, 255))
    d.rectangle([5, 4, 10, 10], fill=(255, 226, 130, 255) if on else (120, 120, 120, 255))
    d.polygon([(4, 4), (8, 1), (11, 4)], fill=(60, 60, 70, 255))
    return auto_outline(im) if not on else im


def sign():
    im = Image.new("RGBA", (TS, TS), T)
    d = ImageDraw.Draw(im)
    d.rectangle([7, 8, 8, 15], fill=(126, 86, 56, 255))
    d.rectangle([2, 2, 13, 9], fill=(196, 150, 100, 255))
    d.line([(4, 4), (11, 4)], fill=(120, 80, 50, 255)); d.line([(4, 7), (9, 7)], fill=(120, 80, 50, 255))
    return auto_outline(im)


def crate():
    im = Image.new("RGBA", (TS, TS), T)
    d = ImageDraw.Draw(im)
    d.rectangle([2, 4, 13, 15], fill=(186, 136, 84, 255))
    d.rectangle([2, 4, 13, 5], fill=(214, 170, 116, 255))
    d.line([(2, 4), (13, 15)], fill=(130, 90, 56, 255)); d.line([(13, 4), (2, 15)], fill=(130, 90, 56, 255))
    return auto_outline(im)


def snow_overlay(im, h=4):
    """put snow cap on top surfaces of a sprite."""
    out = im.copy()
    p = out.load()
    w, hh = out.size
    for x in range(w):
        for y in range(hh):
            if p[x, y][3] > 200 and p[x, y][:3] != OUT[:3]:
                for k in range(h):
                    if y + k < hh and p[x, y + k][3] > 200 and p[x, y + k][:3] != OUT[:3]:
                        p[x, y + k] = (245, 248, 255, 255) if k < h - 1 else (200, 214, 236, 255)
                break
    return out


# ---------------- buildings 48x48 ----------------
def building(roof, wall="plaster", sign_kind=None, chimney=True, awning=None):
    W = H = 48
    im = Image.new("RGBA", (W, H), T)
    d = ImageDraw.Draw(im)
    d.ellipse([2, 42, 46, 47], fill=(0, 0, 0, 55))
    # walls
    if wall == "plaster":
        wc, wd = (236, 222, 196, 255), (200, 182, 152, 255)
        d.rectangle([5, 22, 42, 44], fill=wc)
        for x in (5, 42):
            d.rectangle([x, 22, x + 1, 44], fill=(120, 82, 54, 255))
        d.line([(5, 33), (42, 33)], fill=(120, 82, 54, 255))
        d.line([(5, 44), (42, 44)], fill=wd)
    elif wall == "wood":
        d.rectangle([5, 22, 42, 44], fill=(170, 118, 74, 255))
        for y in range(24, 45, 3):
            d.line([(5, y), (42, y)], fill=(130, 88, 56, 255))
    else:  # stone
        d.rectangle([5, 22, 42, 44], fill=(176, 172, 164, 255))
        r = rnd(9)
        for y in range(24, 45, 4):
            off = 0 if (y // 4) % 2 else 3
            d.line([(5, y), (42, y)], fill=(130, 126, 120, 255))
            for x in range(5 + off, 42, 7):
                d.line([(x, y - 3), (x, y)], fill=(130, 126, 120, 255))
    # roof
    rc = rgba(roof)
    rd, rl = shade(roof, 0.7), light(roof, 0.25)
    d.polygon([(1, 24), (24, 4), (46, 24)], fill=rc)
    d.rectangle([1, 22, 46, 25], fill=rd)
    for i, y in enumerate(range(8, 23, 3)):
        half = int((y - 4) * 22 / 20)
        d.line([(24 - half, y), (24 + half, y)], fill=rd)
        for x in range(24 - half + (i % 2) * 2, 24 + half, 4):
            d.point((x, y - 1), fill=rl)
    if chimney:
        d.rectangle([33, 6, 37, 16], fill=(150, 90, 70, 255))
        d.rectangle([32, 5, 38, 7], fill=(110, 70, 56, 255))
    # door
    d.rectangle([20, 33, 27, 44], fill=(110, 70, 44, 255))
    d.rectangle([21, 34, 26, 44], fill=(140, 92, 56, 255))
    d.line([(23, 34), (23, 44)], fill=(110, 70, 44, 255))
    d.point((25, 39), fill=(240, 210, 100, 255))
    # windows
    for x in (9, 32):
        d.rectangle([x, 35, x + 6, 41], fill=(90, 60, 40, 255))
        d.rectangle([x + 1, 36, x + 5, 40], fill=(150, 200, 230, 255))
        d.line([(x + 3, 36), (x + 3, 40)], fill=(90, 60, 40, 255))
        d.line([(x + 1, 38), (x + 5, 38)], fill=(90, 60, 40, 255))
        d.point((x + 1, 36), fill=(230, 245, 255, 255))
    if awning:
        a, ad = rgba(awning), shade(awning, 0.75)
        for i, x in enumerate(range(4, 44, 4)):
            d.rectangle([x, 26, x + 3, 30], fill=a if i % 2 == 0 else (250, 246, 236, 255))
        d.line([(4, 31), (43, 31)], fill=ad)
    if sign_kind:
        d.rectangle([17, 25, 30, 31], fill=(214, 176, 120, 255))
        d.rectangle([17, 25, 30, 31], outline=(110, 70, 44, 255))
        ic = {"cross": [(23, 26, 24, 30), (21, 27, 26, 28)], "mug": [(21, 26, 25, 30)],
              "hammer": [(20, 26, 26, 27), (23, 27, 24, 30)], "coin": [(22, 26, 25, 30)]}[sign_kind]
        col = {"cross": (200, 60, 60, 255), "mug": (240, 200, 90, 255), "hammer": (90, 90, 100, 255),
               "coin": (240, 200, 70, 255)}[sign_kind]
        for r_ in ic:
            d.rectangle(r_, fill=col)
    return auto_outline(im)


def market_stall(canvas_col):
    im = Image.new("RGBA", (32, 32), T)
    d = ImageDraw.Draw(im)
    d.ellipse([1, 27, 31, 31], fill=(0, 0, 0, 55))
    d.rectangle([3, 10, 4, 28], fill=(126, 86, 56, 255)); d.rectangle([27, 10, 28, 28], fill=(126, 86, 56, 255))
    for i, x in enumerate(range(1, 31, 5)):
        d.polygon([(x, 4), (x + 5, 4), (x + 5, 11), (x + 2, 13), (x, 11)],
                  fill=rgba(canvas_col) if i % 2 == 0 else (250, 246, 236, 255))
    d.rectangle([1, 2, 30, 4], fill=shade(canvas_col, 0.8))
    d.rectangle([2, 19, 29, 27], fill=(170, 118, 74, 255))
    d.line([(2, 19), (29, 19)], fill=(206, 156, 104, 255))
    # goods: bread, apples, herbs
    for x in (6, 10):
        d.ellipse([x, 15, x + 4, 18], fill=(214, 150, 70, 255))
    for x, y in [(16, 16), (18, 15), (20, 16)]:
        d.ellipse([x, y, x + 2, y + 2], fill=(214, 60, 60, 255))
    d.rectangle([24, 15, 27, 18], fill=(90, 160, 90, 255))
    return auto_outline(im)
