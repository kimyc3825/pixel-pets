// Pixel Pets 데스크톱 오버레이의 메인 프로세스.
// 주 모니터 작업 영역(작업 표시줄 제외) 전체를 덮는 투명 창을 항상 위에 띄우고, 고양이·강아지는 그 안의 웹 화면(renderer/)이 그린다.
// 창은 평소 클릭을 통과시킨다(setIgnoreMouseEvents + forward). 마우스가 동물이나 공 위에 오면 화면 쪽에서
// set-clickable을 보내 그때만 클릭을 받는다. forward 덕분에 통과 중에도 마우스 이동은 화면에 전달된다.
// 창은 포커스를 받지 않는다(focusable: false). 동물을 눌러도 쓰던 프로그램의 입력 포커스가 그대로 남는다.
// 켜고 끄기, 화면보호기, 업데이트 확인, 로그인할 때 자동 실행, 종료는 작업 표시줄 트레이 아이콘 메뉴로 한다.
const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, dialog, net, powerMonitor } = require("electron");
const fs = require("fs");
const path = require("path");
const updater = require("./update");

let win = null;
let tray = null;
// 화면이 보고한 동물 목록: [{ key, label(모습 이름 포함), name(동물 이름), on }]. 트레이 메뉴의 체크 항목이 된다.
let petList = [];
let quitting = false;

if (!app.requestSingleInstanceLock()) {
  app.quit();
}

// 화면보호기가 도는 동안에는 작업 표시줄까지 덮도록 화면 전체로 넓힌다.
let saverOn = false;
const fitToWorkArea = () => {
  if (!win) return;
  const display = screen.getPrimaryDisplay();
  win.setBounds(saverOn ? display.bounds : display.workArea);
};

// 설정 파일(사용자 데이터 폴더의 settings.json). 화면보호기 자동 시작 시간(분, 0이면 안 함)과 나올 동물(빈 값이면 모든 동물)을 둔다.
const SETTINGS_FILE = () => path.join(app.getPath("userData"), "settings.json");
let settings = { saverIdleMinutes: 0, saverSpecies: "" };
const loadSettings = () => {
  try {
    settings = Object.assign(settings, JSON.parse(fs.readFileSync(SETTINGS_FILE(), "utf8")));
  } catch (error) {
    // 처음 실행이면 파일이 없다.
  }
};
const saveSettings = () => {
  try {
    fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(settings, null, 1));
  } catch (error) {
    // 저장하지 못해도 이번 실행 동안은 메뉴에서 고른 값을 쓴다.
  }
};

const createWindow = () => {
  const { workArea } = screen.getPrimaryDisplay();
  win = new BrowserWindow({
    ...workArea,
    transparent: true,
    backgroundColor: "#00000000",
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    focusable: false,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  win.setAlwaysOnTop(true, "screen-saver");
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, "renderer", "index.html"));
  win.once("ready-to-show", () => win.showInactive());

  if (process.env.PIXEL_PETS_TEST_RESTART_MS) {
    // 점검용: 몇 초 뒤 업데이트 뒤와 같은 방식으로 다시 시작한다. 다시 뜬 앱에는 이 값이 넘어가지 않는다.
    const ms = Number(process.env.PIXEL_PETS_TEST_RESTART_MS);
    delete process.env.PIXEL_PETS_TEST_RESTART_MS;
    setTimeout(() => restartApp(), ms);
  }

  if (process.env.PIXEL_PETS_SNAPSHOT) {
    // 점검용: 몇 초 뒤 이 창이 그린 내용만 PNG로 저장하고 끈다(다른 프로그램 화면은 담기지 않는다).
    setTimeout(async () => {
      const image = await win.webContents.capturePage();
      require("fs").writeFileSync(process.env.PIXEL_PETS_SNAPSHOT, image.toPNG());
      quitApp();
    }, Number(process.env.PIXEL_PETS_SNAPSHOT_MS || 5000));
  }
};

const send = (command) => {
  if (win) win.webContents.send("command", command);
};

// 이 PC(Windows 11 26300, Electron 33)에서는 app.quit()·app.exit()·process.exit()는 물론 자기 자신에게 보내는 SIGKILL로도
// 프로세스가 끝나지 않았다. 아무 창도 없는 최소 앱에서도 같았다(2026-11-30 확인). 바깥 프로세스(taskkill)로 끄면 바로 끝난다.
// app.exit()을 먼저 부르면 그 안에서 멈춰 뒤의 타이머도 돌지 않는다. 그래서 화면에 위치 저장을 시키고
// 트레이 아이콘을 지운 뒤 바로 taskkill로 자기 프로세스 묶음(화면·GPU 프로세스 포함)을 끝낸다.
const quitApp = () => {
  if (quitting) return;
  quitting = true;
  send("save");
  setTimeout(() => {
    if (tray) tray.destroy();
    if (process.platform !== "win32") {
      // Windows가 아닌 곳에서는 taskkill이 없다. 정상 종료를 쓴다(macOS·Linux에서는 아직 확인하지 않았다).
      app.exit(0);
      return;
    }
    require("child_process")
      .spawn("taskkill", ["/PID", String(process.pid), "/T", "/F"], { detached: true, stdio: "ignore", windowsHide: true })
      .unref();
  }, 300);
};

// 위치를 저장하고 새 프로세스로 다시 띄운 뒤 지금 프로세스를 끝낸다(업데이트 뒤).
// 새 프로세스가 단일 실행 잠금에 걸리지 않도록 2초 쉬었다 띄운다.
const restartApp = () => {
  delete process.env.PIXEL_PETS_ONLY;
  if (process.platform === "win32") {
    // 종료는 taskkill /T(자식 프로세스까지)라서, 다시 띄울 프로세스가 이 앱의 자식이면 같이 끝나 버린다.
    // 그래서 바깥 PowerShell이 안쪽 PowerShell(2초 쉬고 앱을 띄움)을 따로 띄우고 바로 끝나게 한 뒤, 바깥이 끝나면 종료한다.
    const q = (text) => `'${String(text).replace(/'/g, "''")}'`;
    const appPath = app.getAppPath();
    const inner = `Start-Sleep -Seconds 2; Start-Process -FilePath ${q(process.execPath)} -ArgumentList ${q(`"${appPath}"`)} -WorkingDirectory ${q(appPath)}`;
    const encoded = Buffer.from(inner, "utf16le").toString("base64");
    const outer = `Start-Process powershell.exe -WindowStyle Hidden -ArgumentList '-NoProfile','-EncodedCommand','${encoded}'`;
    const child = require("child_process").spawn("powershell.exe", ["-NoProfile", "-WindowStyle", "Hidden", "-Command", outer], {
      stdio: "ignore",
      windowsHide: true,
    });
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      quitApp();
    };
    child.on("exit", finish);
    child.on("error", finish);
    setTimeout(finish, 8000);
  } else {
    app.relaunch();
    quitApp();
  }
};

let checking = false;
const checkForUpdate = async () => {
  if (checking) return;
  checking = true;
  try {
    const result = await updater.check(app.getAppPath(), (url, opts) => net.fetch(url, opts));
    const here = result.local ? `지금 버전: ${result.local.slice(0, 7)}` : "";
    if (result.state === "latest") {
      await dialog.showMessageBox({ type: "info", title: "Pixel Pets", message: "최신 버전입니다.", detail: here });
    } else if (result.state === "available") {
      const list = result.commits.slice(0, 8).map((c) => `· ${c.title}`).join("\n");
      const more = result.commits.length > 8 ? `\n외 ${result.commits.length - 8}개` : "";
      const { response } = await dialog.showMessageBox({
        type: "question",
        title: "Pixel Pets",
        message: `새 버전이 있습니다(변경 ${result.ahead}개).`,
        detail: `${here}\n\n${list}${more}`,
        buttons: ["업데이트하고 다시 시작", "나중에"],
        defaultId: 0,
        cancelId: 1,
      });
      if (response === 0) {
        const applied = await updater.apply(app.getAppPath());
        if (applied.ok) restartApp();
        else await dialog.showMessageBox({ type: "warning", title: "Pixel Pets", message: "업데이트하지 못했습니다.", detail: applied.message });
      }
    } else if (result.state === "notGit") {
      await dialog.showMessageBox({
        type: "info",
        title: "Pixel Pets",
        message: "git으로 받은 폴더가 아니라 자동으로 업데이트할 수 없습니다.",
        detail: `https://github.com/${updater.REPO} 에서 새로 받아 주세요.`,
      });
    } else {
      await dialog.showMessageBox({
        type: result.state === "local" ? "info" : "warning",
        title: "Pixel Pets",
        message: result.state === "local" ? "자동 업데이트를 하지 않았습니다." : "업데이트를 확인하지 못했습니다.",
        detail: [result.message, here].filter(Boolean).join("\n"),
      });
    }
  } finally {
    checking = false;
  }
};

// ---------- 화면보호기 ----------
// 켜고 끄기는 메인 프로세스가 정한다. 창은 포커스를 받지 않아 키 입력을 못 보므로, 시스템 유휴 시간(마지막 키·마우스 입력 뒤 경과 초)으로 판단한다.
// - 자동 시작: settings.saverIdleMinutes분 동안 입력이 없으면 켠다(0이면 켜지 않음).
// - 끄기: 켠 지 3초가 지난 뒤 입력이 있으면(유휴 시간이 1초 미만) 끈다. 메뉴로 켠 직후 마우스를 치우는 동안은 끄지 않는다.
let saverStartedAt = 0;
const startSaver = () => {
  if (saverOn || !win) return;
  saverOn = true;
  saverStartedAt = Date.now();
  fitToWorkArea();
  send(`saver:start:${settings.saverSpecies || ""}`);
};
const stopSaver = () => {
  if (!saverOn) return;
  saverOn = false;
  send("saver:stop");
  // 동물들이 도망가는 시간(최대 2.2초)이 지난 뒤 창을 원래 크기로 줄인다. 그 사이에 다시 켜졌으면 줄이지 않는다.
  setTimeout(() => {
    if (!saverOn) fitToWorkArea();
  }, 2500);
};
const watchIdle = () => {
  setInterval(() => {
    const idle = powerMonitor.getSystemIdleTime();
    if (saverOn) {
      if (Date.now() - saverStartedAt > 3000 && idle < 1) stopSaver();
    } else if (settings.saverIdleMinutes > 0 && idle >= settings.saverIdleMinutes * 60) {
      startSaver();
    }
  }, 1000);
};
const SAVER_CHOICES = [0, 3, 5, 10, 30];

// Windows 로그인할 때 자동 실행. npm start로 띄운 개발 실행이라 electron.exe에 앱 폴더를 인자로 넘겨 등록한다.
const loginItem = () => ({ path: process.execPath, args: [app.getAppPath()] });
const autoStartOn = () => app.getLoginItemSettings(loginItem()).openAtLogin;
const setAutoStart = (on) => app.setLoginItemSettings({ ...loginItem(), openAtLogin: !!on });

const buildMenu = () => {
  if (!tray) return;
  const autoStart =
    process.platform === "win32"
      ? [
          {
            label: "Windows 로그인할 때 자동 실행",
            type: "checkbox",
            checked: autoStartOn(),
            click: (item) => {
              setAutoStart(item.checked);
              buildMenu();
            },
          },
          { type: "separator" },
        ]
      : [];
  tray.setContextMenu(
    Menu.buildFromTemplate([
      ...petList.map((pet) => ({
        label: pet.label,
        type: "checkbox",
        checked: pet.on,
        click: () => send(`${pet.key}:toggle`),
      })),
      { type: "separator" },
      { label: "모두 켜기", click: () => send("all:show") },
      { label: "모두 끄기", click: () => send("all:hide") },
      { type: "separator" },
      {
        label: "화면보호기",
        submenu: [
          { label: "지금 시작", click: startSaver },
          { type: "separator" },
          {
            label: "나올 동물",
            submenu: [{ key: "", name: "모든 동물" }].concat(petList.map((pet) => ({ key: pet.key, name: pet.name }))).map((choice) => ({
              label: choice.name,
              type: "radio",
              checked: (settings.saverSpecies || "") === choice.key,
              click: () => {
                settings.saverSpecies = choice.key;
                saveSettings();
              },
            })),
          },
          { type: "separator" },
          ...SAVER_CHOICES.map((minutes) => ({
            label: minutes ? `자리를 비우고 ${minutes}분 뒤 자동 시작` : "자동 시작 안 함",
            type: "radio",
            checked: settings.saverIdleMinutes === minutes,
            click: () => {
              settings.saverIdleMinutes = minutes;
              saveSettings();
            },
          })),
        ],
      },
      { label: "업데이트 확인…", click: checkForUpdate },
      ...autoStart,
      { label: "종료", click: quitApp },
    ]),
  );
};

ipcMain.on("set-clickable", (_event, clickable) => {
  if (win) win.setIgnoreMouseEvents(!clickable, { forward: true });
});

// PIXEL_PETS_ONLY=dog,cat 으로 켜면 처음 한 번 그 동물들만 켜고 나머지는 끈다(저장된 켜짐 상태도 그렇게 바뀐다).
let onlyPending = process.env.PIXEL_PETS_ONLY || "";

ipcMain.on("pets-state", (_event, list) => {
  if (!Array.isArray(list)) return;
  if (onlyPending) {
    send(`only:${onlyPending}`);
    onlyPending = "";
  }
  petList = list.map((pet) => ({ key: String(pet.key), label: String(pet.label), name: String(pet.name || pet.label), on: !!pet.on }));
  buildMenu();
});

app.whenReady().then(() => {
  loadSettings();
  createWindow();
  watchIdle();
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, "assets", "tray.png")));
  tray.setToolTip("Pixel Pets");
  buildMenu();
  screen.on("display-metrics-changed", fitToWorkArea);
  screen.on("display-added", fitToWorkArea);
  screen.on("display-removed", fitToWorkArea);
});

app.on("window-all-closed", quitApp);
app.on("before-quit", (event) => {
  // 다른 경로(Windows 로그오프 등)로 끝낼 때도 같은 방식으로 끝낸다.
  event.preventDefault();
  quitApp();
});
