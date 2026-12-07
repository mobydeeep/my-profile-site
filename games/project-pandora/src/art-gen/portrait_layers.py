"""Portrait drawn as separate recolorable layers (32x32), so any genome can be composed at runtime."""
from PIL import Image, ImageDraw
from common import *
from portraits import eyes, mouth, px

S = 32
MOODS = ["normal", "happy", "sad", "angry", "tired", "sick"]
SICK_TINT = (150, 200, 150)


def sick(c):
    return tuple(int(a * 0.8 + b * 0.2) for a, b in zip(c[:3], SICK_TINT))


def L(fn):
    def run(c):
        im = Image.new("RGBA", (S, S), T)
        fn(ImageDraw.Draw(im), c)
        return im
    return run


# ---- back ----
@L
def back_long(d, c): d.rectangle([6, 10, 25, 28], fill=rgba(c["hair"]))
@L
def back_hood(d, c): d.ellipse([4, 2, 27, 30], fill=rgba(c["acc"]))
@L
def back_bun(d, c): d.ellipse([12, 0, 19, 6], fill=rgba(c["hair"]))


# ---- body ----
@L
def body_base(d, c):
    C = rgba(c["cloth"])
    d.chord([2, 24, 29, 40], 180, 360, fill=C)
    d.rectangle([2, 30, 29, 31], fill=C)
    d.line([(4, 30), (27, 30)], fill=shade(c["cloth"], 0.85))
@L
def body_apron(d, c): d.rectangle([11, 27, 20, 31], fill=rgba(c["acc"]))
@L
def body_cross(d, c):
    d.rectangle([14, 26, 17, 31], fill=(200, 64, 64, 255)); d.rectangle([12, 28, 19, 29], fill=(200, 64, 64, 255))
@L
def body_fur(d, c):
    for x, y in [(6, 28), (12, 30), (19, 27), (25, 29), (9, 25)]:
        d.point((x, y), fill=shade(c["cloth"], 0.6)); d.point((x + 1, y), fill=shade(c["cloth"], 0.6))
@L
def body_sash(d, c): d.line([(8, 25), (20, 31)], fill=rgba(c["acc2"]), width=2)
@L
def body_vest(d, c):
    d.polygon([(13, 26), (18, 26), (15, 31)], fill=(250, 248, 240, 255))
    d.line([(15, 27), (15, 30)], fill=rgba(c["acc2"]))
@L
def body_tshirt(d, c): d.chord([11, 22, 20, 28], 0, 180, fill=shade(c["cloth"], 0.85))
@L
def body_glow(d, c): d.line([(4, 29), (27, 29)], fill=rgba(c["acc2"]))


# ---- face ----
def face(mood):
    @L
    def f(d, c):
        skin = sick(c["skin"]) if mood == "sick" else c["skin"][:3]
        Sk = rgba(skin)
        d.rectangle([13, 22, 18, 26], fill=shade(skin, 0.85))
        d.ellipse([8, 5, 23, 25], fill=Sk)
        d.ellipse([6, 13, 9, 18], fill=Sk)
        d.ellipse([22, 13, 25, 18], fill=Sk)
        d.arc([8, 5, 23, 25], 20, 160, fill=shade(skin, 0.85))
        if mood in ("happy", "normal"):
            px(d, [(10, 18), (11, 18), (20, 18), (21, 18)], (240, 150, 140, 255))
        if mood == "angry":
            px(d, [(10, 18), (11, 18), (20, 18), (21, 18)], (230, 110, 100, 255))
    return f


# ---- hair ----
@L
def hair_short(d, c):
    H = rgba(c["hair"])
    d.chord([7, 3, 24, 20], 180, 360, fill=H)
    d.rectangle([7, 10, 9, 16], fill=H)
    d.rectangle([22, 10, 24, 16], fill=H)
    for x in range(10, 22, 3):
        d.polygon([(x, 10), (x + 2, 10), (x + 1, 12)], fill=H)
    d.line([(9, 7), (14, 5)], fill=light(c["hair"], 0.35))
    d.line([(16, 11), (21, 11)], fill=shade(c["hair"], 0.78))
@L
def hair_bald(d, c):
    H = rgba(c["hair"])
    d.rectangle([8, 9, 9, 15], fill=H)
    d.rectangle([22, 9, 23, 15], fill=H)
@L
def hair_spiky(d, c):
    for x in (9, 13, 17, 21):
        d.polygon([(x - 2, 6), (x + 2, 6), (x, 1)], fill=rgba(c["hair"]))
@L
def hair_messy(d, c):
    H = rgba(c["hair"])
    for x in (8, 12, 17, 22):
        d.polygon([(x - 2, 5), (x + 2, 5), (x + 1, 0)], fill=H)
    d.rectangle([6, 12, 8, 22], fill=H); d.rectangle([23, 12, 25, 22], fill=H)


# ---- headwear ----
@L
def head_headband(d, c): d.rectangle([7, 8, 24, 9], fill=rgba(c["acc2"]))
@L
def head_hat(d, c):
    A = rgba(c["acc"])
    d.ellipse([1, 7, 30, 12], fill=A)
    d.rectangle([8, 1, 23, 8], fill=A)
    d.rectangle([8, 6, 23, 7], fill=rgba(c["acc2"]))
    d.line([(3, 11), (28, 11)], fill=shade(c["acc"]))
    for x in range(9, 23, 3):
        d.point((x, 3), fill=shade(c["acc"], 0.85))
@L
def head_cap(d, c):
    d.chord([7, 1, 24, 16], 180, 360, fill=rgba(c["acc"]))
    d.rectangle([4, 8, 24, 9], fill=rgba(c["acc2"]))
@L
def head_hood(d, c):
    d.arc([4, 2, 27, 30], 180, 360, fill=shade(c["acc"]))
    d.chord([5, 2, 26, 12], 180, 360, fill=rgba(c["acc"]))
@L
def head_ribbon(d, c):
    Y = rgba(c["acc2"])
    d.polygon([(19, 2), (23, 0), (23, 5)], fill=Y)
    d.polygon([(23, 2), (27, 0), (27, 5)], fill=Y)
    d.point((23, 2), fill=shade(c["acc2"]))
@L
def head_laurel(d, c):
    for x in range(7, 25, 3):
        d.ellipse([x, 5 + abs(15 - x) // 4, x + 2, 7 + abs(15 - x) // 4], fill=rgba(c["acc"]))
@L
def head_tophat(d, c):
    A = rgba(c["acc"])
    d.rectangle([10, 0, 21, 8], fill=A)
    d.rectangle([10, 6, 21, 7], fill=rgba(c["acc2"]))
    d.rectangle([5, 8, 26, 9], fill=A)
    d.line([(11, 1), (11, 5)], fill=light(c["acc"], 0.3))
@L
def head_bonnet(d, c):
    A = rgba(c["acc"])
    d.chord([4, 1, 27, 22], 180, 360, fill=A)
    d.rectangle([4, 11, 7, 20], fill=A); d.rectangle([24, 11, 27, 20], fill=A)
    d.line([(9, 24), (15, 26)], fill=rgba(c["acc2"])); d.line([(22, 24), (16, 26)], fill=rgba(c["acc2"]))
@L
def head_visor(d, c):
    d.rectangle([7, 13, 24, 17], fill=rgba(c["acc2"]))
    d.line([(8, 14), (13, 14)], fill=(255, 255, 255, 255))
    d.rectangle([5, 14, 6, 16], fill=(120, 130, 150, 255)); d.rectangle([25, 14, 26, 16], fill=(120, 130, 150, 255))
@L
def head_crown(d, c):
    G, Gd = (244, 196, 64, 255), (196, 140, 40, 255)
    d.rectangle([9, 3, 22, 6], fill=G)
    for x in (9, 13, 18, 22):
        d.polygon([(x - 1, 3), (x + 1, 3), (x, 0)], fill=G)
    d.line([(9, 6), (22, 6)], fill=Gd)
    d.rectangle([15, 4, 16, 5], fill=(226, 56, 80, 255))


@L
def beard(d, c):
    H = rgba(c["hair"])
    d.chord([8, 13, 23, 28], 0, 180, fill=H)
    d.rectangle([8, 15, 9, 21], fill=H)
    d.rectangle([22, 15, 23, 21], fill=H)
    d.rectangle([12, 19, 19, 20], fill=H)
    d.rectangle([13, 21, 18, 22], fill=rgba(c["skin"]))


def expr(mood):
    @L
    def f(d, c):
        eyes(d, mood)
    return f


def mouthl(mood):
    @L
    def f(d, c):
        mouth(d, mood)
        if mood == "sad":
            px(d, [(21, 17), (21, 18), (22, 19)], (120, 180, 240, 255))
        if mood == "tired":
            px(d, [(10, 17), (11, 17), (20, 17), (21, 17)], (190, 150, 170, 255))
        if mood == "sick":
            d.rectangle([24, 4, 25, 7], fill=(120, 180, 240, 255)); d.point((24, 8), fill=(120, 180, 240, 255))
        if mood == "angry":
            px(d, [(26, 3), (28, 3), (27, 4), (26, 5), (28, 5)], (220, 50, 50, 255))
    return f


@L
def glasses(d, c):
    G = (40, 28, 38, 255)
    d.rectangle([9, 13, 14, 17], outline=G); d.rectangle([17, 13, 22, 17], outline=G)
    d.line([(14, 14), (17, 14)], fill=G)


LAYERS = {
    "back_long": back_long, "back_hood": back_hood, "back_bun": back_bun,
    "body_base": body_base, "body_apron": body_apron, "body_cross": body_cross, "body_fur": body_fur,
    "body_sash": body_sash, "body_vest": body_vest, "body_tshirt": body_tshirt, "body_glow": body_glow,
    "hair_short": hair_short, "hair_bald": hair_bald, "hair_spiky": hair_spiky, "hair_messy": hair_messy,
    "head_headband": head_headband, "head_hat": head_hat, "head_cap": head_cap, "head_hood": head_hood,
    "head_ribbon": head_ribbon, "head_laurel": head_laurel, "head_tophat": head_tophat,
    "head_bonnet": head_bonnet, "head_visor": head_visor, "head_crown": head_crown, "beard": beard, "glasses": glasses,
}
for m in MOODS:
    LAYERS["face_" + m] = face(m)
    LAYERS["eyes_" + m] = expr(m)
    LAYERS["mouth_" + m] = mouthl(m)

ROLES = ["skin", "hair", "cloth", "acc", "acc2"]
OPS = [("id", 0), ("shade", 0.85), ("shade", 0.78), ("shade", 0.6), ("shade", 0.72), ("light", 0.35),
       ("light", 0.3), ("sick", 0), ("sickshade", 0.85)]


def apply_op(c, op):
    k, f = op
    if k == "id":
        return tuple(c[:3])
    if k == "shade":
        return shade(c, f)[:3]
    if k == "light":
        return light(c, f)[:3]
    if k == "sick":
        return sick(c)
    if k == "sickshade":
        return shade(sick(c), f)[:3]


PAL_A = {"skin": (201, 133, 97), "hair": (93, 171, 61), "cloth": (67, 89, 213), "acc": (229, 211, 37), "acc2": (157, 41, 181)}
PAL_B = {"skin": (183, 119, 81), "hair": (71, 149, 199), "cloth": (213, 97, 59), "acc": (37, 197, 177), "acc2": (243, 147, 211)}


def export_layers():
    """returns {layer: [[x,y,code],...]}, codes table. code -> literal rgba or [roleIdx, opIdx]."""
    codes, index, out = [], {}, {}
    for name, fn in LAYERS.items():
        a, b = fn(PAL_A).load(), fn(PAL_B).load()
        pts = []
        for y in range(S):
            for x in range(S):
                ca, cb = a[x, y], b[x, y]
                if ca[3] == 0:
                    continue
                if ca == cb:
                    key = ("lit",) + tuple(ca)
                else:
                    hits = [(ri, oi) for ri, r in enumerate(ROLES) for oi, op in enumerate(OPS)
                            if apply_op(PAL_A[r], op) == ca[:3] and apply_op(PAL_B[r], op) == cb[:3]]
                    assert len(hits) >= 1, (name, x, y, ca, cb)
                    key = ("role",) + hits[0]
                if key not in index:
                    index[key] = len(codes)
                    codes.append(list(key[1:]) if key[0] == "lit" else {"r": key[1], "o": key[2]})
                pts.append([x, y, index[key]])
        out[name] = pts
    return out, codes
