"""픽셀 토끼 그림 생성기. 귀와 엉덩이가 회갈색이고 얼굴 앞쪽이 흰 더치 토끼를 오른쪽을 보는 22×18 그림으로 만든다.
드래그용은 겨드랑이를 잡혀 긴 몸이 축 늘어지고 뒷발이 대롱거리는 그림이다(귀를 잡지 않는다).

python tools/rabbit_build.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pixkit import check, ellipse, grid, line, outline, paste, poly, put, rows, write_js  # noqa: E402

W, H = 22, 18
# o 윤곽선, w 흰 털, c 흰 털 그늘, g 회갈색 무늬, d 무늬 그늘, p 귀 안쪽 분홍, n 코, e 눈, k 눈 반짝임,
# r 당근, q 당근 그늘, l 당근 잎, v 잎 그늘
PALETTE = {
    "o": "#2b2226",
    "w": "#fbf7f2",
    "c": "#ddd2c8",
    "g": "#8f7b6d",
    "d": "#6f5d51",
    "p": "#f2a8b6",
    "n": "#e8798f",
    "e": "#1d1416",
    "k": "#ffffff",
    "r": "#f28c28",
    "q": "#c9651a",
    "l": "#62bd4d",
    "v": "#3f9236",
}

# 색 변형. 켤 때마다 하나를 무게(weight) 비율로 골라 palette의 글자 색만 바꾼다(renderer/variants.js).
VARIANTS = [
    {"name": "흰 토끼", "weight": 3},
    {"name": "갈색 토끼", "weight": 2, "palette": {
        "w": "#c8a27a", "c": "#a8835e", "g": "#7a5c44", "d": "#5e4534", "p": "#e8a0a8"}},
    {"name": "회색 토끼", "weight": 2, "palette": {
        "w": "#b9b9be", "c": "#9a9aa0", "g": "#6e6e75", "d": "#55555c"}},
    {"name": "검은 토끼", "weight": 1, "palette": {
        "w": "#4a4448", "c": "#3a3538", "g": "#2a2628", "d": "#201c1e", "p": "#c98894", "e": "#0d0a0b"}},
]


def head_layer(w, h, cx, cy, eye="open", ears="up", nose=0, chew=0):
    """머리와 귀. 따로 윤곽선을 둘러 몸 위에 붙인다."""
    g = grid(w, h)
    if ears == "up":
        ellipse(g, cx - 2.2, cy - 4.6, 1.2, 3.4, "g")
        ellipse(g, cx - 0.4, cy - 4.8, 1.2, 3.4, "g")
        line(g, cx - 0.4, cy - 7, cx - 0.4, cy - 3.5, "p")
    elif ears == "flick":  # 한쪽 귀를 뒤로 젖힌다
        ellipse(g, cx - 2.2, cy - 4.6, 1.2, 3.4, "g")
        poly(g, [(cx - 1, cy - 2), (cx + 0.5, cy - 2.5), (cx - 3, cy - 6), (cx - 4.5, cy - 5.5)], "g")
    elif ears == "back":  # 귀를 등 쪽으로 눕힌다(뛰거나 웅크릴 때)
        poly(g, [(cx - 0.5, cy - 1.5), (cx - 1.5, cy - 2.8), (cx - 7, cy - 3.2), (cx - 7.5, cy - 2), (cx - 3, cy - 0.8)], "g")
        line(g, cx - 2, cy - 2, cx - 6, cy - 2.4, "p")
    elif ears == "down":  # 벌러덩 누웠을 때 귀가 바닥에 늘어진다
        poly(g, [(cx - 1, cy - 1), (cx - 2, cy - 2.4), (cx - 7, cy - 1.6), (cx - 7, cy - 0.2)], "g")
    ellipse(g, cx, cy, 3.1, 2.7, "w")
    ellipse(g, cx - 1.2, cy - 0.6, 1.9, 2.0, "g")
    ellipse(g, cx + 2.4, cy + 0.6, 1.4, 1.4, "w")
    outline(g)
    if eye == "open":
        put(g, cx - 0.6, cy - 0.4, "e")
        put(g, cx - 1.0, cy - 0.9, "k")
    else:
        put(g, cx - 0.6, cy - 0.4, "d")
    put(g, cx + 3.5 + (0 if nose == 0 else 0), cy + 0.4 - nose * 0.6, "n")
    if chew:
        put(g, cx + 2.6, cy + 1.6, "c")
    return rows(g)


def add_head(g, cx, cy, **kw):
    paste(g, head_layer(len(g[0]), len(g), cx, cy, **kw), 0, 0)


def rear_patch(g, x_max):
    """엉덩이 쪽 무늬. 흰 털 위에만 칠한다."""
    for y in range(len(g)):
        for x in range(len(g[0])):
            if x <= x_max and g[y][x] == "w":
                g[y][x] = "g"


def sit(eye="open", ears="up", nose=0, chew=0, head_dy=0):
    g = grid(W, H)
    ellipse(g, 9.5, 12.8, 6.2, 4.0, "w")
    ellipse(g, 13.4, 13.6, 2.6, 3.0, "w")
    rear_patch(g, 8)
    ellipse(g, 3.4, 11.6, 1.4, 1.4, "w")
    ellipse(g, 9.0, 17.0, 3.6, 0.9, "c")
    ellipse(g, 13.8, 17.0, 1.4, 0.8, "w")
    outline(g)
    add_head(g, 15.6, 8.6 + head_dy, eye=eye, ears=ears, nose=nose, chew=chew)
    return rows(g)


def crouch(ears="back"):
    g = grid(W, H)
    ellipse(g, 9.6, 13.6, 6.6, 3.4, "w")
    rear_patch(g, 8)
    ellipse(g, 3.2, 12.6, 1.4, 1.4, "w")
    ellipse(g, 9.0, 17.0, 3.8, 0.9, "c")
    ellipse(g, 15.0, 17.0, 1.6, 0.8, "w")
    outline(g)
    add_head(g, 16.0, 11.4, ears=ears)
    return rows(g)


def leap():
    """공중에 몸을 쭉 뻗는다. 앞발은 앞으로, 뒷발은 뒤로."""
    g = grid(W, H)
    ellipse(g, 10.5, 9.8, 6.4, 2.8, "w")
    rear_patch(g, 8)
    ellipse(g, 3.6, 8.6, 1.4, 1.4, "w")
    poly(g, [(5, 11), (8, 11), (3, 15), (1, 15)], "g")
    line(g, 15, 11, 18, 13, "w")
    line(g, 14, 11, 17, 13, "w")
    outline(g)
    add_head(g, 17.0, 7.6, ears="back")
    return rows(g)


def land():
    """앞발이 먼저 닿고 엉덩이가 들린다."""
    g = grid(W, H)
    poly(g, [(3, 8), (9, 8), (15, 11), (16, 15), (12, 15), (5, 12)], "w")
    rear_patch(g, 8)
    ellipse(g, 3.2, 8.4, 1.4, 1.4, "w")
    poly(g, [(5, 11), (8, 12), (6, 15), (3, 15)], "g")
    rect_rows = [(14, 16), (14, 17)]
    for x, y in rect_rows:
        put(g, x, y, "w")
    put(g, 15, 17, "w")
    outline(g)
    add_head(g, 16.6, 10.6, ears="back")
    return rows(g)


def binky():
    """기분이 좋아 공중에서 몸을 비틀며 뒷발을 차올린다."""
    g = grid(W, H)
    poly(g, [(4, 4), (7, 6), (13, 9), (16, 12), (11, 13), (5, 9), (2, 6)], "w")
    rear_patch(g, 8)
    ellipse(g, 2.6, 4.6, 1.3, 1.3, "w")
    poly(g, [(3, 5), (5, 6), (1, 2), (0, 3)], "g")
    line(g, 14, 12, 17, 14, "w")
    outline(g)
    add_head(g, 16.4, 11.0, ears="flick")
    return rows(g)


def upright(eye="open", nose=0):
    """뒷발로 서서 멀리 살핀다."""
    g = grid(W, H)
    ellipse(g, 11.0, 11.6, 3.4, 4.8, "w")
    ellipse(g, 9.8, 14.4, 3.6, 2.6, "w")
    rear_patch(g, 9)
    ellipse(g, 6.4, 14.8, 1.3, 1.3, "w")
    ellipse(g, 10.6, 17.0, 3.6, 0.9, "c")
    put(g, 13, 10, "w")
    put(g, 14, 10, "w")
    put(g, 14, 11, "w")
    outline(g)
    add_head(g, 13.2, 6.4, eye=eye, nose=nose)
    return rows(g)


def groom(phase):
    """앞발로 얼굴을 닦는다."""
    g = grid(W, H)
    ellipse(g, 10.0, 12.8, 5.8, 4.0, "w")
    rear_patch(g, 8)
    ellipse(g, 4.2, 11.8, 1.4, 1.4, "w")
    ellipse(g, 9.6, 17.0, 3.6, 0.9, "c")
    outline(g)
    add_head(g, 15.0, 8.0 + phase * 0.6, eye="closed", ears="up")
    pg = grid(W, H)
    py = 9 if phase == 0 else 8
    ellipse(pg, 16.6, py, 1.2, 1.6, "w")
    line(pg, 15, py + 1, 14, py + 4, "w")
    outline(pg)
    paste(g, rows(pg), 0, 0)
    return rows(g)


def eat(phase):
    """고개를 숙여 오물오물 씹는다."""
    g = grid(W, H)
    ellipse(g, 9.4, 12.6, 6.2, 4.0, "w")
    rear_patch(g, 8)
    ellipse(g, 3.4, 11.4, 1.4, 1.4, "w")
    ellipse(g, 9.0, 17.0, 3.6, 0.9, "c")
    ellipse(g, 14.2, 17.0, 1.4, 0.8, "w")
    outline(g)
    add_head(g, 16.4, 12.4, ears="up", chew=phase, nose=phase)
    return rows(g)


def flop(eye="closed", breath=0):
    """벌러덩 옆으로 누워 다리를 쭉 뻗는다. 토끼가 완전히 편할 때 하는 자세."""
    g = grid(W, H)
    ellipse(g, 10.0, 14.2, 6.6, 2.6 + breath * 0.3, "w")
    rear_patch(g, 8)
    ellipse(g, 3.0, 14.0, 1.3, 1.3, "w")
    line(g, 13, 16, 17, 17, "w")
    line(g, 5, 16, 1, 17, "g")
    outline(g)
    add_head(g, 16.4, 13.4, eye=eye, ears="down")
    return rows(g)


def thump(phase):
    """놀라거나 화가 나면 뒷발로 바닥을 쿵 구른다. phase 1이 발을 든 순간."""
    g = grid(W, H)
    ellipse(g, 9.6, 12.8 - phase * 0.6, 6.2, 3.8, "w")
    rear_patch(g, 8)
    ellipse(g, 3.4, 11.4 - phase * 0.6, 1.4, 1.4, "w")
    if phase:
        poly(g, [(5, 15), (9, 15), (7, 16), (3, 16)], "c")
    else:
        ellipse(g, 9.0, 17.0, 3.6, 0.9, "c")
    ellipse(g, 14.0, 17.0, 1.4, 0.8, "w")
    outline(g)
    add_head(g, 15.6, 8.2, ears="up")
    return rows(g)


def dig(phase):
    g = grid(W, H)
    ellipse(g, 9.0, 11.8, 6.2, 3.6, "w")
    rear_patch(g, 8)
    ellipse(g, 3.0, 10.4, 1.4, 1.4, "w")
    ellipse(g, 7.6, 16.4, 3.2, 1.2, "c")
    if phase == 0:
        line(g, 14, 14, 17, 17, "w")
    else:
        line(g, 14, 14, 14, 17, "w")
        put(g, 15, 17, "w")
    outline(g)
    add_head(g, 16.6, 12.6, ears="back")
    return rows(g)


HW, HH = 18, 26


def held(phase):
    """겨드랑이를 잡혀 들린다. 앞발은 위로, 긴 몸은 아래로 늘어지고 뒷발이 번갈아 버둥댄다."""
    g = grid(HW, HH)
    a = phase
    ellipse(g, 9.0, 15.0, 3.6, 6.2, "w")
    for y in range(len(g)):
        for x in range(len(g[0])):
            if y >= 16 and g[y][x] == "w":
                g[y][x] = "g"
    # 뒷발: 번갈아 차다
    poly(g, [(6, 19), (8, 20), (7 - a, 25), (5 - a, 25)], "g")
    poly(g, [(10, 20), (12, 19), (13 + (1 - a), 24 - a), (11 + (1 - a), 24 - a)], "g")
    ellipse(g, 9.0, 21.6, 1.2, 1.2, "w")
    # 앞발: 손에 걸려 위로
    for dx in (0, 1):
        line(g, 6 + dx, 11, 3 + dx, 6, "w")
        line(g, 11 - dx, 11, 14 - dx, 6, "w")
    outline(g)
    # 정면 얼굴
    hg = grid(HW, HH)
    ellipse(hg, 7.2, 2.8, 1.2, 3.2, "g")
    ellipse(hg, 10.8, 2.8, 1.2, 3.2, "g")
    line(hg, 7.2, 1, 7.2, 4, "p")
    line(hg, 10.8, 1, 10.8, 4, "p")
    ellipse(hg, 9.0, 7.4, 3.4, 2.8, "w")
    ellipse(hg, 7.0, 7.0, 1.4, 1.6, "g")
    ellipse(hg, 11.0, 7.0, 1.4, 1.6, "g")
    outline(hg)
    put(hg, 7, 7, "e")
    put(hg, 11, 7, "e")
    put(hg, 9, 8, "n")
    put(hg, 9, 9, "o")
    paste(g, rows(hg), 0, 0)
    return rows(g)


FRAMES = {
    "sit": sit(),
    "blink": sit(eye="closed"),
    "nose": sit(nose=1),
    "earFlick": sit(ears="flick"),
    "crouch": crouch(),
    "leap": leap(),
    "land": land(),
    "binky": binky(),
    "up": upright(),
    "upNose": upright(nose=1),
    "groom0": groom(0),
    "groom1": groom(1),
    "eat0": eat(0),
    "eat1": eat(1),
    "flop0": flop(breath=0),
    "flop1": flop(breath=1),
    "flopAwake": flop(eye="open"),
    "thump0": thump(0),
    "thump1": thump(1),
    "dig0": dig(0),
    "dig1": dig(1),
}
HANG = {"hang0": held(0), "hang1": held(1)}
HANG_ANCHOR_ROW = 9


def carrot(length):
    """옆으로 누운 당근. length가 줄수록 갉아먹은 것."""
    g = grid(14, 6)
    poly(g, [(0, 1), (3, 2), (3, 4), (0, 5), (1, 3)], "l")
    line(g, 0, 3, 2, 3, "v")
    end = 3 + length
    poly(g, [(3, 1.5), (end, 2.5), (end + (1 if length > 6 else 0), 3), (end, 3.5), (3, 4.5)], "r")
    for x in range(5, end, 3):
        put(g, x, 3, "q")
    outline(g)
    return rows(g)


ITEMS = {"carrot3": carrot(9), "carrot2": carrot(6), "carrot1": carrot(3)}

# 프레임별 입 위치(그림 칸, 오른쪽을 볼 때). 당근을 먹는 자리를 맞춘다.
MOUTH = {"eat": [19.0, 14.0], "sit": [19.0, 10.0]}

if __name__ == "__main__":
    check(FRAMES, W, H, PALETTE, "rabbit")
    check(HANG, HW, HH, PALETTE, "rabbit.hang")
    check(ITEMS, 14, 6, PALETTE, "rabbit.items")
    here = os.path.dirname(os.path.abspath(__file__))
    out = os.path.join(here, "..", "renderer", "sprites", "rabbit.js")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    write_js(out, "rabbit", {
        "W": W, "H": H, "palette": PALETTE, "variants": VARIANTS, "frames": FRAMES, "hang": HANG,
        "hangAnchorRow": HANG_ANCHOR_ROW, "items": ITEMS, "mouth": MOUTH,
    })
