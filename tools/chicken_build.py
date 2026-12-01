"""픽셀 닭(갈색 암탉) 그림 생성기. 오른쪽을 보는 20×18 암탉, 손에 들려 퍼덕이는 그림, 달걀·모이·병아리·깃털을 만든다.
병아리는 엄마를 따라다니는 소품이라 ITEMS에 프레임별로 넣는다.

python tools/chicken_build.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pixkit import check, ellipse, grid, line, outline, paste, poly, put, rows, write_js  # noqa: E402

W, H = 20, 18
# o 윤곽선, b 갈색 깃털, h 밝은 갈색, d 짙은 갈색(날개·꽁지), c 크림(목털), r 볏·턱볏(빨강), y 부리·다리(노랑),
# e 눈, k 반짝임, w 달걀 흰색, s 달걀 그늘, l 병아리 노랑, j 병아리 그늘, g 모이(옥수수), m 흙먼지
PALETTE = {
    "o": "#2a1c14",
    "b": "#c4703a",
    "h": "#e39b5c",
    "d": "#8a4823",
    "c": "#f1d7a4",
    "r": "#e0383e",
    "y": "#f2b632",
    "e": "#1a1210",
    "k": "#ffffff",
    "w": "#fbf6ea",
    "s": "#e3d6bd",
    "l": "#ffdc4f",
    "j": "#e6b52d",
    "g": "#f5c542",
    "m": "#a8865e",
}

# 색 변형. 켤 때마다 하나를 무게(weight) 비율로 골라 palette의 글자 색만 바꾼다(renderer/variants.js).
VARIANTS = [
    {"name": "갈색 닭", "weight": 3},
    {"name": "흰 닭", "weight": 2, "palette": {"b": "#f4efe6", "h": "#ffffff", "d": "#d6cfc2", "c": "#fbf6ea"}},
    {"name": "황금 닭", "weight": 1.5, "palette": {"b": "#e0a450", "h": "#f2c27a", "d": "#b07a30", "c": "#f6dcae"}},
    {"name": "오골계", "weight": 1, "palette": {
        "b": "#2f2c33", "h": "#4a4652", "d": "#1d1b20", "c": "#3a3640", "r": "#7a2f45"}},
]


def head_layer(cx, cy, eye="open", beak="closed", facing=1, w=W, h=H):
    g = grid(w, h)
    # 볏: 머리 위 톱니 세 개
    for i, dx in enumerate((-1.2, 0, 1.2)):
        put(g, cx + dx * facing, cy - 2.6 - (i % 2) * 0.0, "r")
        put(g, cx + dx * facing, cy - 3.4 + (0 if i == 1 else 0.6), "r")
    ellipse(g, cx, cy, 2.3, 2.1, "b")
    ellipse(g, cx - 0.3 * facing, cy + 0.6, 1.8, 1.2, "c", only="b")
    bx = cx + 2.3 * facing
    if beak == "open":
        put(g, bx, cy - 0.6, "y")
        put(g, bx + 1 * facing, cy - 0.9, "y")
        put(g, bx, cy + 0.8, "y")
    else:
        put(g, bx, cy, "y")
        put(g, bx + 1 * facing, cy + 0.3, "y")
    # 턱볏
    put(g, cx + 1.4 * facing, cy + 2.2, "r")
    put(g, cx + 1.4 * facing, cy + 3.0, "r")
    outline(g)
    if eye == "open":
        put(g, cx + 0.6 * facing, cy - 0.5, "e")
    else:
        put(g, cx + 0.6 * facing, cy - 0.3, "d")
    return rows(g)


def body(g, cy=11.0, tail=0):
    poly(g, [(1, 4 + tail), (3, 3 + tail), (6, 7), (6, cy + 2), (2, cy)], "d")
    poly(g, [(3, 5 + tail), (5, 4 + tail), (7, 8), (4, cy - 1)], "b")
    ellipse(g, 9.5, cy, 6.0, 3.8, "b")
    ellipse(g, 14.0, cy - 0.8, 3.0, 3.2, "b")
    ellipse(g, 9.0, cy - 0.2, 4.2, 2.2, "d", only="b")
    line(g, 6, cy + 0.6, 12, cy + 0.6, "h")
    ellipse(g, 14.6, cy - 3.6, 1.9, 2.4, "c")


def legs(g, phase, y0=15):
    # phase 0: 나란히, 1: 오른발 앞, 2: 왼발 앞, 3: 왼발을 뒤로 차서 땅을 긁음
    spots = {0: ((9, 0), (12, 0)), 1: ((9, 0), (13, 1)), 2: ((8, -1), (12, 0)), 3: ((12, 0), (7, -2))}[phase]
    for lx, slant in spots:
        put(g, lx, y0, "y")
        put(g, lx + slant, y0 + 1, "y")
        fx = lx + slant
        if phase == 3 and slant == -2:
            line(g, fx - 2, y0 + 1, fx, y0 + 1, "y")
        else:
            line(g, fx - 1, y0 + 2, fx + 1, y0 + 2, "y")


def stand(leg=0, eye="open", beak="closed", head_dx=0, head_dy=0):
    g = grid(W, H)
    body(g)
    legs(g, leg)
    outline(g)
    paste(g, head_layer(15.4 + head_dx, 4.6 + head_dy, eye, beak), 0, 0)
    return rows(g)


def peck(phase):
    g = grid(W, H)
    body(g, cy=11.4, tail=-1)
    legs(g, 0)
    if phase == 0:
        line(g, 14, 9, 16, 12, "c")
        line(g, 15, 9, 17, 12, "c")
    outline(g)
    if phase == 0:
        paste(g, head_layer(16.6, 13.4, "open"), 0, 0)
    else:
        paste(g, head_layer(16.2, 8.2, "open"), 0, 0)
    return rows(g)


def scratch(phase):
    """발로 땅을 뒤로 긁는다. phase 1이 발을 뒤로 찬 순간."""
    g = grid(W, H)
    body(g, cy=10.8)
    legs(g, 3 if phase else 0)
    outline(g)
    paste(g, head_layer(15.8, 6.0), 0, 0)
    return rows(g)


def flap(phase):
    """날개를 펄럭이며 뛴다(놀랐을 때)."""
    g = grid(W, H)
    body(g, cy=10.6, tail=-1)
    legs(g, 1 if phase else 2)
    outline(g)
    wg = grid(W, H)
    if phase == 0:
        poly(wg, [(6, 10), (12, 10), (10, 5), (5, 2), (5, 7)], "d")
        line(wg, 6, 4, 9, 7, "h")
    else:
        poly(wg, [(6, 10), (12, 10), (8, 13), (3, 14), (4, 11)], "d")
        line(wg, 5, 12, 9, 11, "h")
    outline(wg)
    paste(g, rows(wg), 0, 0)
    paste(g, head_layer(16.0, 4.4, "open", "open"), 0, 0)
    return rows(g)


def brood(eye="open", fluff=0):
    """깃털을 부풀려 둥지(달걀) 위에 폭 앉는다. 다리는 안 보인다."""
    g = grid(W, H)
    body(g, cy=12.6)
    ellipse(g, 9.5, 13.4, 6.6 + fluff * 0.4, 3.8 + fluff * 0.3, "b")
    ellipse(g, 9.0, 12.8, 4.4, 2.0, "d", only="b")
    for y in range(17, H):
        for x in range(W):
            g[y][x] = "."
    outline(g)
    paste(g, head_layer(15.0, 7.6, eye), 0, 0)
    return rows(g)


def dust(phase):
    """흙목욕: 옆으로 누워 날개를 펼치고 흙을 끼얹는다."""
    g = grid(W, H)
    ellipse(g, 9.5, 13.6, 6.6, 3.0, "b")
    poly(g, [(2, 12), (4, 10), (6, 13), (3, 15)], "d")
    if phase:
        poly(g, [(7, 12), (13, 12), (11, 8), (6, 7)], "d")
    else:
        poly(g, [(7, 13), (13, 13), (10, 10), (5, 11)], "d")
    for y in range(17, H):
        for x in range(W):
            g[y][x] = "."
    outline(g)
    paste(g, head_layer(15.6, 12.0, "closed" if phase else "open"), 0, 0)
    return rows(g)


HW, HH = 18, 22


def held(phase):
    """몸통을 잡혀 들린다. 날개를 퍼덕이고 노란 발이 허공에서 버둥댄다."""
    g = grid(HW, HH)
    poly(g, [(0, 4), (2, 3), (5, 8), (3, 11)], "d")
    ellipse(g, 9, 11, 5.8, 3.8, "b")
    ellipse(g, 13.2, 7.4, 1.9, 2.6, "c")
    a = phase
    for lx, kick in ((7, a), (11, 1 - a)):
        put(g, lx, 15, "y")
        put(g, lx + kick, 16, "y")
        put(g, lx + kick, 17, "y")
        line(g, lx + kick - 1, 18, lx + kick + 1, 18, "y")
    outline(g)
    wg = grid(HW, HH)
    if phase == 0:
        poly(wg, [(5, 10), (11, 10), (8, 5), (3, 2), (3, 7)], "d")
    else:
        poly(wg, [(5, 10), (11, 10), (7, 13), (1, 14), (2, 11)], "d")
    outline(wg)
    paste(g, rows(wg), 0, 0)
    paste(g, head_layer(13.8, 4.2, "open", "open", w=HW, h=HH), 0, 0)
    return rows(g)


FRAMES = {
    "stand": stand(0),
    "blink": stand(0, eye="closed"),
    "walk0": stand(1, head_dx=1),
    "walk1": stand(2, head_dx=-1),
    "peck0": peck(0),
    "peck1": peck(1),
    "scratch0": scratch(0),
    "scratch1": scratch(1),
    "cluck": stand(0, beak="open"),
    "cackle": stand(0, beak="open", head_dy=-1),
    "flap0": flap(0),
    "flap1": flap(1),
    "brood": brood(),
    "broodFluff": brood(fluff=1),
    "sleep": brood(eye="closed", fluff=1),
    "dust0": dust(0),
    "dust1": dust(1),
}
HANG = {"hang0": held(0), "hang1": held(1)}
HANG_ANCHOR_ROW = 9


def egg(state):
    g = grid(7, 8)
    if state == "hatch":
        # 깨진 껍데기 두 조각
        poly(g, [(0.5, 5), (3, 5), (3, 7.5), (1, 7.5)], "w")
        poly(g, [(4, 5), (6.5, 5), (6, 7.5), (4, 7.5)], "w")
        outline(g)
        put(g, 1, 5, "o")
        put(g, 5, 5, "o")
        return rows(g)
    ellipse(g, 3, 4.4, 2.6, 3.2, "w")
    put(g, 2, 5, "s")
    put(g, 3, 6, "s")
    outline(g)
    if state == "crack":
        for x, y in ((1, 3), (2, 4), (3, 3), (4, 4), (5, 3)):
            put(g, x, y, "o")
    return rows(g)


def chick(kind):
    """병아리 9×8. kind: walk0, walk1, peck."""
    g = grid(9, 8)
    cy = 4.6
    ellipse(g, 3.8, cy, 2.8, 1.9, "l")
    put(g, 1, cy - 1, "l")
    if kind == "peck":
        ellipse(g, 6.4, cy + 0.6, 1.6, 1.5, "l")
    else:
        ellipse(g, 5.8, cy - 2.2, 1.7, 1.6, "l")
    put(g, 3, cy + 1, "j")
    if kind == "walk0":
        put(g, 3, 7, "y")
        put(g, 5, 7, "y")
    elif kind == "walk1":
        put(g, 2, 7, "y")
        put(g, 4, 7, "y")
    else:
        put(g, 3, 7, "y")
        put(g, 4, 7, "y")
    outline(g)
    if kind == "peck":
        put(g, 7, cy + 0.4, "e")
        put(g, 8, cy + 1.4, "y")
    else:
        put(g, 6, cy - 2.4, "e")
        put(g, 8, cy - 1.8, "y")
    return rows(g)


ITEMS = {
    "egg": egg("whole"),
    "eggCrack": egg("crack"),
    "eggHatch": egg("hatch"),
    "grain0": [".oo.", "oggo", ".oo."],
    "grain1": ["oo..", "ogoo", ".ogo", "..o."],
    "ck_walk0": chick("walk0"),
    "ck_walk1": chick("walk1"),
    "ck_peck": chick("peck"),
    "featherH": ["..o..", ".obo.", "ohdho", "ohdho", ".obo.", "..o..", "..o.."],
}

# 발밑(그림 칸)과 엉덩이 아래(알 낳는 자리), 부리 끝(쪼는 자리)
FEET = [10.5, 17.0]
VENT = [5.0, 16.0]
BEAK_PECK = [19.0, 14.0]

if __name__ == "__main__":
    check(FRAMES, W, H, PALETTE, "chicken")
    check(HANG, HW, HH, PALETTE, "chicken.hang")
    here = os.path.dirname(os.path.abspath(__file__))
    write_js(os.path.join(here, "..", "renderer", "sprites", "chicken.js"), "chicken", {
        "W": W, "H": H, "palette": PALETTE, "variants": VARIANTS, "frames": FRAMES, "hang": HANG,
        "hangAnchorRow": HANG_ANCHOR_ROW, "items": ITEMS, "feet": FEET, "vent": VENT, "beakPeck": BEAK_PECK,
    })
