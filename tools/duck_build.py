"""픽셀 오리 가족 그림 생성기. 오른쪽을 보는 20×18 흰 엄마 오리, 새끼 오리(소품 칸에 둠), 물웅덩이를 만든다.
새끼 오리는 엄마를 줄지어 따라다니는 소품이라 ITEMS에 프레임별로 넣는다.

python tools/duck_build.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pixkit import check, ellipse, grid, line, outline, paste, poly, put, rows, write_js  # noqa: E402

W, H = 20, 18
# o 윤곽선, w 흰 깃털, c 깃털 그늘, y 부리·발(주황), z 짙은 주황, e 눈, k 눈 반짝임,
# l 새끼 노랑, j 새끼 그늘, b 물, a 밝은 물, q 물 테두리
PALETTE = {
    "o": "#2b2a33",
    "w": "#fbfbf6",
    "c": "#d6d9e0",
    "y": "#f5a524",
    "z": "#d27a16",
    "e": "#1a1a20",
    "k": "#ffffff",
    "l": "#ffd84a",
    "j": "#e3b02a",
    "b": "#7ec8f0",
    "a": "#c2e8fb",
    "q": "#4f9fd2",
}

# 색 변형. 켤 때마다 하나를 무게(weight) 비율로 골라 palette의 글자 색만 바꾼다(renderer/variants.js).
VARIANTS = [
    {"name": "흰 오리", "weight": 3},
    {"name": "청둥오리 암컷", "weight": 2, "palette": {
        "w": "#b08a5f", "c": "#8a6a46", "y": "#e08a2a", "l": "#d9b44a", "j": "#8a6a3a"}},
    {"name": "회색 오리", "weight": 1.5, "palette": {"w": "#a3a8b0", "c": "#7e848c"}},
]


def head_layer(cx, cy, eye="open", beak="closed", facing=1):
    g = grid(W, H)
    ellipse(g, cx, cy, 2.6, 2.3, "w")
    outline(g)
    bx = cx + 2.4 * facing
    if beak == "open":
        line(g, bx, cy - 0.4, bx + 2 * facing, cy - 0.8, "y")
        line(g, bx, cy + 1.0, bx + 2 * facing, cy + 1.6, "z")
    else:
        line(g, bx, cy, bx + 2 * facing, cy + 0.4, "y")
        line(g, bx, cy + 1, bx + 1.6 * facing, cy + 1.2, "z")
    if eye == "open":
        put(g, cx + 0.6 * facing, cy - 0.6, "e")
    else:
        put(g, cx + 0.6 * facing, cy - 0.4, "c")
    return rows(g)


def body(g, cy=12.0, tail_up=0):
    poly(g, [(1.5, cy - 3 - tail_up), (4.5, cy - 2.5), (4, cy + 1)], "w")
    ellipse(g, 9.0, cy, 6.6, 3.6, "w")
    ellipse(g, 14.0, cy - 0.6, 3.0, 3.0, "w")
    # 날개 접힌 선과 그늘
    ellipse(g, 8.4, cy - 0.2, 4.6, 2.0, "c", only="w")
    ellipse(g, 8.8, cy - 0.8, 4.2, 1.4, "w", only="c")


def stand(leg=0, eye="open", beak="closed"):
    g = grid(W, H)
    body(g)
    ellipse(g, 15.0, 7.4, 1.8, 3.0, "w")
    a, b = {0: (9, 12), 1: (8, 12), 2: (9, 13)}[leg]
    for lx in (a, b):
        put(g, lx, 15, "y")
        put(g, lx, 16, "y")
        line(g, lx - 1, 17, lx + 1, 17, "y")
    outline(g)
    paste(g, head_layer(15.6, 4.2, eye, beak), 0, 0)
    return rows(g)


def float_(eye="open", beak="closed", ripple=0):
    g = grid(W, H)
    body(g, cy=13.0)
    ellipse(g, 15.0, 8.6, 1.8, 3.0, "w")
    for y in range(15, H):
        for x in range(W):
            g[y][x] = "."
    outline(g)
    paste(g, head_layer(15.6, 5.4, eye, beak), 0, 0)
    # 물결
    r = ripple
    line(g, 1 + r, 16, 6 + r, 16, "a")
    line(g, 11 - r, 16, 18 - r, 16, "a")
    line(g, 3 - r, 17, 15 - r, 17, "b")
    return rows(g)


def dabble(phase):
    """머리를 물속에 박고 엉덩이와 꽁지만 하늘로 치켜든다."""
    g = grid(W, H)
    poly(g, [(5, 4 + phase), (7, 3 + phase), (8, 6), (6, 8)], "w")
    ellipse(g, 10.0, 11.0, 4.2, 4.0, "w")
    ellipse(g, 9.4, 10.6, 3.0, 2.4, "c", only="w")
    for y in range(15, H):
        for x in range(W):
            g[y][x] = "."
    put(g, 7, 2 + phase, "y")
    put(g, 6, 2 + phase, "y")
    outline(g)
    line(g, 3, 16, 17, 16, "a")
    line(g, 5 + phase, 17, 14 + phase, 17, "b")
    return rows(g)


def flap(phase):
    """날개를 활짝 펴고 퍼덕여 물기를 턴다."""
    g = grid(W, H)
    body(g)
    ellipse(g, 15.0, 7.4, 1.8, 3.0, "w")
    for lx in (9, 12):
        put(g, lx, 15, "y")
        put(g, lx, 16, "y")
        line(g, lx - 1, 17, lx + 1, 17, "y")
    outline(g)
    wg = grid(W, H)
    if phase == 0:
        poly(wg, [(6, 10), (12, 10), (9, 4), (4, 1), (5, 6)], "w")
        line(wg, 5, 3, 8, 6, "c")
    else:
        poly(wg, [(6, 10), (12, 10), (8, 6), (1, 5), (3, 8)], "w")
        line(wg, 3, 7, 8, 8, "c")
    outline(wg)
    paste(g, rows(wg), 0, 0)
    paste(g, head_layer(15.6, 4.2, "open", "open"), 0, 0)
    return rows(g)


def rest(eye="open"):
    """주저앉아 쉰다. 다리는 깃털 속으로 숨는다."""
    g = grid(W, H)
    body(g, cy=13.4)
    ellipse(g, 14.6, 10.0, 1.8, 2.4, "w")
    outline(g)
    paste(g, head_layer(15.2, 7.4, eye), 0, 0)
    return rows(g)


def preen():
    g = grid(W, H)
    body(g)
    ellipse(g, 13.4, 8.0, 2.0, 2.6, "w")
    for lx in (9, 12):
        put(g, lx, 15, "y")
        put(g, lx, 16, "y")
        line(g, lx - 1, 17, lx + 1, 17, "y")
    outline(g)
    paste(g, head_layer(11.2, 6.6, "open", facing=-1), 0, 0)
    return rows(g)


HW, HH = 18, 22


def held(phase):
    """몸통을 잡혀 들린다. 날개를 살짝 벌리고 주황 발이 허공에서 번갈아 헤엄친다."""
    g = grid(HW, HH)
    poly(g, [(1, 7), (4, 8), (4, 11)], "w")
    ellipse(g, 9, 11, 6.0, 4.0, "w")
    ellipse(g, 13.2, 7.0, 1.8, 3.0, "w")
    a = phase
    for lx, up in ((7, a), (11, 1 - a)):
        put(g, lx, 15, "y")
        put(g, lx, 16, "y")
        if not up:
            put(g, lx, 17, "y")
            line(g, lx - 1, 18, lx + 1, 18, "y")
        else:
            line(g, lx - 1, 17, lx + 1, 17, "y")
    outline(g)
    wg = grid(HW, HH)
    if phase == 0:
        poly(wg, [(5, 10), (11, 10), (7, 6), (2, 4)], "w")
    else:
        poly(wg, [(5, 10), (11, 10), (6, 12), (2, 13)], "w")
    outline(wg)
    paste(g, rows(wg), 0, 0)
    hg = head_layer(13.8, 3.4, "open", "open")
    paste(g, [r[:HW] for r in hg[:HH]], 0, 0)
    return rows(g)


FRAMES = {
    "stand": stand(0),
    "blink": stand(0, eye="closed"),
    "walk0": stand(1),
    "walk1": stand(2),
    "quack": stand(0, beak="open"),
    "float0": float_(ripple=0),
    "float1": float_(ripple=1),
    "floatQuack": float_(beak="open"),
    "dabble0": dabble(0),
    "dabble1": dabble(1),
    "flap0": flap(0),
    "flap1": flap(1),
    "rest": rest(),
    "sleep": rest(eye="closed"),
    "preen": preen(),
}
HANG = {"hang0": held(0), "hang1": held(1)}
HANG_ANCHOR_ROW = 9


def duckling(kind):
    """새끼 오리 9×8. kind: walk0, walk1, float, sit."""
    g = grid(9, 8)
    cy = 4.6 if kind != "sit" else 5.2
    ellipse(g, 3.6, cy, 3.0, 1.8, "l")
    put(g, 0.6, cy - 1, "l")
    ellipse(g, 5.8, cy - 2.4, 1.7, 1.6, "l")
    put(g, 3, cy + 1, "j")
    put(g, 4, cy + 1, "j")
    if kind == "walk0":
        put(g, 3, 7, "y")
        put(g, 5, 7, "y")
    elif kind == "walk1":
        put(g, 2, 7, "y")
        put(g, 4, 7, "y")
    elif kind == "float":
        for y in range(6, 8):
            for x in range(9):
                g[y][x] = "."
    outline(g)
    put(g, 6, cy - 2.6, "e")
    put(g, 8, cy - 2.0, "y")
    if kind == "float":
        line(g, 0, 7, 8, 7, "a")
    return rows(g)


def puddle():
    g = grid(34, 11)
    ellipse(g, 16.5, 5.0, 16.4, 4.8, "b")
    ellipse(g, 12, 3.6, 7, 1.4, "a", only="b")
    ellipse(g, 24, 6.6, 4, 0.9, "a", only="b")
    outline(g)
    return [r.replace("o", "q") for r in rows(g)]


ITEMS = {
    "dk_walk0": duckling("walk0"),
    "dk_walk1": duckling("walk1"),
    "dk_float": duckling("float"),
    "dk_sit": duckling("sit"),
    "puddle": puddle(),
}

# 엄마 발밑(그림 칸). 새끼들이 따라갈 자취를 여기서 남긴다.
FEET = [10.0, 17.0]

if __name__ == "__main__":
    check(FRAMES, W, H, PALETTE, "duck")
    check(HANG, HW, HH, PALETTE, "duck.hang")
    here = os.path.dirname(os.path.abspath(__file__))
    write_js(os.path.join(here, "..", "renderer", "sprites", "duck.js"), "duck", {
        "W": W, "H": H, "palette": PALETTE, "variants": VARIANTS, "frames": FRAMES, "hang": HANG,
        "hangAnchorRow": HANG_ANCHOR_ROW, "items": ITEMS, "feet": FEET,
    })
