// 일반 웹페이지용 호스트. 데스크톱 앱은 host.js를 쓰고, 웹페이지는 동물 스크립트들 뒤에 이 파일을 붙인다.
// - window.PixelPets로 동물을 켜고 끈다: list(), show(key), hide(key), toggle(key), showAll(), hideAll().
// - data-pixel-pet-toggle="<key>" 속성이 붙은 요소를 누르면 그 동물을 켜고 끈다. 값이 "all"이면 하나라도 켜져 있을 때 모두 끄고, 아니면 모두 켠다.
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
    list: () => keys().map((key) => ({ key, label: pets()[key].label, on: isOn(key) })),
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

  const onClick = (event) => {
    const el = event.target && event.target.closest ? event.target.closest("[data-pixel-pet-toggle]") : null;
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
