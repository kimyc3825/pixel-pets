// 픽셀 비둘기. 그림은 sprites/pigeon.js(tools/pigeon_build.py가 만든다).
// - 고개를 앞뒤로 까딱이며 걷고, 바닥을 콕콕 쪼며 돌아다닌다.
// - 목을 부풀리고 꽁지를 끌며 빙글 돌면서 "구구구" 운다.
// - 커서가 가까이에서 빠르게 움직이거나 누르면 "푸드덕" 날아올라 다른 곳에 내려앉고, 깃털과 솜털이 확 흩날린 뒤 하늘하늘 떨어진다.
// - 가끔 빵부스러기가 흩뿌려진다. 멀면 날아가고 가까우면 걸어가 하나씩 쪼아 먹는다.
// - 볕을 쬐듯 몸을 동그랗게 부풀려 쉬거나 졸고, 날개 속을 다듬는다.
// - 드래그하면 등을 잡혀 날개를 퍼덕이며 깃털이 계속 빠진다(세게 흔들수록 더). 놓으면 날아 도망간다.
(() => {
  const BEAK_PECK = [18.0, 14.0];
  const STARTLE_DIST = 80;
  const STARTLE_SPEED = 1300;

  let crumbList = [];

  const nearestCrumb = (p) => {
    let best = null;
    let bestD = Infinity;
    const [cx, cy] = p.center();
    crumbList.forEach((c) => {
      const [ix, iy] = p.itemCenter(c);
      const d = Math.hypot(ix - cx, iy - cy);
      if (d < bestD) {
        best = c;
        bestD = d;
      }
    });
    return best;
  };

  // 부리가 부스러기에 닿게 서는 자리.
  const standAtCrumb = (p, crumb) => {
    const [cx, cy] = p.itemCenter(crumb);
    const facing = cx >= p.x + p.w / 2 ? 1 : -1;
    return { facing, spot: p.standFor(BEAK_PECK[0], BEAK_PECK[1], cx, cy, facing) };
  };

  const fly = (p, tx, ty, plan) => {
    p.plan = plan || "";
    p.data.flyFrom = [p.x, p.y];
    p.moveTo(tx, ty, "fly");
    p.data.flyDist = Math.max(1, Math.hypot(p.tx - p.x, p.ty - p.y));
  };

  // 깃털을 흩뿌린다. 화면에 너무 많이 쌓이지 않게 동시에 떠 있는 깃털 수를 제한한다.
  const MAX_FEATHERS = 18;
  let feathers = [];
  const shed = (p, count, power) => {
    if (p.reducedMotion) return;
    feathers = feathers.filter((f) => f.el.isConnected !== false && !f.el.removed && f.el.style.opacity !== "0");
    const [cx, cy] = p.center();
    for (let i = 0; i < count && feathers.length < MAX_FEATHERS; i += 1) {
      const kind = p.pick(["feather", "feather", "featherK", "featherS", "featherS", "down"]);
      const light = kind === "down" || kind === "featherS";
      feathers.push(
        p.drift(kind, cx + p.rand(-14, 14), cy + p.rand(-10, 6), {
          vx: p.rand(-1, 1) * power * 1.2,
          vy: -p.rand(0.3, 1) * power,
          fall: light ? p.rand(12, 20) : p.rand(20, 32),
          gravity: light ? 90 : 140,
          sway: light ? p.rand(14, 22) : p.rand(8, 16),
          swayHz: p.rand(2.4, 4),
          ms: p.rand(4200, 6500),
        }),
      );
    }
  };

  const takeOff = (p, line) => {
    p.say(line || p.pick(["푸드덕!", "구구?!", "푸드덕"]), 1100);
    const [cx, cy] = p.center();
    shed(p, Math.floor(p.rand(6, 10)), 170);
    for (let i = 0; i < 4; i += 1) p.puff(cx + p.rand(-12, 12), p.y + p.h - 6, "#d8d2c4", p.rand(-18, 18), p.rand(-10, -2));
    let spot = null;
    for (let i = 0; i < 8; i += 1) {
      const s = p.spotNear(p.rand(260, 560));
      if (!p.mouse || Math.hypot(s[0] - p.mouse.x, s[1] - p.mouse.y) > 220) {
        spot = s;
        break;
      }
    }
    fly(p, ...(spot || p.randomSpot()), "landed");
    p.data.calmUntil = performance.now() + 6000;
  };

  const goForCrumbs = (p) => {
    const crumb = nearestCrumb(p);
    if (!crumb) return false;
    const { spot } = standAtCrumb(p, crumb);
    const far = Math.hypot(spot[0] - p.x, spot[1] - p.y) > 260;
    if (far) fly(p, spot[0], spot[1], "crumb");
    else {
      p.plan = "crumb";
      p.moveTo(spot[0], spot[1], "hurry");
    }
    return true;
  };

  const spawnCrumbs = (p) => {
    const b = p.bounds();
    const cx = p.rand(b.minX + 40, b.maxX + p.w - 40);
    const cy = p.rand(b.minY + p.h, b.maxY + p.h - 10);
    const n = Math.floor(p.rand(3, 6));
    for (let i = 0; i < n; i += 1) {
      crumbList.push(p.makeItem(p.pick(["crumb0", "crumb1", "crumb2"]), cx + p.rand(-40, 40), cy + p.rand(-16, 16)));
    }
  };

  PetKit.create({
    key: "pigeon",
    label: "비둘기",
    idleFrame: "stand",
    hello: "구구",
    bye: "구구!",
    dragLines: ["푸드덕!", "구구구?!", "(퍼덕퍼덕)"],
    hangFrameMs: 90,
    gaits: {
      walk: { speed: 30, frameMs: 150, cycle: ["walk0", "walk1", "walk2", "walk3"] },
      hurry: { speed: 70, frameMs: 90, cycle: ["walk0", "walk1", "walk2", "walk3"] },
      fly: { speed: 300, frameMs: 70, cycle: ["fly0", "fly1", "fly2", "fly1"] },
    },
    start(p, restored) {
      if (restored || p.reducedMotion) {
        p.setMode("stand", 1500);
        return;
      }
      // 처음 나올 때는 화면 위쪽 가장자리에서 날아 들어온다.
      const [tx, ty] = p.randomSpot();
      p.x = Math.random() < 0.5 ? p.bounds().minX : p.bounds().maxX;
      p.y = p.bounds().minY;
      fly(p, tx, ty, "landed");
    },
    chooseNext(p) {
      if (crumbList.length && !p.reducedMotion && goForCrumbs(p)) return;
      const roll = Math.random();
      if (p.reducedMotion) {
        p.setMode(roll < 0.5 ? "stand" : "loaf", p.rand(4000, 9000));
        return;
      }
      if (roll < 0.3) {
        p.plan = "forage";
        p.data.forage = Math.floor(p.rand(2, 5));
        p.moveTo(...p.spotNear(p.rand(30, 90)), "walk");
      } else if (roll < 0.45) {
        p.moveTo(...p.spotNear(p.rand(80, 220)), "walk");
      } else if (roll < 0.55) {
        p.setMode("coo", p.rand(2600, 4200));
        p.say("구구 구구", 1600);
      } else if (roll < 0.63) {
        fly(p, ...p.randomSpot(), "landed");
      } else if (roll < 0.72) {
        p.setMode("preen", p.rand(2500, 4000));
      } else if (roll < 0.85) {
        p.setMode("stand", p.rand(2500, 5000));
      } else if (roll < 0.94) {
        p.setMode("loaf", p.rand(5000, 9000));
      } else {
        p.setMode("sleep", p.rand(9000, 20000));
      }
    },
    track(p) {
      if (p.gait !== "fly") return null;
      // 거리에 비례한 높이로 포물선을 그리며 날고, 끝 무렵에는 발을 내리고 내려앉는다.
      const left = Math.hypot(p.tx - p.x, p.ty - p.y);
      const prog = 1 - Math.min(1, left / p.data.flyDist);
      const lift = Math.sin(Math.PI * prog) * Math.min(150, p.data.flyDist * 0.35);
      if (prog > 0.85) return { frame: "land", lift };
      return { lift };
    },
    arrive(p, plan) {
      if (plan === "landed") {
        p.setMode("stand", p.rand(1200, 2500));
        if (Math.random() < 0.5) shed(p, Math.floor(p.rand(1, 3)), 50);
        if (Math.random() < 0.3) p.say("구구", 900);
      } else if (plan === "forage") {
        p.setMode("peck", p.rand(1200, 2600));
      } else if (plan === "crumb") {
        const crumb = nearestCrumb(p);
        if (!crumb) {
          p.setMode("stand", 1500);
          return;
        }
        const { facing } = standAtCrumb(p, crumb);
        p.dir = facing;
        p.data.eating = crumb;
        p.setMode("eat", 900);
      } else {
        p.setMode("stand", p.rand(1500, 3000));
      }
    },
    update(p, now) {
      const t = now - p.modeStart;
      if (p.mode === "stand") {
        if (now > p.modeUntil) p.next();
        return now % 3200 < 140 ? "blink" : "stand";
      }
      if (p.mode === "peck") {
        if (now > p.modeUntil) {
          p.data.forage = (p.data.forage || 0) - 1;
          if (p.data.forage > 0) {
            p.plan = "forage";
            p.moveTo(...p.spotNear(p.rand(25, 70)), "walk");
            return "walk0";
          }
          p.next();
        }
        return Math.floor(t / 180) % 3 === 0 ? "peck1" : "peck0";
      }
      if (p.mode === "eat") {
        if (now > p.modeUntil) {
          const crumb = p.data.eating;
          if (crumb) {
            const [cx, cy] = p.itemCenter(crumb);
            for (let i = 0; i < 3; i += 1) p.puff(cx, cy, "#f0cd86", p.rand(-8, 8), p.rand(-8, -2), { size: 4 });
            p.removeItem(crumb);
            crumbList = crumbList.filter((c) => c !== crumb);
            p.data.eating = null;
          }
          if (crumbList.length) goForCrumbs(p);
          else {
            p.say("구구구!", 1300);
            p.setMode("coo", 2600);
          }
        }
        return Math.floor(t / 150) % 2 ? "peck1" : "peck0";
      }
      if (p.mode === "coo") {
        // 목을 부풀리고 제자리에서 빙글 돈다(구애 춤).
        if (Math.floor(t / 700) % 2 === 1 && !p.data.turned) {
          p.dir = -p.dir;
          p.data.turned = true;
        } else if (Math.floor(t / 700) % 2 === 0) {
          p.data.turned = false;
        }
        if (now > p.modeUntil) p.next();
        return Math.floor(t / 320) % 2 ? "coo1" : "coo0";
      }
      if (p.mode === "preen") {
        if (now > p.modeUntil) p.next();
        return Math.floor(t / 600) % 3 === 2 ? "stand" : "preen";
      }
      if (p.mode === "loaf") {
        if (now > p.modeUntil) {
          if (Math.random() < 0.4) p.setMode("sleep", p.rand(8000, 16000));
          else p.next();
        }
        return Math.floor(t / 1600) % 2 ? "loafFluff" : "loaf";
      }
      if (p.mode === "sleep") {
        const z = ["z", "zZ", "zZz"][Math.floor(now / 700) % 3];
        if (p.bubbleText() !== z || !p.bubbleShown()) p.say(z, 800);
        if (now > p.modeUntil) {
          p.say("구?", 900);
          p.setMode("stand", 2000);
        }
        return Math.floor(t / 1400) % 2 ? "sleep1" : "sleep0";
      }
      return "stand";
    },
    tick(p, now) {
      // 커서가 가까이에서 휙 지나가면 놀라서 날아간다.
      const calm = now < (p.data.calmUntil || 0);
      if (!calm && p.gait !== "fly" && p.mode !== "drop" && p.mouseDist() < STARTLE_DIST && p.mouseSpeed > STARTLE_SPEED && !p.reducedMotion) {
        takeOff(p);
        return;
      }
      if (!p.data.nextCrumbAt) p.data.nextCrumbAt = now + p.rand(40000, 110000);
      if (now > p.data.nextCrumbAt && !p.reducedMotion) {
        p.data.nextCrumbAt = now + p.rand(50000, 120000);
        if (!crumbList.length) {
          spawnCrumbs(p);
          // 쉬고 있으면 바로 알아챈다.
          if (p.mode === "stand" || p.mode === "loaf" || p.mode === "preen") {
            p.say("!", 700);
            goForCrumbs(p);
          }
        }
      }
    },
    tap(p) {
      if (p.mode === "sleep" || p.mode === "loaf") {
        p.say("구?!", 900);
        takeOff(p, "푸드덕!");
      } else if (Math.random() < 0.65 || p.gait === "fly") {
        takeOff(p);
      } else {
        p.faceMouse();
        p.setMode("coo", 2600);
        p.say("구구?", 1200);
      }
    },
    grabbed(p) {
      p.data.eating = null;
      shed(p, Math.floor(p.rand(4, 7)), 120);
      p.data.nextShed = performance.now() + p.rand(250, 500);
    },
    whileDragged(p, now) {
      // 붙잡혀 퍼덕이는 동안 깃털이 계속 빠진다. 세게 흔들수록 더 자주.
      if (now < p.data.nextShed) return;
      const shaking = p.mouseSpeed > 600;
      shed(p, shaking ? 2 : 1, shaking ? 140 : 80);
      p.data.nextShed = now + (shaking ? p.rand(120, 260) : p.rand(300, 650));
    },
    dropped(p) {
      takeOff(p, p.pick(["푸드덕!", "구구!!"]));
    },
    cleanup() {
      crumbList = [];
      feathers = [];
    },
  });
})();
