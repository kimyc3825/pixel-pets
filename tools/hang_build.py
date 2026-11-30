"""드래그할 때 쓰는 세로 그림. 고양이는 목덜미를 잡혀 축 늘어지고, 강아지는 겨드랑이를 잡혀 뒷발로 허공을 젓는다."""
import json, struct, sys, zlib

import cat_build as C
import dog_build as D


def g(w, h):
    return [["."] * w for _ in range(h)]


def fill(grid, pal_fill):
    hgt, wid = len(grid), len(grid[0])
    marks = []
    for y in range(hgt):
        for x in range(wid):
            if grid[y][x] != ".":
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < wid and 0 <= ny < hgt and grid[ny][nx] in pal_fill:
                    marks.append((x, y))
                    break
    for x, y in marks:
        grid[y][x] = "o"


def put(grid, x, y, c):
    if 0 <= y < len(grid) and 0 <= x < len(grid[0]):
        grid[y][x] = c


def paste(grid, part, x, y):
    for j, row in enumerate(part):
        for i, c in enumerate(row):
            if c != ".":
                put(grid, x + i, y + j, c)


def vleg(grid, x, y0, y1, color, paw):
    for y in range(y0, y1 + 1):
        put(grid, x, y, color)
        put(grid, x + 1, y, color)
    put(grid, x, y1, paw)
    put(grid, x + 1, y1, paw)


# 반쯤 감은 눈: 체념한 표정
CAT_HEAD_LIMP = C.HEAD[:4] + ["obbbbbbbbo", "obeebbeebo"] + C.HEAD[6:]


def cat_hang(phase):
    W, H = 16, 27
    grid = g(W, H)
    rows = [(5, 10), (4, 11), (4, 11), (4, 11), (4, 11), (4, 11), (4, 11), (5, 10), (5, 10)]
    for j, (a, b) in enumerate(rows):
        for x in range(a, b + 1):
            put(grid, x, 8 + j, "b")
    for y in range(10, 16):
        for x in range(6, 10):
            put(grid, x, y, "w")
    for x, y in ((4, 10), (4, 12), (11, 11), (11, 13)):
        put(grid, x, y, "s")
    # 앞다리는 몸 양옆으로 축 늘어진다
    vleg(grid, 2, 9, 15 + phase, "b", "w")
    vleg(grid, 12, 9, 16 - phase, "b", "w")
    # 뒷다리
    if phase == 0:
        vleg(grid, 5, 16, 20, "d", "c")
        vleg(grid, 9, 16, 20, "d", "c")
        tail = [(7, 17), (7, 18), (7, 19), (7, 20), (8, 21), (8, 22), (9, 23), (9, 24), (8, 25)]
    else:
        vleg(grid, 4, 16, 20, "d", "c")
        vleg(grid, 10, 16, 19, "d", "c")
        tail = [(8, 17), (8, 18), (8, 19), (8, 20), (7, 21), (7, 22), (6, 23), (6, 24), (7, 25)]
    for i, (x, y) in enumerate(tail):
        put(grid, x, y, "s" if i % 3 == 2 else "b")
    fill(grid, C.FILL)
    paste(grid, CAT_HEAD_LIMP, 3, 0)
    return grid


def dog_hang(phase):
    """꼬리를 잡혀 거꾸로 매달린 강아지. 꼬리가 맨 위, 머리가 맨 아래이고 네 발을 허우적댄다."""
    W, H = 18, 27
    grid = g(W, H)
    rows = [(6, 11), (5, 12), (5, 12), (5, 12), (5, 12), (5, 12), (5, 12), (5, 12), (5, 12), (6, 11)]
    for j, (a, b) in enumerate(rows):
        for x in range(a, b + 1):
            put(grid, x, 4 + j, "b")
    for y in range(6, 13):
        for x in range(7, 11):
            put(grid, x, y, "w")
    for y in (6, 7, 8):
        put(grid, 5, y, "s")
        put(grid, 12, y, "s")
    # 꼬리(잡힌 곳). 끝은 흰 털
    for y in range(1, 4):
        put(grid, 8, y, "b")
        put(grid, 9, y, "b")
    put(grid, 8, 0, "w")
    put(grid, 9, 0, "w")
    # 뒷발은 위쪽에서, 앞발은 아래쪽에서 허우적댄다
    if phase == 0:
        D.leg(grid, 5, 6, 2, 3, "b")
        D.leg(grid, 12, 6, 15, 5, "b")
        D.leg(grid, 5, 12, 2, 15, "b")
        D.leg(grid, 12, 12, 14, 16, "b")
    else:
        D.leg(grid, 5, 6, 2, 5, "b")
        D.leg(grid, 12, 6, 15, 3, "b")
        D.leg(grid, 5, 12, 3, 16, "b")
        D.leg(grid, 12, 12, 15, 15, "b")
    fill(grid, D.FILL)
    # 거꾸로 뒤집힌 머리. 귀가 땅 쪽으로 처지고, 놀라서 입을 벌린다.
    hd = D.head(eyes="open", mouth="bark")[::-1]
    paste(grid, hd, 3, 14 + phase)
    for x in range(6, 12):
        put(grid, x, 14 + phase, "r")
    put(grid, 9, 15 + phase, "g")
    return grid


def png(path, frames, pal, scale=8):
    names = list(frames)
    fh = max(len(f) for f in frames.values())
    cells = [(n, len(frames[n][0])) for n in names]
    tw = sum((w + 3) * scale for _, w in cells)
    th = fh * scale
    rows = []
    for py in range(th):
        line = bytearray([0])
        x0 = 0
        for n, w in cells:
            f = frames[n]
            for px in range((w + 3) * scale):
                gx, gy = px // scale, py // scale
                if gx < w and gy < len(f):
                    rgb = pal.get(f[gy][gx], (40, 44, 52))
                elif gx < w:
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


cat_frames = {"hang0": cat_hang(0), "hang1": cat_hang(1)}
dog_frames = {"hang0": dog_hang(0), "hang1": dog_hang(1)}
cf = {k: ["".join(r) for r in v] for k, v in cat_frames.items()}
df = {k: ["".join(r) for r in v] for k, v in dog_frames.items()}
png("hang_cat.png", cf, C.PAL)
png("hang_dog.png", df, D.PAL)
json.dump({"cat": cf, "dog": df}, open("hang.json", "w", encoding="utf-8"), indent=1)
