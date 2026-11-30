// 픽셀 닭(갈색 암탉). 그림은 sprites/chicken.js(tools/chicken_build.py가 만든다).
// - 고개를 까딱이며 걷고, 발로 땅을 뒤로 긁어 헤집은 뒤 콕콕 쪼아 먹는다. "꼬꼬", "꼭꼭" 혼잣말을 한다.
// - 가끔 알을 낳는다. 쪼그려 앉았다 일어나면 달걀이 있고 "꼬꼬댁 꼭꼭!" 자랑한다. 깃털을 부풀려 알을 품고,
//   충분히 품으면 알에 금이 가다가 병아리가 깨어난다. 병아리는 최대 셋이고 엄마 곁을 종종 따라다닌다.
// - 가끔 모이(옥수수 알갱이)가 흩뿌려진다. 엄마가 "꼭꼭꼭!" 하고 병아리를 부르고, 다 함께 쪼아 먹는다.
// - 옆으로 누워 날개로 흙을 끼얹으며 흙목욕을 한다. 졸 때는 병아리들이 엄마 날개 밑으로 쏙 들어간다.
// - 커서가 가까이에서 휙 움직이면 "꼬꼬댁!" 날개를 퍼덕이며 뛰어 달아나고 깃털이 날린다.
// - 드래그하면 몸통을 잡혀 퍼덕이며 깃털이 빠지고, 병아리들이 엄마 밑으로 몰려와 삐약댄다.
// 달걀·병아리·모이는 엔진의 소품(클릭은 통과)이고 이 스크립트가 움직인다. 병아리는 저장하지 않는다(다시 켜면 엄마만 나온다).
(() => {
  const MAX_CHICKS = 3;
  const STARTLE_DIST = 90;
  const STARTLE_SPEED = 1200;
  const INCUBATE_MS = 12000;

  let chicks = [];
  let grains = [];
  let egg = null;

  const feetAt = (p) => p.gridToScreen(p.art.feet[0], p.art.feet[1]);

  const shed = (p, count, power) => {
    if (p.reducedMotion) return;
    const [cx, cy] = p.center();
    for (let i = 0; i < count; i += 1) {
      p.drift("featherH", cx + p.rand(-12, 12), cy + p.rand(-8, 6), {
        vx: p.rand(-1, 1) * power,
        vy: -p.rand(0.3, 1) * power,
        fall: p.rand(18, 28),
        sway: p.rand(8, 16),
        ms: p.rand(3500, 5000),
      });
    }
  };

  const nearestGrain = (x, y, taken) => {
    let best = null;
    let bestD = Infinity;
    grains.forEach((g) => {
      if (taken && g.data.claimed && g.data.claimed !== taken) return;
      const [gx, gy] = [g.x + g.w / 2, g.y + g.h / 2];
      const d = Math.hypot(gx - x, gy - y);
      if (d < bestD) {
        best = g;
        bestD = d;
      }
    });
    return best ? { grain: best, dist: bestD } : null;
  };

  const eatGrain = (p, grain) => {
    if (!grain || grains.indexOf(grain) < 0) return;
    const [gx, gy] = [grain.x + grain.w / 2, grain.y + grain.h / 2];
    p.puff(gx, gy, "#f5c542", p.rand(-6, 6), p.rand(-6, -2), { size: 3, ms: 400, grow: 1 });
    p.removeItem(grain);
    grains = grains.filter((g) => g !== grain);
  };

  const hatchChick = (p, x, y) => {
    const item = p.makeItem("ck_walk0", x, y - 10);
    item.el.style.zIndex = "5500";
    chicks.push({ item, x, y, dir: Math.random() < 0.5 ? 1 : -1, jitter: [0, 0], nextJitter: 0, grain: null, peckUntil: 0 });
  };

  // 병아리 움직임: 모이가 있으면 모이로, 엄마가 품거나 졸면 날개 밑으로, 들려 있으면 밑으로, 아니면 엄마 곁을 맴돈다.
  const stepChicks = (p, now, dt, dragging) => {
    const [fx, fy] = feetAt(p);
    const tucking = !dragging && (p.mode === "brood" || p.mode === "sleep");
    const hurry = dragging || (p.mode === "move" && p.gait === "flee");
    chicks.forEach((ck, i) => {
      let target;
      let pecking = now < ck.peckUntil;
      if (dragging) {
        target = [p.x + p.w / 2 + (i - 1) * 20, Math.min(window.innerHeight - 6, p.y + p.art.hang.hang0.length * p.SCALE + 22)];
      } else if (tucking) {
        target = [fx + (i - 1) * 10 - 6 * p.dir, fy - 2];
      } else if (grains.length && !pecking) {
        if (!ck.grain || grains.indexOf(ck.grain) < 0) {
          const near = nearestGrain(ck.x, ck.y, ck);
          ck.grain = near && near.dist < 420 ? near.grain : null;
          if (ck.grain) ck.grain.data.claimed = ck;
        }
        if (ck.grain) target = [ck.grain.x + ck.grain.w / 2 - 12 * ck.dir, ck.grain.y + ck.grain.h / 2 + 4];
      }
      if (!target) {
        if (now > ck.nextJitter) {
          ck.nextJitter = now + p.rand(900, 2600);
          const a = p.rand(0, Math.PI * 2);
          ck.jitter = [Math.cos(a) * p.rand(26, 60), Math.sin(a) * p.rand(4, 16)];
          if (Math.random() < 0.4) ck.peckUntil = now + 500;
        }
        target = [fx + ck.jitter[0], fy + ck.jitter[1]];
      }
      const dx = target[0] - ck.x;
      const dy = target[1] - ck.y;
      const dist = Math.hypot(dx, dy);
      let moving = false;
      if (dist > 3 && !pecking) {
        const speed = Math.min(dist * 4, hurry ? 240 : 120);
        const move = Math.min(dist, speed * dt);
        ck.x += (dx / dist) * move;
        ck.y += (dy / dist) * move;
        if (Math.abs(dx) > 1) ck.dir = dx > 0 ? 1 : -1;
        moving = true;
      } else if (ck.grain && !pecking && dist <= 3) {
        ck.peckUntil = now + 700;
        pecking = true;
      }
      if (ck.grain && pecking && now > ck.peckUntil - 60) {
        eatGrain(p, ck.grain);
        ck.grain = null;
      }
      ck.x = Math.max(4, Math.min(window.innerWidth - 4, ck.x));
      ck.y = Math.max(20, Math.min(window.innerHeight - 4, ck.y));
      // 엄마 품에 다 들어가면 안 보이게 한다.
      const hidden = tucking && dist < 6;
      const opacity = hidden ? "0" : "1";
      if (ck.item.el.style.opacity !== opacity) ck.item.el.style.opacity = opacity;
      let art = "ck_walk0";
      if (pecking) art = Math.floor(now / 140) % 2 ? "ck_peck" : "ck_walk0";
      else if (moving) art = Math.floor(now / 100 + i) % 2 ? "ck_walk1" : "ck_walk0";
      if (ck.item.name !== art) p.setItemArt(ck.item, art);
      const flip = ck.dir < 0 ? "scaleX(-1)" : "";
      if (ck.item.canvas.style.transform !== flip) ck.item.canvas.style.transform = flip;
      ck.item.x = ck.x - ck.item.w / 2;
      ck.item.y = ck.y - ck.item.h;
      p.placeItem(ck.item);
    });
  };

  // 금이 간 알: 0.6초 뒤부터 흔들리고 1.8초에 병아리가 나온다. 껍데기는 2.6초 뒤 사라진다.
  const stepEgg = (p, now) => {
    if (!egg || !egg.data.hatching) return;
    const t = now - egg.data.hatching;
    if (egg.name !== "eggHatch") p.placeItem(egg, Math.sin(t / 60) * (t > 600 ? 12 : 0));
    if (t > 1800 && egg.name !== "eggHatch") {
      p.setItemArt(egg, "eggHatch");
      p.placeItem(egg);
      hatchChick(p, egg.x + egg.w / 2, egg.y + egg.h);
      if (p.mode !== "drag") p.say("삐약!", 1200);
    }
    if (t > 2600) {
      p.removeItem(egg, true);
      egg = null;
    }
  };

  const flee = (p, line) => {
    p.say(line || "꼬꼬댁!", 1100);
    shed(p, Math.floor(p.rand(2, 5)), 110);
    let spot = p.spotNear(p.rand(200, 320));
    if (p.mouse) {
      const [cx, cy] = p.center();
      const ang = Math.atan2(cy - p.mouse.y, cx - p.mouse.x) + p.rand(-0.5, 0.5);
      spot = p.clampPoint(p.x + Math.cos(ang) * 260, p.y + Math.sin(ang) * 200);
    }
    p.plan = "";
    p.moveTo(spot[0], spot[1], "flee");
    p.data.calmUntil = performance.now() + 5000;
  };

  // 알 위에 몸이 오도록 선다(알이 엄마 배 밑에 가려진다).
  const goToEgg = (p) => {
    if (!egg || egg.data.hatching) return false;
    const [ex, ey] = [egg.x + egg.w / 2, egg.y + egg.h];
    const spot = p.standFor(9.5, p.art.feet[1] - 0.5, ex, ey, p.dir);
    p.plan = "egg";
    p.moveTo(spot[0], spot[1], "walk");
    return true;
  };

  const goForGrain = (p) => {
    const [fx, fy] = feetAt(p);
    const near = nearestGrain(fx, fy, "hen");
    if (!near) return false;
    near.grain.data.claimed = "hen";
    p.data.grain = near.grain;
    const [gx, gy] = [near.grain.x + near.grain.w / 2, near.grain.y + near.grain.h / 2];
    const facing = gx >= p.x + p.w / 2 ? 1 : -1;
    const bp = p.art.beakPeck;
    p.plan = "grain";
    p.moveTo(...p.standFor(bp[0], bp[1], gx, gy, facing), "walk");
    return true;
  };

  PetKit.create({
    key: "chicken",
    label: "닭",
    idleFrame: "stand",
    hello: "꼬꼬!",
    bye: "꼬꼬댁!",
    dragLines: ["꼬꼬댁?!", "꼬꼬꼬꼬!", "(퍼덕퍼덕)"],
    hangFrameMs: 110,
    gaits: {
      walk: { speed: 38, frameMs: 170, cycle: ["walk0", "stand", "walk1", "stand"] },
      flee: { speed: 170, frameMs: 90, cycle: ["flap0", "flap1"] },
    },
    start(p) {
      p.setMode("stand", 1500);
    },
    chooseNext(p) {
      if (grains.length && !p.reducedMotion && goForGrain(p)) return;
      if (egg && !egg.data.hatching && !p.reducedMotion && goToEgg(p)) return;
      const roll = Math.random();
      if (p.reducedMotion) {
        p.setMode(roll < 0.6 ? "stand" : "sleep", p.rand(4000, 9000));
        return;
      }
      if (roll < 0.3) {
        // 조금 걸어가서 땅을 긁고 쪼기
        p.plan = "forage";
        p.moveTo(...p.spotNear(p.rand(40, 120)), "walk");
      } else if (roll < 0.45) {
        p.moveTo(...p.spotNear(p.rand(100, 260)), "walk");
      } else if (roll < 0.55) {
        p.setMode("cluck", p.rand(1200, 2000));
        p.say(p.pick(["꼬꼬", "꼭꼭", "꼬꼬꼬?"]), 1100);
      } else if (roll < 0.63) {
        p.setMode("dust", p.rand(4000, 6000));
        p.say("(흙목욕)", 1300);
      } else if (roll < 0.78) {
        p.setMode("stand", p.rand(2000, 4000));
      } else if (roll < 0.88 && !egg && chicks.length < MAX_CHICKS && performance.now() > (p.data.nextEggAt || 0)) {
        p.setMode("lay", 2200);
        p.say("(끙차)", 1200);
      } else if (roll < 0.94) {
        p.setMode("scratch", p.rand(1500, 2500));
      } else {
        p.setMode("sleep", p.rand(9000, 18000));
      }
    },
    arrive(p, plan) {
      if (plan === "forage") {
        p.setMode("scratch", p.rand(1200, 2200));
      } else if (plan === "grain") {
        p.setMode("peckGrain", 700);
      } else if (plan === "egg") {
        if (egg && !egg.data.hatching) {
          p.setMode("brood", INCUBATE_MS - (egg.data.warm || 0) + 500);
          p.say("(폭)", 900);
        } else {
          p.setMode("stand", 1500);
        }
      } else {
        p.setMode("stand", p.rand(1200, 3000));
      }
    },
    update(p, now, dt) {
      const t = now - p.modeStart;
      const done = now > p.modeUntil;
      if (p.mode === "stand") {
        if (done) p.next();
        if (now % 3300 < 130) return "blink";
        return Math.floor(now / 900) % 5 === 0 ? "peck1" : "stand";
      }
      if (p.mode === "cluck") {
        if (done) p.setMode("stand", 1500);
        return Math.floor(t / 180) % 2 ? "stand" : "cluck";
      }
      if (p.mode === "scratch") {
        // 발로 뒤를 두어 번 긁고 고개를 숙여 쫀다.
        const beat = Math.floor(t / 200) % 5;
        if (beat === 1 && Math.floor(t / 200) !== p.data.lastKick) {
          p.data.lastKick = Math.floor(t / 200);
          const [hx, hy] = p.gridToScreen(6, 17);
          for (let i = 0; i < 2; i += 1) p.puff(hx, hy, "#a8865e", -p.rand(10, 22) * p.dir, -p.rand(4, 12));
        }
        if (done) {
          if (Math.random() < 0.4) {
            p.plan = "forage";
            p.moveTo(...p.spotNear(p.rand(30, 80)), "walk");
            return "stand";
          }
          p.next();
        }
        if (beat < 2) return beat === 1 ? "scratch1" : "scratch0";
        return beat === 3 ? "peck0" : "peck1";
      }
      if (p.mode === "peckGrain") {
        if (done) {
          eatGrain(p, p.data.grain);
          p.data.grain = null;
          if (!goForGrain(p)) {
            p.say("꼬꼬!", 900);
            p.setMode("stand", 1500);
          }
        }
        return Math.floor(t / 140) % 2 ? "peck1" : "peck0";
      }
      if (p.mode === "lay") {
        if (done) {
          const [vx, vy] = p.gridToScreen(p.art.vent[0], p.art.vent[1]);
          egg = p.makeItem("egg", vx, vy - 8);
          egg.data.warm = 0;
          p.data.nextEggAt = now + p.rand(90000, 180000);
          // 알을 낳고 나면 꼬꼬댁 꼭꼭 하고 자랑한다(실제 암탉의 '알 노래').
          p.setMode("cackle", 2600);
          p.say("꼬꼬댁 꼭꼭!", 1800);
        }
        return "brood";
      }
      if (p.mode === "cackle") {
        if (done) goToEgg(p) || p.setMode("stand", 1000);
        return Math.floor(t / 200) % 2 ? "cackle" : "stand";
      }
      if (p.mode === "brood") {
        if (egg && !egg.data.hatching) {
          egg.data.warm = (egg.data.warm || 0) + dt * 1000;
          egg.el.style.opacity = "0";
        }
        if (done) {
          if (egg) {
            egg.el.style.opacity = "1";
            if ((egg.data.warm || 0) >= INCUBATE_MS - 200) {
              egg.data.hatching = now;
              p.setItemArt(egg, "eggCrack");
              p.say("!", 800);
              p.setMode("watch", 2600);
              return "stand";
            }
          }
          p.next();
        }
        return Math.floor(t / 1500) % 2 ? "broodFluff" : "brood";
      }
      if (p.mode === "watch") {
        // 금 간 알을 지켜본다. 알이 흔들리고 깨어나는 것은 stepEgg가 엄마가 무엇을 하든 시간에 맞춰 진행한다.
        if (egg) p.dir = egg.x + egg.w / 2 >= p.x + p.w / 2 ? 1 : -1;
        if (done) {
          p.setMode("cluck", 1500);
          p.say("꼭꼭 ♥", 1200);
        }
        return Math.floor(t / 400) % 2 ? "peck1" : "stand";
      }
      if (p.mode === "dust") {
        if (Math.floor(t / 250) !== p.data.lastDust) {
          p.data.lastDust = Math.floor(t / 250);
          const [cx, cy] = p.center();
          for (let i = 0; i < 2; i += 1) p.puff(cx + p.rand(-24, 24), cy + p.rand(0, 14), "#a8865e", p.rand(-14, 14), -p.rand(8, 22), { size: 5 });
        }
        if (done) {
          p.setMode("shake", 900);
          p.say("(털털)", 900);
        }
        return Math.floor(t / 250) % 2 ? "dust1" : "dust0";
      }
      if (p.mode === "shake") {
        if (done) p.setMode("stand", 1200);
        return Math.floor(t / 110) % 2 ? "flap1" : "flap0";
      }
      if (p.mode === "sleep") {
        const z = ["z", "zZ", "zZz"][Math.floor(now / 800) % 3];
        if (p.bubbleText() !== z || !p.bubbleShown()) p.say(z, 900);
        if (done) {
          p.say("꼬꼬?", 900);
          p.setMode("stand", 2000);
        }
        return "sleep";
      }
      return "stand";
    },
    tick(p, now, dt) {
      stepEgg(p, now);
      stepChicks(p, now, dt, false);
      if (now > (p.data.calmUntil || 0) && p.mode !== "brood" && p.mouseDist() < STARTLE_DIST && p.mouseSpeed > STARTLE_SPEED && !p.reducedMotion) {
        flee(p);
        return;
      }
      if (!p.data.nextGrainAt) p.data.nextGrainAt = now + p.rand(30000, 80000);
      if (now > p.data.nextGrainAt && !p.reducedMotion) {
        p.data.nextGrainAt = now + p.rand(50000, 110000);
        if (!grains.length) {
          const b = p.bounds();
          const cx = p.rand(b.minX + 50, b.maxX + p.w - 50);
          const cy = p.rand(b.minY + p.h, b.maxY + p.h - 10);
          const n = Math.floor(p.rand(4, 8));
          for (let i = 0; i < n; i += 1) grains.push(p.makeItem(p.pick(["grain0", "grain1"]), cx + p.rand(-50, 50), cy + p.rand(-18, 18)));
          if (p.mode === "stand" || p.mode === "cluck" || p.mode === "scratch") {
            // 먹이를 찾으면 꼭꼭꼭 하고 병아리를 부른다.
            p.say("꼭꼭꼭!", 1200);
            goForGrain(p);
          }
        }
      }
    },
    whileDragged(p, now, dt) {
      stepEgg(p, now);
      stepChicks(p, now, dt, true);
      if (now > (p.data.nextShed || 0)) {
        p.data.nextShed = now + p.rand(350, 800);
        shed(p, 1, 90);
      }
    },
    tap(p) {
      p.faceMouse();
      if (p.mode === "sleep" || p.mode === "brood") {
        p.say(p.mode === "brood" ? "꼬꼬! (품는 중)" : "…꼬꼬?", 1200);
        if (p.mode === "sleep") p.setMode("stand", 2000);
      } else if (Math.random() < 0.6) {
        p.setMode("cluck", 1400);
        p.say(p.pick(["꼬꼬?", "꼭꼭", "꼬꼬꼬!"]), 1100);
      } else {
        flee(p);
      }
    },
    grabbed(p) {
      if (egg) egg.el.style.opacity = "1";
      if (p.data.grain) p.data.grain.data.claimed = null;
      p.data.grain = null;
      shed(p, Math.floor(p.rand(2, 4)), 100);
    },
    dropped(p) {
      p.setMode("shake", 900);
      p.say("꼬꼬!", 900);
    },
    cleanup() {
      chicks = [];
      grains = [];
      egg = null;
    },
  });
})();
