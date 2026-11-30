"""터미널(fats-system)의 고양이·강아지 스크립트를 데스크톱 오버레이용으로 바꾼다.

사용: python tools/adapt_from_terminal.py <terminal_cat.js> <terminal_dog.js>
결과: renderer/cat.js, renderer/dog.js

바꾸는 것
- 숨김 이모지 대신 트레이 메뉴(window.__pets.<동물>.toggle)로 켜고 끈다.
- 화면 위쪽 여백(터미널 상단바 44px)을 없앤다.
- 마우스가 그림 위에 있는지를 window.__petsHover로 알려, 창이 그때만 클릭을 받게 한다(나머지는 바탕화면으로 통과).
- 클릭 통과 상태에서는 mousemove만 전달될 수 있어 mousemove도 듣는다.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def patch(src: str, who: str, label: str) -> str:
    upper = who.capitalize()
    reps = [
        (f"  if (window.__terminal{upper}) {{\n    return;\n  }}\n  window.__terminal{upper} = true;",
         f"  if (window.__pixelPet{upper}) {{\n    return;\n  }}\n  window.__pixelPet{upper} = true;"),
        (f'  const STORAGE_KEY = "terminal_{who}_v1";', f'  const STORAGE_KEY = "pixel_pets_{who}_v1";'),
        ("  const TOP_GAP = 44;", "  const TOP_GAP = 8;"),
        ("""    const value = on ? "auto" : "none";
    if (value !== shownPointer) {
      canvas.style.pointerEvents = value;
      shownPointer = value;
    }""", f"""    const value = on ? "auto" : "none";
    if (value !== shownPointer) {{
      canvas.style.pointerEvents = value;
      shownPointer = value;
    }}
    report{upper}Hover(on || hoverExtra());"""),
        ("""    window.addEventListener("pagehide", saveState);
    const state = readState();
    if (state.on) spawn(state, null);
  };""", f"""    // 클릭이 통과되는 동안에는 mousemove만 전달될 수 있다.
    document.addEventListener(
      "mousemove",
      (event) => {{
        mouse = {{ x: event.clientX, y: event.clientY }};
      }},
      {{ passive: true }},
    );
    window.addEventListener("pagehide", saveState);
    window.addEventListener("beforeunload", saveState);
    window.__pets = window.__pets || {{}};
    window.__pets.{who} = {{
      label: "{label}",
      isOn: () => !!root && mode !== "leave",
      hasState: () => readState().on !== undefined,
      show: () => {{
        if (root) return;
        writeState({{ on: true }});
        spawn({{}}, null);
      }},
      hide: () => {{
        if (!root || mode === "leave") return;
        writeState({{ on: false }});
        despawn();
      }},
      toggle: () => {{
        if (root && mode !== "leave") window.__pets.{who}.hide();
        else window.__pets.{who}.show();
      }},
    }};
    const state = readState();
    if (state.on) spawn(state, null);
  }};"""),
    ]
    if who == "dog":
        reps.append(("""      leaving.remove();
      items.forEach(removeItem);
      if (root === leaving) {""", f"""      leaving.remove();
      items.forEach(removeItem);
      report{upper}Hover(false);
      if (root === leaving) {{"""))
    else:
        reps.append(("""      leaving.remove();
      if (root === leaving) {""", f"""      leaving.remove();
      report{upper}Hover(false);
      if (root === leaving) {{"""))
    for old, new in reps:
        if src.count(old) != 1:
            raise SystemExit(f"{who}: 패턴을 찾지 못함: {old[:60]!r}")
        src = src.replace(old, new)

    hover_helpers = f"""
  // 데스크톱 오버레이: 마우스가 이 동물(또는 공) 위에 있는지 호스트에 알린다. 호스트가 창의 클릭 통과를 켜고 끈다.
  const report{upper}Hover = (on) => {{
    if (window.__petsHover) window.__petsHover("{who}", !!on);
  }};
"""
    if who == "dog":
        hover_helpers += """  const hoverExtra = () => {
    if (!ball || !ball.throwable || !mouse) return false;
    return (
      mouse.x >= ball.x - 2 && mouse.x <= ball.x + ball.w + 2 && mouse.y >= ball.y - 2 && mouse.y <= ball.y + ball.h + 2
    );
  };
"""
    else:
        hover_helpers += "  const hoverExtra = () => false;\n"
    anchor = "  const updateHover = () => {"
    src = src.replace(anchor, hover_helpers + "\n" + anchor, 1)

    # 머리 주석의 터미널 설명을 데스크톱 기준으로 바꾼다
    lines = src.split("\n")
    head = [i for i, line in enumerate(lines) if line.startswith("//")]
    end = head[-1] + 1 if head and head[0] == 0 else 0
    body = lines[end:]
    intro = {
        "cat": [
            "// 바탕화면 위를 돌아다니는 픽셀 고양이. fats-system 터미널의 terminal_cat.js에서 tools/adapt_from_terminal.py로 만든다.",
            "// 걷기, 달리기, 와다다, 앉기(꼬리 흔들기, 하품), 잠자기, 기지개, 사냥(커서 덮치기)을 오간다. 1.2초 안에 세 번 누르면 와다다로 도망간다.",
            "// 트레이 메뉴로 켜고 끈다. 켜짐 여부와 위치는 localStorage에 남는다.",
            "// 클릭: 그림이 칠해진 칸 위에서만 클릭을 받고 나머지는 바탕화면이나 다른 창으로 통과한다(호스트가 창의 클릭 통과를 바꾼다).",
            "// 드래그하면 목덜미를 잡혀 축 늘어진 채 매달려 따라오고, 손을 빨리 움직이면 몸이 흔들린다.",
            "// 그림은 아래 FRAMES·HANG의 글자 지도이고 글자마다 PALETTE 색 하나에 대응한다('.'은 투명).",
        ],
        "dog": [
            "// 바탕화면 위를 돌아다니는 픽셀 강아지. fats-system 터미널의 terminal_dog.js에서 tools/adapt_from_terminal.py로 만든다.",
            "// 주인(커서)에게 달려와 꼬리 흔들기, 냄새 맡으며 걷기, 땅 파기, 짖기, 배 보이기, 뼈다귀 씹고 묻기, 공 물어오기.",
            "// 공 놀이: 강아지를 누르면 공을 물고 와 커서 근처에 내려놓는다. 공을 누르면 던져지고, 물어온 뒤 커서를 따라와 내려놓는다.",
            "// 트레이 메뉴로 켜고 끈다. 켜짐 여부와 위치는 localStorage에 남는다.",
            "// 클릭: 그림이 칠해진 칸과 바닥의 공 위에서만 클릭을 받고 나머지는 바탕화면이나 다른 창으로 통과한다.",
            "// 드래그하면 꼬리를 잡혀 거꾸로 데롱데롱 매달린 채 네 발을 허우적댄다.",
            "// 그림은 아래 FRAMES·ITEMS·HANG의 글자 지도이고 글자마다 PALETTE 색 하나에 대응한다('.'은 투명).",
        ],
    }[who]
    return "\n".join(intro + body)


def main() -> None:
    cat_src = Path(sys.argv[1]).read_text(encoding="utf-8")
    dog_src = Path(sys.argv[2]).read_text(encoding="utf-8")
    (ROOT / "renderer" / "cat.js").write_text(patch(cat_src, "cat", "고양이"), encoding="utf-8", newline="\n")
    (ROOT / "renderer" / "dog.js").write_text(patch(dog_src, "dog", "강아지"), encoding="utf-8", newline="\n")
    print("renderer/cat.js, renderer/dog.js 생성")


if __name__ == "__main__":
    main()
