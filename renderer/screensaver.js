// 화면보호기. 켜면 화면 가장자리에서 동물들이 걸어 들어오고, 시간이 지날수록 빨리 늘어나 화면 대부분을 덮는다.
// - 평소 동물(한 종에 한 마리씩)과 따로, 화면 전체 캔버스 한 장에 수백 마리를 가볍게 그린다(30fps).
// - 그림은 평소 동물의 그림과 모습 변형(품종, 털색)을 그대로 쓴다. 고양이·강아지는 window.__petArt, 나머지는 window.PET_SPRITES.
// - 새로 오는 동물은 덜 덮인 곳을 골라 간다. 화면의 COVER_TARGET만큼 덮이거나 MAX_PETS마리가 되면 그만 늘린다.
//   걷다 쉬다를 반복하다가 화면이 찰수록 잠드는 동물이 많아져, 다 차면 대부분 잠든 채 쌓여 있다.
// - 끝날 때는 동물마다 도망간다(FLEE): 비둘기·오리는 날갯짓하며 날아오르고, 고슴도치는 몸을 말아 굴러가고, 나머지는 가까운 옆으로 달리거나 뛰어간다.
// - window.PixelPetsScreensaver.start({ exitOnInput, species }) / stop() / isOn().
//   exitOnInput(기본 true): 시작 2초 뒤부터 마우스를 움직이거나 키를 누르면 끝난다. 데스크톱 앱은 메인 프로세스가 입력을 보고 끄므로 false로 부른다.
//   species: 동물 key 하나(예: "pigeon")를 주면 그 동물만 나온다. 없으면 모든 동물.
// - window.PIXEL_PETS.screensaver = { idleMinutes: 5, species: "cat" }이면 그 페이지에서 그만큼 입력이 없을 때 저절로 켠다(기본은 켜지 않음).
(() => {
  if (window.PixelPetsScreensaver) return;
  const CFG = window.PIXEL_PETS || {};

  const MAX_PETS = 800;
  const COVER_TARGET = 0.9;
  const FRAME_MS = 33;
  const GRACE_MS = 2000;
  // 종마다 걷기·쉬기·잠자기 그림과 속도(px/s). hop은 뛰는 동물의 위아래 높이(px).
  const SPECS = {
    cat: { walk: ["walk0", "walk1", "walk2", "walk3"], frameMs: 140, speed: 55, idle: ["sit", "sit", "blink"], sleep: ["sleep0", "sleep1"] },
    dog: { walk: ["walk0", "walk1", "walk2", "walk3"], frameMs: 130, speed: 60, idle: ["sit", "sitWag"], sleep: ["sleep0", "sleep1"] },
    pigeon: { walk: ["walk0", "walk1", "walk2", "walk3"], frameMs: 120, speed: 40, idle: ["stand", "peck0", "peck1"], sleep: ["sleep0", "sleep1"] },
    squirrel: { walk: ["run0", "run1", "run2", "run3"], frameMs: 70, speed: 110, idle: ["stand", "up", "eat0", "eat1"], sleep: ["sleep0", "sleep1"] },
    rabbit: { walk: ["crouch", "leap", "leap", "land"], frameMs: 120, speed: 70, hop: 10, idle: ["sit", "nose"], sleep: ["flop0", "flop1"] },
    frog: { walk: ["crouch", "jump0", "jump1", "crouch"], frameMs: 130, speed: 60, hop: 12, idle: ["sit", "croak0", "croak1"], sleep: ["sleep"] },
    hedgehog: { walk: ["walk0", "walk1", "walk2", "walk3"], frameMs: 110, speed: 35, idle: ["stand", "sniff0", "sniff1"], sleep: ["ball"] },
    duck: { walk: ["walk0", "walk1"], frameMs: 180, speed: 40, idle: ["stand", "quack", "preen"], sleep: ["rest", "sleep"] },
    chicken: { walk: ["walk0", "walk1"], frameMs: 160, speed: 45, idle: ["stand", "peck0", "peck1"], sleep: ["sleep"] },
  };

  // 끝날 때 도망가는 모습. fly: 위로 날아오름, hop: 뛰는 높이(px), roll: 몸을 말아 굴러감, feather: 날리는 깃털 소품.
  const FLEE = {
    cat: { frames: ["run2", "run1", "run3", "run0"], frameMs: 55, speed: 520 },
    dog: { frames: ["run2", "run1", "run3", "run0"], frameMs: 60, speed: 480 },
    pigeon: { frames: ["fly0", "fly1", "fly2", "fly1"], frameMs: 70, speed: 430, fly: true, feather: "featherS" },
    squirrel: { frames: ["run0", "run1", "run2", "run3"], frameMs: 45, speed: 600 },
    rabbit: { frames: ["crouch", "leap", "leap", "land"], frameMs: 70, speed: 500, hop: 26 },
    frog: { frames: ["crouch", "jump0", "jump1", "crouch"], frameMs: 80, speed: 450, hop: 34 },
    hedgehog: { frames: ["ball"], frameMs: 1000, speed: 430, roll: true },
    duck: { frames: ["flap0", "flap1"], frameMs: 70, speed: 380, fly: true },
    chicken: { frames: ["flap0", "flap1"], frameMs: 60, speed: 420, hop: 16, feather: "featherH" },
  };
  // 도망은 이 시간 안에 끝난다. 그때까지 화면에 남은 동물은 지운다.
  const FLEE_MS = 2200;

  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (items) => items[Math.floor(Math.random() * items.length)];

  // 종별 그림 자료: { frames, palette, variants, reshape? }
  const artOf = (key) => {
    const a = window.__petArt && window.__petArt[key];
    if (a) return { frames: a.BASE_FRAMES, palette: a.BASE_PALETTE, variants: a.VARIANTS, reshape: a.RESHAPE };
    const s = window.PET_SPRITES && window.PET_SPRITES[key];
    if (s && window.PetKit) return { frames: s.frames, palette: s.palette, variants: s.variants || [{ name: "" }], items: s.items };
    return null;
  };
  const species = () =>
    Object.keys(SPECS).filter((key) => {
      const art = artOf(key);
      return art && SPECS[key].walk.every((name) => art.frames[name]);
    });

  // 그림과 함께, 실제로 칠해진 칸의 범위(bbox, 칸 단위)를 둔다. 덮인 정도는 이 범위로 센다.
  const paint = (rows, palette) => {
    const c = document.createElement("canvas");
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -1;
    let y1 = -1;
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x += 1) {
        if (palette[row[x]]) {
          x0 = Math.min(x0, x);
          y0 = Math.min(y0, y);
          x1 = Math.max(x1, x);
          y1 = Math.max(y1, y);
        }
      }
    });
    c.bbox = x1 >= 0 ? { x0, y0, x1: x1 + 1, y1: y1 + 1 } : { x0: 0, y0: 0, x1: rows[0].length, y1: rows.length };
    c.width = rows[0].length;
    c.height = rows.length;
    const cx = c.getContext("2d");
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x += 1) {
        const color = palette[row[x]];
        if (color) {
          cx.fillStyle = color;
          cx.fillRect(x, y, 1, 1);
        }
      }
    });
    return c;
  };
  // 종·모습별로 한 번만 그려 둔다.
  const cache = {};
  const spritesFor = (key, variant) => {
    const id = `${key}|${variant.name}`;
    if (cache[id]) return cache[id];
    const art = artOf(key);
    const V = window.PixelPetVariants;
    const frames = art.reshape && V ? V.reshape(art.frames, variant, art.reshape) : art.frames;
    const palette = Object.assign({}, art.palette, variant.palette || {});
    const spec = SPECS[key];
    const out = {};
    const flee = FLEE[key];
    spec.walk.concat(spec.idle, spec.sleep, flee.frames).forEach((name) => {
      if (frames[name] && !out[name]) out[name] = paint(frames[name], palette);
    });
    if (flee.feather && art.items && art.items[flee.feather]) out[flee.feather] = paint(art.items[flee.feather], palette);
    cache[id] = out;
    return out;
  };

  let canvas = null;
  let ctx = null;
  let rafId = 0;
  let pets = [];
  let started = 0;
  let lastStep = 0;
  let nextSpawn = 0;
  let spawnGap = 2000;
  let covered = 0;
  let nextCoverCheck = 0;
  let full = false;
  let keys = [];
  let exitOnInput = true;
  let firstMouse = null;
  let viewW = 0;
  let viewH = 0;
  let leavingAt = 0;
  let feathers = [];

  // 덮인 정도: 24px 칸의 가운데가 어떤 동물의 칠해진 범위 안에 들면 덮였다고 센다.
  const CELL = 24;
  // 지금 그리는 그림의 칠해진 범위(화면 좌표). 그림은 발 위치(아래 가운데)를 맞춰 그린다.
  const boxOf = (p) => {
    const sprite = p.sprites[p.frame] || p.sprites[p.spec.walk[0]];
    const b = sprite.bbox;
    const left = p.x + (p.w - sprite.width * p.scale) / 2;
    const top = p.y + p.h - sprite.height * p.scale;
    const fx0 = p.dir < 0 ? sprite.width - b.x1 : b.x0;
    const fx1 = p.dir < 0 ? sprite.width - b.x0 : b.x1;
    return [left + fx0 * p.scale, top + b.y0 * p.scale, left + fx1 * p.scale, top + b.y1 * p.scale];
  };
  const coverage = () => {
    const cols = Math.ceil(viewW / CELL);
    const rowsN = Math.ceil(viewH / CELL);
    if (!cols || !rowsN) return 0;
    const hit = new Uint8Array(cols * rowsN);
    pets.forEach((p) => {
      const [bx0, by0, bx1, by1] = boxOf(p);
      const x0 = Math.max(0, Math.ceil(bx0 / CELL - 0.5));
      const x1 = Math.min(cols - 1, Math.floor(bx1 / CELL - 0.5));
      const y0 = Math.max(0, Math.ceil(by0 / CELL - 0.5));
      const y1 = Math.min(rowsN - 1, Math.floor(by1 / CELL - 0.5));
      for (let r = y0; r <= y1; r += 1) for (let c = x0; c <= x1; c += 1) hit[r * cols + c] = 1;
    });
    let n = 0;
    for (let i = 0; i < hit.length; i += 1) n += hit[i];
    return n / hit.length;
  };
  // 무작위 후보 몇 곳 가운데 동물이 가장 적게 겹친 곳을 고른다.
  const emptySpot = (w, h) => {
    let best = null;
    let bestN = Infinity;
    for (let i = 0; i < 8; i += 1) {
      const x = rand(-w * 0.2, viewW - w * 0.8);
      const y = rand(-h * 0.2, viewH - h * 0.8);
      const cx = x + w / 2;
      const cy = y + h / 2;
      let n = 0;
      for (let j = 0; j < pets.length; j += 1) {
        const p = pets[j];
        if (cx > p.tx + 0.15 * p.w && cx < p.tx + 0.85 * p.w && cy > p.ty + 0.3 * p.h && cy < p.ty + p.h) n += 1;
      }
      if (n < bestN) {
        best = [x, y];
        bestN = n;
      }
    }
    return best;
  };

  const spawn = (now) => {
    const key = pick(keys);
    const art = artOf(key);
    const V = window.PixelPetVariants;
    const variant = V ? V.pick(art.variants) : art.variants[0];
    const sprites = spritesFor(key, variant);
    const spec = SPECS[key];
    // 나중에 오는 동물일수록 크게 그려 적은 수로도 화면을 덮는다(100마리부터 한 칸, 250마리부터 두 칸 키울 수 있음).
    const base = variant.scale || 3;
    const grow = pets.length > 250 ? pick([1, 2, 2]) : pets.length > 100 ? pick([0, 1, 1]) : 0;
    const scale = base + grow;
    const first = sprites[spec.walk[0]];
    const w = first.width * scale;
    const h = first.height * scale;
    const fromLeft = Math.random() < 0.5;
    const p = {
      key,
      spec,
      sprites,
      scale,
      w,
      h,
      x: fromLeft ? -w : viewW,
      y: rand(0, Math.max(0, viewH - h)),
      dir: fromLeft ? 1 : -1,
      mode: "walk",
      until: 0,
      phase: Math.random() * 10,
      tx: 0,
      ty: 0,
      frame: spec.walk[0],
    };
    [p.tx, p.ty] = emptySpot(w, h);
    pets.push(p);
    return now;
  };

  const choose = (p, now) => {
    // 화면이 찰수록 잠드는 쪽을 더 자주 고른다.
    const fill = Math.min(1, covered / COVER_TARGET);
    const r = Math.random();
    // 잠든 그림은 납작해서 덜 가리므로, 다 찬 뒤에도 절반쯤은 앉거나 서 있게 둔다.
    if (r < 0.1 + 0.4 * fill * fill) {
      p.mode = "sleep";
      p.until = now + rand(20000, 60000);
    } else if (r < 0.6) {
      p.mode = "idle";
      p.until = now + rand(1500, 5000);
    } else {
      p.mode = "walk";
      [p.tx, p.ty] = emptySpot(p.w, p.h);
    }
  };

  const frameOf = (p, now) => {
    const spec = p.spec;
    if (p.mode === "flee") {
      // 놀라서 잠깐 멈칫한 뒤 도망 그림으로 바뀐다.
      if (now - leavingAt < p.delay) return spec.idle[0];
      const f = p.flee.frames.filter((name) => p.sprites[name]);
      return f.length ? f[Math.floor(now / p.flee.frameMs + p.phase) % f.length] : spec.walk[Math.floor(now / 60) % spec.walk.length];
    }
    if (p.mode === "walk") return spec.walk[Math.floor(now / spec.frameMs + p.phase) % spec.walk.length];
    if (p.mode === "idle") return spec.idle[Math.floor(now / 700 + p.phase) % spec.idle.length];
    return spec.sleep[Math.floor(now / 1300 + p.phase) % spec.sleep.length];
  };

  const resize = () => {
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;
    ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
  };

  const step = (now) => {
    rafId = window.requestAnimationFrame(step);
    if (now - lastStep < FRAME_MS) return;
    const dt = lastStep ? Math.min(0.1, (now - lastStep) / 1000) : 0;
    lastStep = now;
    if (leavingAt) {
      fleeStep(now, dt);
      return;
    }
    if (!full && now >= nextSpawn) {
      // 처음엔 2초에 한 마리, 갈수록 간격이 줄어 0.25초까지 빨라진다(약 2~3분이면 화면이 찬다).
      spawn(now);
      spawnGap = Math.max(250, spawnGap * 0.97);
      nextSpawn = now + spawnGap;
    }
    if (now >= nextCoverCheck) {
      covered = coverage();
      full = covered >= COVER_TARGET || pets.length >= MAX_PETS;
      nextCoverCheck = now + 1000;
    }
    pets.forEach((p) => {
      if (p.mode === "walk") {
        const dx = p.tx - p.x;
        const dy = p.ty - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 2) {
          choose(p, now);
        } else {
          const move = Math.min(dist, p.spec.speed * (p.scale / 3) * dt);
          p.x += (dx / dist) * move;
          p.y += (dy / dist) * move;
          if (Math.abs(dx) > 1) p.dir = dx > 0 ? 1 : -1;
        }
      } else if (now > p.until) {
        choose(p, now);
      }
    });
    draw(now);
  };

  const draw = (now) => {
    // 아래쪽 동물이 위쪽 동물을 가리도록 발 위치 순서로 그린다.
    pets.sort((a, b) => a.y + a.h - (b.y + b.h));
    ctx.clearRect(0, 0, viewW, viewH);
    pets.forEach((p) => {
      p.frame = frameOf(p, now);
      const sprite = p.sprites[p.frame] || p.sprites[p.spec.walk[0]];
      const w = sprite.width * p.scale;
      const h = sprite.height * p.scale;
      let hop = 0;
      if (p.mode === "walk" && p.spec.hop) hop = Math.abs(Math.sin(now / 160 + p.phase)) * p.spec.hop;
      if (p.mode === "flee" && p.flee.hop && now - leavingAt >= p.delay) hop = Math.abs(Math.sin(now / 95 + p.phase)) * p.flee.hop * (p.scale / 3);
      const x = Math.round(p.x + (p.w - w) / 2);
      const y = Math.round(p.y + p.h - h - hop);
      if (p.spin) {
        // 굴러가는 고슴도치: 그림 가운데를 축으로 돌린다.
        ctx.save();
        ctx.translate(x + w / 2, y + h / 2);
        ctx.rotate(p.spin * p.dir);
        if (p.dir < 0) ctx.scale(-1, 1);
        ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
        ctx.restore();
      } else if (p.dir < 0) {
        ctx.save();
        ctx.translate(x + w, y);
        ctx.scale(-1, 1);
        ctx.drawImage(sprite, 0, 0, w, h);
        ctx.restore();
      } else {
        ctx.drawImage(sprite, x, y, w, h);
      }
    });
    feathers.forEach((f) => {
      if (now < f.born) return;
      const w = f.sprite.width * f.scale;
      const h = f.sprite.height * f.scale;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, (f.born + 1800 - now) / 600));
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.drawImage(f.sprite, -w / 2, -h / 2, w, h);
      ctx.restore();
    });
  };

  const finish = () => {
    window.cancelAnimationFrame(rafId);
    if (canvas) canvas.remove();
    canvas = null;
    leavingAt = 0;
    pets = [];
    feathers = [];
  };

  const fleeStep = (now, dt) => {
    const t = now - leavingAt;
    pets.forEach((p) => {
      if (t < p.delay) return;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.flee.fly) p.vy -= 90 * dt;
      if (p.flee.roll) p.spin += (Math.abs(p.vx) * dt) / (p.h / 2);
    });
    feathers.forEach((f) => {
      if (now < f.born) return;
      f.vy = Math.min(45, f.vy + 60 * dt);
      f.vx *= 1 - Math.min(1, 1.5 * dt);
      f.x += (f.vx + Math.sin(now / 250 + f.rot) * 18) * dt;
      f.y += f.vy * dt;
      f.rot += dt * 1.5;
    });
    pets = pets.filter((p) => p.x + p.w > -40 && p.x < viewW + 40 && p.y + p.h > -40 && p.y < viewH + 40);
    feathers = feathers.filter((f) => now < f.born + 1800);
    if (t > FLEE_MS || (!pets.length && !feathers.length)) {
      finish();
      return;
    }
    draw(now);
  };

  const onInput = (event) => {
    if (!canvas || !exitOnInput || performance.now() - started < GRACE_MS) return;
    if (event.type === "mousemove" || event.type === "pointermove") {
      // 손이 살짝 떨린 정도로는 끄지 않는다.
      if (!firstMouse) {
        firstMouse = { x: event.clientX, y: event.clientY };
        return;
      }
      if (Math.hypot(event.clientX - firstMouse.x, event.clientY - firstMouse.y) < 24) return;
    }
    stop();
  };
  const INPUTS = ["mousemove", "pointermove", "pointerdown", "keydown", "wheel", "touchstart"];

  const start = (opts) => {
    if (canvas && !leavingAt) return;
    // 도망가는 중에 다시 켜면 남은 동물을 바로 치우고 새로 시작한다.
    if (canvas) finish();
    keys = species();
    const only = (opts && opts.species) || (CFG.screensaver && CFG.screensaver.species);
    if (only && keys.indexOf(only) >= 0) keys = [only];
    if (!keys.length) return;
    exitOnInput = !(opts && opts.exitOnInput === false);
    canvas = document.createElement("canvas");
    canvas.className = "pixel-pet-saver";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:fixed;left:0;top:0;z-index:5480;pointer-events:none;opacity:0;transition:opacity 0.6s";
    document.body.appendChild(canvas);
    resize();
    window.setTimeout(() => {
      if (canvas) canvas.style.opacity = "1";
    }, 20);
    pets = [];
    feathers = [];
    leavingAt = 0;
    started = performance.now();
    lastStep = 0;
    nextSpawn = 0;
    spawnGap = 2000;
    covered = 0;
    nextCoverCheck = 0;
    full = false;
    firstMouse = null;
    window.addEventListener("resize", resize);
    INPUTS.forEach((type) => document.addEventListener(type, onInput, true));
    rafId = window.requestAnimationFrame(step);
  };

  // 끄기: 동물마다 화면 가운데에서 먼 쪽으로 도망가게 하고, 다 나가거나 FLEE_MS가 지나면 캔버스를 지운다.
  const stop = () => {
    if (!canvas || leavingAt) return;
    leavingAt = performance.now();
    window.removeEventListener("resize", resize);
    INPUTS.forEach((type) => document.removeEventListener(type, onInput, true));
    const cx = viewW / 2;
    const cy = viewH / 2;
    pets.forEach((p) => {
      const f = FLEE[p.key];
      const away = p.x + p.w / 2 >= cx ? 1 : -1;
      let vx;
      let vy;
      if (f.fly) {
        vx = away * rand(0.4, 0.9);
        vy = -rand(0.7, 1.0);
      } else {
        vx = away;
        vy = ((p.y + p.h / 2 - cy) / viewH) * rand(0.2, 0.6);
      }
      const n = Math.hypot(vx, vy);
      const speed = f.speed * rand(0.85, 1.2) * (p.scale / 3);
      p.mode = "flee";
      p.flee = f;
      p.delay = rand(0, 350);
      p.vx = (vx / n) * speed;
      p.vy = (vy / n) * speed;
      p.dir = vx >= 0 ? 1 : -1;
      p.spin = 0;
      if (f.feather && p.sprites[f.feather] && feathers.length < 60 && Math.random() < 0.4) {
        feathers.push({
          sprite: p.sprites[f.feather],
          scale: p.scale,
          x: p.x + p.w / 2,
          y: p.y + p.h / 2,
          vx: rand(-40, 40),
          vy: rand(-50, -10),
          rot: rand(0, 6.28),
          born: leavingAt + p.delay,
        });
      }
    });
  };

  window.PixelPetsScreensaver = {
    start,
    stop,
    isOn: () => !!canvas && !leavingAt,
    // 점검용: 지금 마릿수, 덮인 비율, 나온 동물 종류, 도망 중인지.
    stats: () => ({
      pets: pets.length,
      covered,
      full,
      leaving: !!leavingAt,
      species: pets.reduce((acc, p) => (acc.indexOf(p.key) >= 0 ? acc : acc.concat(p.key)), []),
    }),
    // 도망가는 데 걸리는 최대 시간(ms). 데스크톱 앱이 창을 원래 크기로 줄이기 전에 기다린다.
    FLEE_MS,
  };

  // 페이지에서 정한 시간만큼 입력이 없으면 저절로 켠다.
  const idleMinutes = CFG.screensaver && Number(CFG.screensaver.idleMinutes);
  if (idleMinutes > 0) {
    let lastInput = Date.now();
    INPUTS.forEach((type) =>
      document.addEventListener(
        type,
        () => {
          lastInput = Date.now();
        },
        { passive: true, capture: true },
      ),
    );
    window.setInterval(() => {
      if (!canvas && Date.now() - lastInput >= idleMinutes * 60000) start();
    }, 5000);
  }
})();
