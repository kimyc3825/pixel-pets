# Pixel Pets

바탕화면 위를 돌아다니는 픽셀 고양이와 강아지. Windows용 Electron 앱이다.

## 실행

```
npm install
npm start
```

- 작업 표시줄 오른쪽 트레이에 고양이 머리 아이콘이 생긴다. 오른쪽 클릭 메뉴에서 고양이·강아지를 켜고 끄거나 종료한다.
- 처음 실행하면 둘 다 나온다. 다음부터는 마지막 켜짐 상태와 위치를 이어 간다.

## 조작

- 동물 그림 위에서만 클릭을 받는다. 나머지 화면은 클릭이 바탕화면이나 다른 프로그램으로 그대로 간다.
- 누르기: 고양이는 말풍선으로 반응하고, 1.2초 안에 세 번 누르면 와다다로 도망간다. 강아지는 배를 보이거나 공을 물고 온다.
- 공 놀이: 강아지가 커서 근처에 내려놓은 공을 누르면 던져진다. 강아지가 물어와 커서를 따라와 다시 내려놓는다.
- 드래그: 고양이는 목덜미를 잡혀 축 늘어지고, 강아지는 꼬리를 잡혀 거꾸로 데롱거린다.
- 동물을 눌러도 쓰던 프로그램의 입력 포커스는 그대로 남는다.

## 구조

| 파일 | 역할 |
|---|---|
| `main.js` | 주 모니터 작업 영역을 덮는 투명 창, 클릭 통과 전환, 트레이 메뉴 |
| `preload.js` | 화면과 메인 프로세스 사이 통로 |
| `renderer/host.js` | 동물들의 마우스 위치 보고를 모아 클릭 통과를 켜고 끔, 트레이 명령 전달 |
| `renderer/cat.js`, `renderer/dog.js` | 동물 그림과 행동. 직접 고치지 말고 아래처럼 다시 만든다 |
| `tools/` | 그림 생성기와 변환 스크립트 |

## 그림과 행동 고치기

고양이·강아지의 원본은 fats-system 터미널의 `ui/terminal/static/js/terminal_cat.js`, `terminal_dog.js`다.
원본을 고친 뒤 아래로 데스크톱용을 다시 만든다.

```
python tools/adapt_from_terminal.py <terminal_cat.js 경로> <terminal_dog.js 경로>
```

그림 글자 지도는 `tools/cat_build.py`, `tools/dog_build.py`, `tools/hang_build.py`로 만든다(외부 패키지 없음).
트레이 아이콘은 `python tools/make_icon.py`로 다시 만든다.

## 알려진 제약

- 주 모니터 한 대만 덮는다.
- 이 개발 PC(Windows 11 26300, Electron 33)에서는 Electron의 정상 종료가 끝나지 않아, 종료할 때 위치를 저장한 뒤 `taskkill`로 자기 프로세스를 끝낸다(`main.js`의 `quitApp`).
- 실행 파일(.exe)로 묶는 설정은 아직 없다.
