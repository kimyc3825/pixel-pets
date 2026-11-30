"""트레이 아이콘(assets/tray.png, 32×32)을 고양이 머리 그림으로 만든다. 외부 패키지 없이 PNG를 직접 쓴다.

사용: python tools/make_icon.py
"""
import struct
import zlib
from pathlib import Path

import cat_build as C

ROOT = Path(__file__).resolve().parents[1]
SIZE = 32
SCALE = 3


def write_rgba_png(path: Path, pixels: list[list[tuple[int, int, int, int]]]) -> None:
    h, w = len(pixels), len(pixels[0])
    raw = b"".join(b"\x00" + b"".join(bytes(px) for px in row) for row in pixels)

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


def main() -> None:
    head = C.HEAD
    hw, hh = len(head[0]) * SCALE, len(head) * SCALE
    ox, oy = (SIZE - hw) // 2, (SIZE - hh) // 2
    pixels = [[(0, 0, 0, 0)] * SIZE for _ in range(SIZE)]
    for y in range(hh):
        for x in range(hw):
            c = head[y // SCALE][x // SCALE]
            if c != ".":
                r, g, b = C.PAL[c]
                pixels[oy + y][ox + x] = (r, g, b, 255)
    out = ROOT / "assets" / "tray.png"
    write_rgba_png(out, pixels)
    print(out)


if __name__ == "__main__":
    main()
