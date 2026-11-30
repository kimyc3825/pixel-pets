// 고양이·강아지 스크립트와 메인 프로세스를 잇는다.
// - 어느 동물이든 마우스가 그 위에 있으면 창이 클릭을 받게 하고, 아무도 아니면 클릭을 통과시킨다.
// - 트레이 메뉴 명령("cat:toggle" 같은)을 해당 동물에 전달하고, 켜짐 상태를 트레이 체크 표시에 반영한다.
// - 처음 실행이면 둘 다 꺼낸다.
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

  const reportState = () => {
    const pets = window.__pets || {};
    if (host) {
      host.reportState({
        cat: !!(pets.cat && pets.cat.isOn()),
        dog: !!(pets.dog && pets.dog.isOn()),
      });
    }
  };

  const start = () => {
    const pets = window.__pets || {};
    if (pets.cat && pets.dog && !pets.cat.hasState() && !pets.dog.hasState()) {
      pets.cat.show();
      pets.dog.show();
    }
    if (host) {
      host.onCommand((command) => {
        if (command === "save") {
          // 종료 직전: 각 동물이 pagehide에서 위치를 저장한다.
          window.dispatchEvent(new Event("pagehide"));
          return;
        }
        const [who, action] = String(command).split(":");
        const pet = pets[who];
        if (pet && action === "toggle") pet.toggle();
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
    start();
  }
})();
