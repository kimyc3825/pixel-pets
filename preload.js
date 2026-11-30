// 웹 화면(renderer)이 메인 프로세스와 주고받는 통로. 클릭 통과 전환, 트레이 명령 수신, 켜짐 상태 보고만 연다.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("petsHost", {
  setClickable: (clickable) => ipcRenderer.send("set-clickable", !!clickable),
  reportState: (state) => ipcRenderer.send("pets-state", state),
  onCommand: (callback) => ipcRenderer.on("command", (_event, command) => callback(command)),
});
