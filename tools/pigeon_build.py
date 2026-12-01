"""픽셀 비둘기 그림 생성기. 오른쪽을 보는 20×16 그림과 손에 잡혀 퍼덕이는 그림, 빵부스러기·깃털을 만든다.

python tools/pigeon_build.py [미리보기.png]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pixkit import check, ellipse, grid, line, outline, paste, poly, preview, put, rows, spans, write_js  # noqa: E402

W, H = 20, 16
# o 윤곽선, g 몸 회색, l 밝은 날개, d 어두운 꽁지·날개 끝, k 날개 띠, h 머리, n 목 초록, p 목 보라,
# e 눈(주황), c 부리 위 흰 살, b 부리, f 발(분홍), t 빵 속, u 빵 껍질, w 깃털 흰 축
PALETTE = {
    "o": "#25232b",
    "g": "#9ea4b8",
    "l": "#c4c9d6",
    "d": "#6d7387",
    "k": "#34363f",
    "h": "#828aa1",
    "n": "#4fa889",
    "p": "#9a6db5",
    "e": "#ff7a2a",
    "c": "#eceff4",
    "b": "#3a3a44",
    "f": "#e8667e",
    "t": "#f0cd86",
    "u": "#b9793a",
    "w": "#f4f5f8",
}

# 색 변형. 켤 때마다 하나를 무게(weight) 비율로 골라 palette의 글자 색만 바꾼다(renderer/variants.js).
VARIANTS = [
    {"name": "회색 비둘기", "weight": 5},
    {"name": "흰 비둘기", "weight": 1.5, "palette": {
        "g": "#eceef3", "l": "#ffffff", "d": "#c9cdd6", "k": "#d4d7df", "h": "#dcdfe7",
        "n": "#cfe8de", "p": "#e2d6ec", "b": "#b8bcc6", "c": "#ffffff"}},
    {"name": "갈색 비둘기", "weight": 1.5, "palette": {
        "g": "#b98a6e", "l": "#d6b096", "d": "#8a5a42", "k": "#6b4636", "h": "#a8775c",
        "n": "#a89a5a", "p": "#a2687a", "b": "#6b4030", "c": "#e8d2c0"}},
    {"name": "검은 비둘기", "weight": 1, "palette": {
        "g": "#4a4c58", "l": "#6a6d7a", "d": "#34363f", "k": "#25262d", "h": "#3f414c",
        "b": "#22232a", "c": "#8a8d98"}},
]


def head(g, cx, cy, eye="open", facing=1):
    ellipse(g, cx, cy, 2.3, 2.0, "h")
    ex = cx + 0.8 * facing
    if eye == "open":
        put(g, ex, cy - 0.4, "e")
    return g


def beak(g, cx, cy, facing=1, down=False):
    if down:
        put(g, cx + 1.2 * facing, cy + 2.2, "c")
        put(g, cx + 1.4 * facing, cy + 3.2, "b")
        return
    put(g, cx + 2.4 * facing, cy - 0.2, "c")
    put(g, cx + 3.3 * facing, cy + 0.3, "b")


def body(g, cy=9.5, puffed=False, tail="normal"):
    if tail == "normal":
        spans(g, [(2, 5), (0, 5), (0, 5)], int(cy) - 1, "d")
        put(g, 0, int(cy), "k")
        put(g, 0, int(cy) + 1, "k")
        put(g, 1, int(cy) + 1, "k")
    elif tail == "fan":
        # 구애할 때 꽁지를 펼쳐 바닥에 끈다.
        spans(g, [(3, 5), (1, 5), (0, 5), (0, 4), (0, 3)], int(cy) - 1, "d")
        for x in range(0, 3):
            put(g, x, int(cy) + 3, "k")
    ellipse(g, 9.5, cy, 6.0, 3.0, "g")
    ellipse(g, 12.8, cy - 1.0, 3.2 if not puffed else 4.0, 3.0 if not puffed else 3.6, "g")
    # 날개: 몸통 위에 밝은 회색, 뒤쪽에 검은 띠 두 줄, 끝은 어둡게
    ellipse(g, 8.0, cy - 0.2, 4.6, 2.1, "l", only="g")
    for x0 in (5, 7):
        line(g, x0 + 1, cy - 1.4, x0, cy + 1.2, "k")
    spans(g, [(3, 5), (2, 5)], int(cy), "d")
    # 배 아래 그늘
    for x in range(6, 14):
        if g[int(cy) + 3][x] == "g":
            g[int(cy) + 3][x] = "d"


def neck(g, cx, cy, puffed=False):
    rx, ry = (2.3, 2.6) if not puffed else (3.4, 3.4)
    ellipse(g, cx, cy, rx, ry, "n")
    ellipse(g, cx + 0.4, cy + 1.3, rx - 0.2, ry * 0.45, "p", only="n")


def legs(g, phase):
    # phase 0: 나란히, 1: 오른발 앞으로, 2: 왼발 앞으로
    a, b = {0: (10, 12), 1: (10, 13), 2: (9, 12)}[phase]
    for lx, slant in ((a, phase == 2), (b, phase == 1)):
        put(g, lx, 13, "f")
        put(g, lx + (1 if slant else 0), 14, "f")
        bx = lx + (1 if slant else 0)
        put(g, bx - 1, 15, "f")
        put(g, bx, 15, "f")
        put(g, bx + 1, 15, "f")


def stand(head_dx=0, head_dy=0, leg=0, eye="open", puffed=False, tail="normal"):
    g = grid(W, H)
    body(g, puffed=puffed, tail=tail)
    neck(g, 13.6 + head_dx * 0.5, 6.4 + head_dy * 0.5, puffed=puffed)
    head(g, 14.6 + head_dx, 3.6 + head_dy, eye)
    beak(g, 14.6 + head_dx, 3.6 + head_dy)
    legs(g, leg)
    outline(g)
    return rows(g)


def peck(phase):
    g = grid(W, H)
    body(g, cy=9.8)
    if phase == 0:
        # 고개를 바닥까지 숙여 쫀다
        line(g, 13, 7, 15, 10, "n")
        line(g, 14, 7, 16, 10, "n")
        line(g, 12, 8, 14, 10, "p")
        hx, hy = 16.0, 12.0
        head(g, hx, hy)
        put(g, hx + 1.6, hy + 1.2, "c")
        put(g, hx + 2.4, hy + 1.8, "b")
    else:
        neck(g, 14.4, 7.4)
        hx, hy = 16.0, 6.4
        head(g, hx, hy)
        beak(g, hx, hy)
    legs(g, 0)
    outline(g)
    return rows(g)


def loaf(eye="open", fluff=0):
    g = grid(W, H)
    spans(g, [(1, 5), (0, 5)], 11, "d")
    put(g, 0, 12, "k")
    ellipse(g, 9.8, 10.6, 6.6 + fluff * 0.3, 3.8 + fluff * 0.3, "g")
    ellipse(g, 8.2, 10.4, 4.8, 2.4, "l", only="g")
    for x0 in (5, 7):
        line(g, x0 + 1, 9.2, x0, 11.8, "k")
    ellipse(g, 13.4, 7.6, 2.8, 2.6, "n")
    ellipse(g, 13.8, 9.0, 2.6, 1.0, "p", only="n")
    head(g, 14.2, 5.4, eye)
    beak(g, 14.2, 5.4)
    for x in range(5, 15):
        if g[14][x] in "gl":
            g[14][x] = "d"
    outline(g)
    if eye != "open":
        put(g, 15, 5, "o")
        put(g, 16, 5, "o")
    return rows(g)


def preen():
    g = grid(W, H)
    body(g)
    ellipse(g, 12.4, 6.8, 2.6, 2.4, "n")
    ellipse(g, 12.6, 7.9, 2.3, 1.0, "p", only="n")
    head(g, 10.6, 5.0, eye="open", facing=-1)
    put(g, 8, 6, "c")
    put(g, 7, 7, "b")
    legs(g, 0)
    outline(g)
    return rows(g)


def wing(g, phase, base_y, shift=0):
    """날갯짓 단계별 날개. phase 0 위로 쳐듦, 1 옆으로 펼침, 2 아래로 내려침."""
    s_ = shift
    if phase == 0:
        poly(g, [(7 + s_, base_y), (13 + s_, base_y), (9 + s_, base_y - 5), (4 + s_, base_y - 8), (5 + s_, base_y - 4)], "l")
        poly(g, [(4 + s_, base_y - 8), (9 + s_, base_y - 5), (8 + s_, base_y - 4), (5 + s_, base_y - 5)], "d")
        line(g, 7 + s_, base_y - 2, 10 + s_, base_y - 2, "k")
    elif phase == 1:
        poly(g, [(13 + s_, base_y + 1), (12 + s_, base_y - 1), (5 + s_, base_y - 3), (1 + s_, base_y - 2), (5 + s_, base_y), (8 + s_, base_y + 1)], "l")
        poly(g, [(1 + s_, base_y - 2), (5 + s_, base_y - 3), (5 + s_, base_y)], "d")
        line(g, 7 + s_, base_y - 1, 9 + s_, base_y, "k")
    else:
        poly(g, [(7 + s_, base_y + 1), (13 + s_, base_y + 1), (10 + s_, base_y + 5), (5 + s_, base_y + 8), (6 + s_, base_y + 4)], "l")
        poly(g, [(5 + s_, base_y + 8), (10 + s_, base_y + 5), (9 + s_, base_y + 4), (6 + s_, base_y + 5)], "d")
        line(g, 7 + s_, base_y + 3, 10 + s_, base_y + 3, "k")


def fly(phase, legs_down=False, eye="open"):
    """phase 0 날개 위, 1 가운데(펼침), 2 아래."""
    g = grid(W, H)
    cy = 9.0
    spans(g, [(1, 5), (0, 5), (1, 5)], 8, "d")
    put(g, 0, 9, "k")
    ellipse(g, 10.0, cy, 6.0, 2.4, "g")
    ellipse(g, 13.8, cy - 1.4, 2.0, 2.0, "n")
    ellipse(g, 14.2, cy - 0.6, 1.8, 0.9, "p", only="n")
    head(g, 15.8, cy - 2.6, eye)
    beak(g, 15.8, cy - 2.6)
    if legs_down:
        for lx in (10, 12):
            put(g, lx, 12, "f")
            put(g, lx, 13, "f")
            put(g, lx + 1, 13, "f")
    else:
        put(g, 8, 11, "f")
        put(g, 7, 11, "f")
    outline(g)
    # 가까운 쪽 날개는 몸 위에 따로 윤곽선을 둘러 겹친다.
    wg = grid(W, H)
    wing(wg, phase, 8)
    outline(wg)
    paste(g, rows(wg), 0, 0)
    return rows(g)


HW, HH = 20, 18


def held(phase):
    """손에 등을 잡혀 날개를 퍼덕이고 발을 버둥거린다. 잡는 곳은 등(가운데 위 HANG_ANCHOR_ROW 칸)."""
    g = grid(HW, HH)
    cy = 9.0
    spans(g, [(1, 4), (0, 4), (1, 4)], 9, "d")
    ellipse(g, 9.8, cy + 1, 5.6, 2.6, "g")
    ellipse(g, 13.4, cy - 0.6, 2.2, 2.2, "n")
    ellipse(g, 13.8, cy + 0.4, 2.0, 0.9, "p", only="n")
    head(g, 15.4, cy - 2.4)
    beak(g, 15.4, cy - 2.4)
    a = 0 if phase == 0 else 1
    for lx in (9 + a, 12 - a):
        put(g, lx, 13, "f")
        put(g, lx, 14, "f")
        put(g, lx - 1, 15, "f")
        put(g, lx + 1, 15, "f")
    outline(g)
    wg = grid(HW, HH)
    wing(wg, 0 if phase == 0 else 2, 9, shift=0)
    outline(wg)
    paste(g, rows(wg), 0, 0)
    return rows(g)


FRAMES = {
    "stand": stand(),
    "blink": stand(eye="closed"),
    "walk0": stand(head_dx=1, leg=1),
    "walk1": stand(head_dx=1, leg=0),
    "walk2": stand(head_dx=-1, leg=2),
    "walk3": stand(head_dx=-1, leg=0),
    "peck0": peck(0),
    "peck1": peck(1),
    "coo0": stand(head_dy=-1, puffed=True, tail="fan"),
    "coo1": stand(head_dx=-1, head_dy=0, puffed=True, tail="fan"),
    "loaf": loaf(),
    "loafFluff": loaf(fluff=1),
    "sleep0": loaf(eye="closed"),
    "sleep1": loaf(eye="closed", fluff=1),
    "preen": preen(),
    "fly0": fly(0),
    "fly1": fly(1),
    "fly2": fly(2),
    "land": fly(1, legs_down=True),
}
# 눈 감은 프레임: 눈 칸을 머리색으로 덮는다.
FRAMES["blink"] = [r.replace("e", "h") for r in FRAMES["blink"]]

HANG = {"hang0": held(0), "hang1": held(1)}
HANG_ANCHOR_ROW = 7

ITEMS = {
    "crumb0": [".ooo.", "ottuo", ".ooo."],
    "crumb1": [".oo..", "otuo.", "ottuo", ".ooo."],
    "crumb2": ["..oo.", ".otto", "ottuo", ".oo.."],
    "feather": [
        "..o..",
        ".olo.",
        "olwlo",
        "olwlo",
        "ogwgo",
        ".odo.",
        "..o..",
        "..o..",
    ],
}

# 날아오를 때 흩날리는 깃털 종류: 작은 깃털, 끝이 검은 날개깃, 솜털
ITEMS["featherS"] = [".o.", "olo", "owo", "olo", ".o.", ".o."]
ITEMS["featherK"] = [
    "..o..",
    ".oko.",
    "olwlo",
    "olwlo",
    "olwlo",
    ".odo.",
    "..o..",
    "..o..",
]
ITEMS["down"] = [".o.o.", "olwlo", ".owo.", "olwlo", ".o.o."]

# 프레임별 부리 끝(그림 칸, 오른쪽을 볼 때). 빵부스러기를 쪼는 위치를 맞춘다.
BEAK = {"peck0": [18.0, 14.0], "stand": [18.0, 4.0]}

if __name__ == "__main__":
    check(FRAMES, W, H, PALETTE, "pigeon")
    check(HANG, HW, HH, PALETTE, "pigeon.hang")
    here = os.path.dirname(os.path.abspath(__file__))
    out = os.path.join(here, "..", "renderer", "sprites", "pigeon.js")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    write_js(out, "pigeon", {
        "W": W, "H": H, "palette": PALETTE, "variants": VARIANTS, "frames": FRAMES, "hang": HANG,
        "hangAnchorRow": HANG_ANCHOR_ROW, "items": ITEMS, "beak": BEAK,
    })
    if len(sys.argv) > 1:
        allf = dict(FRAMES)
        allf.update(HANG)
        allf.update(ITEMS)
        preview(sys.argv[1], allf, PALETTE)
