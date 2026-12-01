"""픽셀 고슴도치 그림 생성기. 오른쪽을 보는 20×14 그림, 가시 공으로 몸을 만 그림, 손에 들린 가시 공, 사과·지렁이를 만든다.
몸을 만 그림(ball…)은 공 가운데가 그림의 (10, 8.4) 근처에 오게 해서, 엔진의 회전 기준점(가로 50%, 세로 60%)으로 굴려도 제자리에서 돈다.

python tools/hedgehog_build.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pixkit import check, ellipse, grid, line, outline, paste, put, rows, write_js  # noqa: E402

W, H = 20, 14
# o 윤곽선, s 가시(짙은 갈색), l 가시 끝(밝은 갈색), f 얼굴·배(크림 갈색), n 코, e 눈, k 눈 반짝임, p 발·귀(분홍),
# r 사과, q 사과 그늘, v 잎, m 꼭지, u 지렁이
PALETTE = {
    "o": "#2a1d16",
    "s": "#6b4a33",
    "l": "#b38b62",
    "f": "#ecd0a4",
    "n": "#1d1410",
    "e": "#1a120e",
    "k": "#ffffff",
    "p": "#e8a48e",
    "r": "#dc3a40",
    "q": "#a32329",
    "v": "#5aa83f",
    "m": "#6b4a2a",
    "u": "#d98a97",
}

# 색 변형. 켤 때마다 하나를 무게(weight) 비율로 골라 palette의 글자 색만 바꾼다(renderer/variants.js).
VARIANTS = [
    {"name": "갈색 고슴도치", "weight": 4},
    {"name": "흰 고슴도치", "weight": 1.5, "palette": {
        "s": "#d8cfc6", "l": "#f6f1ea", "f": "#fff6ea", "e": "#b22a3a"}},
    {"name": "초콜릿 고슴도치", "weight": 1.5, "palette": {"s": "#4a3226", "l": "#7a5a44", "f": "#c9a888"}},
    {"name": "소금후추 고슴도치", "weight": 1.5, "palette": {"s": "#3a3a3e", "l": "#c9c9cc", "f": "#efe6d8"}},
]


def spines(g, cx, cy, rx, ry, top_only=True, extra=0):
    ellipse(g, cx, cy, rx, ry, "s")
    hgt, wid = len(g), len(g[0])
    # 가시 끝 무늬
    for y in range(hgt):
        for x in range(wid):
            if g[y][x] == "s" and (x * 2 + y) % 4 == 0:
                g[y][x] = "l"
    # 가장자리에 한 칸씩 걸러 가시를 세워 들쭉날쭉한 윤곽을 만든다.
    import math
    n = 22 + extra * 4
    for i in range(n):
        a = math.pi * 2 * i / n
        if top_only and math.sin(a) > 0.15:
            continue
        x = cx + math.cos(a) * (rx + 1.0 + extra * 0.4)
        y = cy + math.sin(a) * (ry + 1.0 + extra * 0.4)
        put(g, x, y, "s" if i % 2 else "l")


def face(g, cx, cy, eye="open", nose_dy=0):
    ellipse(g, cx, cy, 2.8, 2.2, "f")
    ellipse(g, cx + 2.2, cy + 0.6 + nose_dy, 1.6, 1.0, "f")
    put(g, cx - 1.2, cy - 2.0, "p")


def walk(phase, eye="open"):
    g = grid(W, H)
    spines(g, 8.6, 8.6, 6.6, 4.0)
    a = phase % 2
    for x in ((7, 12) if a == 0 else (8, 11)):
        put(g, x, 13, "p")
    face(g, 15.2, 9.8)
    outline(g)
    if eye == "open":
        put(g, 16, 9, "e")
    else:
        put(g, 16, 9, "o")
    put(g, 19, 10, "n")
    return rows(g)


def sniff(phase):
    g = grid(W, H)
    spines(g, 8.4, 8.8, 6.6, 3.8)
    put(g, 7, 13, "p")
    put(g, 12, 13, "p")
    face(g, 15.0, 10.8, nose_dy=0.6 + phase * 0.6)
    outline(g)
    put(g, 16, 10, "e")
    put(g, 19, 12 + phase, "n")
    return rows(g)


def huff():
    """화가 나면 가시를 바짝 세우고 퓨퓨 콧김을 뿜는다."""
    g = grid(W, H)
    spines(g, 8.8, 8.4, 7.2, 4.4, extra=1)
    face(g, 15.4, 10.6)
    outline(g)
    put(g, 16, 10, "e")
    put(g, 15, 9, "o")
    put(g, 19, 11, "n")
    return rows(g)


def ball(peek=False, spin_mark=0):
    g = grid(W, H)
    spines(g, 10, 8.4, 4.8, 4.4, top_only=False)
    if peek:
        ellipse(g, 12.6, 10.6, 1.8, 1.4, "f")
    outline(g)
    if peek:
        put(g, 13, 10, "e")
        put(g, 14, 11, "n")
    return rows(g)


HW, HH = 16, 16


def held(phase):
    """가시 공 그대로 들려 있다. 아래로 작은 발이 삐죽 나와 꼼지락대고, 한쪽 눈으로 슬쩍 내다본다."""
    g = grid(HW, HH)
    spines(g, 8, 7.4, 4.8, 4.6, top_only=False)
    ellipse(g, 8, 12.2, 2.2, 1.0, "f")
    a = phase
    put(g, 6 + a, 14, "p")
    put(g, 10 - a, 14, "p")
    outline(g)
    if phase == 0:
        put(g, 9, 12, "e")
    put(g, 8, 13, "n") if phase else None
    return rows(g)


FRAMES = {
    "walk0": walk(0), "walk1": walk(1), "walk2": walk(0), "walk3": walk(1),
    "stand": walk(0),
    "blink": walk(0, eye="closed"),
    "sniff0": sniff(0), "sniff1": sniff(1),
    "huff": huff(),
    "ball": ball(),
    "ballPeek": ball(peek=True),
}
HANG = {"hang0": held(0), "hang1": held(1)}
HANG_ANCHOR_ROW = 2


def apple():
    g = grid(7, 8)
    ellipse(g, 3, 4.6, 2.9, 2.7, "r")
    put(g, 1, 5, "q")
    put(g, 2, 6, "q")
    put(g, 4, 3, "f")
    put(g, 3, 1, "m")
    put(g, 4, 1, "v")
    put(g, 5, 0, "v")
    outline(g)
    put(g, 3, 1, "m")
    return rows(g)


def worm(phase):
    g = grid(8, 4)
    if phase == 0:
        for x, y in ((1, 2), (2, 1), (3, 1), (4, 2), (5, 2), (6, 1)):
            put(g, x, y, "u")
    else:
        for x, y in ((1, 1), (2, 2), (3, 2), (4, 1), (5, 1), (6, 2)):
            put(g, x, y, "u")
    outline(g)
    return rows(g)


ITEMS = {"apple": apple(), "worm0": worm(0), "worm1": worm(1)}

# 사과를 꽂고 다닐 자리(등 꼭대기, 그림 칸)와 입 자리.
BACK = [8.0, 3.0]
MOUTH = [19.0, 11.5]

if __name__ == "__main__":
    check(FRAMES, W, H, PALETTE, "hedgehog")
    check(HANG, HW, HH, PALETTE, "hedgehog.hang")
    here = os.path.dirname(os.path.abspath(__file__))
    write_js(os.path.join(here, "..", "renderer", "sprites", "hedgehog.js"), "hedgehog", {
        "W": W, "H": H, "palette": PALETTE, "variants": VARIANTS, "frames": FRAMES, "hang": HANG,
        "hangAnchorRow": HANG_ANCHOR_ROW, "items": ITEMS, "back": BACK, "mouth": MOUTH,
    })
