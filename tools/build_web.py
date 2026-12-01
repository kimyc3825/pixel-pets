"""웹페이지용 단일 파일을 만든다. renderer/의 스크립트를 순서대로 이어 붙일 뿐이고 코드는 바꾸지 않는다.

사용: python tools/build_web.py [출력 경로] [동물 key ...]
  python tools/build_web.py                         → web/pixel-pets.js (모든 동물)
  python tools/build_web.py out/pets.js cat duck    → 고양이와 오리만

동물 스크립트나 그림을 고쳤으면 다시 돌려 web/pixel-pets.js를 갱신한다.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
R = ROOT / "renderer"
STANDALONE = ["cat", "dog"]
KIT_PETS = ["pigeon", "squirrel", "rabbit", "frog", "hedgehog", "duck", "chicken"]


def files_for(keys: list[str]) -> list[Path]:
    unknown = [k for k in keys if k not in STANDALONE + KIT_PETS]
    if unknown:
        raise SystemExit(f"모르는 동물: {', '.join(unknown)} (가능: {', '.join(STANDALONE + KIT_PETS)})")
    kit = [k for k in KIT_PETS if k in keys]
    out = [R / "variants.js"] + [R / f"{k}.js" for k in STANDALONE if k in keys]
    if kit:
        out.append(R / "petkit.js")
        out += [R / "sprites" / f"{k}.js" for k in kit]
        out += [R / f"{k}.js" for k in kit]
    out.append(R / "screensaver.js")
    out.append(R / "web.js")
    return out


def main() -> None:
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "web" / "pixel-pets.js"
    keys = sys.argv[2:] or STANDALONE + KIT_PETS
    parts = [
        "// Pixel Pets 웹페이지용 묶음 파일. tools/build_web.py가 renderer/의 스크립트를 이어 붙여 만든다. 직접 고치지 않는다.",
        f"// 들어 있는 동물: {', '.join(k for k in STANDALONE + KIT_PETS if k in keys)}",
        "// 사용법: https://github.com/kimyc3825/pixel-pets 의 AGENTS.md",
    ]
    for f in files_for(keys):
        parts.append(f"\n// ===== {f.relative_to(ROOT).as_posix()} =====")
        parts.append(f.read_text(encoding="utf-8").rstrip("\n") + ";")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(parts) + "\n", encoding="utf-8", newline="\n")
    print(f"{out} ({out.stat().st_size // 1024}KB)")


if __name__ == "__main__":
    main()
