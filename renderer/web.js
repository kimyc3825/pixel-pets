// 일반 웹페이지용 호스트. 데스크톱 앱은 host.js를 쓰고, 웹페이지는 동물 스크립트들 뒤에 이 파일을 붙인다.
// - window.PixelPets로 동물을 켜고 끈다: list(), show(key), hide(key), toggle(key), showAll(), hideAll().
// - data-pixel-pet-toggle="<key>" 속성이 붙은 요소를 누르면 그 동물을 켜고 끈다. 값이 "all"이면 하나라도 켜져 있을 때 모두 끄고, 아니면 모두 켠다.
// - data-pixel-pet-menu 속성이 붙은 요소를 누르면 동물별 체크박스와 모두 켜기·끄기가 있는 작은 메뉴가 그 요소 옆에 열린다.
//   색은 CSS 변수 --pixel-pet-menu-bg, --pixel-pet-menu-fg, --pixel-pet-menu-line으로 바꿀 수 있다.
// - class="pixel-pet-egg"를 붙이면 거의 투명했다가 마우스를 올릴 때만 보이는 숨은 이모지가 된다.
// - window.PIXEL_PETS.autoShow(동물 key 배열이나 "all")에 든 동물은, 그 페이지에서 켜고 끈 기록이 없을 때 처음 한 번 꺼낸다.
(() => {
  if (window.PixelPets) return;
  const CFG = window.PIXEL_PETS || {};
  const pets = () => window.__pets || {};
  const keys = () => Object.keys(pets());

  const style = document.createElement("style");
  style.textContent = `
.pixel-pet-egg {
  opacity: 0.06;
  cursor: default;
  user-select: none;
  transition: opacity 0.4s;
}
.pixel-pet-egg:hover {
  opacity: 0.7;
  cursor: pointer;
}
.pixel-pet-menu {
  position: fixed;
  z-index: 5600;
  min-width: 140px;
  padding: 6px 0;
  border: 1px solid var(--pixel-pet-menu-line, #4a4f59);
  border-radius: 6px;
  background: var(--pixel-pet-menu-bg, #23262d);
  color: var(--pixel-pet-menu-fg, #e8e8e8);
  font: 13px/1.4 "Malgun Gothic", "Segoe UI", sans-serif;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
  user-select: none;
}
.pixel-pet-menu label {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 12px;
  cursor: pointer;
}
.pixel-pet-menu label:hover,
.pixel-pet-menu button:hover {
  background: rgba(255, 255, 255, 0.08);
}
.pixel-pet-menu input {
  margin: 0;
  cursor: pointer;
}
.pixel-pet-menu hr {
  margin: 5px 0;
  border: 0;
  border-top: 1px solid var(--pixel-pet-menu-line, #4a4f59);
}
.pixel-pet-menu button {
  display: block;
  width: 100%;
  padding: 3px 12px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
`;
  document.head.appendChild(style);

  const isOn = (key) => !!pets()[key] && !!pets()[key].isOn();
  const show = (key, fromRect) => {
    if (pets()[key]) pets()[key].show(fromRect);
  };
  const hide = (key) => {
    if (pets()[key]) pets()[key].hide();
  };
  const api = {
    // variant: 켜져 있을 때 지금 나온 모습(품종, 털색) 이름. 꺼져 있으면 빈 문자열.
    list: () =>
      keys().map((key) => {
        const pet = pets()[key];
        return { key, label: pet.label, on: isOn(key), variant: isOn(key) && pet.variant ? pet.variant() : "" };
      }),
    isOn,
    show,
    hide,
    toggle: (key, fromRect) => {
      if (isOn(key)) hide(key);
      else show(key, fromRect);
    },
    showAll: () => keys().forEach((key) => show(key)),
    hideAll: () => keys().forEach(hide),
  };

  let menu = null;
  const closeMenu = () => {
    if (menu) menu.remove();
    menu = null;
  };
  const fillMenu = () => {
    if (!menu) return;
    menu.innerHTML = "";
    api.list().forEach((pet) => {
      const row = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = pet.on;
      box.addEventListener("change", () => {
        if (box.checked) show(pet.key);
        else hide(pet.key);
        fillMenu();
      });
      row.appendChild(box);
      row.appendChild(document.createTextNode(pet.variant ? `${pet.label} · ${pet.variant}` : pet.label));
      menu.appendChild(row);
    });
    menu.appendChild(document.createElement("hr"));
    [
      ["모두 켜기", api.showAll],
      ["모두 끄기", api.hideAll],
    ]
      .concat(
        window.PixelPetsScreensaver
          ? [
              [
                "화면보호기 시작",
                () => {
                  closeMenu();
                  window.PixelPetsScreensaver.start();
                },
              ],
            ]
          : [],
      )
      .forEach(([text, run]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.addEventListener("click", () => {
        run();
        if (menu) fillMenu();
      });
      menu.appendChild(button);
    });
  };
  const openMenu = (anchor) => {
    closeMenu();
    menu = document.createElement("div");
    menu.className = "pixel-pet-menu";
    fillMenu();
    document.body.appendChild(menu);
    // 기준 요소 아래에 연다. 아래 공간이 모자라면 위에, 위도 모자라면 화면 안에 들어오는 만큼 끌어올린다.
    const r = anchor.getBoundingClientRect();
    const w = menu.offsetWidth || 160;
    const h = menu.offsetHeight || 260;
    const left = Math.max(4, Math.min(window.innerWidth - w - 4, r.left));
    const below = r.bottom + 4;
    const above = r.top - h - 4;
    const want = below + h + 4 <= window.innerHeight ? below : above >= 4 ? above : window.innerHeight - h - 4;
    // 기준 요소가 화면 밖(스크롤된 메뉴 아래쪽 등)에 있어도 메뉴는 화면 안에 둔다.
    const top = Math.max(4, Math.min(window.innerHeight - h - 4, want));
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;
  };
  api.openMenu = openMenu;
  api.closeMenu = closeMenu;

  const onClick = (event) => {
    const target = event.target;
    if (menu && target && menu.contains && menu.contains(target)) return;
    const opener = target && target.closest ? target.closest("[data-pixel-pet-menu]") : null;
    if (opener) {
      event.preventDefault();
      if (menu) closeMenu();
      else openMenu(opener);
      return;
    }
    if (menu) closeMenu();
    const el = target && target.closest ? target.closest("[data-pixel-pet-toggle]") : null;
    if (!el) return;
    event.preventDefault();
    const key = el.getAttribute("data-pixel-pet-toggle");
    const rect = el.getBoundingClientRect();
    if (key === "all") {
      if (keys().some(isOn)) api.hideAll();
      else keys().forEach((k) => show(k, rect));
    } else {
      api.toggle(key, rect);
    }
  };

  const start = () => {
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });
    const auto = CFG.autoShow === "all" ? keys() : Array.isArray(CFG.autoShow) ? CFG.autoShow : [];
    auto.forEach((key) => {
      if (pets()[key] && !pets()[key].hasState()) show(key);
    });
  };

  window.PixelPets = api;
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    // 동물 스크립트들의 시작 처리보다 늦게 돌도록 한 박자 미룬다.
    window.setTimeout(start, 0);
  }
})();
