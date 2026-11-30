# Pixel Pets: 에이전트용 안내

화면 위를 돌아다니는 픽셀 동물 9마리(cat, dog, pigeon, squirrel, rabbit, frog, hedgehog, duck, chicken)다.
같은 스크립트를 두 곳에서 쓴다.

- 데스크톱 앱: Windows용 Electron 오버레이(`main.js`, `renderer/index.html`, `renderer/host.js`).
- 웹페이지: 묶음 파일 `web/pixel-pets.js` 하나를 `<script>`로 넣는다.

모든 동물의 원본은 이 저장소의 `renderer/`다. 다른 프로젝트(예: fats-system 터미널)에 있는 사본은 여기서 만든 묶음 파일을 복사한 것이므로, 고칠 때는 이 저장소를 고치고 다시 복사한다.

## 저장소 가져오기

- 주소: https://github.com/kimyc3825/pixel-pets (지금은 비공개라 소유자 계정으로 로그인한 `gh`가 필요하다)
- 받기: `gh repo clone kimyc3825/pixel-pets`
- 묶음 파일만 필요하면: `gh api repos/kimyc3825/pixel-pets/contents/web/pixel-pets.js -H "Accept: application/vnd.github.raw" > pixel-pets.js`

## 웹페이지에 넣기

```html
<!-- 1) 설정: 묶음 파일보다 먼저 둔다. 모두 생략할 수 있다. -->
<script>
  window.PIXEL_PETS = {
    topGap: 44,                 // 화면 위쪽에서 비울 높이(px). 고정 헤더가 있으면 그 높이. 기본 8
    storagePrefix: "mysite_",   // localStorage 키 앞부분. 키는 <prefix><동물>_v1. 기본 "pixel_pets_"
    autoShow: ["cat", "duck"],  // 처음 방문(켜고 끈 기록 없음)일 때 꺼낼 동물. "all"이면 전부. 기본 없음
  };
</script>
<!-- 2) 묶음 파일 -->
<script src="pixel-pets.js"></script>
<!-- 3) 켜고 끄는 단추: 아무 요소에나 data-pixel-pet-toggle="<동물 key>" 또는 "all" -->
<button data-pixel-pet-toggle="dog">강아지</button>
<span class="pixel-pet-egg" data-pixel-pet-toggle="cat">🐱</span>  <!-- 숨은 이모지: 마우스를 올릴 때만 보인다 -->
```

- 자바스크립트로도 켜고 끈다: `PixelPets.list()`, `show(key)`, `hide(key)`, `toggle(key)`, `isOn(key)`, `showAll()`, `hideAll()`.
- 켜짐 여부와 위치는 동물마다 localStorage에 저장되어 새로고침 뒤에도 이어진다.
- 동물은 `position: fixed`, `z-index: 5500`(소품은 5499~5500)으로 화면 전체를 돌아다닌다. 그림이 칠해진 픽셀 위에서만 클릭을 받고 나머지 클릭은 아래 페이지로 통과한다.
- 동물 일부만 넣으려면: `python tools/build_web.py out/pets.js cat duck chicken`. 엔진을 쓰는 동물이 없으면 엔진도 빠진다.
- 동작 예시: `web/demo.html`을 브라우저로 연다.
- 다른 라이브러리는 쓰지 않는다. Chromium 95 이상에서 돌도록 문법을 맞춘다(아래 "지켜야 할 것").

## 구조

| 경로 | 역할 |
|---|---|
| `renderer/cat.js`, `renderer/dog.js` | 고양이·강아지. 엔진을 쓰지 않는 독립 스크립트(그림 글자 지도와 행동이 한 파일에 있음) |
| `renderer/petkit.js` | 나머지 동물이 함께 쓰는 엔진: 그리기, 이동, 말풍선, 소품, 드래그, 저장, `window.__pets` 등록. 머리 주석에 def 훅 목록이 있다 |
| `renderer/<동물>.js` | 엔진을 쓰는 동물의 행동(`PetKit.create(def)`) |
| `renderer/sprites/<동물>.js` | 그림 데이터. 생성기가 만든다. 직접 고치지 않는다 |
| `renderer/web.js` | 웹페이지용 호스트(`window.PixelPets`, `data-pixel-pet-toggle`, `.pixel-pet-egg`, `autoShow`) |
| `renderer/host.js`, `main.js`, `preload.js` | 데스크톱 앱 전용(트레이 메뉴, 창의 클릭 통과) |
| `web/pixel-pets.js` | 웹페이지용 묶음 파일. `tools/build_web.py`가 만든다. 직접 고치지 않는다 |
| `tools/<동물>_build.py`, `tools/pixkit.py` | 그림 생성기(파이썬 표준 라이브러리만 씀) |
| `tests/smoke.js` | 가짜 DOM 위에서 웹페이지와 데스크톱 두 경우를 빠르게 돌려 보는 연기 테스트 |

동물끼리는 `window.__pets[key] = { label, isOn, hasState, show(fromRect?), hide, toggle }`로만 바깥과 이어진다. 데스크톱의 `host.js`와 웹의 `web.js` 모두 이 등록부만 본다.

## 고치는 법

- 행동: `renderer/<동물>.js`를 고친다.
- 엔진 동물의 그림: `tools/<동물>_build.py`를 고치고 `python tools/<동물>_build.py`로 `renderer/sprites/<동물>.js`를 다시 만든다.
- 고양이·강아지 그림: `renderer/cat.js`, `renderer/dog.js`의 `FRAMES`·`HANG` 글자 지도를 고친다. `tools/cat_build.py`, `dog_build.py`, `hang_build.py`는 이 글자 지도를 JSON으로 뽑아 주는 생성기다(결과를 파일에 붙여 넣는다).
- 새 동물: 생성기와 행동 스크립트를 만들고 `renderer/index.html`, `tools/build_web.py`의 `KIT_PETS`, `tests/smoke.js`의 `ALL`, README의 동물 표에 더한다.
- 무엇을 고치든 끝나면:
  1. `python tools/build_web.py`로 `web/pixel-pets.js`를 다시 만든다.
  2. `node tests/smoke.js`가 모두 통과하는지 본다.
  3. 아래 금지 문법이 없는지 검색한다.
  4. 그림이나 움직임을 바꿨으면 `web/demo.html`이나 `npm start`로 눈으로 확인한다. 테스트는 그림과 실제 마우스 동작을 보지 못한다.

## 지켜야 할 것

- Chromium 95(사내 Edge 95)에서 돌아야 한다. 다음은 쓰지 않는다.
  - 자바스크립트: `?.`, `??`, `.at(`, `structuredClone`, `findLast`, `replaceAll`
  - CSS: `:has(`, `dvh`/`svh`/`lvh`, `color-mix`, `@container`
  - 검색: `grep -nE '\?\.|\?\?|\.at\(|structuredClone|findLast|replaceAll|:has\(|dvh|color-mix|@container' renderer/*.js web/pixel-pets.js`
- 묶음 파일은 renderer/ 파일을 이어 붙이기만 한다. 사용처마다 다른 값(위쪽 여백, 저장 키)은 코드를 바꾸지 말고 `window.PIXEL_PETS` 설정으로 넘긴다.
- 저장 키 형식(`<prefix><동물>_v1`)을 바꾸면 사용자의 저장된 위치와 켜짐 상태가 사라진다. 바꿔야 하면 `_v2`로 올리고 이유를 README에 적는다.
- 문서와 주석은 한국어로 쓴다.

## 알려진 사용처

- fats-system 터미널(적용 예정): `web/pixel-pets.js`를 `ui/terminal/static/js/`로 복사하고 `topGap: 44`(터미널 상단바), `storagePrefix: "terminal_"`로 쓴다. 이 접두사를 쓰면 터미널에 원래 있던 고양이·강아지의 저장 상태(`terminal_cat_v1`, `terminal_dog_v1`)가 그대로 이어진다.

## 라이선스

아직 정하지 않았다(LICENSE 파일 없음). 정해지기 전에는 저장소 밖으로 배포하지 않는다.
