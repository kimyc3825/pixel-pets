# Pixel Pets: 에이전트용 안내

화면 위를 돌아다니는 픽셀 동물 9마리(cat, dog, pigeon, squirrel, rabbit, frog, hedgehog, duck, chicken)다.
같은 스크립트를 두 곳에서 쓴다.

- 데스크톱 앱: Windows용 Electron 오버레이(`main.js`, `renderer/index.html`, `renderer/host.js`).
- 웹페이지: 묶음 파일 `web/pixel-pets.js` 하나를 `<script>`로 넣는다.

모든 동물의 원본은 이 저장소의 `renderer/`다. 다른 프로젝트(예: fats-system 터미널)에 있는 사본은 여기서 만든 묶음 파일을 복사한 것이므로, 고칠 때는 이 저장소를 고치고 다시 복사한다.

## 사용자의 데스크톱에 설치하기

사용자가 "pixel-pets를 내 데스크톱에 설치해 줘"처럼 요청하면 이 순서로 한다. Windows 10/11 기준이다(macOS·Linux는 확인하지 않았다).

1. 준비물 확인: `git --version`, `node --version`(18 이상). 없으면 사용자에게 설치를 안내한다(예: `winget install Git.Git OpenJS.NodeJS.LTS`).
2. 받기: 사용자 홈 폴더에서 `git clone https://github.com/kimyc3825/pixel-pets.git`
3. 설치: `cd pixel-pets` 후 `npm install` (Electron 약 100MB를 내려받는다)
4. 실행: `npm start`. 작업 표시줄 오른쪽 트레이에 고양이 머리 아이콘이 생기고 동물 9마리가 나온다.
   - 처음부터 일부만 켜려면 환경변수 `PIXEL_PETS_ONLY=dog,cat`을 주고 실행한다(PowerShell: `$env:PIXEL_PETS_ONLY='dog'; npm start`).
   - 실행 명령은 터미널을 붙잡지 않도록 백그라운드로 띄운다(PowerShell: `Start-Process npm -ArgumentList start -WorkingDirectory <폴더> -WindowStyle Hidden`).
5. 사용자에게 알려 줄 것: 트레이 아이콘 오른쪽 클릭 메뉴에서 동물별 켜고 끄기, 모두 켜기·끄기, 화면보호기(지금 시작, 나올 동물, 자리 비움 자동 시작), 업데이트 확인, "Windows 로그인할 때 자동 실행", 종료를 한다. 끌 때는 메뉴의 "종료"를 써야 위치가 저장된다.
6. 업데이트: 트레이 메뉴의 "업데이트 확인…"이 GitHub와 비교해 새 버전을 받고 다시 시작한다(git으로 받은 폴더만).
   손으로 할 때는 앱을 종료한 뒤 `git checkout -- package-lock.json`(npm이 다시 쓴 경우) → `git pull` → `npm install` → `npm start`.

## 저장소 가져오기(다른 용도)

- 주소: https://github.com/kimyc3825/pixel-pets (공개 저장소)
- 묶음 파일만: https://raw.githubusercontent.com/kimyc3825/pixel-pets/main/web/pixel-pets.js
- CDN: `https://cdn.jsdelivr.net/gh/kimyc3825/pixel-pets@<태그>/web/pixel-pets.js` (태그를 고정해 쓴다. `@main`은 CDN 캐시 때문에 최신이 늦게 반영된다)

## 웹페이지에 넣기

```html
<!-- 1) 설정: 묶음 파일보다 먼저 둔다. 모두 생략할 수 있다. -->
<script>
  window.PIXEL_PETS = {
    topGap: 44,                 // 화면 위쪽에서 비울 높이(px). 고정 헤더가 있으면 그 높이. 기본 8
    storagePrefix: "mysite_",   // localStorage 키 앞부분. 키는 <prefix><동물>_v1. 기본 "pixel_pets_"
    autoShow: ["cat", "duck"],  // 처음 방문(켜고 끈 기록 없음)일 때 꺼낼 동물. "all"이면 전부. 기본 없음
    variants: { dog: "닥스훈트" }, // 모습 고정(없으면 켤 때마다 무작위). 이름은 아래 "모습 변형" 참고
  };
</script>
<!-- 2) 묶음 파일 -->
<script src="pixel-pets.js"></script>
<!-- 3) 켜고 끄는 단추: 아무 요소에나 data-pixel-pet-toggle="<동물 key>" 또는 "all" -->
<button data-pixel-pet-toggle="dog">강아지</button>
<span class="pixel-pet-egg" data-pixel-pet-toggle="cat">🐱</span>  <!-- 숨은 이모지: 마우스를 올릴 때만 보인다 -->
<!-- 4) 동물 고르기 메뉴: 누르면 동물별 체크박스와 모두 켜기·끄기가 있는 메뉴가 열린다 -->
<span class="pixel-pet-egg" data-pixel-pet-menu>🐾</span>
```

- 자바스크립트로도 켜고 끈다: `PixelPets.list()`, `show(key)`, `hide(key)`, `toggle(key)`, `isOn(key)`, `showAll()`, `hideAll()`, `openMenu(기준 요소)`, `closeMenu()`.
- 화면보호기: `PixelPetsScreensaver.start({ species })` / `stop()` / `isOn()`. `species`에 동물 key 하나(예: `"pigeon"`)를 주면 그 동물만 나온다. 🐾 메뉴에도 "화면보호기 시작"이 있다. 시작 2초 뒤부터 마우스를 움직이거나 키를 누르면 동물들이 도망가며(최대 2.2초) 끝난다. `window.PIXEL_PETS.screensaver = { idleMinutes: 5, species: "cat" }`이면 그 페이지에서 5분 동안 입력이 없을 때 저절로 시작한다(기본은 자동 시작 안 함).
- 메뉴 색은 CSS 변수 `--pixel-pet-menu-bg`, `--pixel-pet-menu-fg`, `--pixel-pet-menu-line`으로 바꾼다.
- 켜짐 여부와 위치는 동물마다 localStorage에 저장되어 새로고침 뒤에도 이어진다.
- 동물은 `position: fixed`, `z-index: 5500`(소품은 5499~5500)으로 화면 전체를 돌아다닌다. 그림이 칠해진 픽셀 위에서만 클릭을 받고 나머지 클릭은 아래 페이지로 통과한다.
- `PixelPets.list()`의 각 항목에는 지금 나온 모습 이름(`variant`, 예: "닥스훈트")도 들어 있다.
- 동물 일부만 넣으려면: `python tools/build_web.py out/pets.js cat duck chicken`. 엔진을 쓰는 동물이 없으면 엔진도 빠진다.
- 동작 예시: `web/demo.html`을 브라우저로 연다.
- 다른 라이브러리는 쓰지 않는다. Chromium 95 이상에서 돌도록 문법을 맞춘다(아래 "지켜야 할 것").

## 모습 변형

켤 때마다 동물마다 모습을 하나 무작위로(weight 비율) 고르고, 켜져 있는 동안은 저장해 두었다가 껐다 켤 때 새로 고른다.

| 동물 | 모습 |
|---|---|
| 고양이 | 털색(치즈 태비, 고등어 태비, 턱시도, 올블랙, 러시안 블루, 흰 고양이, 크림 태비) × 몸(보통, 먼치킨, 아기). 이름 예: "고등어 태비 먼치킨", "아기 턱시도" |
| 강아지 | 비글, 골든 리트리버, 검은 래브라도, 닥스훈트, 웰시코기, 치와와, 말티즈, 로트와일러 |
| 비둘기 | 회색, 흰, 갈색, 검은 비둘기 |
| 다람쥐 | 갈색, 붉은, 회색 다람쥐, 청설모 |
| 토끼 | 흰, 갈색, 회색, 검은 토끼 |
| 개구리 | 청개구리, 갈색 개구리, 파란 독개구리, 노란 독개구리, 토마토개구리 |
| 고슴도치 | 갈색, 흰, 초콜릿, 소금후추 고슴도치 |
| 오리 | 흰 오리, 청둥오리 암컷, 회색 오리 |
| 닭 | 갈색, 흰, 황금 닭, 오골계 |

- 정의: 고양이·강아지는 `renderer/cat.js`·`dog.js`의 `VARIANTS`(고양이는 `COATS`×`BODIES`), 나머지는 `tools/<동물>_build.py`의 `VARIANTS`.
- 변형 하나는 `{ name, weight, palette, scale, longBody, shortLegs }`. palette는 바꿀 글자 색만, scale은 한 칸 크기(px, 기본 3), longBody·shortLegs는 몸통 늘이기·다리 줄이기(칸). 그림을 바꾸는 규칙은 `renderer/variants.js`.
- 확인: `node tools/preview_variants.js <동물> out.png [그림 이름 앞부분 ...]`이 모습마다 그림을 한 줄씩 그린 PNG를 만든다.

## 구조

| 경로 | 역할 |
|---|---|
| `renderer/cat.js`, `renderer/dog.js` | 고양이·강아지. 엔진을 쓰지 않는 독립 스크립트(그림 글자 지도와 행동이 한 파일에 있음) |
| `renderer/petkit.js` | 나머지 동물이 함께 쓰는 엔진: 그리기, 이동, 말풍선, 소품, 드래그, 저장, `window.__pets` 등록. 머리 주석에 def 훅 목록이 있다 |
| `renderer/<동물>.js` | 엔진을 쓰는 동물의 행동(`PetKit.create(def)`) |
| `renderer/sprites/<동물>.js` | 그림 데이터. 생성기가 만든다. 직접 고치지 않는다 |
| `renderer/web.js` | 웹페이지용 호스트(`window.PixelPets`, `data-pixel-pet-toggle`, `data-pixel-pet-menu`, `.pixel-pet-egg`, `autoShow`) |
| `renderer/host.js`, `main.js`, `preload.js` | 데스크톱 앱 전용(트레이 메뉴, 창의 클릭 통과, 로그인할 때 자동 실행, `PIXEL_PETS_ONLY`) |
| `web/pixel-pets.js` | 웹페이지용 묶음 파일. `tools/build_web.py`가 만든다. 직접 고치지 않는다 |
| `tools/<동물>_build.py`, `tools/pixkit.py` | 그림 생성기(파이썬 표준 라이브러리만 씀) |
| `renderer/variants.js` | 모습 변형 고르기와 그림 바꾸기(몸통 늘이기, 다리 줄이기) |
| `renderer/screensaver.js` | 화면보호기. 평소 동물과 따로 캔버스 한 장에 그린다(30fps, 최대 800마리, 화면의 90%가 덮이면 그만 늘림). 종별 걷기·쉬기·잠자기 그림은 `SPECS`, 끝날 때 도망가는 모습(날기, 구르기, 뛰기, 깃털)은 `FLEE` |
| `update.js` | 데스크톱 앱의 업데이트 확인과 받기(GitHub compare API, `git pull --ff-only`) |
| `tools/preview_variants.js` | 모습 변형 점검용 PNG |
| `tests/smoke.js` | 가짜 DOM 위에서 웹페이지, 모든 모습 변형, 데스크톱 경우를 빠르게 돌려 보는 연기 테스트 |

동물끼리는 `window.__pets[key] = { label, isOn, hasState, show(fromRect?), hide, toggle }`로만 바깥과 이어진다. 데스크톱의 `host.js`와 웹의 `web.js` 모두 이 등록부만 본다.

## 고치는 법

- 행동: `renderer/<동물>.js`를 고친다.
- 엔진 동물의 그림: `tools/<동물>_build.py`를 고치고 `python tools/<동물>_build.py`로 `renderer/sprites/<동물>.js`를 다시 만든다.
- 고양이·강아지 그림: `renderer/cat.js`, `renderer/dog.js`의 `BASE_FRAMES`·`BASE_HANG` 글자 지도를 고친다(품종 모습은 이 그림에서 자동으로 만든다). `tools/cat_build.py`, `dog_build.py`, `hang_build.py`는 이 글자 지도를 JSON으로 뽑아 주는 생성기다(결과를 파일에 붙여 넣는다).
- 새 동물: 생성기와 행동 스크립트를 만들고 `renderer/index.html`, `tools/build_web.py`의 `KIT_PETS`, `tests/smoke.js`의 `ALL`, README의 동물 표에 더한다.
- 무엇을 고치든 끝나면:
  1. `python tools/build_web.py`로 `web/pixel-pets.js`를 다시 만든다.
  2. `node tests/smoke.js`가 모두 통과하는지 본다.
  3. 아래 금지 문법이 없는지 검색한다.
  4. 모습 변형을 더하거나 그림을 바꿨으면 `node tools/preview_variants.js`로 모든 모습을 확인한다.
  5. 그림이나 움직임을 바꿨으면 `web/demo.html`이나 `npm start`로 눈으로 확인한다. 테스트는 그림과 실제 마우스 동작을 보지 못한다.

## 지켜야 할 것

- Chromium 95(사내 Edge 95)에서 돌아야 한다. 다음은 쓰지 않는다.
  - 자바스크립트: `?.`, `??`, `.at(`, `structuredClone`, `findLast`, `replaceAll`
  - CSS: `:has(`, `dvh`/`svh`/`lvh`, `color-mix`, `@container`
  - 검색: `grep -nE '\?\.|\?\?|\.at\(|structuredClone|findLast|replaceAll|:has\(|dvh|color-mix|@container' renderer/*.js web/pixel-pets.js`
- 묶음 파일은 renderer/ 파일을 이어 붙이기만 한다. 사용처마다 다른 값(위쪽 여백, 저장 키)은 코드를 바꾸지 말고 `window.PIXEL_PETS` 설정으로 넘긴다.
- 저장 키 형식(`<prefix><동물>_v1`)을 바꾸면 사용자의 저장된 위치와 켜짐 상태가 사라진다. 바꿔야 하면 `_v2`로 올리고 이유를 README에 적는다.
- 문서와 주석은 한국어로 쓴다.

## 알려진 사용처

- fats-system 터미널: `web/pixel-pets.js`를 `ui/terminal/static/js/pixel-pets.js`로 복사해 쓴다. 설정은 `topGap: 44`(터미널 상단바), `storagePrefix: "terminal_"`이고, 숨은 🐾(`data-pixel-pet-menu`)로 메뉴를 연다. 이 접두사 덕분에 터미널에 원래 있던 고양이·강아지의 저장 상태(`terminal_cat_v1`, `terminal_dog_v1`)가 이어진다. 묶음 파일을 바꾸면 fats-system 쪽에서 다시 복사한다.

## 라이선스

CC BY-NC-ND 4.0(저작자 표시, 비영리, 변경 금지). 저작권은 kimyc3825에게 있다. 전문은 `LICENSE`.

- 개인·비영리 용도로 설치해 쓰거나, 묶음 파일을 고치지 않고 웹페이지에 넣는 것은 출처(이 저장소 주소)를 밝히면 된다.
- 상업적 이용, 고친 판의 배포는 안 된다. 다른 사용자를 위해 동물을 고쳐 줬다면 그 사용자의 컴퓨터 안에서만 쓰고 배포하지 않는다.
- 사용자가 상업적 용도를 원하면 저작권자에게 따로 허락을 받으라고 안내한다.
