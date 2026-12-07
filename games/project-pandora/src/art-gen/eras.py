"""Era-specific ground tiles, buildings and props."""
import random
from PIL import Image, ImageDraw
from common import *
from tiles import dirt, building, auto_outline, rnd, TS, stone_path, market_stall


def canvas(w, h, shadow=True):
    im = Image.new("RGBA", (w, h), T)
    d = ImageDraw.Draw(im)
    if shadow:
        d.ellipse([2, h - 6, w - 3, h - 1], fill=(0, 0, 0, 55))
    return im, d


def windows(d, xs, y, w=6, h=6, glass=(150, 200, 230, 255), frame=(90, 60, 40, 255), cross=True):
    for x in xs:
        d.rectangle([x, y, x + w, y + h], fill=frame)
        d.rectangle([x + 1, y + 1, x + w - 1, y + h - 1], fill=glass)
        if cross:
            d.line([(x + w // 2, y + 1), (x + w // 2, y + h - 1)], fill=frame)
        d.point((x + 1, y + 1), fill=(240, 250, 255, 255))


# ---------------- ground tiles ----------------
def sand():
    return dirt(21, (226, 204, 150), (200, 176, 120), (244, 228, 184))


def pavement():
    im = Image.new("RGBA", (TS, TS), (214, 200, 172, 255))
    d = ImageDraw.Draw(im)
    for y in (0, 8):
        d.line([(0, y), (15, y)], fill=(170, 154, 126, 255))
    for x, y in [(0, 0), (8, 0), (4, 8), (12, 8)]:
        d.line([(x, y), (x, y + 7)], fill=(170, 154, 126, 255))
    d.line([(1, 1), (6, 1)], fill=(236, 226, 204, 255)); d.line([(5, 9), (10, 9)], fill=(236, 226, 204, 255))
    return im


def cobble():
    im = Image.new("RGBA", (TS, TS), (96, 92, 96, 255))
    d = ImageDraw.Draw(im)
    r = rnd(4)
    for y in range(0, 16, 4):
        off = 2 if (y // 4) % 2 else 0
        for x in range(-off, 16, 4):
            g = r.randrange(130, 160)
            d.rounded_rectangle([x, y, x + 3, y + 3], 1, fill=(g, g - 4, g, 255))
            d.point((x + 1, y + 1), fill=(g + 30, g + 26, g + 30, 255))
    return im


def rail(vertical=False):
    im = cobble()
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 15, 15], fill=(120, 106, 92, 255))
    r = rnd(8)
    for _ in range(14):
        d.point((r.randrange(16), r.randrange(16)), fill=(150, 136, 120, 255))
    for x in (1, 6, 11):  # sleepers
        d.rectangle([x, 1, x + 3, 14], fill=(110, 76, 50, 255))
        d.line([(x, 1), (x + 3, 1)], fill=(140, 100, 66, 255))
    for y in (4, 11):
        d.line([(0, y), (15, y)], fill=(180, 184, 192, 255))
        d.line([(0, y + 1), (15, y + 1)], fill=(90, 92, 100, 255))
    return im.rotate(90) if vertical else im


def asphalt(line=None):
    im = Image.new("RGBA", (TS, TS), (78, 80, 88, 255))
    p = im.load()
    r = rnd(12)
    for _ in range(18):
        p[r.randrange(16), r.randrange(16)] = (96, 98, 106, 255)
    d = ImageDraw.Draw(im)
    if line == "center":
        d.rectangle([0, 7, 6, 8], fill=(240, 200, 70, 255)); d.rectangle([10, 7, 15, 8], fill=(240, 200, 70, 255))
    if line == "cross":
        for x in range(0, 16, 4):
            d.rectangle([x, 0, x + 1, 15], fill=(236, 236, 236, 255))
    return im


def sidewalk():
    im = Image.new("RGBA", (TS, TS), (190, 188, 184, 255))
    d = ImageDraw.Draw(im)
    d.line([(0, 0), (15, 0)], fill=(150, 148, 146, 255)); d.line([(0, 0), (0, 15)], fill=(150, 148, 146, 255))
    d.line([(1, 1), (15, 1)], fill=(214, 212, 208, 255))
    return im


def metal_floor(glow=(90, 230, 240)):
    im = Image.new("RGBA", (TS, TS), (58, 64, 82, 255))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 15, 15], outline=(40, 44, 60, 255))
    d.line([(1, 1), (14, 1)], fill=(86, 94, 118, 255))
    d.line([(7, 2), (7, 13)], fill=(46, 50, 66, 255))
    d.line([(2, 13), (5, 13)], fill=glow + (255,)); d.line([(10, 13), (13, 13)], fill=glow + (255,))
    for x, y in [(3, 4), (12, 4)]:
        d.point((x, y), fill=(120, 130, 150, 255))
    return im


# ---------------- stone age ----------------
def thatch_hut():
    im, d = canvas(48, 48)
    d.rectangle([9, 28, 38, 43], fill=(150, 112, 74, 255))  # mud wall
    for y in range(30, 44, 3):
        d.line([(9, y), (38, y)], fill=(126, 92, 60, 255))
    straw, sd, sl = (214, 176, 96, 255), (168, 128, 62, 255), (236, 206, 130, 255)
    d.polygon([(4, 32), (24, 3), (43, 32)], fill=straw)
    for i in range(6, 31, 3):
        hw = int((i - 3) * 19 / 29)
        d.line([(24 - hw, i), (24 + hw, i)], fill=sd)
        for x in range(24 - hw, 24 + hw, 3):
            d.line([(x, i - 2), (x + 1, i)], fill=sl)
    d.line([(22, 3), (26, 0)], fill=(120, 84, 50, 255)); d.line([(26, 3), (22, 0)], fill=(120, 84, 50, 255))
    d.ellipse([19, 33, 28, 46], fill=(60, 40, 30, 255))
    d.rectangle([19, 39, 28, 43], fill=(60, 40, 30, 255))
    return auto_outline(im)


def hide_tent():
    im, d = canvas(32, 32)
    hide, hd = (196, 160, 116, 255), (150, 116, 80, 255)
    d.polygon([(3, 29), (16, 4), (29, 29)], fill=hide)
    d.polygon([(16, 4), (29, 29), (20, 29)], fill=hd)
    d.polygon([(13, 29), (16, 18), (19, 29)], fill=(70, 48, 36, 255))
    for p in [(14, 1), (18, 1)]:
        d.line([(16, 6), p], fill=(110, 76, 50, 255))
    d.line([(7, 22), (24, 22)], fill=(170, 60, 50, 255))
    for x in range(8, 24, 4):
        d.point((x, 24), fill=(60, 100, 160, 255))
    return auto_outline(im)


def campfire(frame):
    im, d = canvas(16, 16, False)
    for x, y in [(3, 12), (6, 13), (10, 13), (12, 12)]:
        d.ellipse([x - 2, y - 1, x + 2, y + 2], fill=(130, 126, 120, 255))
    d.line([(4, 13), (11, 10)], fill=(110, 70, 44, 255), width=2)
    d.line([(4, 10), (11, 13)], fill=(130, 84, 52, 255), width=2)
    flame = [(8, 2 + frame), (11, 10), (5, 10)]
    d.polygon(flame, fill=(240, 120, 40, 255))
    d.polygon([(8, 5 + frame), (10, 10), (6, 10)], fill=(255, 210, 80, 255))
    d.point((8 - frame, 3), fill=(255, 180, 70, 255))
    return auto_outline(im)


def menhir():
    im, d = canvas(16, 32)
    d.polygon([(4, 29), (3, 10), (6, 3), (10, 2), (12, 8), (12, 29)], fill=(140, 138, 134, 255))
    d.line([(5, 6), (5, 26)], fill=(176, 174, 168, 255))
    d.polygon([(10, 10), (12, 8), (12, 29), (10, 29)], fill=(110, 108, 106, 255))
    d.line([(6, 14), (9, 12)], fill=(90, 150, 90, 255))
    return auto_outline(im)


def totem():
    im, d = canvas(16, 32)
    d.rectangle([4, 4, 11, 29], fill=(150, 98, 60, 255))
    d.rectangle([1, 8, 14, 10], fill=(196, 70, 54, 255))
    for y, col in [(5, (240, 220, 200)), (14, (60, 120, 170)), (22, (240, 200, 70))]:
        d.rectangle([5, y, 6, y + 1], fill=col + (255,)); d.rectangle([9, y, 10, y + 1], fill=col + (255,))
        d.line([(6, y + 4), (9, y + 4)], fill=(60, 40, 30, 255))
    return auto_outline(im)


# ---------------- ancient ----------------
def mud_house():
    im, d = canvas(48, 48)
    wall, wd, wl = (214, 178, 126, 255), (180, 144, 98, 255), (234, 204, 156, 255)
    d.rectangle([5, 14, 42, 44], fill=wall)
    d.rectangle([3, 12, 44, 16], fill=wl)
    d.line([(3, 17), (44, 17)], fill=wd)
    for x in range(8, 42, 6):
        d.rectangle([x, 10, x + 2, 12], fill=(150, 110, 70, 255))  # beam ends
    d.rectangle([20, 30, 28, 44], fill=(90, 60, 40, 255))
    d.rectangle([20, 30, 28, 31], fill=(70, 48, 32, 255))
    for x in (9, 33):
        d.rectangle([x, 26, x + 5, 31], fill=(60, 44, 34, 255))
    d.rectangle([30, 4, 40, 12], fill=(200, 120, 70, 255))  # rooftop awning
    d.line([(30, 4), (30, 12)], fill=(120, 84, 50, 255)); d.line([(40, 4), (40, 12)], fill=(120, 84, 50, 255))
    return auto_outline(im)


def temple():
    im, d = canvas(48, 48)
    marble, md, ml = (236, 232, 220, 255), (196, 190, 176, 255), (255, 252, 244, 255)
    d.rectangle([3, 40, 44, 44], fill=md); d.rectangle([5, 37, 42, 40], fill=marble)
    d.polygon([(2, 15), (24, 3), (45, 15)], fill=marble)
    d.polygon([(8, 14), (24, 6), (39, 14)], fill=(200, 110, 80, 255))
    d.rectangle([2, 15, 45, 19], fill=md)
    d.line([(2, 16), (45, 16)], fill=ml)
    d.rectangle([9, 19, 38, 37], fill=(120, 100, 84, 255))
    for x in range(5, 43, 7):
        d.rectangle([x, 19, x + 4, 37], fill=marble)
        d.line([(x + 1, 20), (x + 1, 36)], fill=ml)
        d.line([(x + 4, 20), (x + 4, 36)], fill=md)
        d.rectangle([x - 1, 19, x + 5, 20], fill=md)
    return auto_outline(im)


def column():
    im, d = canvas(16, 32)
    d.rectangle([3, 27, 12, 29], fill=(196, 190, 176, 255))
    d.rectangle([4, 5, 11, 27], fill=(236, 232, 220, 255))
    for x in (6, 9):
        d.line([(x, 6), (x, 26)], fill=(196, 190, 176, 255))
    d.rectangle([2, 2, 13, 5], fill=(236, 232, 220, 255)); d.line([(2, 5), (13, 5)], fill=(196, 190, 176, 255))
    return auto_outline(im)


def amphora():
    im, d = canvas(16, 16, False)
    d.ellipse([3, 4, 12, 14], fill=(196, 104, 62, 255))
    d.rectangle([6, 1, 9, 5], fill=(196, 104, 62, 255))
    d.line([(4, 8), (11, 8)], fill=(40, 28, 38, 255))
    d.arc([2, 2, 6, 8], 90, 270, fill=(160, 80, 50, 255)); d.arc([9, 2, 13, 8], 270, 90, fill=(160, 80, 50, 255))
    d.point((5, 6), fill=(230, 150, 100, 255))
    return auto_outline(im)


def statue():
    im, d = canvas(16, 32)
    st, sd = (220, 216, 206, 255), (176, 170, 160, 255)
    d.rectangle([2, 24, 13, 29], fill=sd); d.rectangle([3, 23, 12, 24], fill=st)
    d.ellipse([5, 2, 10, 7], fill=st)
    d.polygon([(4, 8), (11, 8), (12, 22), (3, 22)], fill=st)
    d.line([(11, 9), (14, 4)], fill=st, width=2)
    d.line([(8, 9), (6, 21)], fill=sd)
    return auto_outline(im)


# ---------------- medieval extras ----------------
def castle_tower():
    im, d = canvas(48, 64)
    st, sd = (170, 166, 158, 255), (130, 126, 120, 255)
    d.rectangle([8, 14, 39, 60], fill=st)
    for y in range(17, 60, 5):
        off = 0 if (y // 5) % 2 else 4
        d.line([(8, y), (39, y)], fill=sd)
        for x in range(8 + off, 39, 8):
            d.line([(x, y - 4), (x, y)], fill=sd)
    for x in range(6, 42, 6):
        d.rectangle([x, 8, x + 3, 14], fill=st)
    d.rectangle([6, 13, 41, 15], fill=sd)
    d.rectangle([19, 44, 28, 60], fill=(80, 56, 40, 255))
    d.chord([19, 40, 28, 48], 180, 360, fill=(80, 56, 40, 255))
    d.rectangle([22, 24, 25, 32], fill=(50, 40, 50, 255))
    d.line([(24, 8), (24, -1)], fill=(90, 70, 50, 255))
    d.polygon([(25, 0), (34, 2), (25, 5)], fill=(200, 60, 60, 255))
    return auto_outline(im)


# ---------------- industrial ----------------
def brick_wall(d, box, base=(168, 74, 58), mortar=(206, 176, 150)):
    x0, y0, x1, y1 = box
    d.rectangle(box, fill=base + (255,))
    for y in range(y0 + 3, y1 + 1, 3):
        d.line([(x0, y), (x1, y)], fill=mortar + (255,))
        off = 0 if (y // 3) % 2 else 3
        for x in range(x0 + off, x1, 6):
            d.line([(x, y - 2), (x, y - 1)], fill=mortar + (255,))


def rowhouse():
    im, d = canvas(48, 64)
    brick_wall(d, (5, 16, 42, 60))
    d.polygon([(3, 18), (8, 6), (39, 6), (44, 18)], fill=(70, 74, 90, 255))
    for y in range(9, 18, 3):
        d.line([(5, y), (42, y)], fill=(54, 58, 72, 255))
    d.rectangle([12, 1, 16, 8], fill=(150, 70, 56, 255)); d.rectangle([31, 1, 35, 8], fill=(150, 70, 56, 255))
    windows(d, [9, 21, 33], 22, 6, 9, frame=(240, 236, 226, 255))
    windows(d, [9, 33], 37, 6, 9, frame=(240, 236, 226, 255))
    d.rectangle([20, 46, 27, 60], fill=(40, 70, 60, 255))
    d.rectangle([19, 44, 28, 46], fill=(240, 236, 226, 255))
    d.point((26, 53), fill=(240, 200, 90, 255))
    d.rectangle([18, 60, 29, 61], fill=(160, 156, 150, 255))
    return auto_outline(im)


def factory(smoke_frame=0):
    im, d = canvas(64, 64)
    brick_wall(d, (4, 30, 60, 60), (150, 70, 56))
    for x in range(4, 60, 14):  # saw-tooth roof
        d.polygon([(x, 30), (x, 20), (x + 14, 30)], fill=(90, 94, 108, 255))
        d.line([(x, 20), (x, 30)], fill=(170, 210, 230, 255))
    d.rectangle([46, 4, 53, 30], fill=(130, 60, 48, 255))
    d.rectangle([45, 4, 54, 6], fill=(90, 44, 36, 255))
    for i, (x, y, r_) in enumerate([(50, 0, 4), (55, -4, 5), (61, -8, 6)]):
        y += smoke_frame * 2
        d.ellipse([x - r_ + smoke_frame, y - r_ + 4, x + r_ + smoke_frame, y + r_ + 4], fill=(200, 200, 206, 200))
    windows(d, [9, 21, 33], 38, 8, 8, glass=(250, 210, 110, 255), frame=(70, 60, 60, 255))
    d.rectangle([46, 42, 56, 60], fill=(70, 74, 86, 255))
    for y in range(44, 60, 3):
        d.line([(46, y), (56, y)], fill=(100, 104, 118, 255))
    d.rectangle([10, 50, 38, 53], fill=(230, 220, 190, 255))
    return auto_outline(im)


def train_station():
    im, d = canvas(64, 48)
    brick_wall(d, (6, 18, 57, 44), (186, 110, 76))
    d.polygon([(2, 20), (12, 8), (51, 8), (61, 20)], fill=(64, 96, 84, 255))
    for y in range(11, 20, 3):
        d.line([(6, y), (57, y)], fill=(48, 76, 66, 255))
    d.rectangle([27, 0, 36, 10], fill=(236, 226, 200, 255))
    d.ellipse([28, 1, 35, 8], fill=(255, 255, 248, 255), outline=(60, 50, 50, 255))
    d.line([(31, 4), (31, 2)], fill=(40, 28, 38, 255)); d.line([(31, 4), (33, 5)], fill=(40, 28, 38, 255))
    d.rectangle([20, 21, 43, 26], fill=(40, 46, 70, 255))
    for x in range(22, 42, 3):
        d.rectangle([x, 23, x + 1, 24], fill=(240, 220, 150, 255))
    for x in (9, 45):
        d.chord([x, 28, x + 9, 38], 180, 360, fill=(170, 210, 230, 255))
        d.rectangle([x, 33, x + 9, 41], fill=(170, 210, 230, 255))
        d.line([(x + 4, 28), (x + 4, 41)], fill=(240, 236, 226, 255))
    d.chord([26, 28, 37, 40], 180, 360, fill=(70, 50, 40, 255))
    d.rectangle([26, 34, 37, 44], fill=(70, 50, 40, 255))
    d.rectangle([2, 44, 61, 46], fill=(170, 166, 160, 255))
    return auto_outline(im)


def steam_loco():
    im, d = canvas(48, 32)
    blk, bl, red = (44, 44, 54, 255), (76, 78, 92, 255), (180, 50, 46, 255)
    d.rectangle([4, 10, 32, 22], fill=blk)  # boiler
    d.line([(4, 11), (32, 11)], fill=bl)
    for x in (12, 22):
        d.rectangle([x, 9, x + 1, 22], fill=(200, 170, 80, 255))
    d.rectangle([32, 4, 44, 22], fill=red)  # cab
    d.rectangle([34, 7, 41, 12], fill=(170, 210, 230, 255))
    d.rectangle([31, 2, 45, 4], fill=blk)
    d.rectangle([8, 3, 12, 10], fill=blk); d.rectangle([7, 2, 13, 3], fill=bl)  # chimney
    d.ellipse([12, 4, 17, 10], fill=(200, 170, 80, 255))
    d.polygon([(1, 24), (4, 18), (4, 24)], fill=red)  # cow catcher
    d.rectangle([2, 22, 45, 24], fill=red)
    for x, r_ in [(9, 4), (19, 4), (29, 4), (39, 3)]:
        d.ellipse([x - r_, 28 - 2 * r_ + 2, x + r_, 28], fill=blk)
        d.ellipse([x - 1, 28 - r_ - 1, x + 1, 28 - r_ + 1], fill=(200, 170, 80, 255))
    d.line([(9, 24), (29, 24)], fill=(160, 160, 170, 255))
    d.ellipse([3, -2, 11, 4], fill=(230, 230, 236, 220))
    return auto_outline(im)


def gas_lamp(on=True):
    im, d = canvas(16, 32, False)
    if on:
        d.ellipse([0, 0, 15, 15], fill=(255, 210, 120, 70))
    d.rectangle([7, 10, 8, 29], fill=(40, 46, 44, 255))
    d.rectangle([5, 28, 10, 31], fill=(40, 46, 44, 255))
    d.rectangle([5, 4, 10, 10], fill=(255, 220, 130, 255) if on else (140, 140, 130, 255))
    d.rectangle([4, 3, 11, 4], fill=(40, 46, 44, 255)); d.rectangle([4, 10, 11, 10], fill=(40, 46, 44, 255))
    d.line([(7, 1), (8, 1)], fill=(40, 46, 44, 255))
    return im


# ---------------- modern ----------------
def apartment():
    im, d = canvas(48, 80)
    d.rectangle([4, 4, 43, 76], fill=(214, 210, 202, 255))
    d.rectangle([4, 4, 43, 7], fill=(170, 166, 160, 255))
    d.line([(43, 4), (43, 76)], fill=(170, 166, 160, 255))
    for row, y in enumerate(range(11, 64, 10)):
        windows(d, [8, 20, 32], y, 8, 6, glass=(130, 180, 220, 255) if row % 2 else (250, 220, 140, 255),
                frame=(120, 120, 126, 255), cross=False)
        d.line([(6, y + 8), (41, y + 8)], fill=(150, 146, 142, 255))  # balcony rail
    d.rectangle([17, 64, 30, 76], fill=(90, 150, 190, 255))
    d.line([(23, 64), (23, 76)], fill=(60, 100, 130, 255))
    d.rectangle([15, 61, 32, 63], fill=(120, 120, 126, 255))
    d.rectangle([34, 0, 40, 4], fill=(150, 150, 156, 255))  # water tank / AC
    return auto_outline(im)


def store():
    im, d = canvas(48, 48)
    d.rectangle([3, 12, 44, 44], fill=(236, 236, 232, 255))
    d.rectangle([3, 8, 44, 16], fill=(60, 160, 110, 255))
    d.rectangle([3, 16, 44, 18], fill=(240, 120, 60, 255))
    d.rectangle([10, 10, 37, 14], fill=(250, 250, 246, 255))
    for x in range(12, 36, 4):
        d.rectangle([x, 11, x + 2, 13], fill=(60, 160, 110, 255))
    d.rectangle([6, 22, 41, 42], fill=(140, 196, 226, 255))
    for x in (17, 30):
        d.line([(x, 22), (x, 42)], fill=(150, 150, 156, 255))
    d.line([(8, 24), (14, 30)], fill=(220, 240, 250, 255))
    for x, c in [(9, (240, 90, 80)), (12, (240, 200, 70)), (33, (90, 160, 230)), (37, (240, 140, 180))]:
        d.rectangle([x, 36, x + 2, 41], fill=c + (255,))
    d.rectangle([3, 42, 44, 44], fill=(150, 150, 156, 255))
    return auto_outline(im)


def car(color=(200, 60, 60)):
    im, d = canvas(32, 20)
    c, cd, cl = rgba(color), shade(color), light(color, 0.3)
    d.rounded_rectangle([1, 7, 30, 15], 3, fill=c)
    d.polygon([(7, 7), (10, 2), (22, 2), (25, 7)], fill=c)
    d.polygon([(9, 7), (11, 3), (16, 3), (16, 7)], fill=(150, 200, 230, 255))
    d.polygon([(18, 7), (18, 3), (21, 3), (23, 7)], fill=(150, 200, 230, 255))
    d.line([(2, 11), (29, 11)], fill=cd)
    d.line([(3, 8), (28, 8)], fill=cl)
    d.rectangle([28, 9, 30, 10], fill=(255, 236, 150, 255)); d.rectangle([1, 9, 2, 10], fill=(220, 50, 50, 255))
    for x in (8, 23):
        d.ellipse([x - 3, 12, x + 3, 18], fill=(40, 40, 46, 255))
        d.point((x, 15), fill=(170, 170, 176, 255))
    return auto_outline(im)


def street_light():
    im, d = canvas(16, 32, False)
    d.rectangle([3, 4, 4, 30], fill=(110, 114, 124, 255))
    d.line([(4, 4), (11, 4)], fill=(110, 114, 124, 255))
    d.rectangle([9, 5, 13, 6], fill=(250, 246, 220, 255))
    d.rectangle([2, 29, 6, 31], fill=(90, 94, 104, 255))
    return auto_outline(im)


def vending():
    im, d = canvas(16, 32)
    d.rectangle([2, 4, 13, 29], fill=(220, 60, 60, 255))
    d.rectangle([4, 6, 11, 18], fill=(210, 230, 240, 255))
    for y in (8, 12, 16):
        for x, c in [(5, (90, 160, 230)), (7, (240, 200, 70)), (9, (90, 200, 120))]:
            d.rectangle([x, y, x + 1, y + 1], fill=c + (255,))
    d.rectangle([4, 22, 11, 25], fill=(40, 40, 46, 255))
    return auto_outline(im)


# ---------------- future ----------------
def dome_house(glow=(90, 230, 240)):
    im, d = canvas(48, 48)
    d.chord([4, 6, 43, 60], 180, 360, fill=(226, 232, 240, 255))
    d.rectangle([4, 33, 43, 44], fill=(200, 208, 220, 255))
    d.arc([4, 6, 43, 60], 200, 260, fill=(255, 255, 255, 255))
    d.chord([10, 12, 30, 40], 200, 330, fill=(120, 200, 230, 255))
    d.line([(4, 36), (43, 36)], fill=glow + (255,))
    d.rounded_rectangle([19, 30, 28, 44], 4, fill=(60, 70, 96, 255))
    d.line([(23, 32), (23, 43)], fill=glow + (255,))
    d.rectangle([36, 4, 37, 12], fill=(160, 170, 190, 255)); d.ellipse([34, 1, 39, 6], fill=glow + (255,))
    return auto_outline(im)


def glass_tower(glow=(90, 230, 240)):
    im, d = canvas(48, 96)
    d.polygon([(10, 92), (14, 6), (34, 6), (38, 92)], fill=(70, 110, 150, 255))
    for y in range(10, 92, 6):
        hw = 12 + (y - 6) * 4 // 86
        d.line([(24 - hw, y), (24 + hw, y)], fill=(120, 170, 210, 255))
    d.polygon([(14, 6), (20, 6), (16, 92), (10, 92)], fill=(150, 200, 236, 255))
    d.line([(24, 6), (24, 92)], fill=glow + (255,))
    d.rectangle([22, 0, 26, 6], fill=(180, 190, 206, 255))
    d.point((24, 0), fill=(255, 80, 80, 255))
    d.rectangle([17, 82, 31, 92], fill=(40, 50, 70, 255))
    d.line([(17, 82), (31, 82)], fill=glow + (255,))
    return auto_outline(im)


def hover_car(color=(240, 240, 246), glow=(90, 230, 240)):
    im = Image.new("RGBA", (32, 20), T)
    d = ImageDraw.Draw(im)
    d.ellipse([6, 16, 26, 19], fill=glow + (90,))
    d.rounded_rectangle([1, 6, 30, 12], 4, fill=rgba(color))
    d.chord([8, 0, 24, 14], 180, 360, fill=(120, 200, 236, 255))
    d.line([(3, 11), (28, 11)], fill=glow + (255,))
    d.rectangle([28, 8, 30, 9], fill=(255, 255, 255, 255))
    return auto_outline(im)


def holo_sign(glow=(250, 120, 220)):
    im = Image.new("RGBA", (16, 32), T)
    d = ImageDraw.Draw(im)
    d.rectangle([7, 18, 8, 30], fill=(120, 130, 150, 255))
    d.rectangle([4, 29, 11, 31], fill=(90, 96, 116, 255))
    d.rectangle([1, 2, 14, 16], fill=glow + (110,))
    d.rectangle([1, 2, 14, 16], outline=glow + (255,))
    for y in (6, 9, 12):
        d.line([(4, y), (11, y)], fill=(255, 255, 255, 200))
    return im


def pod_tree(glow=(90, 230, 240)):
    im, d = canvas(16, 32)
    d.rectangle([3, 24, 12, 29], fill=(120, 130, 150, 255))
    d.line([(3, 25), (12, 25)], fill=glow + (255,))
    d.ellipse([1, 1, 14, 24], fill=(180, 230, 250, 110))
    d.rectangle([7, 12, 8, 24], fill=(110, 80, 60, 255))
    d.ellipse([3, 4, 12, 15], fill=(90, 200, 130, 255))
    d.point((5, 6), fill=(170, 240, 190, 255))
    d.arc([1, 1, 14, 24], 200, 250, fill=(255, 255, 255, 255))
    return im
