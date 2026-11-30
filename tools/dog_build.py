"""픽셀 강아지: 채움 도형 → 자동 윤곽선 → 머리(따로 윤곽선)를 위에 붙인다. 고양이 생성기(cat_build2.py)와 같은 방식."""
import json, struct, sys, zlib

W, H = 26, 17
PAL = {
    "o": (43, 29, 20),
    "b": (201, 138, 75),
    "h": (224, 168, 104),
    "s": (138, 90, 46),
    "d": (158, 102, 52),
    "w": (255, 243, 223),
    "c": (232, 211, 180),
    "e": (27, 27, 27),
    "k": (255, 255, 255),
    "n": (27, 27, 27),
    "t": (255, 127, 152),
    "r": (217, 65, 65),
    "g": (255, 211, 77),
    "y": (200, 224, 74),
}
FILL = set(PAL) - {"o"}


def grid(w, h):
    return [["."] * w for _ in range(h)]


def put(g, x, y, c):
    if 0 <= y < len(g) and 0 <= x < len(g[0]):
        g[y][x] = c


def spans(g, rows, y0, c="b"):
    for j, (a, b) in enumerate(rows):
        for x in range(a, b + 1):
            put(g, x, y0 + j, c)


def outline(g):
    h, w = len(g), len(g[0])
    marks = []
    for y in range(h):
        for x in range(w):
            if g[y][x] != ".":
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and g[ny][nx] in FILL:
                    marks.append((x, y))
                    break
    for x, y in marks:
        g[y][x] = "o"


def paste(g, part, x, y):
    for j, row in enumerate(part):
        for i, c in enumerate(row):
            if c != ".":
                put(g, x + i, y + j, c)


def head(eyes="open", mouth="closed", ears="down"):
    """정면을 보는 머리. 12×10. 귀는 양옆으로 처진다."""
    g = grid(12, 10)
    spans(g, [(4, 7), (3, 8), (2, 9), (2, 9), (2, 9), (2, 9), (3, 8)], 1)
    for x in range(4, 8):
        put(g, x, 1, "h")
    if ears == "down":
        ear = [(1, 2), (0, 2), (0, 2), (0, 1), (0, 1)]
        top = 2
    else:  # 달릴 때 귀가 펄럭여 위로 뜬다
        ear = [(0, 1), (0, 2), (1, 2)]
        top = 1
    for j, (a, b) in enumerate(ear):
        for x in range(a, b + 1):
            put(g, x, top + j, "s")
            put(g, 11 - x, top + j, "s")
    spans(g, [(4, 7), (3, 8), (4, 7)], 5, "w")
    put(g, 5, 5, "n")
    put(g, 6, 5, "n")
    if eyes == "open":
        put(g, 3, 3, "k"); put(g, 4, 3, "e"); put(g, 3, 4, "e"); put(g, 4, 4, "e")
        put(g, 7, 3, "k"); put(g, 8, 3, "e"); put(g, 7, 4, "e"); put(g, 8, 4, "e")
    else:
        put(g, 3, 4, "e"); put(g, 4, 4, "e")
        put(g, 7, 4, "e"); put(g, 8, 4, "e")
        if eyes == "happy":
            put(g, 3, 4, "b"); put(g, 8, 4, "b")
            put(g, 3, 4, "e"); put(g, 4, 3, "e"); put(g, 4, 4, "b")
            put(g, 8, 4, "e"); put(g, 7, 3, "e"); put(g, 7, 4, "b")
    if mouth in ("pant", "bark"):
        put(g, 5, 7, "t"); put(g, 6, 7, "t")
        if mouth == "pant":
            put(g, 5, 8, "t"); put(g, 6, 8, "t")
        else:
            put(g, 4, 7, "e"); put(g, 7, 7, "e")
    outline(g)
    if mouth == "closed":
        put(g, 5, 6, "o"); put(g, 6, 6, "o")
    else:
        put(g, 5, 6, "o"); put(g, 6, 6, "o")
    return ["".join(r) for r in g]


def blank():
    return grid(W, H)


def collar(g, cells, tag):
    for x, y in cells:
        put(g, x, y, "r")
    put(g, tag[0], tag[1], "g")


def leg(g, x0, y0, x1, y1, color):
    steps = max(abs(x1 - x0), abs(y1 - y0), 1)
    for i in range(steps + 1):
        x = round(x0 + (x1 - x0) * i / steps)
        y = round(y0 + (y1 - y0) * i / steps)
        put(g, x, y, color)
        put(g, x + 1, y, color)
    paw = "w" if color == "b" else "c"
    put(g, x1, y1, paw)
    put(g, x1 + 1, y1, paw)


TAILS = {
    "up": [(4, 8), (3, 7), (3, 6), (3, 5), (4, 4)],
    "left": [(4, 8), (3, 7), (2, 6), (1, 5), (1, 4)],
    "right": [(4, 8), (4, 7), (4, 6), (5, 5), (5, 4)],
    "back": [(3, 8), (2, 8), (1, 7), (0, 7)],
}


def body_side(g, top, x0=4, x1=18, rows=None):
    rows = rows or [(x0 + 1, x1 - 1), (x0, x1), (x0, x1), (x0, x1), (x0 + 1, x1 - 1)]
    spans(g, rows, top)
    for x in range(x0 + 1, x1):
        put(g, x, top, "h")
    # 등 위의 진한 갈색 무늬
    for x in range(x0 + 3, x0 + 9):
        put(g, x, top, "s")
        put(g, x, top + 1, "s" if x not in (x0 + 3, x0 + 8) else "b")
    last = top + len(rows) - 1
    for x in range(x0 + 1, x1):
        put(g, x, last, "d")
    for x in range(x1 - 5, x1):
        put(g, x, last, "w")
        put(g, x, last - 1, "w")


def tail(g, name, dy=0):
    for i, (x, y) in enumerate(TAILS[name]):
        put(g, x, y + dy, "b" if i < len(TAILS[name]) - 1 else "w")


def walk(phase, wag="up", hd=None):
    g = blank()
    bob = 1 if phase in (1, 3) else 0
    top = 8 - bob
    legs = {0: ((8, 13), (4, 16)), 1: ((6, 15), (5, 14)), 2: ((4, 16), (8, 13)), 3: ((5, 14), (6, 15))}[phase]
    far, near = legs
    for lx, color in ((far[0], "d"), (far[1], "d"), (near[0], "b"), (near[1], "b")):
        for y in range(top + 5, 15):
            put(g, lx, y, color)
            put(g, lx + 1, y, color)
        put(g, lx, 15, "w" if color == "b" else "c")
        put(g, lx + 1, 15, "w" if color == "b" else "c")
    body_side(g, top)
    tail(g, ["up", "left", "up", "right"][phase] if wag == "up" else wag, -bob)
    outline(g)
    paste(g, hd or head(), 14, top - 7)
    collar(g, [(16, top + 2), (17, top + 2), (18, top + 2), (19, top + 2), (20, top + 2), (21, top + 2)], (19, top + 3))
    return g


def run(phase):
    g = blank()
    hd = head(mouth="pant")
    if phase == 0:
        top = 7
        leg(g, 16, top + 3, 20, top + 6, "d")
        leg(g, 7, top + 3, 3, top + 6, "d")
        leg(g, 17, top + 3, 21, top + 7, "b")
        leg(g, 6, top + 3, 1, top + 7, "b")
        body_side(g, top, 4, 19, [(5, 18), (4, 19), (4, 19), (5, 18)])
        hy = top - 7
    elif phase == 1:
        top = 6
        leg(g, 15, top + 4, 14, top + 8, "d")
        leg(g, 8, top + 4, 10, top + 8, "d")
        leg(g, 14, top + 4, 12, top + 9, "b")
        leg(g, 6, top + 4, 8, top + 9, "b")
        body_side(g, top, 5, 17)
        hy = top - 6
    elif phase == 2:
        top = 8
        leg(g, 18, top + 3, 18, top + 7, "d")
        leg(g, 8, top + 2, 4, top + 5, "d")
        leg(g, 16, top + 3, 16, top + 7, "b")
        leg(g, 7, top + 2, 2, top + 5, "b")
        body_side(g, top, 5, 19, [(6, 18), (5, 19), (5, 19), (6, 18)])
        hy = top - 6
    else:
        top = 8
        leg(g, 8, top + 3, 8, top + 7, "d")
        leg(g, 16, top + 2, 19, top + 4, "d")
        leg(g, 6, top + 3, 6, top + 7, "b")
        leg(g, 17, top + 2, 21, top + 4, "b")
        body_side(g, top, 5, 19, [(6, 18), (5, 19), (5, 19), (6, 18)])
        hy = top - 7
    tail(g, "back", top - 8)
    outline(g)
    paste(g, hd, 14, hy)
    return g


def sit(hd=None, wag="left"):
    g = blank()
    spans(g, [(12, 17), (11, 18), (10, 18), (9, 18), (8, 18), (8, 18), (8, 18), (9, 18)], 8)
    for x in range(11, 15):
        put(g, x, 9, "h")
    for y in range(9, 15):
        put(g, 15, y, "w")
        put(g, 16, y, "w")
    for x in (10, 11):
        put(g, x, 11, "s")
        put(g, x, 12, "s")
    wags = {
        "left": [(8, 14), (7, 14), (6, 13), (5, 12), (5, 11)],
        "right": [(8, 14), (7, 13), (7, 12), (7, 11), (8, 10)],
        "down": [(8, 15), (7, 15), (6, 15), (5, 15), (4, 15)],
    }[wag]
    for i, (x, y) in enumerate(wags):
        put(g, x, y, "b" if i < len(wags) - 1 else "w")
    outline(g)
    for y in range(11, 15):
        put(g, 14, y, "o")
    for x in (15, 16, 17):
        put(g, x, 15, "w")
    put(g, 17, 14, "c")
    put(g, 17, 13, "c")
    paste(g, hd or head(), 9, 0)
    collar(g, [(11, 9), (12, 9), (13, 9), (14, 9), (15, 9), (16, 9)], (14, 10))
    return g


def lie(hd=None, wag="back"):
    g = blank()
    spans(g, [(5, 15), (3, 17), (2, 17), (2, 17), (3, 16)], 10)
    for x in range(5, 15):
        put(g, x, 10, "h")
    for x in range(6, 11):
        put(g, x, 10, "s")
        put(g, x, 11, "s")
    for x in range(15, 24):
        put(g, x, 15, "b")
    for x in (22, 23):
        put(g, x, 15, "w")
    t = [(2, 13), (1, 13), (0, 12)] if wag == "back" else [(2, 12), (1, 11), (1, 10)]
    for x, y in t:
        put(g, x, y, "b")
    outline(g)
    put(g, 21, 15, "o")
    paste(g, hd or head(), 13, 5)
    return g


def sleep(breath):
    g = blank()
    rows = [(4, 15), (2, 17), (2, 17), (2, 17), (3, 16)]
    if breath:
        rows = [(4, 15), (2, 17), (2, 17), (2, 17), (2, 17), (3, 16)]
    top = 11 - (1 if breath else 0)
    spans(g, rows, top)
    for x in range(5, 15):
        put(g, x, top, "h")
    for x in range(6, 11):
        put(g, x, top, "s")
        put(g, x, top + 1, "s")
    outline(g)
    paste(g, head(eyes="closed"), 13, 7)
    return g


def sniff(phase):
    g = blank()
    top = 8
    legs = ((8, 13), (4, 16)) if phase == 0 else ((5, 14), (6, 15))
    far, near = legs
    for lx, color in ((far[0], "d"), (far[1], "d"), (near[0], "b"), (near[1], "b")):
        for y in range(top + 5, 15):
            put(g, lx, y, color)
            put(g, lx + 1, y, color)
        put(g, lx, 15, "w" if color == "b" else "c")
        put(g, lx + 1, 15, "w" if color == "b" else "c")
    body_side(g, top)
    tail(g, "up" if phase == 0 else "right")
    outline(g)
    paste(g, head(), 14, 7)
    return g


def dig(phase):
    g = blank()
    spans(g, [(4, 9), (3, 12), (3, 15), (4, 17), (8, 18)], 6)
    leg(g, 5, 10, 5, 15, "d")
    leg(g, 3, 10, 3, 15, "b")
    if phase == 0:
        leg(g, 16, 11, 18, 15, "b")
        leg(g, 15, 11, 14, 13, "d")
    else:
        leg(g, 16, 11, 15, 13, "b")
        leg(g, 15, 11, 18, 15, "d")
    for x in range(5, 10):
        put(g, x, 6, "s")
    tail(g, "up" if phase == 0 else "left", -3)
    outline(g)
    paste(g, head(), 14, 6)
    return g


def roll(phase):
    """배를 보이고 누워 네 발을 허우적댄다."""
    g = blank()
    spans(g, [(4, 16), (3, 17), (3, 17), (4, 16)], 11)
    for x in range(6, 15):
        put(g, x, 11, "w")
        put(g, x, 12, "w")
    for x in range(4, 17):
        put(g, x, 14, "s")
    a = 0 if phase == 0 else 1
    leg(g, 6 - a, 10, 5 - a, 7, "b")
    leg(g, 9 + a, 10, 9 + a, 7, "d")
    leg(g, 13 - a, 10, 13, 7, "b")
    leg(g, 15 + a, 10, 16 + a, 8, "d")
    for x, y in [(3, 13), (2, 13), (1, 12)]:
        put(g, x, y, "b")
    outline(g)
    hd = head(eyes="happy", mouth="pant")
    paste(g, hd, 15, 6)
    return g


FRAMES = {
    "walk0": walk(0), "walk1": walk(1), "walk2": walk(2), "walk3": walk(3),
    "run0": run(0), "run1": run(1), "run2": run(2), "run3": run(3),
    "sit": sit(), "sitWag": sit(wag="right"),
    "pant": sit(head(mouth="pant")), "pantWag": sit(head(mouth="pant"), wag="right"),
    "blink": sit(head(eyes="closed")),
    "bark": sit(head(mouth="bark")),
    "happy": sit(head(eyes="happy", mouth="pant"), wag="right"),
    "lie": lie(), "lieWag": lie(wag="up"), "chew": lie(head(eyes="happy")),
    "sleep0": sleep(False), "sleep1": sleep(True),
    "sniff0": sniff(0), "sniff1": sniff(1),
    "dig0": dig(0), "dig1": dig(1),
    "roll0": roll(0), "roll1": roll(1),
}

ITEMS = {
    "ball": [
        "..ooo..",
        ".oyyyo.",
        "oykyywo",
        "oyyywyo",
        "oyywyyo",
        ".oyyyo.",
        "..ooo..",
    ],
    "bone": [
        ".oo.....oo.",
        "owwooooowwo",
        ".owwwwwwwo.",
        "owwooooowwo",
        ".oo.....oo.",
    ],
}


def png(path, frames, scale=8):
    names = list(frames)
    gap = 2
    fw = (W + gap) * scale
    tw = len(names) * fw
    th = H * scale
    rows = []
    for py in range(th):
        line = bytearray([0])
        for px in range(tw):
            fi, rem = divmod(px, fw)
            gx, gy = rem // scale, py // scale
            f = frames[names[fi]]
            if gx < W and gy < len(f) and gx < len(f[gy]):
                rgb = PAL.get(f[gy][gx], (40, 44, 52))
            elif gx < W:
                rgb = (40, 44, 52)
            else:
                rgb = (20, 20, 20)
            line += bytes(rgb)
        rows.append(bytes(line))

    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    data = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", tw, th, 8, 2, 0, 0, 0))
    data += chunk(b"IDAT", zlib.compress(b"".join(rows), 9)) + chunk(b"IEND", b"")
    open(path, "wb").write(data)


if __name__ == "__main__":
    prefixes = sys.argv[3].split(",") if len(sys.argv) > 3 else None
    sel = {k: v for k, v in FRAMES.items() if not prefixes or any(k.startswith(p) for p in prefixes)}
    png(sys.argv[1], {k: ["".join(r) for r in v] for k, v in sel.items()})
    out = {k: ["".join(r) for r in v] for k, v in FRAMES.items()}
    json.dump({"frames": out, "items": ITEMS}, open(sys.argv[2], "w", encoding="utf-8"), indent=1)
