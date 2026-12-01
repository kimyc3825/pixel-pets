// 동물 스크립트들과 메인 프로세스를 잇는다.
// - 어느 동물이든 마우스가 그 위에 있으면 창이 클릭을 받게 하고, 아무도 아니면 클릭을 통과시킨다.
// - 트레이 메뉴 명령("cat:toggle", "all:show", "only:dog" 같은)을 해당 동물에 전달하고, 켜짐 상태를 트레이 체크 표시에 반영한다.
// - 저장된 상태가 없는 동물(처음 실행했거나 새로 추가된 동물)은 꺼낸다.
(() => {
  const host = window.petsHost;
  const hover = {};
  let clickable = false;

  window.__petsHover = (who, on) => {
    hover[who] = on;
    const next = Object.keys(hover).some((key) => hover[key]);
    if (next !== clickable) {
      clickable = next;
      if (host) host.setClickable(next);
    }
  };

  const pets = () => window.__pets || {};

  const reportState = () => {
    const all = pets();
    if (host) {
      // 켜져 있으면 지금 나온 모습(품종, 털색)을 이름 옆에 붙인다.
      const labelOf = (pet) => {
        const v = pet.isOn() && pet.variant ? pet.variant() : "";
        return v ? `${pet.label} · ${v}` : pet.label;
      };
      host.reportState(Object.keys(all).map((key) => ({ key, label: labelOf(all[key]), name: all[key].label, on: !!all[key].isOn() })));
    }
  };

  const start = () => {
    const all = pets();
    Object.keys(all).forEach((key) => {
      if (!all[key].hasState()) all[key].show();
    });
    if (host) {
      host.onCommand((command) => {
        if (command === "save") {
          // 종료 직전: 각 동물이 pagehide에서 위치를 저장한다.
          window.dispatchEvent(new Event("pagehide"));
          return;
        }
        const [who, action, arg] = String(command).split(":");
        if (who === "saver") {
          // 화면보호기는 메인 프로세스가 입력을 보고 끄므로 화면 쪽에서는 입력으로 끄지 않는다. arg는 나올 동물(빈 값이면 모든 동물).
          const saver = window.PixelPetsScreensaver;
          if (saver && action === "start") saver.start({ exitOnInput: false, species: arg || "" });
          else if (saver && action === "stop") saver.stop();
          return;
        }
        if (who === "only") {
          // "only:dog,cat": 적힌 동물만 켜고 나머지는 끈다.
          const keep = String(action || "").split(",");
          Object.keys(all).forEach((key) => {
            if (keep.indexOf(key) >= 0) all[key].show();
            else all[key].hide();
          });
        } else if (who === "all") {
          Object.keys(all).forEach((key) => {
            if (action === "show") all[key].show();
            else if (action === "hide") all[key].hide();
          });
        } else if (all[who] && action === "toggle") {
          all[who].toggle();
        }
        // 끄기는 0.6초 동안 인사하고 사라지므로 조금 뒤에 상태를 다시 보낸다.
        window.setTimeout(reportState, 50);
        window.setTimeout(reportState, 1400);
      });
    }
    window.setTimeout(reportState, 100);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    // 동물 스크립트들의 DOMContentLoaded 처리보다 늦게 돌도록 한 박자 미룬다.
    window.setTimeout(start, 0);
  }
})();
