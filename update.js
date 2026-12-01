// 데스크톱 앱의 업데이트 확인. git으로 받은 폴더에서만 동작한다.
// - check(): 이 폴더의 커밋(HEAD)을 GitHub main과 비교한다(GitHub compare API, 로그인 불필요).
// - apply(): git pull --ff-only로 받고, package.json·package-lock.json이 바뀌었으면 npm install까지 한다.
// main.js가 트레이 메뉴 "업데이트 확인"에서 부르고, 결과를 대화상자로 보여 준다. Node만 쓰므로 Electron 없이도 시험할 수 있다.
const { execFile } = require("child_process");

const REPO = "kimyc3825/pixel-pets";
const BRANCH = "main";

const run = (cwd, cmd, args) =>
  new Promise((resolve) => {
    // Windows에서 npm은 npm.cmd라 셸을 거쳐야 실행된다.
    const shell = process.platform === "win32" && cmd === "npm";
    execFile(cmd, args, { cwd, windowsHide: true, shell, timeout: 5 * 60 * 1000 }, (error, stdout, stderr) => {
      resolve({ ok: !error, out: String(stdout || "").trim(), err: String(stderr || (error && error.message) || "").trim() });
    });
  });

const firstLine = (text) => String(text || "").split("\n")[0];

// 결과 state
//   latest: 최신이다 / available: 새 커밋이 있다(ahead개, commits 최근 것부터)
//   notGit: git으로 받은 폴더가 아니다 / local: GitHub에 없는 커밋이나 고친 파일이 있어 자동 업데이트를 하지 않는다
//   error: 확인하지 못했다(네트워크, GitHub 응답 오류)
const check = async (cwd, fetchImpl) => {
  const head = await run(cwd, "git", ["rev-parse", "HEAD"]);
  if (!head.ok) return { state: "notGit", message: head.err };
  const local = head.out;
  let res;
  try {
    res = await fetchImpl(`https://api.github.com/repos/${REPO}/compare/${local}...${BRANCH}`, {
      headers: { "User-Agent": "pixel-pets-desktop", Accept: "application/vnd.github+json" },
    });
  } catch (error) {
    return { state: "error", local, message: `GitHub에 연결하지 못했습니다: ${error.message}` };
  }
  // 이 폴더의 커밋이 GitHub에 없으면(직접 고쳐 커밋한 경우) 404가 온다.
  if (res.status === 404) return { state: "local", local, message: "이 폴더에 GitHub에 없는 커밋이 있습니다." };
  if (!res.ok) return { state: "error", local, message: `GitHub 응답 ${res.status}` };
  const cmp = await res.json();
  if (cmp.status === "identical" || cmp.status === "behind" || !cmp.ahead_by) return { state: "latest", local };
  if (cmp.status === "diverged") return { state: "local", local, message: "이 폴더에 GitHub에 없는 커밋이 있습니다." };
  const commits = (cmp.commits || [])
    .slice()
    .reverse()
    .map((c) => ({ sha: c.sha.slice(0, 7), title: firstLine(c.commit && c.commit.message) }));
  return { state: "available", local, ahead: cmp.ahead_by, commits };
};

const apply = async (cwd) => {
  // npm install이 package-lock.json을 다시 쓰는 일이 있다. 그 파일만 바뀌었으면 되돌리고 받는다(받은 뒤 필요하면 다시 설치한다).
  const lock = await run(cwd, "git", ["status", "--porcelain", "--untracked-files=no"]);
  if (lock.ok && lock.out && lock.out.split("\n").every((line) => line.replace(/^\s*\S+\s+/, "") === "package-lock.json")) {
    await run(cwd, "git", ["checkout", "--", "package-lock.json"]);
  }
  const dirty = await run(cwd, "git", ["status", "--porcelain", "--untracked-files=no"]);
  if (!dirty.ok) return { ok: false, message: dirty.err };
  if (dirty.out) return { ok: false, message: `직접 고친 파일이 있어 업데이트하지 않았습니다.\n${dirty.out}` };
  const before = await run(cwd, "git", ["rev-parse", "HEAD"]);
  const pull = await run(cwd, "git", ["pull", "--ff-only", "origin", BRANCH]);
  if (!pull.ok) return { ok: false, message: `받지 못했습니다.\n${pull.err}` };
  const changed = await run(cwd, "git", ["diff", "--name-only", before.out, "HEAD"]);
  const files = changed.out ? changed.out.split("\n") : [];
  if (files.some((f) => f === "package.json" || f === "package-lock.json")) {
    const install = await run(cwd, "npm", ["install", "--no-audit", "--no-fund"]);
    if (!install.ok) return { ok: false, message: `받았지만 npm install이 실패했습니다.\n${install.err}` };
  }
  return { ok: true, files };
};

module.exports = { REPO, check, apply };
