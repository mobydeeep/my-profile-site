"""Retro RPG UI: 9-slice windows, cursors, 16x16 icons, emotion balloons."""
from PIL import Image, ImageDraw
from common import *


def window(style):
    """24x24 9-slice, 8px corners."""
    im = Image.new("RGBA", (24, 24), T)
    d = ImageDraw.Draw(im)
    if style == "classic":  # dragon-quest style: black body, white double frame
        d.rounded_rectangle([0, 0, 23, 23], 3, fill=(16, 16, 40, 245))
        d.rounded_rectangle([1, 1, 22, 22], 3, outline=(255, 255, 255, 255))
        d.rounded_rectangle([3, 3, 20, 20], 2, outline=(150, 150, 190, 255))
    elif style == "parchment":
        d.rounded_rectangle([0, 0, 23, 23], 3, fill=(120, 76, 44, 255))
        d.rounded_rectangle([2, 2, 21, 21], 2, fill=(244, 226, 188, 255))
        d.line([(3, 3), (20, 3)], fill=(255, 244, 214, 255))
        d.line([(3, 20), (20, 20)], fill=(214, 188, 140, 255))
        for x, y in [(1, 1), (22, 1), (1, 22), (22, 22)]:
            d.point((x, y), fill=(230, 190, 90, 255))
    elif style == "stone":
        d.rectangle([0, 0, 23, 23], fill=(70, 66, 70, 255))
        d.rectangle([2, 2, 21, 21], fill=(36, 34, 42, 245))
        d.line([(0, 0), (23, 0)], fill=(140, 136, 140, 255)); d.line([(0, 0), (0, 23)], fill=(140, 136, 140, 255))
        d.line([(1, 23), (23, 23)], fill=(30, 28, 32, 255)); d.line([(23, 1), (23, 23)], fill=(30, 28, 32, 255))
    elif style == "future":
        d.rectangle([0, 0, 23, 23], fill=(10, 20, 36, 225))
        d.polygon([(0, 6), (6, 0), (23, 0), (23, 17), (17, 23), (0, 23)], outline=(90, 230, 240, 255))
        d.line([(2, 8), (8, 2)], fill=(90, 230, 240, 255))
    return im


def button(state):
    im = Image.new("RGBA", (24, 12), T)
    d = ImageDraw.Draw(im)
    base = {"normal": (70, 90, 160), "hover": (100, 130, 210), "down": (50, 60, 120)}[state]
    d.rounded_rectangle([0, 0, 23, 11], 2, fill=rgba(base), outline=(255, 255, 255, 255))
    if state != "down":
        d.line([(2, 2), (21, 2)], fill=light(base, 0.35))
    return im


ICONS = {}


def icon(name):
    def deco(fn):
        ICONS[name] = fn
        return fn
    return deco


def _c():
    im = Image.new("RGBA", (16, 16), T)
    return im, ImageDraw.Draw(im)


def done(im, outline=True):
    return auto_outline(im) if outline else im


HEART = [
    "..RR...RR..",
    ".RWRR.RRRR.",
    "RWRRRRRRRRr",
    "RRRRRRRRRRr",
    "RRRRRRRRRrr",
    ".RRRRRRRrr.",
    "..RRRRRrr..",
    "...RRRrr...",
    "....Rrr....",
    ".....r.....",
]


def heart_img(fill):
    pal = {"R": (230, 60, 80), "r": (176, 36, 60), "W": (255, 210, 220)}
    if fill == "empty":
        pal = {"R": (90, 80, 96), "r": (64, 56, 70), "W": (120, 110, 126)}
    im = Image.new("RGBA", (16, 16), T)
    h = paint(HEART, pal)
    if fill == "half":
        e = paint(HEART, {"R": (90, 80, 96), "r": (64, 56, 70), "W": (120, 110, 126)})
        h.paste(e.crop((6, 0, 11, 10)), (6, 0))
    im.alpha_composite(h, (2, 3))
    return done(im)


for f in ("full", "half", "empty"):
    ICONS["heart_" + f] = (lambda f=f: heart_img(f))


@icon("coin")
def _():
    im, d = _c()
    d.ellipse([2, 2, 13, 13], fill=(240, 196, 60, 255))
    d.ellipse([4, 4, 11, 11], fill=(250, 220, 100, 255))
    d.rectangle([7, 5, 8, 10], fill=(200, 150, 40, 255))
    d.point((4, 3), fill=(255, 250, 220, 255))
    return done(im)


@icon("bread")
def _():
    im, d = _c()
    d.ellipse([1, 4, 14, 13], fill=(214, 150, 70, 255))
    d.ellipse([2, 4, 13, 10], fill=(236, 180, 96, 255))
    for x in (5, 8, 11):
        d.line([(x, 6), (x - 1, 8)], fill=(170, 110, 50, 255))
    return done(im)


@icon("wood")
def _():
    im, d = _c()
    d.rectangle([2, 5, 13, 11], fill=(150, 100, 62, 255))
    d.ellipse([10, 5, 15, 11], fill=(220, 180, 120, 255))
    d.ellipse([11, 7, 13, 9], outline=(170, 120, 74, 255))
    d.line([(3, 7), (9, 7)], fill=(120, 80, 50, 255))
    return done(im)


@icon("herb")
def _():
    im, d = _c()
    d.line([(8, 14), (8, 5)], fill=(60, 120, 60, 255))
    for (x, y, s) in [(5, 6, -1), (11, 8, 1), (5, 10, -1), (8, 2, 0)]:
        d.ellipse([x - 2, y - 2, x + 2, y + 1], fill=(100, 190, 100, 255))
    d.point((7, 2), fill=(200, 250, 200, 255))
    return done(im)


@icon("gift")
def _():
    im, d = _c()
    d.rectangle([2, 6, 13, 14], fill=(90, 150, 220, 255))
    d.rectangle([1, 4, 14, 7], fill=(120, 176, 240, 255))
    d.rectangle([7, 4, 8, 14], fill=(240, 90, 110, 255))
    d.ellipse([3, 1, 7, 5], outline=(240, 90, 110, 255)); d.ellipse([8, 1, 12, 5], outline=(240, 90, 110, 255))
    return done(im)


@icon("medicine")
def _():
    im, d = _c()
    d.rectangle([5, 2, 10, 4], fill=(150, 100, 60, 255))
    d.rounded_rectangle([3, 4, 12, 14], 2, fill=(200, 236, 220, 255))
    d.rectangle([7, 7, 8, 12], fill=(220, 60, 60, 255)); d.rectangle([5, 9, 10, 10], fill=(220, 60, 60, 255))
    return done(im)


@icon("hammer")
def _():
    im, d = _c()
    d.line([(4, 13), (10, 7)], fill=(150, 100, 60, 255), width=2)
    d.polygon([(7, 3), (12, 1), (15, 4), (10, 7)], fill=(150, 150, 164, 255))
    return done(im)


@icon("sun")
def _():
    im, d = _c()
    for a, b in [((8, 0), (8, 2)), ((8, 13), (8, 15)), ((0, 8), (2, 8)), ((13, 8), (15, 8)),
                 ((2, 2), (3, 3)), ((12, 12), (13, 13)), ((2, 13), (3, 12)), ((12, 3), (13, 2))]:
        d.line([a, b], fill=(250, 200, 60, 255))
    d.ellipse([4, 4, 11, 11], fill=(255, 220, 80, 255))
    d.point((6, 6), fill=(255, 250, 220, 255))
    return done(im)


def cloud(d, y=3, col=(240, 244, 250, 255), sh=(196, 206, 222, 255)):
    for x, yy, r in [(5, y + 5, 3), (9, y + 3, 4), (12, y + 6, 3)]:
        d.ellipse([x - r, yy - r, x + r, yy + r], fill=col)
    d.rectangle([3, y + 6, 14, y + 9], fill=col)
    d.line([(3, y + 9), (14, y + 9)], fill=sh)


@icon("cloudy")
def _():
    im, d = _c(); cloud(d, 2); return done(im)


@icon("rain")
def _():
    im, d = _c(); cloud(d, 0, (180, 190, 206, 255), (140, 150, 170, 255))
    for x in (4, 8, 12):
        d.line([(x, 11), (x - 1, 14)], fill=(90, 160, 240, 255))
    return done(im)


@icon("snow")
def _():
    im, d = _c(); cloud(d, 0)
    for x, y in [(4, 12), (8, 14), (12, 12)]:
        d.point((x, y), fill=(255, 255, 255, 255))
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            d.point((x + dx, y + dy), fill=(200, 220, 250, 255))
    return done(im)


@icon("storm")
def _():
    im, d = _c(); cloud(d, 0, (110, 116, 140, 255), (80, 84, 104, 255))
    d.polygon([(9, 9), (6, 13), (8, 13), (6, 16), (11, 11), (9, 11), (11, 9)], fill=(255, 230, 80, 255))
    return done(im)


@icon("spring")
def _():
    im, d = _c()
    d.line([(8, 14), (8, 7)], fill=(80, 150, 70, 255))
    d.ellipse([2, 4, 8, 9], fill=(120, 200, 90, 255)); d.ellipse([8, 2, 14, 7], fill=(120, 200, 90, 255))
    d.ellipse([6, 11, 10, 14], fill=(120, 84, 56, 255))
    return done(im)


@icon("summer")
def _():
    return ICONS["sun"]()


@icon("autumn")
def _():
    im, d = _c()
    d.polygon([(8, 1), (11, 5), (14, 5), (12, 9), (13, 13), (8, 11), (3, 13), (4, 9), (2, 5), (5, 5)],
              fill=(230, 120, 50, 255))
    d.line([(8, 3), (8, 15)], fill=(170, 74, 42, 255))
    return done(im)


@icon("winter")
def _():
    im, d = _c()
    c = (150, 210, 250, 255)
    for a, b in [((8, 1), (8, 14)), ((2, 4), (13, 11)), ((2, 11), (13, 4))]:
        d.line([a, b], fill=c)
    for x, y in [(8, 1), (8, 14), (2, 4), (13, 11), (2, 11), (13, 4)]:
        d.point((x, y), fill=(255, 255, 255, 255))
    return done(im)


@icon("sleep")
def _():
    im, d = _c()
    for (x, y, s) in [(2, 9, 5), (8, 4, 4), (12, 1, 3)]:
        d.line([(x, y), (x + s, y)], fill=(160, 180, 250, 255))
        d.line([(x + s, y), (x, y + s)], fill=(160, 180, 250, 255))
        d.line([(x, y + s), (x + s, y + s)], fill=(160, 180, 250, 255))
    return done(im)


@icon("sick")
def _():
    im, d = _c()
    d.ellipse([2, 2, 13, 13], fill=(170, 210, 140, 255))
    for x in (5, 9):
        d.line([(x, 6), (x + 2, 7)], fill=(40, 28, 38, 255))
    d.line([(5, 10), (10, 10)], fill=(40, 28, 38, 255))
    d.rectangle([12, 1, 13, 4], fill=(120, 180, 240, 255))
    return done(im)


@icon("festival")
def _():
    im, d = _c()
    d.line([(0, 3), (15, 3)], fill=(120, 84, 56, 255))
    for i, x in enumerate(range(1, 15, 4)):
        d.polygon([(x, 3), (x + 3, 3), (x + 1, 8)], fill=[(240, 90, 90, 255), (250, 210, 80, 255),
                                                            (90, 170, 240, 255), (120, 210, 120, 255)][i % 4])
    d.ellipse([5, 9, 10, 14], fill=(250, 220, 100, 255))
    return done(im)


@icon("note")
def _():
    im, d = _c()
    d.ellipse([2, 10, 6, 14], fill=(250, 250, 250, 255)); d.ellipse([9, 8, 13, 12], fill=(250, 250, 250, 255))
    d.line([(5, 3), (5, 12)], fill=(250, 250, 250, 255)); d.line([(12, 1), (12, 10)], fill=(250, 250, 250, 255))
    d.line([(5, 3), (12, 1)], fill=(250, 250, 250, 255), width=2)
    return done(im)


@icon("baby")
def _():
    im, d = _c()
    d.ellipse([3, 6, 13, 15], fill=(240, 230, 250, 255))
    d.ellipse([5, 2, 11, 8], fill=(250, 214, 176, 255))
    d.point((7, 5), fill=(40, 28, 38, 255)); d.point((9, 5), fill=(40, 28, 38, 255))
    return done(im)


@icon("grave")
def _():
    im, d = _c()
    d.chord([3, 1, 12, 10], 180, 360, fill=(160, 158, 160, 255))
    d.rectangle([3, 5, 12, 13], fill=(160, 158, 160, 255))
    d.line([(7, 4), (7, 10)], fill=(110, 108, 110, 255)); d.line([(5, 6), (9, 6)], fill=(110, 108, 110, 255))
    d.rectangle([1, 13, 14, 14], fill=(100, 170, 80, 255))
    return done(im)


@icon("ring")
def _():
    im, d = _c()
    d.ellipse([3, 5, 12, 14], outline=(240, 200, 70, 255), width=2)
    d.polygon([(7, 1), (9, 1), (10, 3), (8, 5), (6, 3)], fill=(160, 220, 250, 255))
    return done(im)


@icon("book")
def _():
    im, d = _c()
    d.rectangle([2, 2, 13, 14], fill=(150, 60, 60, 255))
    d.rectangle([4, 2, 13, 13], fill=(186, 80, 74, 255))
    d.rectangle([3, 13, 13, 14], fill=(240, 230, 210, 255))
    d.rectangle([6, 5, 11, 6], fill=(240, 200, 80, 255))
    return done(im)


@icon("gear")
def _():
    im, d = _c()
    c = (170, 176, 190, 255)
    for a, b in [((8, 1), (8, 14)), ((1, 8), (14, 8)), ((3, 3), (12, 12)), ((3, 12), (12, 3))]:
        d.line([a, b], fill=c, width=3)
    d.ellipse([3, 3, 12, 12], fill=c)
    d.ellipse([6, 6, 9, 9], fill=(60, 64, 80, 255))
    return done(im)


@icon("people")
def _():
    im, d = _c()
    for x, col in [(4, (90, 150, 220)), (10, (230, 120, 100))]:
        d.ellipse([x - 2, 2, x + 2, 6], fill=(250, 214, 176, 255))
        d.chord([x - 4, 7, x + 4, 17], 180, 360, fill=col + (255,))
    return done(im)


@icon("map")
def _():
    im, d = _c()
    d.polygon([(1, 3), (5, 1), (10, 3), (14, 1), (14, 13), (10, 15), (5, 13), (1, 15)], fill=(236, 220, 170, 255))
    d.line([(5, 1), (5, 13)], fill=(200, 180, 130, 255)); d.line([(10, 3), (10, 15)], fill=(200, 180, 130, 255))
    d.line([(3, 10), (7, 6), (12, 9)], fill=(220, 70, 60, 255))
    return done(im)


@icon("hourglass")
def _():
    im, d = _c()
    d.rectangle([3, 1, 12, 2], fill=(150, 100, 60, 255)); d.rectangle([3, 13, 12, 14], fill=(150, 100, 60, 255))
    d.polygon([(4, 3), (11, 3), (8, 8), (11, 12), (4, 12), (7, 8)], fill=(210, 236, 250, 255))
    d.polygon([(5, 4), (10, 4), (8, 7)], fill=(240, 200, 100, 255))
    d.polygon([(8, 9), (10, 12), (5, 12)], fill=(240, 200, 100, 255))
    return done(im)


def cursor_right():
    return paint(["O.....", "OWO...", "OWWO..", "OWWWO.", "OWWWWO", "OWWWO.", "OWWO..", "OWO...", "O....."],
                 {"O": OUT, "W": (255, 255, 255)})


def next_arrow(frame=0):
    im = Image.new("RGBA", (9, 7), T)
    a = paint(["OOOOOOO", "OWWWWWO", ".OWWWO.", "..OWO..", "...O..."], {"O": OUT, "W": (255, 255, 255)})
    im.alpha_composite(a, (1, frame))
    return im


# ---- emotion balloons (RPG-style) 16x16 ----
def balloon(symbol):
    im = Image.new("RGBA", (16, 16), T)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, 15, 11], 4, fill=(255, 255, 255, 255), outline=OUT)
    d.polygon([(5, 11), (9, 11), (5, 15)], fill=(255, 255, 255, 255))
    d.line([(5, 11), (5, 15)], fill=OUT); d.line([(5, 15), (9, 11)], fill=OUT)
    k = (40, 28, 38, 255)
    if symbol == "exclaim":
        d.rectangle([7, 2, 8, 6], fill=(220, 50, 50, 255)); d.rectangle([7, 8, 8, 9], fill=(220, 50, 50, 255))
    elif symbol == "question":
        d.arc([5, 2, 10, 6], 180, 90, fill=(60, 110, 220, 255)); d.line([(8, 6), (8, 7)], fill=(60, 110, 220, 255))
        d.point((8, 9), fill=(60, 110, 220, 255))
    elif symbol == "heart":
        h = paint(["RR.RR", "RRRRR", ".RRR.", "..R.."], {"R": (230, 60, 80)})
        im.alpha_composite(h, (5, 3))
    elif symbol == "dots":
        for x in (4, 7, 10):
            d.rectangle([x, 5, x + 1, 6], fill=k)
    elif symbol == "anger":
        c = (220, 50, 50, 255)
        for a, b in [((5, 3), (6, 4)), ((10, 3), (9, 4)), ((5, 8), (6, 7)), ((10, 8), (9, 7))]:
            d.line([a, b], fill=c)
    elif symbol == "note":
        d.line([(9, 2), (9, 7)], fill=k); d.ellipse([6, 6, 9, 9], fill=k); d.line([(9, 2), (11, 3)], fill=k)
    elif symbol == "sleep":
        d.line([(5, 3), (10, 3)], fill=(90, 110, 220, 255)); d.line([(10, 3), (5, 8)], fill=(90, 110, 220, 255))
        d.line([(5, 8), (10, 8)], fill=(90, 110, 220, 255))
    elif symbol == "sweat":
        d.ellipse([6, 4, 9, 8], fill=(90, 170, 240, 255)); d.point((7, 3), fill=(90, 170, 240, 255))
    elif symbol == "idea":
        d.ellipse([5, 2, 10, 7], fill=(250, 220, 80, 255)); d.rectangle([7, 7, 8, 9], fill=(150, 150, 160, 255))
    elif symbol == "coin":
        d.ellipse([5, 2, 10, 8], fill=(240, 196, 60, 255)); d.line([(7, 4), (7, 6)], fill=(190, 140, 40, 255))
    return im


BALLOONS = ["exclaim", "question", "heart", "dots", "anger", "note", "sleep", "sweat", "idea", "coin"]
