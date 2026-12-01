// 고양이·강아지를 뺀 동물들이 함께 쓰는 엔진. 고양이·강아지는 먼저 만든 독립 스크립트라 이 엔진을 쓰지 않는다.
// 동물 스크립트는 PetKit.create(def)에 그림(window.PET_SPRITES[key])과 행동 함수만 넘긴다.
// 엔진이 맡는 것: 그리기와 좌우 반전, 이동(gait), 말풍선, 소품, 드래그(매달린 그림과 감쇠 진자 흔들림),
// 누르기와 드래그 구분, 클릭 통과 보고, 위치 저장, 트레이 켜고 끄기 등록.
//
// def 필드
//   key, label, hello, bye, dragLines, hangFrameMs
//   gaits: { 이름: { speed, frameMs, cycle(배열이나 (p)=>배열), period?, motion?(phase, p) => {frame, speed, lift} } }
//   start(p, restored)  켤 때 첫 행동. restored는 저장된 위치에서 이어 가는지
//   chooseNext(p)       할 일이 끝났을 때 다음 행동
//   update(p, now, dt)  엔진이 모르는 mode의 그림 이름을 돌려준다(행동 진행도 여기서)
//   track(p, now)       move 중 매 프레임. 목표 갱신, {frame, lift}로 그림과 높이를 덮어쓸 수 있다
//   arrive(p, plan)     move 목표에 닿았을 때
//   tick(p, now, dt)    매 프레임 항상(소품 생성 타이머, 놀람 감지 등)
//   tap(p, event)       눌렀다 뗐을 때
//   grabbed(p)          드래그 시작, whileDragged(p, now, dt) 매달린 동안 매 프레임, dropped(p) 내려놓은 뒤, cleanup(p) 끌 때 소품 정리
(() => {
  if (window.PetKit) return;

  const SCALE = 3;
  const EDGE = 8;
  // 페이지가 스크립트보다 먼저 window.PIXEL_PETS = { topGap, storagePrefix }를 정하면 그 값을 쓴다.
  const CFG = window.PIXEL_PETS || {};
  const TOP_GAP = typeof CFG.topGap === "number" ? CFG.topGap : 8;
  const STORAGE_PREFIX = CFG.storagePrefix || "pixel_pets_";

  const style = document.createElement("style");
  style.textContent = `
.pet-root {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 5500;
  pointer-events: none;
  transition: opacity 0.6s;
  will-change: transform;
}
.pet-root canvas {
  position: absolute;
  left: 0;
  top: 0;
  display: block;
  image-rendering: pixelated;
  pointer-events: none;
  cursor: grab;
  touch-action: none;
}
.pet-bubble {
  position: absolute;
  left: 50%;
  bottom: 100%;
  transform: translateX(-50%);
  padding: 2px 7px;
  border: 1px solid #2b1d14;
  border-radius: 8px;
  background: #fffaf0;
  color: #2b1d14;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.4;
  white-space: nowrap;
  opacity: 0;
  transition: opacity 0.2s;
}
.pet-bubble.is-shown {
  opacity: 1;
}
.pet-item {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 5499;
  pointer-events: none;
  will-change: transform;
  transition: opacity 0.5s;
}
.pet-item canvas {
  display: block;
  image-rendering: pixelated;
}
.pet-item.is-new canvas {
  animation: pet-pop 0.35s ease-out;
}
@keyframes pet-pop {
  0% { transform: scale(0); }
  70% { transform: scale(1.3); }
  100% { transform: scale(1); }
}
.pet-puff {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 5498;
  width: 6px;
  height: 6px;
  pointer-events: none;
  animation: pet-puff var(--puff-ms, 0.55s) ease-out forwards;
}
@keyframes pet-puff {
  from { opacity: 0.95; transform: translate(var(--puff-x), var(--puff-y)) scale(1); }
  to { opacity: 0; transform: translate(calc(var(--puff-x) + var(--puff-dx)), calc(var(--puff-y) + var(--puff-dy))) scale(var(--puff-grow, 1.8)); }
}
`;
  document.head.appendChild(style);

  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (items) => items[Math.floor(Math.random() * items.length)];
  const reducedMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const paint = (rows, palette) => {
    const sprite = document.createElement("canvas");
    sprite.width = rows[0].length;
    sprite.height = rows.length;
    const sctx = sprite.getContext("2d");
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x += 1) {
        const color = palette[row[x]];
        if (color && row[x] !== ".") {
          sctx.fillStyle = color;
          sctx.fillRect(x, y, 1, 1);
        }
      }
    });
    return sprite;
  };

  const create = (def) => {
    const art = window.PET_SPRITES && window.PET_SPRITES[def.key];
    if (!art) return;
    const W = art.W;
    const H = art.H;
    const FRAMES = art.frames;
    const HANG = art.hang;
    const HANG_ANCHOR_Y = (art.hangAnchorRow + 0.5) * SCALE;
    const STORAGE_KEY = `${STORAGE_PREFIX}${def.key}_v1`;
    const sprites = {};
    // 색 변형(art.variants: [{ name, weight, palette }]). 켤 때 하나 고르고 저장해 두며, 껐다 켤 때만 새로 고른다.
    const VARIANTS = art.variants && art.variants.length ? art.variants : [{ name: "" }];
    let variant = VARIANTS[0];
    let palette = art.palette;

    let root = null;
    let canvas = null;
    let ctx = null;
    let bubble = null;
    let rafId = 0;
    let last = 0;
    let shownFrame = "";
    let shownSize = "";
    let shownTransform = null;
    let shownPointer = "";
    let drawX = 0;
    let drawY = 0;
    let bubbleUntil = 0;
    let press = null;
    let drag = null;
    let suppressClickUntil = 0;
    let lastMouse = null;
    const items = new Set();

    // 행동 스크립트에 넘기는 상태와 도구. x·y는 그림 왼쪽 위(화면 좌표), dir은 1이 오른쪽.
    const p = {
      key: def.key,
      W,
      H,
      SCALE,
      w: W * SCALE,
      h: H * SCALE,
      x: 0,
      y: 0,
      tx: 0,
      ty: 0,
      dir: 1,
      mode: "off",
      modeStart: 0,
      modeUntil: 0,
      moveStart: 0,
      gait: "",
      plan: "",
      mouse: null,
      mouseSpeed: 0,
      lift: 0,
      spin: 0,
      data: {},
      reducedMotion,
      rand,
      pick,
      art,
    };

    // 점검용: 시험 코드가 window.__petKitDebug를 만들어 두면 내부 상태를 들여다볼 수 있다.
    if (window.__petKitDebug) window.__petKitDebug[def.key] = p;

    const bounds = () => ({
      minX: EDGE,
      minY: TOP_GAP,
      maxX: Math.max(EDGE, window.innerWidth - p.w - EDGE),
      maxY: Math.max(TOP_GAP, window.innerHeight - p.h - EDGE),
    });
    p.bounds = bounds;
    p.clampPoint = (px, py) => {
      const b = bounds();
      return [Math.min(b.maxX, Math.max(b.minX, px)), Math.min(b.maxY, Math.max(b.minY, py))];
    };
    p.randomSpot = () => {
      const b = bounds();
      return [rand(b.minX, b.maxX), rand(b.minY, b.maxY)];
    };
    // 지금 자리에서 dist만큼 떨어진 아무 곳(화면 안).
    p.spotNear = (dist) => {
      const angle = rand(0, Math.PI * 2);
      return p.clampPoint(p.x + Math.cos(angle) * dist, p.y + Math.sin(angle) * dist * 0.7);
    };
    p.center = () => [p.x + p.w / 2, p.y + p.h / 2];
    p.mouseDist = () => {
      if (!p.mouse) return Infinity;
      const [cx, cy] = p.center();
      return Math.hypot(p.mouse.x - cx, p.mouse.y - cy);
    };
    p.faceMouse = () => {
      if (p.mouse) p.dir = p.mouse.x >= p.x + p.w / 2 ? 1 : -1;
    };
    p.next = () => def.chooseNext(p);
    p.setMode = (next, ms) => {
      p.mode = next;
      p.modeStart = performance.now();
      p.modeUntil = p.modeStart + (ms || 0);
    };
    p.moveTo = (px, py, gait) => {
      [p.tx, p.ty] = p.clampPoint(px, py);
      p.gait = gait;
      p.moveStart = performance.now();
      p.setMode("move");
    };
    p.say = (text, ms) => {
      if (!bubble) return;
      bubble.textContent = text;
      bubble.classList.add("is-shown");
      bubbleUntil = performance.now() + ms;
    };
    p.bubbleText = () => (bubble ? bubble.textContent : "");
    p.bubbleShown = () => !!bubbleUntil;
    // 그림 칸 좌표(오른쪽을 볼 때)를 화면 좌표로. 왼쪽을 보면 좌우를 바꾼다.
    p.gridToScreen = (gx, gy, facing) => {
      const f = facing === undefined ? p.dir : facing;
      return [p.x + (f > 0 ? gx : W - gx) * SCALE, p.y + gy * SCALE];
    };
    // 그림 칸 (gx, gy)를 화면 (cx, cy)에 두려면 서야 할 좌표.
    p.standFor = (gx, gy, cx, cy, facing) => [cx - (facing > 0 ? gx : W - gx) * SCALE, cy - gy * SCALE];

    // ---------- 소품 ----------
    p.makeItem = (name, cx, cy) => {
      const rows = art.items[name];
      const el = document.createElement("div");
      el.className = "pet-item is-new";
      const itemCanvas = paint(rows, palette);
      itemCanvas.style.width = `${rows[0].length * SCALE}px`;
      itemCanvas.style.height = `${rows.length * SCALE}px`;
      el.appendChild(itemCanvas);
      document.body.appendChild(el);
      window.setTimeout(() => el.classList.remove("is-new"), 400);
      const item = { name, el, canvas: itemCanvas, w: rows[0].length * SCALE, h: rows.length * SCALE, x: 0, y: 0, data: {} };
      item.x = cx - item.w / 2;
      item.y = cy - item.h / 2;
      p.placeItem(item);
      items.add(item);
      return item;
    };
    p.placeItem = (item, rotate) => {
      item.el.style.transform = `translate(${Math.round(item.x)}px, ${Math.round(item.y)}px)${rotate ? ` rotate(${rotate}deg)` : ""}`;
    };
    p.setItemArt = (item, name) => {
      const rows = art.items[name];
      const next = paint(rows, palette);
      item.canvas.width = next.width;
      item.canvas.height = next.height;
      item.canvas.getContext("2d").drawImage(next, 0, 0);
      item.name = name;
    };
    p.removeItem = (item, fade) => {
      if (!item || !items.has(item)) return;
      items.delete(item);
      if (fade) {
        item.el.style.opacity = "0";
        window.setTimeout(() => item.el.remove(), 550);
      } else {
        item.el.remove();
      }
    };
    p.itemCenter = (item) => [item.x + item.w / 2, item.y + item.h / 2];
    // 깃털처럼 흔들리며 떨어지다 사라지는 소품. 엔진이 움직이고 지운다.
    // vx·vy로 처음에 튀어 나가고(위로 뜨려면 vy를 음수로), 공기 저항에 느려진 뒤 fall 속도로 흔들리며 내려앉는다.
    p.drift = (name, cx, cy, opts) => {
      const item = p.makeItem(name, cx, cy);
      item.drift = Object.assign(
        { vx: 0, vy: 0, fall: 28, gravity: 140, sway: 12, swayHz: 3.2, ms: 3200, phase: rand(0, Math.PI * 2) },
        opts || {},
        { start: performance.now(), px: item.x, py: item.y },
      );
      return item;
    };
    // 먼지, 껍질 부스러기 같은 작은 점.
    p.puff = (px, py, color, dx, dy, opts) => {
      const o = opts || {};
      const dot = document.createElement("div");
      dot.className = "pet-puff";
      dot.style.background = color;
      if (o.size) {
        dot.style.width = `${o.size}px`;
        dot.style.height = `${o.size}px`;
      }
      dot.style.setProperty("--puff-x", `${Math.round(px)}px`);
      dot.style.setProperty("--puff-y", `${Math.round(py)}px`);
      dot.style.setProperty("--puff-dx", `${Math.round(dx)}px`);
      dot.style.setProperty("--puff-dy", `${Math.round(dy)}px`);
      if (o.ms) dot.style.setProperty("--puff-ms", `${o.ms / 1000}s`);
      if (o.grow !== undefined) dot.style.setProperty("--puff-grow", String(o.grow));
      document.body.appendChild(dot);
      window.setTimeout(() => dot.remove(), (o.ms || 550) + 100);
    };

    const readState = () => {
      try {
        return JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null") || {};
      } catch (error) {
        return {};
      }
    };
    const writeState = (state) => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (error) {
        // 저장소를 못 쓰면 이번 실행에서만 산다.
      }
    };

    const reportHover = (on) => {
      if (window.__petsHover) window.__petsHover(def.key, !!on);
    };

    const draw = (frame) => {
      const sprite = sprites[frame] || sprites[def.idleFrame];
      const hanging = !!HANG[frame];
      if (frame !== shownFrame) {
        const size = `${sprite.width}x${sprite.height}`;
        if (size !== shownSize) {
          // 매달린 그림은 크기가 다르다. 캔버스 크기를 바꾸고 동물 칸 가운데에 맞춘다.
          canvas.width = sprite.width;
          canvas.height = sprite.height;
          canvas.style.width = `${sprite.width * SCALE}px`;
          canvas.style.height = `${sprite.height * SCALE}px`;
          canvas.style.left = `${((W - sprite.width) * SCALE) / 2}px`;
          canvas.style.transformOrigin = hanging ? `50% ${HANG_ANCHOR_Y}px` : "50% 60%";
          shownSize = size;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(sprite, 0, 0);
        shownFrame = frame;
      }
      // 그림은 오른쪽을 본다. 왼쪽으로 갈 때는 캔버스만 뒤집어 말풍선 글자는 그대로 둔다.
      const flip = p.dir < 0 && !hanging ? "scaleX(-1)" : "";
      const turn = hanging && drag ? `rotate(${drag.angle.toFixed(1)}deg)` : p.spin ? `rotate(${p.spin.toFixed(1)}deg)` : "";
      const transform = `${turn} ${flip}`.trim();
      if (transform !== shownTransform) {
        canvas.style.transform = transform;
        shownTransform = transform;
      }
      drawX = p.x;
      drawY = p.y - p.lift;
      root.style.transform = `translate(${Math.round(drawX)}px, ${Math.round(drawY)}px)`;
    };

    // 마우스가 그림이 칠해진 칸(주변 1칸 포함) 위에 있는지 본다. 좌우 반전과 높이(lift)를 반영한다.
    const opaqueAt = (cx, cy) => {
      const rows = FRAMES[shownFrame];
      if (!rows) return false;
      let gx = Math.floor((cx - drawX) / SCALE);
      const gy = Math.floor((cy - drawY) / SCALE);
      if (p.dir < 0) gx = W - 1 - gx;
      for (let oy = -1; oy <= 1; oy += 1) {
        const row = rows[gy + oy];
        if (!row) continue;
        for (let ox = -1; ox <= 1; ox += 1) {
          const c = row[gx + ox];
          if (c && c !== ".") return true;
        }
      }
      return false;
    };

    const updateHover = () => {
      const on = !!(press || drag || (p.mouse && p.mode !== "leave" && opaqueAt(p.mouse.x, p.mouse.y)));
      const value = on ? "auto" : "none";
      if (value !== shownPointer) {
        canvas.style.pointerEvents = value;
        shownPointer = value;
        reportHover(on);
      }
    };

    const gaitFrames = (spec) => (typeof spec.cycle === "function" ? spec.cycle(p) : spec.cycle);

    const stepItems = (now, dt) => {
      items.forEach((item) => {
        if (!item.drift) return;
        const d = item.drift;
        const t = (now - d.start) / 1000;
        d.vx -= d.vx * Math.min(1, 2.2 * dt);
        d.vy = Math.min(d.fall, d.vy + d.gravity * dt);
        d.px += d.vx * dt;
        d.py += d.vy * dt;
        // 떨어질 때만 좌우로 하늘거린다(튀어 오르는 동안은 흔들림을 줄인다).
        const settle = Math.max(0, Math.min(1, (d.vy + 20) / (d.fall + 20)));
        const wave = Math.sin(t * d.swayHz + d.phase);
        item.x = d.px + wave * d.sway * settle;
        item.y = d.py;
        p.placeItem(item, wave * 30 * settle + d.vx * 0.15);
        if (now - d.start > d.ms) p.removeItem(item, true);
      });
    };

    const step = (now) => {
      if (!root) return;
      rafId = window.requestAnimationFrame(step);
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (p.mouse && lastMouse && dt > 0) {
        const v = Math.hypot(p.mouse.x - lastMouse.x, p.mouse.y - lastMouse.y) / dt;
        p.mouseSpeed += (v - p.mouseSpeed) * 0.35;
      } else {
        p.mouseSpeed *= 0.8;
      }
      lastMouse = p.mouse ? { x: p.mouse.x, y: p.mouse.y } : null;
      p.lift = 0;
      p.spin = 0;
      stepItems(now, dt);
      if (def.tick && p.mode !== "leave" && p.mode !== "drag") def.tick(p, now, dt);
      if (def.whileDragged && p.mode === "drag") def.whileDragged(p, now, dt);

      let frame = def.idleFrame;
      if (p.mode === "move") {
        const spec = def.gaits[p.gait];
        const override = def.track ? def.track(p, now) : null;
        const dx = p.tx - p.x;
        const dy = p.ty - p.y;
        const dist = Math.hypot(dx, dy);
        let speed = spec.speed;
        const cycle = gaitFrames(spec);
        frame = cycle[Math.floor(now / spec.frameMs) % cycle.length];
        if (spec.motion) {
          const phase = ((now - p.moveStart) % spec.period) / spec.period;
          const m = spec.motion(phase, p);
          frame = m.frame;
          speed *= m.speed;
          p.lift = m.lift || 0;
        }
        if (override) {
          if (override.frame) frame = override.frame;
          if (override.lift !== undefined) p.lift = override.lift;
        }
        if (dist < 3) {
          const plan = p.plan;
          p.plan = "";
          p.lift = 0;
          def.arrive(p, plan);
          if (p.mode === "move") frame = gaitFrames(def.gaits[p.gait])[0];
          else frame = def.update(p, now, dt) || def.idleFrame;
        } else {
          const move = Math.min(dist, speed * dt);
          p.x += (dx / dist) * move;
          p.y += (dy / dist) * move;
          if (Math.abs(dx) > 1) p.dir = dx > 0 ? 1 : -1;
        }
      } else if (p.mode === "drag") {
        const px = p.mouse ? p.mouse.x : p.x + p.w / 2;
        const py = p.mouse ? p.mouse.y : p.y + HANG_ANCHOR_Y;
        const vx = dt > 0 ? (px - drag.lastX) / dt : 0;
        drag.lastX = px;
        drag.vx += (vx - drag.vx) * 0.3;
        // 손을 빨리 옮기면 몸이 반대쪽으로 쏠렸다가 흔들리며 제자리로 돌아온다(감쇠 진자).
        const target = Math.max(-35, Math.min(35, -drag.vx * 0.05));
        drag.omega += ((target - drag.angle) * 90 - drag.omega * 5) * dt;
        drag.angle = Math.max(-55, Math.min(55, drag.angle + drag.omega * dt));
        p.x = px - p.w / 2;
        p.y = py - HANG_ANCHOR_Y;
        frame = Math.floor(now / (def.hangFrameMs || 140)) % 2 ? "hang1" : "hang0";
      } else if (p.mode === "drop") {
        frame = def.idleFrame;
        if (now > p.modeUntil) {
          if (def.dropped) def.dropped(p);
          else def.chooseNext(p);
        }
      } else if (p.mode === "leave") {
        frame = def.idleFrame;
      } else {
        frame = def.update(p, now, dt) || def.idleFrame;
      }

      if (bubbleUntil && now > bubbleUntil) {
        bubble.classList.remove("is-shown");
        bubbleUntil = 0;
      }
      draw(frame);
      updateHover();
    };

    const spawn = (state) => {
      if (root) return;
      const V = window.PixelPetVariants;
      const next = V ? V.choose(def.key, VARIANTS, state.variant) : VARIANTS[0];
      if (next !== variant || !sprites[def.idleFrame]) {
        variant = next;
        palette = Object.assign({}, art.palette, variant.palette || {});
        Object.keys(FRAMES).forEach((name) => {
          sprites[name] = paint(FRAMES[name], palette);
        });
        Object.keys(HANG).forEach((name) => {
          sprites[name] = paint(HANG[name], palette);
        });
      }
      p.variant = variant.name;
      root = document.createElement("div");
      root.className = "pet-root";
      root.style.width = `${p.w}px`;
      root.style.height = `${p.h}px`;
      root.setAttribute("aria-hidden", "true");
      canvas = document.createElement("canvas");
      ctx = canvas.getContext("2d");
      canvas.addEventListener("pointerdown", onDown);
      canvas.addEventListener("pointermove", onMove);
      canvas.addEventListener("pointerup", onUp);
      canvas.addEventListener("pointercancel", onCancel);
      canvas.addEventListener("lostpointercapture", onCancel);
      bubble = document.createElement("span");
      bubble.className = "pet-bubble";
      root.appendChild(bubble);
      root.appendChild(canvas);
      document.body.appendChild(root);
      p.x = Number(state.x);
      p.y = Number(state.y);
      const restored = Number.isFinite(p.x) && Number.isFinite(p.y);
      if (!restored) [p.x, p.y] = p.randomSpot();
      [p.x, p.y] = p.clampPoint(p.x, p.y);
      p.dir = state.dir === -1 ? -1 : 1;
      p.data = {};
      p.plan = "";
      p.gait = Object.keys(def.gaits)[0];
      shownFrame = "";
      shownSize = "";
      shownTransform = null;
      shownPointer = "";
      press = null;
      drag = null;
      last = 0;
      if (def.hello) p.say(def.hello, 1200);
      if (def.start) def.start(p, restored);
      else def.chooseNext(p);
      rafId = window.requestAnimationFrame(step);
    };

    const despawn = () => {
      if (!root) return;
      p.setMode("leave");
      if (def.bye) p.say(def.bye, 900);
      const leaving = root;
      const leavingItems = Array.from(items);
      window.setTimeout(() => {
        leaving.style.opacity = "0";
        leavingItems.forEach((item) => {
          item.el.style.opacity = "0";
        });
      }, 500);
      window.setTimeout(() => {
        window.cancelAnimationFrame(rafId);
        leaving.remove();
        leavingItems.forEach((item) => p.removeItem(item));
        if (def.cleanup) def.cleanup(p);
        reportHover(false);
        if (root === leaving) {
          root = null;
          p.mode = "off";
        }
      }, 1200);
    };

    const saveState = () => {
      if (root && p.mode !== "leave") {
        writeState({ on: true, x: Math.round(p.x), y: Math.round(p.y), dir: p.dir, variant: variant.name });
      }
    };

    const startDrag = () => {
      drag = { angle: 0, omega: 0, vx: 0, lastX: p.mouse ? p.mouse.x : p.x + p.w / 2 };
      p.plan = "";
      if (def.grabbed) def.grabbed(p);
      p.setMode("drag");
      if (def.dragLines) p.say(pick(def.dragLines), 1400);
      canvas.style.cursor = "grabbing";
    };

    const endDrag = () => {
      // 매달린 그림의 아래쪽 높이에 내려선다.
      p.y += (HANG.hang0.length - H) * SCALE;
      drag = null;
      canvas.style.cursor = "";
      [p.x, p.y] = p.clampPoint(p.x, p.y);
      p.setMode("drop", 250);
    };

    // 누른 채 5px 넘게 움직이면 드래그, 그 전에 떼면 누르기(tap)로 본다.
    // 포인터 캡처를 잡아 두므로 손을 뗄 때 마우스가 다른 것 위에 있어도 그쪽은 눌리지 않는다.
    const onDown = (event) => {
      if (event.button !== 0 || !root || p.mode === "leave") return;
      event.preventDefault();
      event.stopPropagation();
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch (error) {
        // 캡처를 못 잡아도 드래그는 캔버스 위에서 계속된다.
      }
      press = { id: event.pointerId, x: event.clientX, y: event.clientY };
    };
    const onMove = (event) => {
      if (!press || event.pointerId !== press.id) return;
      p.mouse = { x: event.clientX, y: event.clientY };
      if (!drag && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5) startDrag();
    };
    const onUp = (event) => {
      if (!press || event.pointerId !== press.id) return;
      event.preventDefault();
      event.stopPropagation();
      press = null;
      suppressClickUntil = performance.now() + 400;
      try {
        canvas.releasePointerCapture(event.pointerId);
      } catch (error) {
        // 이미 풀렸으면 그대로 둔다.
      }
      if (drag) endDrag();
      else if (def.tap) def.tap(p, event);
    };
    const onCancel = () => {
      press = null;
      if (drag) endDrag();
    };
    const onClickCapture = (event) => {
      if (performance.now() < suppressClickUntil) {
        suppressClickUntil = 0;
        event.preventDefault();
        event.stopPropagation();
      }
    };

    const start = () => {
      document.addEventListener("click", onClickCapture, true);
      const track = (event) => {
        p.mouse = { x: event.clientX, y: event.clientY };
      };
      document.addEventListener("pointermove", track, { passive: true });
      // 클릭이 통과되는 동안에는 mousemove만 전달될 수 있다.
      document.addEventListener("mousemove", track, { passive: true });
      window.addEventListener("resize", () => {
        if (root) [p.x, p.y] = p.clampPoint(p.x, p.y);
      });
      window.addEventListener("pagehide", saveState);
      window.addEventListener("beforeunload", saveState);
      window.__pets = window.__pets || {};
      const api = {
        label: def.label,
        variant: () => (root ? variant.name : ""),
        isOn: () => !!root && p.mode !== "leave",
        hasState: () => readState().on !== undefined,
        show: () => {
          if (root) return;
          writeState({ on: true });
          spawn({});
        },
        hide: () => {
          if (!root || p.mode === "leave") return;
          writeState({ on: false });
          despawn();
        },
        toggle: () => {
          if (root && p.mode !== "leave") api.hide();
          else api.show();
        },
      };
      window.__pets[def.key] = api;
      const state = readState();
      if (state.on) spawn(state);
    };

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
  };

  window.PetKit = { create, SCALE };
})();
