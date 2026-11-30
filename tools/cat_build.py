"""픽셀 고양이 v2: 채움 도형을 그린 뒤 윤곽선을 자동으로 두르고, 머리는 윤곽선 포함 그림을 위에 붙인다."""
import json, struct, sys, zlib

W, H = 26, 17
PAL = {
    "o": (42, 26, 18),
    "b": (244, 166, 60),
    "h": (255, 201, 107),
    "s": (215, 121, 42),
    "d": (184, 95, 31),
    "w": (255, 241, 214),
    "c": (236, 205, 165),
    "e": (27, 27, 27),
    "k": (255, 255, 255),
    "p": (255, 155, 176),
    "n": (232, 105, 127),
}
FILL = set(PAL) - {"o"}

HEAD = [
    ".oo....oo.",
    "opbo..obpo",
    "opbboobbpo",
    "obbsbbsbbo",
    "obkebbkebo",
    "obeebbeebo",
    "owbbnnbbwo",
    ".owwoowwo.",
    "..oooooo..",
]
HEAD_BLINK = HEAD[:4] + ["obbbbbbbbo", "oboobboobo"] + HEAD[6:]
HEAD_HAPPY = HEAD[:4] + ["obobbbbobo", "oobobboboo"] + HEAD[6:7] + [".owoppowo."] + HEAD[8:]
HEAD_YAWN0 = HEAD[:4] + ["obbbbbbbbo", "oboobboobo", "owbbnnbbwo", ".owoppowo.", "..oooooo.."]
HEAD_YAWN1 = HEAD[:4] + ["obbbbbbbbo", "oooobboooo", "owoppppowo", ".owppppwo.", "..oooooo.."]
HEAD_SLEEP = HEAD[:4] + ["obbbbbbbbo", "oboobboobo"] + HEAD[6:]


def blank():
    return [["."] * W for _ in range(H)]


def put(g, x, y, c):
    if 0 <= x < W and 0 <= y < H:
        g[y][x] = c


def spans(g, rows, y0, c="b"):
    for j, (a, b) in enumerate(rows):
        for x in range(a, b + 1):
            put(g, x, y0 + j, c)


def outline(g):
    marks = []
    for y in range(H):
        for x in range(W):
            if g[y][x] != ".":
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < W and 0 <= ny < H and g[ny][nx] in FILL:
                    marks.append((x, y))
                    break
    for x, y in marks:
        g[y][x] = "o"


def paste(g, part, x, y):
    for j, row in enumerate(part):
        for i, c in enumerate(row):
            if c != ".":
                put(g, x + i, y + j, c)


TAILS = [
    [(4, 9), (3, 9), (3, 8), (2, 8), (2, 7), (1, 7), (1, 6), (2, 6), (1, 5), (2, 5), (2, 4), (3, 4), (3, 3)],
    [(4, 9), (3, 9), (3, 8), (2, 8), (2, 7), (1, 7), (1, 6), (2, 6), (1, 5), (2, 5), (1, 4), (2, 4), (1, 3)],
]
TAIL_STRIPE = {(2, 7), (1, 5), (2, 4), (1, 4)}


def walk(phase):
    g = blank()
    bob = 1 if phase in (1, 3) else 0
    top = 8 - bob
    body = [(6, 17), (5, 18), (4, 19), (4, 19), (5, 18)]
    legs = {
        0: ((8, 13), (4, 17)),
        1: ((7, 15), (6, 16)),
        2: ((4, 17), (8, 13)),
        3: ((6, 16), (7, 15)),
    }[phase]
    far, near = legs
    for lx, color in ((far[0], "d"), (far[1], "d"), (near[0], "b"), (near[1], "b")):
        for y in range(top + 5, 15):
            put(g, lx, y, color)
            put(g, lx + 1, y, color)
        put(g, lx, 15, "w" if color == "b" else "c")
        put(g, lx + 1, 15, "w" if color == "b" else "c")
    spans(g, body, top)
    for x in range(6, 18):
        put(g, x, top, "h")
    for x in (8, 11, 14):
        put(g, x, top, "s")
        put(g, x, top + 1, "s")
        put(g, x - 1, top + 1, "s")
    for x in range(6, 18):
        put(g, x, top + 4, "d")
    for x in range(12, 18):
        put(g, x, top + 4, "w")
    for x in range(14, 19):
        put(g, x, top + 3, "w")
    for x, y in TAILS[phase % 2]:
        put(g, x, y - bob, "s" if (x, y) in TAIL_STRIPE else "b")
    outline(g)
    paste(g, HEAD, 16, 2 - bob)
    return g


def sit(head=HEAD, tail_up=False, tip=0):
    g = blank()
    body = [(13, 18), (12, 19), (11, 19), (10, 19), (9, 19), (9, 19), (9, 19), (10, 19)]
    spans(g, body, 8)
    for x, y in ((11, 11), (10, 12), (12, 12), (10, 13), (11, 14)):
        put(g, x, y, "s")
    for x in range(12, 16):
        put(g, x, 9, "h")
    for y in range(9, 14):
        put(g, 16, y, "w")
        put(g, 17, y, "w")
    put(g, 15, 9, "w")
    put(g, 18, 9, "w")
    tips = [
        [(2, 14), (2, 13), (3, 13), (3, 12)],
        [(2, 15), (1, 15), (1, 14), (0, 14)],
        [(2, 14), (1, 13), (2, 13), (1, 12), (1, 11), (2, 10)],
    ]
    tail = [(x, 15) for x in range(3, 10)] + [(x, 14) for x in range(4, 9)] + tips[tip]
    if tail_up:
        tail = [(x, 15) for x in range(5, 10)] + [(x, 14) for x in range(6, 9)] + [(4, 14), (4, 13), (5, 13), (4, 12), (5, 12), (5, 11)]
    for x, y in tail:
        put(g, x, y, "s" if x in (4, 7) else "b")
    outline(g)
    for y in range(11, 15):
        put(g, 15, y, "o")
    for x in (16, 17, 18):
        put(g, x, 15, "w")
    put(g, 18, 14, "c")
    put(g, 18, 13, "c")
    paste(g, head, 11, 0)
    return g


def sleep(breath):
    g = blank()
    body = [(5, 14), (3, 16), (2, 17), (2, 17), (2, 17), (2, 17), (3, 16)]
    if breath:
        body = [(4, 15)] + body[1:]
    spans(g, body, 9)
    for x in range(5, 15):
        put(g, x, 9, "h")
    for x in (6, 9, 12):
        put(g, x, 9, "s")
        put(g, x, 10, "s")
        put(g, x - 1, 10, "s")
    for x in range(3, 17):
        put(g, x, 12, "d")
    outline(g)
    for x in range(4, 18):
        put(g, x, 13, "o")
        put(g, x, 14, "s" if x in (7, 10, 13) else "b")
        put(g, x, 15, "s" if x in (7, 10, 13) else "b")
    put(g, 18, 14, "o")
    put(g, 18, 15, "o")
    put(g, 3, 14, "o")
    put(g, 3, 15, "o")
    paste(g, HEAD_SLEEP, 14, 7)
    return g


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


def run_body(g, top, rows, x0, x1):
    spans(g, rows, top)
    for x in range(x0 + 1, x1):
        put(g, x, top, "h")
    for x in range(x0 + 3, x1 - 2, 3):
        put(g, x, top, "s")
        put(g, x, top + 1, "s")
        put(g, x - 1, top + 1, "s")
    last = top + len(rows) - 1
    for x in range(x0 + 1, x1):
        put(g, x, last, "d")
    for x in range(x1 - 6, x1):
        put(g, x, last, "w")


def run(phase):
    g = blank()
    if phase == 0:  # 공중에서 앞뒤 다리를 쭉 뻗음
        top = 7
        leg(g, 17, top + 3, 21, top + 6, "d")
        leg(g, 7, top + 3, 3, top + 6, "d")
        leg(g, 18, top + 3, 22, top + 7, "b")
        leg(g, 6, top + 3, 1, top + 7, "b")
        run_body(g, top, [(5, 19), (4, 20), (4, 20), (5, 19)], 4, 20)
        tail = [(3, top), (2, top), (1, top - 1), (0, top - 1)]
        head = (16, top - 6)
    elif phase == 1:  # 네 발을 배 밑으로 모으고 등을 둥글게
        top = 6
        leg(g, 16, top + 4, 15, top + 8, "d")
        leg(g, 8, top + 4, 10, top + 8, "d")
        leg(g, 15, top + 4, 13, top + 9, "b")
        leg(g, 6, top + 4, 8, top + 9, "b")
        run_body(g, top, [(8, 15), (6, 17), (5, 18), (5, 18), (6, 17)], 5, 18)
        tail = [(4, top + 2), (3, top + 1), (3, top), (2, top - 1), (2, top - 2)]
        head = (15, top - 4)
    elif phase == 2:  # 앞발 착지
        top = 8
        leg(g, 19, top + 3, 19, top + 7, "d")
        leg(g, 8, top + 2, 4, top + 5, "d")
        leg(g, 17, top + 3, 17, top + 7, "b")
        leg(g, 7, top + 2, 2, top + 5, "b")
        run_body(g, top, [(6, 19), (5, 20), (5, 20), (6, 19)], 5, 20)
        tail = [(4, top), (3, top), (2, top), (1, top + 1)]
        head = (16, top - 5)
    else:  # 뒷발로 박차기
        top = 8
        leg(g, 8, top + 3, 8, top + 7, "d")
        leg(g, 17, top + 2, 20, top + 4, "d")
        leg(g, 6, top + 3, 6, top + 7, "b")
        leg(g, 18, top + 2, 22, top + 4, "b")
        run_body(g, top, [(6, 19), (5, 20), (5, 20), (6, 19)], 5, 20)
        tail = [(4, top), (3, top - 1), (2, top - 1), (1, top - 2)]
        head = (16, top - 6)
    for i, (x, y) in enumerate(tail):
        put(g, x, y, "s" if i % 2 else "b")
    outline(g)
    paste(g, HEAD, *head)
    return g


def stretch():
    g = blank()
    body = [(4, 8), (3, 10), (3, 12), (3, 14), (4, 16), (5, 17), (7, 17), (10, 17), (13, 17)]
    leg(g, 7, 10, 7, 15, "d")
    leg(g, 4, 10, 5, 15, "b")
    for x in range(11, 22):
        put(g, x, 14, "d")
        put(g, x, 15, "b")
    put(g, 20, 15, "w")
    put(g, 21, 15, "w")
    put(g, 21, 14, "c")
    put(g, 20, 14, "c")
    spans(g, body, 4)
    for x in range(5, 12):
        put(g, x, 5 + (x - 5) // 2, "h")
    for x, y in ((6, 6), (6, 7), (9, 8), (9, 9), (12, 9), (12, 10)):
        put(g, x, y, "s")
    tail = [(3, 4), (2, 3), (2, 2), (3, 1), (3, 0), (4, 0)]
    for i, (x, y) in enumerate(tail):
        put(g, x, y, "s" if i % 2 else "b")
    outline(g)
    paste(g, HEAD_BLINK, 15, 6)
    return g


def crouch(wiggle):
    g = blank()
    body = [(6, 15), (4, 17), (4, 17), (4, 17), (5, 16)]
    top = 10
    if wiggle:
        body = [(4, 8), (4, 15), (4, 17), (4, 17), (4, 17), (5, 16)]
        top = 9
    spans(g, body, top)
    for x in range(6, 16):
        put(g, x, 10, "h")
    for x in (8, 11, 14):
        put(g, x, 10, "s")
        put(g, x, 11, "s")
    for x in range(6, 16):
        put(g, x, 14, "d")
    for x, c in ((5, "w"), (6, "w"), (8, "c"), (9, "c"), (16, "w"), (17, "w"), (18, "c"), (19, "c")):
        put(g, x, 15, c)
    put(g, 18, 14, "d")
    put(g, 19, 14, "d")
    tail = [(3, 12), (2, 12), (1, 12), (0, 11)] if not wiggle else [(3, 11), (2, 11), (1, 10), (1, 9)]
    for i, (x, y) in enumerate(tail):
        put(g, x, y, "s" if i % 2 else "b")
    outline(g)
    paste(g, HEAD, 16, 5)
    return g


FRAMES = {
    "walk0": walk(0),
    "walk1": walk(1),
    "walk2": walk(2),
    "walk3": walk(3),
    "sit": sit(),
    "blink": sit(HEAD_BLINK),
    "happy": sit(HEAD_HAPPY, tail_up=True),
    "sleep0": sleep(False),
    "sleep1": sleep(True),
    "run0": run(0),
    "run1": run(1),
    "run2": run(2),
    "run3": run(3),
    "sitTail1": sit(tip=1),
    "sitTail2": sit(tip=2),
    "yawn0": sit(HEAD_YAWN0),
    "yawn1": sit(HEAD_YAWN1),
    "stretch": stretch(),
    "crouch0": crouch(False),
    "crouch1": crouch(True),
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
            if gx < W:
                rgb = PAL.get(frames[names[fi]][gy][gx], (40, 44, 52))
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
    sel = {k: v for k, v in FRAMES.items() if len(sys.argv) < 4 or k.startswith(sys.argv[3])}
    png(sys.argv[1], sel)
if __name__ == "__main__" and len(sys.argv) > 2:
    out = {k: ["".join(r) for r in v] for k, v in FRAMES.items()}
    open(sys.argv[2], "w", encoding="utf-8").write(json.dumps(out, indent=1))
