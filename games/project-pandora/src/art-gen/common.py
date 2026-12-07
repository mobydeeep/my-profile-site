from PIL import Image

OUT = (40, 28, 38, 255)
T = (0, 0, 0, 0)


def rgba(c, a=255):
    return (c[0], c[1], c[2], a) if len(c) == 3 else c


def shade(c, f=0.72):
    return tuple(max(0, int(v * f)) for v in c[:3]) + (255,)


def light(c, f=0.35):
    return tuple(min(255, int(v + (255 - v) * f)) for v in c[:3]) + (255,)


def paint(rows, pal, w=None):
    """rows of chars -> image. '.' transparent. pal maps char -> rgba."""
    h = len(rows)
    w = w or len(rows[0])
    im = Image.new("RGBA", (w, h), T)
    px = im.load()
    for y, r in enumerate(rows):
        assert len(r) == w, (y, r, len(r), w)
        for x, ch in enumerate(r):
            if ch != ".":
                px[x, y] = rgba(pal[ch])
    return im


def overlay_rows(base, over):
    """char-level overlay: '.' keeps, '_' erases."""
    out = []
    for i, r in enumerate(base):
        if i < len(over) and over[i] is not None:
            o = over[i]
            assert len(o) == len(r), (i, o)
            r = "".join(b if c == "." else ("." if c == "_" else c) for b, c in zip(r, o))
        out.append(r)
    return out


def mirror(rows):
    return [r[::-1] for r in rows]


def auto_outline(im, color=OUT):
    """add 1px outline around opaque pixels (into transparent neighbours)."""
    w, h = im.size
    src = im.load()
    out = im.copy()
    px = out.load()
    for y in range(h):
        for x in range(w):
            if src[x, y][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] > 0 and src[nx, ny] != color:
                        px[x, y] = color
                        break
    return out


def scale(im, k):
    return im.resize((im.width * k, im.height * k), Image.NEAREST)
