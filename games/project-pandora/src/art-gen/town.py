"""32x32 era buildings sized for Pandora's 16px map. Roof/accent pixels use a magenta placeholder
that the game recolours to each village's colour at runtime."""
from PIL import Image, ImageDraw
from common import *
from eras import canvas, windows, brick_wall
from tiles import auto_outline

KEY = (255, 0, 255)
KEY_D = shade(KEY, 0.7)[:3]
KEY_L = light(KEY, 0.35)[:3]
K, KD, KL = KEY + (255,), KEY_D + (255,), KEY_L + (255,)


def thatch(d, cx, top, base_y, half, col=(214, 176, 96), dark=(168, 128, 62), lite=(236, 206, 130)):
    d.polygon([(cx - half, base_y), (cx, top), (cx + half, base_y)], fill=col + (255,))
    for y in range(top + 3, base_y, 3):
        hw = int((y - top) * half / (base_y - top))
        d.line([(cx - hw, y), (cx + hw, y)], fill=dark + (255,))
        for x in range(cx - hw + 1, cx + hw, 3):
            d.point((x, y - 1), fill=lite + (255,))


# ---------------- houses ----------------
def hut():
    im, d = canvas(32, 32)
    d.rectangle([6, 19, 25, 28], fill=(150, 112, 74, 255))
    d.line([(6, 22), (25, 22)], fill=(126, 92, 60, 255)); d.line([(6, 25), (25, 25)], fill=(126, 92, 60, 255))
    thatch(d, 16, 2, 22, 14)
    d.line([(14, 2), (18, -1)], fill=(120, 84, 50, 255)); d.line([(18, 2), (14, -1)], fill=(120, 84, 50, 255))
    d.chord([12, 20, 19, 34], 180, 360, fill=(60, 40, 30, 255)); d.rectangle([12, 26, 19, 28], fill=(60, 40, 30, 255))
    d.rectangle([22, 13, 24, 16], fill=K)  # little family flag
    d.line([(22, 13), (22, 19)], fill=(110, 76, 50, 255))
    return auto_outline(im)


def house_ancient():
    im, d = canvas(32, 32)
    d.rectangle([4, 12, 27, 28], fill=(214, 178, 126, 255))
    d.rectangle([3, 10, 28, 13], fill=(234, 204, 156, 255)); d.line([(3, 14), (28, 14)], fill=(180, 144, 98, 255))
    for x in range(6, 27, 5):
        d.rectangle([x, 8, x + 1, 10], fill=(150, 110, 70, 255))
    d.rectangle([17, 3, 26, 10], fill=K); d.line([(17, 3), (26, 3)], fill=KL); d.line([(17, 10), (26, 10)], fill=KD)
    d.line([(17, 3), (17, 10)], fill=(120, 84, 50, 255)); d.line([(26, 3), (26, 10)], fill=(120, 84, 50, 255))
    d.rectangle([13, 19, 18, 28], fill=(90, 60, 40, 255))
    d.rectangle([6, 17, 9, 20], fill=(60, 44, 34, 255)); d.rectangle([22, 17, 25, 20], fill=(60, 44, 34, 255))
    return auto_outline(im)


def gable(d, x0, x1, top, base, col=K, dark=KD, lite=KL):
    cx = (x0 + x1) // 2
    d.polygon([(x0, base), (cx, top), (x1, base)], fill=col)
    d.rectangle([x0, base - 1, x1, base + 1], fill=dark)
    for i, y in enumerate(range(top + 3, base - 1, 3)):
        hw = int((y - top) * (cx - x0) / (base - top))
        d.line([(cx - hw, y), (cx + hw, y)], fill=dark)
        for x in range(cx - hw + (i % 2) * 2, cx + hw, 4):
            d.point((x, y - 1), fill=lite)


def house_medieval():
    im, d = canvas(32, 32)
    d.rectangle([4, 15, 27, 28], fill=(236, 222, 196, 255))
    d.rectangle([4, 15, 5, 28], fill=(120, 82, 54, 255)); d.rectangle([26, 15, 27, 28], fill=(120, 82, 54, 255))
    d.line([(4, 21), (27, 21)], fill=(120, 82, 54, 255))
    gable(d, 1, 30, 3, 16)
    d.rectangle([21, 3, 24, 10], fill=(150, 90, 70, 255)); d.rectangle([20, 2, 25, 3], fill=(110, 70, 56, 255))
    d.rectangle([13, 21, 18, 28], fill=(110, 70, 44, 255)); d.rectangle([14, 22, 17, 28], fill=(140, 92, 56, 255))
    d.point((16, 25), fill=(240, 210, 100, 255))
    windows(d, [6, 21], 22, 4, 4)
    return auto_outline(im)


def house_industrial():
    im, d = canvas(32, 32)
    brick_wall(d, (5, 9, 26, 28))
    d.polygon([(3, 10), (7, 3), (24, 3), (28, 10)], fill=(70, 74, 90, 255))
    d.line([(5, 6), (26, 6)], fill=(54, 58, 72, 255))
    d.rectangle([9, 0, 11, 4], fill=(150, 70, 56, 255)); d.rectangle([20, 0, 22, 4], fill=(150, 70, 56, 255))
    windows(d, [8, 19], 12, 4, 5, frame=(240, 236, 226, 255))
    windows(d, [8], 20, 4, 5, frame=(240, 236, 226, 255))
    d.rectangle([17, 20, 22, 28], fill=K); d.line([(17, 20), (22, 20)], fill=(240, 236, 226, 255))
    d.line([(22, 21), (22, 28)], fill=KD); d.point((21, 24), fill=(240, 200, 90, 255))
    return auto_outline(im)


def house_modern():
    im, d = canvas(32, 32)
    d.rectangle([3, 10, 28, 28], fill=(232, 230, 224, 255))
    d.rectangle([2, 7, 29, 10], fill=K); d.line([(2, 7), (29, 7)], fill=KL); d.line([(2, 11), (29, 11)], fill=KD)
    d.rectangle([5, 14, 15, 22], fill=(140, 196, 226, 255)); d.line([(10, 14), (10, 22)], fill=(150, 150, 156, 255))
    d.line([(6, 15), (8, 17)], fill=(220, 240, 250, 255))
    d.rectangle([19, 16, 25, 28], fill=(90, 96, 110, 255)); d.point((24, 22), fill=(240, 240, 240, 255))
    d.rectangle([3, 27, 28, 28], fill=(170, 168, 164, 255))
    d.rectangle([24, 3, 27, 7], fill=(150, 150, 156, 255))
    return auto_outline(im)


def house_future():
    im, d = canvas(32, 32)
    d.chord([3, 6, 28, 42], 180, 360, fill=(226, 232, 240, 255))
    d.rectangle([3, 23, 28, 28], fill=(200, 208, 220, 255))
    d.arc([3, 6, 28, 42], 200, 250, fill=(255, 255, 255, 255))
    d.chord([7, 10, 19, 28], 200, 330, fill=(120, 200, 230, 255))
    d.line([(3, 24), (28, 24)], fill=K)
    d.rounded_rectangle([13, 18, 19, 28], 3, fill=(60, 70, 96, 255)); d.line([(16, 20), (16, 27)], fill=K)
    d.rectangle([23, 2, 23, 8], fill=(160, 170, 190, 255)); d.ellipse([21, 0, 25, 4], fill=K)
    return auto_outline(im)


# ---------------- storehouses ----------------
def granary_old():
    im, d = canvas(32, 32)
    d.rectangle([7, 15, 24, 28], fill=(176, 172, 164, 255))
    for y in (18, 22, 26):
        d.line([(7, y), (24, y)], fill=(130, 126, 120, 255))
    thatch(d, 16, 2, 16, 13)
    d.rectangle([13, 21, 18, 28], fill=(90, 60, 40, 255))
    for x, y in [(3, 25), (26, 25), (27, 22)]:
        d.ellipse([x - 2, y - 2, x + 2, y + 3], fill=(216, 192, 138, 255))
    d.rectangle([21, 9, 23, 12], fill=K)
    return auto_outline(im)


def barn():
    im, d = canvas(32, 32)
    d.rectangle([3, 14, 28, 28], fill=(170, 64, 50, 255))
    for x in range(5, 28, 3):
        d.line([(x, 14), (x, 28)], fill=(140, 50, 40, 255))
    gable(d, 1, 30, 4, 15)
    d.rectangle([11, 18, 20, 28], fill=(236, 226, 206, 255))
    d.line([(11, 18), (20, 28)], fill=(236, 226, 206, 255)); d.rectangle([12, 19, 19, 27], fill=(120, 46, 36, 255))
    d.line([(12, 19), (19, 27)], fill=(236, 226, 206, 255)); d.line([(19, 19), (12, 27)], fill=(236, 226, 206, 255))
    d.rectangle([14, 8, 17, 11], fill=(236, 226, 206, 255))
    for x, y in [(24, 25), (27, 26)]:
        d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=(230, 196, 90, 255))
    return auto_outline(im)


def warehouse():
    im, d = canvas(32, 32)
    brick_wall(d, (2, 10, 29, 28), (150, 70, 56))
    d.rectangle([1, 7, 30, 10], fill=K); d.line([(1, 7), (30, 7)], fill=KL)
    d.rectangle([10, 15, 21, 28], fill=(70, 74, 86, 255))
    for y in range(17, 28, 3):
        d.line([(10, y), (21, y)], fill=(100, 104, 118, 255))
    d.rectangle([4, 13, 7, 17], fill=(250, 210, 110, 255)); d.rectangle([24, 13, 27, 17], fill=(250, 210, 110, 255))
    return auto_outline(im)


def silo():
    im, d = canvas(32, 32)
    for x0 in (4, 17):
        d.rectangle([x0, 8, x0 + 11, 28], fill=(200, 204, 210, 255))
        d.chord([x0, 3, x0 + 11, 13], 180, 360, fill=K)
        d.line([(x0 + 2, 10), (x0 + 2, 27)], fill=(236, 238, 242, 255))
        for y in range(12, 28, 4):
            d.line([(x0, y), (x0 + 11, y)], fill=(160, 166, 176, 255))
    return auto_outline(im)


def pod_store():
    im, d = canvas(32, 32)
    d.rounded_rectangle([3, 12, 28, 28], 6, fill=(220, 226, 236, 255))
    d.rounded_rectangle([7, 4, 24, 14], 5, fill=(196, 204, 216, 255))
    d.line([(4, 20), (27, 20)], fill=K); d.line([(8, 9), (23, 9)], fill=K)
    d.rounded_rectangle([12, 21, 19, 28], 2, fill=(60, 70, 96, 255))
    return auto_outline(im)


HOUSE = {"ancient": house_ancient, "medieval": house_medieval, "industrial": house_industrial,
         "modern": house_modern, "future": house_future}
STORE = {"stone": granary_old, "ancient": granary_old, "medieval": barn, "industrial": warehouse,
         "modern": silo, "future": pod_store}


def build():
    items = {"hut": hut()}
    for e, f in HOUSE.items():
        items["house_" + e] = f()
    items["house_stone"] = items["hut"]
    for e, f in STORE.items():
        items["store_" + e] = f()
    return items
