"""픽셀 다람쥐 그림 생성기. 등에 줄무늬가 있는 다람쥐(줄다람쥐)를 오른쪽을 보는 22×16 그림으로 만든다.
볼주머니에 도토리를 넣으면 볼이 빵빵해진 그림(…Full)을 따로 둔다. 드래그용은 목덜미를 잡혀 정면을 보고 버둥대는 그림이다.

python tools/squirrel_build.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pixkit import check, ellipse, grid, line, outline, paste, poly, put, rows, write_js  # noqa: E402

W, H = 22, 16
# o 윤곽선, b 몸 주황갈색, h 밝은 털, s 짙은 줄무늬, w 크림색(배·얼굴 줄), t 꼬리, u 꼬리 밝은 털,
# e 눈, k 눈 반짝임, n 코, a 도토리, m 도토리 깍정이, c 깍정이 그늘
PALETTE = {
    "o": "#2a1a10",
    "b": "#c97a3c",
    "h": "#e39d5c",
    "s": "#4d2e1b",
    "w": "#f7e8cc",
    "t": "#9c5a2c",
    "u": "#cf8d4f",
    "e": "#17110d",
    "k": "#ffffff",
    "n": "#3b2417",
    "a": "#c07f35",
    "m": "#7a5531",
    "c": "#5c3d22",
}

# 색 변형. 켤 때마다 하나를 무게(weight) 비율로 골라 palette의 글자 색만 바꾼다(renderer/variants.js).
VARIANTS = [
    {"name": "갈색 다람쥐", "weight": 4},
    {"name": "붉은 다람쥐", "weight": 1.5, "palette": {
        "b": "#c4512a", "h": "#e0794a", "t": "#a53f1f", "u": "#d66a3a", "s": "#6b2a14"}},
    {"name": "회색 다람쥐", "weight": 1.5, "palette": {
        "b": "#8d8f96", "h": "#b5b7bd", "t": "#6e7078", "u": "#a3a5ac", "s": "#4a4b52", "w": "#f2f2f2"}},
    {"name": "청설모", "weight": 1.5, "palette": {
        "b": "#4a3f3a", "h": "#6b5d55", "t": "#3a302c", "u": "#5a4c45", "s": "#2a221f", "w": "#ece4d8"}},
]


def head(g, cx, cy, eye="open", cheeks=False):
    ellipse(g, cx, cy, 2.9, 2.5, "b")
    ellipse(g, cx + 2.3, cy + 0.6, 1.6, 1.3, "b")
    ellipse(g, cx - 1.0, cy - 2.6, 0.9, 1.2, "b")
    if cheeks:
        ellipse(g, cx + 0.6, cy + 1.5, 2.6, 1.8, "w")
    else:
        line(g, cx - 1.4, cy + 1.0, cx + 1.2, cy + 1.0, "w")
    # 눈을 지나는 짙은 줄과 그 위 흰 줄
    line(g, cx - 2.4, cy - 0.3, cx - 0.2, cy - 0.3, "s")
    line(g, cx - 1.8, cy - 1.3, cx + 1.0, cy - 1.3, "w")
    if eye == "open":
        put(g, cx + 0.7, cy - 0.3, "e")
    else:
        put(g, cx + 0.7, cy - 0.3, "s")
    put(g, cx + 3.7, cy + 0.2, "n")


def add_head(g, cx, cy, eye="open", cheeks=False):
    """머리는 따로 윤곽선을 둘러 몸 위에 붙인다. 그래야 머리와 몸이 구분된다."""
    hg = grid(len(g[0]), len(g))
    head(hg, cx, cy, eye, cheeks)
    outline(hg)
    paste(g, rows(hg), 0, 0)


def tail_up(g, sway=0):
    s = sway
    poly(g, [(7, 11), (4, 10), (2, 7), (1 + s, 4), (2 + s, 1), (5 + s, 0), (7 + s, 1), (6 + s, 3), (4 + s, 4), (5, 7), (8, 9)], "t")
    line(g, 3, 7, 3 + s, 3, "u")
    line(g, 3 + s, 2, 5 + s, 1, "u")


def tail_back(g, phase):
    """달릴 때 뒤로 흩날리는 꼬리."""
    if phase % 2 == 0:
        poly(g, [(6, 9), (3, 7), (0, 6), (0, 4), (2, 4), (5, 6), (7, 8)], "t")
        line(g, 1, 5, 4, 6, "u")
    else:
        poly(g, [(6, 10), (3, 9), (0, 9), (0, 7), (3, 7), (6, 8)], "t")
        line(g, 1, 8, 4, 8, "u")


def body_low(g, cy=10.5):
    ellipse(g, 10.8, cy, 5.0, 2.7, "b")
    ellipse(g, 7.6, cy + 0.6, 2.6, 2.4, "b")
    ellipse(g, 11.4, cy + 2.0, 3.8, 0.9, "w", only="b")
    for dy, c in ((-1.6, "s"), (-0.6, "w"), (0.4, "s")):
        line(g, 6, cy + dy, 13.5, cy + dy - 0.6, c)


def stripes_only_on_body(g, before):
    """줄무늬가 몸 밖(빈칸)에 그려졌으면 지운다."""
    for y in range(len(g)):
        for x in range(len(g[0])):
            if before[y][x] == "." and g[y][x] in "sw":
                g[y][x] = "."


def stand(eye="open", cheeks=False, sway=0):
    g = grid(W, H)
    tail_up(g, sway)
    ellipse(g, 10.8, 10.5, 5.0, 2.7, "b")
    ellipse(g, 7.6, 11.1, 2.6, 2.4, "b")
    snap = [r[:] for r in g]
    ellipse(g, 11.4, 12.5, 3.8, 0.9, "w", only="b")
    for dy, c in ((-1.6, "s"), (-0.6, "w"), (0.4, "s")):
        line(g, 6, 10.5 + dy, 13.5, 10.5 + dy - 0.6, c)
    stripes_only_on_body(g, snap)
    # 다리
    for x, y in ((14, 13), (14, 14), (15, 14), (7, 13), (8, 14), (9, 14), (10, 14)):
        put(g, x, y, "b")
    outline(g)
    add_head(g, 16.0, 7.6, eye, cheeks)
    return rows(g)


def run(phase, cheeks=False):
    g = grid(W, H)
    tail_back(g, phase)
    lift = (0, -1, -1, 0)[phase]
    cy = 10 + lift
    ellipse(g, 11.0, cy, 5.8, 2.3, "b")
    snap = [r[:] for r in g]
    ellipse(g, 11.4, cy + 1.6, 4.0, 0.8, "w", only="b")
    for dy, c in ((-1.4, "s"), (-0.5, "w"), (0.4, "s")):
        line(g, 6, cy + dy, 14, cy + dy, c)
    stripes_only_on_body(g, snap)
    leg = lambda x0, y0, x1, y1: (line(g, x0, y0, x1, y1, "b"), line(g, x0 + 1, y0, x1 + 1, y1, "b"))
    if phase == 0:  # 앞발 뻗고 뒷발 뒤로
        leg(15, cy + 2, 18, cy + 4)
        leg(7, cy + 2, 4, cy + 4)
    elif phase == 1:  # 모음
        leg(14, cy + 2, 12, cy + 4)
        leg(8, cy + 2, 11, cy + 4)
    elif phase == 2:
        leg(14, cy + 2, 13, cy + 4)
        leg(8, cy + 2, 10, cy + 4)
    else:
        leg(15, cy + 2, 17, cy + 4)
        leg(7, cy + 2, 6, cy + 4)
    outline(g)
    add_head(g, 16.4, cy - 2.4, "open", cheeks)
    return rows(g)


def upright(eye="open", cheeks=False, acorn=None, sway=0):
    """뒷발로 서서 두리번거리거나(acorn=None) 앞발로 도토리를 들고 갉는다(acorn=0·1)."""
    g = grid(W, H)
    s = sway
    poly(g, [(9, 14), (6, 13), (4, 10), (3 + s, 6), (4 + s, 3), (6 + s, 2), (8 + s, 3), (7 + s, 5), (6, 7), (7, 10), (10, 12)], "t")
    line(g, 5, 10, 5 + s, 5, "u")
    ellipse(g, 11.2, 10.2, 3.0, 3.8, "b")
    ellipse(g, 10.2, 12.6, 3.0, 2.2, "b")
    snap = [r[:] for r in g]
    ellipse(g, 12.4, 10.4, 1.4, 3.0, "w", only="b")
    line(g, 9, 7, 9, 13, "s")
    stripes_only_on_body(g, snap)
    for x in range(10, 14):
        put(g, x, 14, "b")
    if acorn is None:
        put(g, 13, 8, "b")
        put(g, 14, 8, "b")
    outline(g)
    add_head(g, 12.6, 4.6, eye, cheeks)
    if acorn is not None:
        ag = grid(W, H)
        ay = 6 + acorn
        put(ag, 15, ay, "m")
        put(ag, 16, ay, "m")
        put(ag, 15, ay + 1, "a")
        put(ag, 16, ay + 1, "a")
        put(ag, 15, ay + 2, "a")
        put(ag, 14, ay + 2, "b")
        put(ag, 14, ay + 1, "b")
        outline(ag)
        paste(g, rows(ag), 0, 0)
        if acorn == 1:
            put(g, 16, 5 + 0, "o")
    return rows(g)


def dig(phase):
    g = grid(W, H)
    tail_up(g, 1)
    ellipse(g, 10.6, 10.0, 5.0, 2.6, "b")
    ellipse(g, 7.6, 11.0, 2.6, 2.4, "b")
    snap = [r[:] for r in g]
    for dy, c in ((-1.6, "s"), (-0.6, "w"), (0.4, "s")):
        line(g, 6, 10.0 + dy, 13.5, 10.0 + dy, c)
    stripes_only_on_body(g, snap)
    for x, y in ((7, 13), (8, 14), (9, 14), (10, 14)):
        put(g, x, y, "b")
    if phase == 0:
        line(g, 14, 12, 16, 14, "b")
    else:
        line(g, 14, 12, 14, 14, "b")
        put(g, 15, 14, "b")
    outline(g)
    add_head(g, 16.4, 10.6)
    return rows(g)


def sleep(phase):
    g = grid(W, H)
    ellipse(g, 10.6, 11.2, 5.4, 3.4 + 0.2 * phase, "b")
    snap = [r[:] for r in g]
    for dy, c in ((-2.4, "s"), (-1.4, "w"), (-0.4, "s")):
        line(g, 6, 11.2 + dy, 13, 11.2 + dy, c)
    stripes_only_on_body(g, snap)
    outline(g)
    add_head(g, 14.8, 11.2, eye="closed")
    # 꼬리를 이불처럼 몸 앞으로 감는다(따로 윤곽선).
    tg = grid(W, H)
    poly(tg, [(5, 14), (9, 15), (15, 15), (19, 14), (19, 12), (16, 13), (10, 13), (6, 12)], "t")
    line(tg, 8, 14, 17, 14, "u")
    outline(tg)
    paste(g, rows(tg), 0, 0)
    return rows(g)


HW, HH = 16, 24


def held(phase):
    """목덜미를 잡혀 정면을 보며 네 발을 버둥댄다. 볼은 빵빵, 꼬리는 아래로 늘어져 흔들린다."""
    g = grid(HW, HH)
    a = 1 if phase else 0
    sway = (-1, 1)[phase]
    poly(g, [(7, 15), (9, 15), (10 + sway, 19), (10 + sway, 22), (8 + sway, 23), (6 + sway, 22), (6 + sway, 19)], "t")
    line(g, 8 + sway, 17, 8 + sway, 22, "u")
    ellipse(g, 8, 11.5, 3.6, 4.4, "b")
    ellipse(g, 8, 12.2, 2.0, 3.2, "w", only="b")
    # 팔다리를 벌려 허우적댄다
    line(g, 5, 9, 2, 10 - a, "b")
    line(g, 11, 9, 14, 10 - (1 - a), "b")
    line(g, 6, 15, 4, 17 + a, "b")
    line(g, 10, 15, 12, 17 + (1 - a), "b")
    ellipse(g, 8, 4.4, 3.4, 3.0, "b")
    ellipse(g, 5.0, 1.6, 1.0, 1.2, "b")
    ellipse(g, 11.0, 1.6, 1.0, 1.2, "b")
    ellipse(g, 8, 6.2, 3.0, 1.4, "w")
    line(g, 6, 3, 10, 3, "w")
    put(g, 8, 2, "s")
    put(g, 8, 3, "s")
    outline(g)
    put(g, 6, 4, "e")
    put(g, 10, 4, "e")
    put(g, 8, 6, "n")
    put(g, 7, 7, "o")
    put(g, 9, 7, "o")
    return rows(g)


FRAMES = {
    "stand": stand(),
    "standFlick": stand(sway=2),
    "blink": stand(eye="closed"),
    "run0": run(0), "run1": run(1), "run2": run(2), "run3": run(3),
    "up": upright(),
    "upFlick": upright(sway=2),
    "upBlink": upright(eye="closed"),
    "eat0": upright(acorn=0, cheeks=False),
    "eat1": upright(acorn=1, cheeks=False),
    "dig0": dig(0), "dig1": dig(1),
    "sleep0": sleep(0), "sleep1": sleep(1),
    "standFull": stand(cheeks=True),
    "standFullFlick": stand(cheeks=True, sway=2),
    "runFull0": run(0, True), "runFull1": run(1, True), "runFull2": run(2, True), "runFull3": run(3, True),
    "upFull": upright(cheeks=True),
}
HANG = {"hang0": held(0), "hang1": held(1)}
HANG_ANCHOR_ROW = 1

ITEMS = {
    "acorn": [
        "..o..",
        ".omo.",
        "ommco",
        "occco",
        "oaawo",
        "oaaao",
        ".oao.",
        "..o..",
    ],
}
ITEMS["acorn"] = [r.replace("w", "h") for r in ITEMS["acorn"]]
PALETTE_ITEMS_OK = True

# 프레임별 입 위치(그림 칸, 오른쪽을 볼 때). 도토리를 물고 다닐 때 쓴다.
MOUTH = {"stand": [19.5, 8.5], "run": [20.0, 8.5], "up": [16.0, 6.0], "dig": [19.5, 11.5]}

if __name__ == "__main__":
    check(FRAMES, W, H, PALETTE, "squirrel")
    check(HANG, HW, HH, PALETTE, "squirrel.hang")
    check(ITEMS, 5, 8, PALETTE, "squirrel.items")
    here = os.path.dirname(os.path.abspath(__file__))
    out = os.path.join(here, "..", "renderer", "sprites", "squirrel.js")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    write_js(out, "squirrel", {
        "W": W, "H": H, "palette": PALETTE, "variants": VARIANTS, "frames": FRAMES, "hang": HANG,
        "hangAnchorRow": HANG_ANCHOR_ROW, "items": ITEMS, "mouth": MOUTH,
    })
