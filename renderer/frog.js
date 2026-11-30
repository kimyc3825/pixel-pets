// 픽셀 청개구리. 그림은 sprites/frog.js(tools/frog_build.py가 만든다).
// - 웅크렸다가 크게 포물선을 그리며 폴짝 뛴다.
// - 앉아서 눈을 꿈뻑이고, 울음주머니를 부풀려 "개굴개굴" 운다.
// - 가끔 날파리가 날아다닌다. 가까이 오면 노려보다가 혀를 쭉 뻗어 낚아채 꿀꺽 삼킨다(가끔 놓친다). 멀면 폴짝폴짝 다가간다.
// - 커서가 가만히 가까이 있으면 파리인 줄 알고 혀를 날름 뻗어 본다.
// - 커서가 가까이에서 휙 움직이면 "개굴!" 하고 멀리 뛰어 달아난다.
// - 드래그하면 겨드랑이를 잡혀 긴 뒷다리가 축 늘어져 대롱거린다.
(() => {
  const MOUTH = [19.0, 10.0];
  const TONGUE_REACH = 230;
  const STARTLE_DIST = 90;
  const STARTLE_SPEED = 1300;

  let flies = [];
  let tongue = null;

  const style = document.createElement("style");
  style.textContent = `
.pet-frog-tongue {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 5501;
  height: 4px;
  margin-top: -2px;
  border-radius: 2px;
  background: #f2668b;
  box-shadow: 0 0 0 1px #1e2a16;
  transform-origin: 0 50%;
  pointer-events: none;
  display: none;
}
.pet-frog-tongue::after {
  content: "";
  position: absolute;
  right: -4px;
  top: -3px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #f2668b;
  box-shadow: 0 0 0 1px #1e2a16;
}
`;
  document.head.appendChild(style);

  const mouthAt = (p) => p.gridToScreen(MOUTH[0], MOUTH[1]);

  const showTongue = (p, len, angle) => {
    if (!tongue) {
      tongue = document.createElement("div");
      tongue.className = "pet-frog-tongue";
      document.body.appendChild(tongue);
    }
    const [mx, my] = mouthAt(p);
    tongue.style.display = len > 1 ? "block" : "none";
    tongue.style.width = `${Math.round(len)}px`;
    tongue.style.transform = `translate(${Math.round(mx)}px, ${Math.round(my)}px) rotate(${angle}rad)`;
  };
  const hideTongue = () => {
    if (tongue) tongue.style.display = "none";
  };

  const spawnFlies = (p) => {
    const n = Math.floor(p.rand(1, 4));
    for (let i = 0; i < n; i += 1) {
      const fromLeft = Math.random() < 0.5;
      const x = fromLeft ? 4 : window.innerWidth - 20;
      const y = p.rand(60, window.innerHeight - 80);
      const item = p.makeItem("fly0", x, y);
      item.el.style.zIndex = "5502";
      flies.push({ item, vx: fromLeft ? 60 : -60, vy: 0, born: performance.now(), life: p.rand(30000, 50000), caught: false });
    }
  };

  // 날파리는 이리저리 방향을 틀며 붕붕 난다. 수명이 다하면 화면 밖으로 나가 사라진다.
  const stepFlies = (p, now, dt) => {
    flies.forEach((f) => {
      if (f.caught) return;
      const leaving = now - f.born > f.life;
      f.vx += p.rand(-500, 500) * dt;
      f.vy += p.rand(-500, 500) * dt;
      const sp = Math.hypot(f.vx, f.vy);
      const max = leaving ? 160 : 110;
      if (sp > max) {
        f.vx = (f.vx / sp) * max;
        f.vy = (f.vy / sp) * max;
      }
      if (leaving) f.vx += (f.item.x < window.innerWidth / 2 ? -200 : 200) * dt;
      else {
        if (f.item.x < 20) f.vx += 300 * dt;
        if (f.item.x > window.innerWidth - 40) f.vx -= 300 * dt;
        if (f.item.y < 30) f.vy += 300 * dt;
        if (f.item.y > window.innerHeight - 40) f.vy -= 300 * dt;
      }
      f.item.x += f.vx * dt;
      f.item.y += f.vy * dt;
      const wing = Math.floor(now / 45) % 2 ? "fly1" : "fly0";
      if (f.item.name !== wing) p.setItemArt(f.item, wing);
      p.placeItem(f.item);
      if (leaving && (f.item.x < -30 || f.item.x > window.innerWidth + 30)) f.gone = true;
    });
    flies.filter((f) => f.gone).forEach((f) => p.removeItem(f.item));
    flies = flies.filter((f) => !f.gone);
  };

  const nearestFly = (p) => {
    const [mx, my] = mouthAt(p);
    let best = null;
    let bestD = Infinity;
    flies.forEach((f) => {
      if (f.caught) return;
      const [fx, fy] = p.itemCenter(f.item);
      const d = Math.hypot(fx - mx, fy - my);
      if (d < bestD) {
        best = f;
        bestD = d;
      }
    });
    return best ? { fly: best, dist: bestD } : null;
  };

  // 목표(파리나 커서)를 노려본 뒤 혀를 뻗는다.
  const aimAt = (p, target) => {
    p.data.target = target;
    const [tx] = target.kind === "fly" ? p.itemCenter(target.fly.item) : [target.x];
    p.dir = tx >= p.x + p.w / 2 ? 1 : -1;
    p.setMode("aim", target.kind === "fly" ? 300 : 500);
  };

  const targetPoint = (p) => {
    const t = p.data.target;
    if (!t) return null;
    if (t.kind === "fly") return t.fly.caught && !t.mine ? null : p.itemCenter(t.fly.item);
    return [t.x, t.y];
  };

  const hopTo = (p, tx, ty, gait, plan) => {
    p.plan = plan || "";
    p.moveTo(tx, ty, gait || "hop");
  };

  const escape = (p, line) => {
    p.say(line || "개굴!", 900);
    hideTongue();
    let spot = p.spotNear(p.rand(220, 380));
    if (p.mouse) {
      const [cx, cy] = p.center();
      const ang = Math.atan2(cy - p.mouse.y, cx - p.mouse.x) + p.rand(-0.5, 0.5);
      spot = p.clampPoint(p.x + Math.cos(ang) * 320, p.y + Math.sin(ang) * 240);
    }
    hopTo(p, spot[0], spot[1], "leap");
    p.data.calmUntil = performance.now() + 5000;
  };

  const jumpMotion = (height) => (phase) => {
    if (phase < 0.25) return { frame: "crouch", speed: 0, lift: 0 };
    if (phase < 0.85) {
      const q = (phase - 0.25) / 0.6;
      return { frame: q < 0.6 ? "jump0" : "jump1", speed: 2.6, lift: Math.sin(Math.PI * q) * height };
    }
    return { frame: "crouch", speed: 0.2, lift: 0 };
  };

  PetKit.create({
    key: "frog",
    label: "개구리",
    idleFrame: "sit",
    hello: "개굴",
    bye: "개굴개굴!",
    dragLines: ["개굴?!", "(쭈욱)", "(뒷다리 대롱대롱)"],
    hangFrameMs: 260,
    gaits: {
      hop: { speed: 90, frameMs: 100, cycle: ["crouch"], period: 760, motion: jumpMotion(26) },
      leap: { speed: 190, frameMs: 100, cycle: ["crouch"], period: 620, motion: jumpMotion(40) },
    },
    start(p) {
      p.setMode("sit", 1500);
    },
    chooseNext(p) {
      const roll = Math.random();
      if (p.reducedMotion) {
        p.setMode(roll < 0.6 ? "sit" : "sleep", p.rand(4000, 9000));
        return;
      }
      const near = nearestFly(p);
      if (near && near.dist < 650) {
        // 파리 쪽으로 사정거리 안까지 폴짝폴짝 다가간다.
        const [fx, fy] = p.itemCenter(near.fly.item);
        const [cx, cy] = p.center();
        const ang = Math.atan2(fy - cy, fx - cx);
        const stepLen = Math.min(170, Math.max(60, near.dist - 150));
        hopTo(p, p.x + Math.cos(ang) * stepLen, p.y + Math.sin(ang) * stepLen * 0.8, "hop", "stalk");
        return;
      }
      if (roll < 0.1 && p.mouse && p.mouseDist() < TONGUE_REACH && p.mouseSpeed < 60) {
        aimAt(p, { kind: "cursor", x: p.mouse.x, y: p.mouse.y });
      } else if (roll < 0.32) {
        hopTo(p, ...p.spotNear(p.rand(60, 160)), "hop");
      } else if (roll < 0.4) {
        p.data.hops = Math.floor(p.rand(2, 4));
        hopTo(p, ...p.spotNear(p.rand(60, 140)), "hop", "series");
      } else if (roll < 0.55) {
        p.setMode("croak", p.rand(2200, 3800));
        p.say("개굴개굴", 1600);
      } else if (roll < 0.85) {
        p.setMode("sit", p.rand(3000, 7000));
      } else {
        p.setMode("sleep", p.rand(8000, 18000));
      }
    },
    arrive(p, plan) {
      if (plan === "series" && (p.data.hops || 0) > 1) {
        p.data.hops -= 1;
        hopTo(p, ...p.spotNear(p.rand(60, 140)), "hop", "series");
        return;
      }
      p.setMode("sit", plan === "stalk" ? p.rand(300, 700) : p.rand(1500, 4000));
    },
    update(p, now) {
      const t = now - p.modeStart;
      const done = now > p.modeUntil;
      if (p.mode === "sit") {
        if (done) p.next();
        // 앉아 있을 때도 목이 할딱할딱 조금씩 움직인다.
        if (now % 4200 < 160) return "blink";
        return Math.floor(now / 700) % 4 === 0 ? "croak0" : "sit";
      }
      if (p.mode === "croak") {
        if (done) p.setMode("sit", p.rand(1500, 3000));
        return Math.floor(t / 230) % 2 ? "croak1" : "croak0";
      }
      if (p.mode === "sleep") {
        const z = ["z", "zZ", "zZz"][Math.floor(now / 800) % 3];
        if (p.bubbleText() !== z || !p.bubbleShown()) p.say(z, 900);
        if (done) {
          p.say("개굴?", 900);
          p.setMode("sit", 2000);
        }
        return "sleep";
      }
      if (p.mode === "aim") {
        if (!targetPoint(p)) {
          p.setMode("sit", 800);
          return "sit";
        }
        if (done) {
          p.data.lash = { start: now, hit: p.data.target.kind === "fly" ? Math.random() < 0.75 : false };
          p.setMode("lash", 420);
        }
        return "crouch";
      }
      if (p.mode === "lash") {
        // 혀: 0.14초 동안 뻗고, 잠깐 멈췄다가 0.2초 동안 감아 들인다.
        const target = p.data.target;
        const pt = targetPoint(p);
        const [mx, my] = mouthAt(p);
        const aim = pt || p.data.lastPt || [mx + 40 * p.dir, my];
        p.data.lastPt = aim;
        const full = Math.min(TONGUE_REACH, Math.hypot(aim[0] - mx, aim[1] - my));
        const ang = Math.atan2(aim[1] - my, aim[0] - mx);
        let k;
        if (t < 140) k = t / 140;
        else if (t < 220) k = 1;
        else k = Math.max(0, 1 - (t - 220) / 200);
        const len = full * k;
        showTongue(p, len, ang);
        if (t >= 140 && target && target.kind === "fly" && p.data.lash.hit && !target.mine) {
          target.mine = true;
          target.fly.caught = true;
        }
        if (target && target.mine) {
          // 잡은 파리는 혀끝에 붙어 함께 딸려 온다.
          target.fly.item.x = mx + Math.cos(ang) * len - target.fly.item.w / 2;
          target.fly.item.y = my + Math.sin(ang) * len - target.fly.item.h / 2;
          p.placeItem(target.fly.item);
        }
        if (done) {
          hideTongue();
          if (target && target.mine) {
            p.removeItem(target.fly.item);
            flies = flies.filter((f) => f !== target.fly);
            p.say(p.pick(["꿀꺽!", "냠"]), 1100);
            p.setMode("gulp", 900);
          } else if (target && target.kind === "cursor") {
            p.say(p.pick(["날름!", "(파리가 아니네)", "…퉤"]), 1400);
            p.setMode("sit", 2000);
          } else {
            p.say("…", 900);
            p.setMode("sit", 600);
          }
          p.data.target = null;
          p.data.lastPt = null;
        }
        return "tongue";
      }
      if (p.mode === "gulp") {
        if (done) p.setMode("croak", 1600);
        return Math.floor(t / 150) % 2 ? "blink" : "croak1";
      }
      return "sit";
    },
    tick(p, now, dt) {
      stepFlies(p, now, dt);
      if (p.mode === "lash") return;
      if (now > (p.data.calmUntil || 0) && p.mouseDist() < STARTLE_DIST && p.mouseSpeed > STARTLE_SPEED && !p.reducedMotion) {
        escape(p);
        return;
      }
      // 사정거리 안에 파리가 들어오면 하던 일을 멈추고 노린다.
      if ((p.mode === "sit" || p.mode === "croak" || p.mode === "gulp") && now > (p.data.nextLashAt || 0)) {
        const near = nearestFly(p);
        if (near && near.dist < TONGUE_REACH * 0.9) {
          p.data.nextLashAt = now + 900;
          aimAt(p, { kind: "fly", fly: near.fly });
        } else if (near && p.mode === "sit" && now - p.modeStart > 600 && near.dist < 650) {
          p.next();
        }
      }
      if (!p.data.nextFlyAt) p.data.nextFlyAt = now + p.rand(20000, 50000);
      if (now > p.data.nextFlyAt && !p.reducedMotion) {
        p.data.nextFlyAt = now + p.rand(30000, 70000);
        if (!flies.length) spawnFlies(p);
      }
    },
    tap(p) {
      p.faceMouse();
      if (p.mode === "sleep") {
        p.say("…개굴?", 1000);
        p.setMode("sit", 2000);
      } else if (p.mode === "lash" || p.mode === "aim") {
        p.say("(집중)", 800);
      } else if (Math.random() < 0.5) {
        p.setMode("croak", 2200);
        p.say("개굴!", 1000);
      } else {
        escape(p, "개굴!");
      }
    },
    grabbed(p) {
      hideTongue();
      const target = p.data.target;
      if (target && target.mine) {
        target.fly.caught = false;
        target.mine = false;
      }
      p.data.target = null;
    },
    whileDragged(p, now, dt) {
      stepFlies(p, now, dt);
    },
    dropped(p) {
      escape(p, p.pick(["개굴!!", "(폴짝)"]));
    },
    cleanup() {
      flies = [];
      if (tongue) tongue.remove();
      tongue = null;
    },
  });
})();
