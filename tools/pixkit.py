"""새 동물(비둘기·다람쥐·토끼) 그림 생성기의 공용 도구.

그림은 글자 지도다. 채움 글자로 도형을 칠한 뒤 outline()이 바깥 테두리에 윤곽선 글자 'o'를 두른다.
write_js()는 renderer/sprites/<key>.js를 쓰고, preview()는 점검용 PNG를 만든다(외부 패키지 없음).
"""
import json
import math
import struct
import zlib


def grid(w, h):
    return [["."] * w for _ in range(h)]


def put(g, x, y, c):
    x, y = int(round(x)), int(round(y))
    if 0 <= y < len(g) and 0 <= x < len(g[0]):
        g[y][x] = c


def get(g, x, y):
    if 0 <= y < len(g) and 0 <= x < len(g[0]):
        return g[y][x]
    return "."


def rect(g, x0, y0, x1, y1, c):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            put(g, x, y, c)


def ellipse(g, cx, cy, rx, ry, c, only=None):
    """(cx, cy) 중심, 반지름 rx·ry 타원을 칠한다. only가 있으면 그 글자 칸만 덮는다."""
    for y in range(len(g)):
        for x in range(len(g[0])):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                if only is None or g[y][x] in only:
                    g[y][x] = c


def poly(g, pts, c, only=None):
    """꼭짓점 목록으로 둘러싼 다각형을 칠한다(칸 가운데가 안에 들면 칠함)."""
    n = len(pts)
    for y in range(len(g)):
        for x in range(len(g[0])):
            px, py = x + 0.5, y + 0.5
            inside = False
            j = n - 1
            for i in range(n):
                xi, yi = pts[i]
                xj, yj = pts[j]
                if (yi > py) != (yj > py) and px < (xj - xi) * (py - yi) / (yj - yi) + xi:
                    inside = not inside
                j = i
            if inside and (only is None or g[y][x] in only):
                g[y][x] = c


def line(g, x0, y0, x1, y1, c):
    steps = max(abs(x1 - x0), abs(y1 - y0), 1)
    for i in range(int(math.ceil(steps)) + 1):
        t = i / math.ceil(steps)
        put(g, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, c)


def spans(g, rows, y0, c):
    for j, (a, b) in enumerate(rows):
        for x in range(a, b + 1):
            put(g, x, y0 + j, c)


def paste(g, part, x, y, flip=False):
    for j, row in enumerate(part):
        n = len(row)
        for i, c in enumerate(row):
            if c != ".":
                put(g, x + (n - 1 - i if flip else i), y + j, c)


def outline(g, keep=("o",)):
    """칠한 칸 바깥(상하좌우로 맞닿은 빈칸)에 윤곽선을 두른다."""
    h, w = len(g), len(g[0])
    marks = []
    for y in range(h):
        for x in range(w):
            if g[y][x] != ".":
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and g[ny][nx] not in (".",) + tuple(keep):
                    marks.append((x, y))
                    break
    for x, y in marks:
        g[y][x] = "o"


def rows(g):
    return ["".join(r) for r in g]


def check(frames, w, h, palette, name):
    for key, fr in frames.items():
        assert len(fr) == h, f"{name}.{key}: 높이 {len(fr)} != {h}"
        for r in fr:
            assert len(r) == w, f"{name}.{key}: 너비 {len(r)} != {w}"
            for c in r:
                assert c == "." or c in palette, f"{name}.{key}: 팔레트에 없는 글자 {c!r}"


def write_js(path, key, data):
    """renderer/sprites/<key>.js. 행동 스크립트가 window.PET_SPRITES[key]로 읽는다."""
    body = json.dumps(data, ensure_ascii=False, indent=1)
    text = (
        f"// tools/{key}_build.py가 만든 그림 데이터. 직접 고치지 말고 생성기를 고친 뒤 다시 만든다.\n"
        "window.PET_SPRITES = window.PET_SPRITES || {};\n"
        f"window.PET_SPRITES.{key} = {body};\n"
    )
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def _hex(c):
    c = c.lstrip("#")
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def preview(path, frames, palette, scale=8, bg="#3a3f4b"):
    """프레임들을 가로로 늘어놓은 PNG. 크기가 다른 프레임도 위 정렬로 함께 그린다."""
    names = list(frames)
    gap = 2
    pal = {k: _hex(v) for k, v in palette.items()}
    bgc = _hex(bg)
    widths = [len(frames[n][0]) for n in names]
    th = max(len(frames[n]) for n in names) * scale
    tw = sum((w + gap) * scale for w in widths)
    out = []
    for py in range(th):
        line_ = bytearray([0])
        for fi, n in enumerate(names):
            fr = frames[n]
            w = widths[fi]
            for px in range(w * scale):
                gx, gy = px // scale, py // scale
                c = fr[gy][gx] if gy < len(fr) else None
                if c is None:
                    rgb = (20, 20, 20)
                elif c == ".":
                    rgb = bgc
                else:
                    rgb = pal[c]
                line_ += bytes(rgb)
            line_ += bytes((20, 20, 20)) * (gap * scale)
        out.append(bytes(line_))

    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    data = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", tw, th, 8, 2, 0, 0, 0))
    data += chunk(b"IDAT", zlib.compress(b"".join(out), 9)) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(data)
