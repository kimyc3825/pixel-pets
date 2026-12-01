"""픽셀 개구리 그림 생성기. 오른쪽을 보는 20×14 청개구리와 손에 잡혀 뒷다리가 쭉 늘어진 그림, 날파리를 만든다.

python tools/frog_build.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pixkit import check, ellipse, grid, line, outline, paste, poly, put, rows, write_js  # noqa: E402

W, H = 20, 14
# o 윤곽선, g 초록, h 밝은 초록, d 짙은 초록(무늬), b 배(연노랑), e 눈동자, k 눈 반짝임, t 혀·입속, w 파리 날개
PALETTE = {
    "o": "#1e2a16",
    "g": "#62b53a",
    "h": "#9ad85a",
    "d": "#3d8529",
    "b": "#f1eeb0",
    "e": "#141a10",
    "k": "#ffffff",
    "t": "#f2668b",
    "w": "#dfeaf3",
}

# 색 변형. 켤 때마다 하나를 무게(weight) 비율로 골라 palette의 글자 색만 바꾼다(renderer/variants.js).
VARIANTS = [
    {"name": "청개구리", "weight": 4},
    {"name": "갈색 개구리", "weight": 2, "palette": {"g": "#a8794a", "h": "#c99c66", "d": "#7a5230", "b": "#f3e2c0"}},
    {"name": "파란 독개구리", "weight": 1, "palette": {"g": "#2f7fd8", "h": "#5aa8f0", "d": "#1d4f9a", "b": "#a8d4ff"}},
    {"name": "노란 독개구리", "weight": 1, "palette": {"g": "#f2c230", "h": "#ffe066", "d": "#c9921a", "b": "#fff3b0"}},
    {"name": "토마토개구리", "weight": 1, "palette": {"g": "#d8452f", "h": "#f07a55", "d": "#9e2a1c", "b": "#f6c1a8"}},
]


def eye_layer(cx, cy, state="open"):
    g = grid(W, H)
    ellipse(g, cx, cy, 1.8, 1.7, "g")
    put(g, cx, cy - 1, "h")
    outline(g)
    if state == "open":
        put(g, cx + 0.4, cy, "e")
        put(g, cx - 0.4, cy - 0.6, "k")
    else:
        put(g, cx - 0.6, cy + 0.3, "o")
        put(g, cx + 0.4, cy + 0.3, "o")
    return rows(g)


def sit(eye="open", sac=0, mouth="closed", low=0):
    g = grid(W, H)
    y = low
    poly(g, [(3, 13), (4, 9 + y), (8, 6 + y), (13, 5 + y), (17, 6 + y), (19.5, 9 + y), (18.5, 12), (14, 13)], "g")
    ellipse(g, 13.5, 11.6, 4.2, 1.6, "b", only="g")
    for x, yy in ((7, 8), (10, 7), (9, 10), (12, 8)):
        put(g, x, yy + y, "d")
    line(g, 8, 7 + y, 14, 6 + y, "h")
    # 접힌 뒷다리와 발
    ellipse(g, 6.6, 11.0, 3.2, 2.2, "g")
    put(g, 6, 10, "d")
    line(g, 2, 13, 8, 13, "g")
    line(g, 15, 11, 15, 13, "g")
    put(g, 16, 13, "g")
    if sac:
        ellipse(g, 17.4, 11.0 + y * 0.3, 2.4, 1.9, "b")
    outline(g)
    paste(g, eye_layer(14.6, 4.6 + y, eye), 0, 0)
    # 입: 길게 째진 선
    line(g, 15, 9 + y, 19, 9 + y, "o")
    if mouth == "open":
        put(g, 19, 9 + y, "t")
        put(g, 18, 9 + y, "t")
    return rows(g)


def jump(phase):
    """phase 0: 뛰어오름(뒷다리 쭉), 1: 착지 직전(앞발 내밂)."""
    g = grid(W, H)
    poly(g, [(7, 8), (11, 5), (17, 5), (19.5, 7.5), (16, 10), (9, 10)], "g")
    ellipse(g, 14, 9.2, 3.4, 1.0, "b", only="g")
    for x, y in ((10, 7), (13, 6)):
        put(g, x, y, "d")
    if phase == 0:
        for dy in (0, 1):
            line(g, 8, 8 + dy, 3, 10 + dy, "g")
            line(g, 3, 10 + dy, 0, 12 + dy, "g")
        line(g, 17, 9, 19, 12, "g")
    else:
        for dy in (0, 1):
            line(g, 8, 8 + dy, 5, 11 + dy, "g")
        line(g, 4, 12, 7, 12, "g")
        line(g, 17, 9, 19, 13, "g")
        line(g, 16, 9, 18, 13, "g")
    outline(g)
    paste(g, eye_layer(15.0, 4.0), 0, 0)
    line(g, 16, 7, 19, 7, "o")
    return rows(g)


HW, HH = 16, 24


def held(phase):
    """겨드랑이를 잡혀 정면을 본다. 긴 뒷다리가 축 늘어져 번갈아 찬다."""
    g = grid(HW, HH)
    ellipse(g, 8, 10.5, 4.0, 4.6, "g")
    ellipse(g, 8, 11.0, 2.6, 3.6, "b", only="g")
    a = phase
    for dx in (0, 1):
        # 왼다리는 쭉, 오른다리는 번갈아 굽혀 찬다
        line(g, 6 + dx, 14, 5 + dx - a, 21, "g")
        if a == 0:
            line(g, 9 + dx, 14, 10 + dx, 21, "g")
        else:
            line(g, 9 + dx, 14, 12 + dx, 17, "g")
            line(g, 12 + dx, 17, 10 + dx, 20, "g")
    line(g, 3 - a, 22, 6 - a, 22, "g")
    if a == 0:
        line(g, 10, 22, 13, 22, "g")
    else:
        line(g, 9, 21, 12, 21, "g")
    for dx in (0, 1):
        line(g, 5 - dx, 8, 2 - dx, 5, "g")
        line(g, 11 + dx, 8, 14 + dx, 5, "g")
    ellipse(g, 8, 4.4, 5.0, 2.6, "g")
    outline(g)
    for ex in (4.6, 11.4):
        eg = grid(HW, HH)
        ellipse(eg, ex, 2.0, 1.7, 1.6, "g")
        outline(eg)
        paste(g, rows(eg), 0, 0)
        put(g, ex, 2, "e")
        put(g, ex - 0.6, 1.4, "k")
    line(g, 5, 5, 11, 5, "o")
    return rows(g)


FRAMES = {
    "sit": sit(),
    "blink": sit(eye="closed"),
    "croak0": sit(sac=0),
    "croak1": sit(sac=1),
    "crouch": sit(low=1),
    "tongue": sit(low=1, mouth="open"),
    "jump0": jump(0),
    "jump1": jump(1),
    "sleep": sit(eye="closed", low=1),
}
HANG = {"hang0": held(0), "hang1": held(1)}
HANG_ANCHOR_ROW = 6

ITEMS = {
    "fly0": ["ww.ww", ".wow.", ".ooo.", "..o.."],
    "fly1": [".....", ".ooo.", "wooow", "..o.."],
}

# 입 끝(그림 칸, 오른쪽을 볼 때). 혀가 여기서 나간다.
MOUTH = {"sit": [19.0, 9.0], "crouch": [19.0, 10.0]}

if __name__ == "__main__":
    check(FRAMES, W, H, PALETTE, "frog")
    check(HANG, HW, HH, PALETTE, "frog.hang")
    check(ITEMS, 5, 4, PALETTE, "frog.items")
    here = os.path.dirname(os.path.abspath(__file__))
    write_js(os.path.join(here, "..", "renderer", "sprites", "frog.js"), "frog", {
        "W": W, "H": H, "palette": PALETTE, "variants": VARIANTS, "frames": FRAMES, "hang": HANG,
        "hangAnchorRow": HANG_ANCHOR_ROW, "items": ITEMS, "mouth": MOUTH,
    })
