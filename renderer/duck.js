// 픽셀 오리 가족(흰 엄마 오리와 새끼 오리 셋). 그림은 sprites/duck.js(tools/duck_build.py가 만든다).
// - 엄마가 몸을 좌우로 흔들며 뒤뚱뒤뚱 걸으면 새끼들이 엄마 발자취를 따라 한 줄로 졸졸 따라간다.
//   엄마가 멈추면 새끼들은 엄마 곁에서 꼼지락대고, 엄마가 쉬면 옆에 붙어 앉는다.
// - "꽥꽥" 울고, 날개를 활짝 펴 퍼덕이고, 깃털을 다듬는다.
// - 가끔 물웅덩이가 생긴다. 가족이 몰려가 둥둥 떠다니고, 엄마는 머리를 물에 박고 엉덩이만 치켜든다.
//   다 놀면 물 밖으로 나와 날개를 털어 물방울을 튀긴다. 웅덩이는 얼마 뒤 마른다.
// - 커서가 가까이에서 휙 움직이면 엄마가 "꽥!" 하고 서둘러 피하고 새끼들이 허겁지겁 따라간다.
// - 드래그하면 몸통을 잡혀 발을 동동 구르고, 새끼들이 엄마 밑으로 몰려와 삐약댄다.
// 새끼 오리는 엔진의 소품(클릭은 통과)이고 이 스크립트가 움직인다.
(() => {
  const KIDS = 3;
  const SPACING = 26;
  const STARTLE_DIST = 90;
  const STARTLE_SPEED = 1200;

  let kids = [];
  let trail = [];
  let puddle = null;

  const feetAt = (p) => p.gridToScreen(p.art.feet[0], p.art.feet[1]);

  const inPuddle = (x, y) => {
    if (!puddle || puddle.data.drying) return false;
    const [cx, cy] = p_center(puddle);
    return ((x - cx) / (puddle.w / 2)) ** 2 + ((y - cy) / (puddle.h / 2 + 6)) ** 2 <= 1;
  };
  const p_center = (item) => [item.x + item.w / 2, item.y + item.h / 2];

  const makeKids = (p) => {
    kids = [];
    trail = [];
    const [fx, fy] = feetAt(p);
    for (let i = 0; i < KIDS; i += 1) {
      const x = fx - (i + 1) * SPACING * p.dir;
      const item = p.makeItem("dk_walk0", x, fy);
      item.el.style.zIndex = "5500";
      kids.push({ item, x, y: fy, dir: p.dir, jitter: [0, 0], nextJitter: 0 });
    }
  };

  // 엄마 발자취에서 머리부터 dist만큼 뒤쪽 지점.
  const trailPoint = (dist) => {
    let acc = 0;
    for (let i = 1; i < trail.length; i += 1) {
      const seg = Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]);
      if (acc + seg >= dist) {
        const k = (dist - acc) / seg;
        return [trail[i - 1][0] + (trail[i][0] - trail[i - 1][0]) * k, trail[i - 1][1] + (trail[i][1] - trail[i - 1][1]) * k];
      }
      acc += seg;
    }
    return trail.length ? trail[trail.length - 1] : null;
  };

  const stepKids = (p, now, dt, dragging) => {
    const [fx, fy] = feetAt(p);
    if (!dragging) {
      if (!trail.length || Math.hypot(trail[0][0] - fx, trail[0][1] - fy) > 3) trail.unshift([fx, fy]);
      if (trail.length > 300) trail.length = 300;
    }
    const hurry = p.gait === "hurry" && p.mode === "move";
    kids.forEach((kid, i) => {
      let target;
      if (dragging) {
        // 들려 올라간 엄마 밑으로 몰려와 올려다본다.
        target = [p.x + p.w / 2 + (i - 1) * 22, Math.min(window.innerHeight - 8, p.y + p.art.hang.hang0.length * p.SCALE + 24)];
      } else if (p.mode === "swim" || p.mode === "dabble" || (p.mode === "move" && p.gait === "paddle")) {
        // 웅덩이에서는 엄마 둘레를 빙글빙글 떠다닌다.
        const a = now / 2600 + (i * Math.PI * 2) / KIDS;
        target = [fx + Math.cos(a) * 46, fy + Math.sin(a) * 8 - 2];
      } else if (p.mode === "rest" || p.mode === "sleep") {
        target = [fx - (22 + i * 16) * p.dir, fy + 1];
      } else if (p.mode === "move") {
        target = trailPoint((i + 1) * SPACING) || [fx, fy];
      } else {
        // 엄마가 서 있으면 곁에서 조금씩 자리를 옮기며 꼼지락댄다.
        if (now > kid.nextJitter) {
          kid.nextJitter = now + p.rand(1200, 3000);
          kid.jitter = [p.rand(-14, 14), p.rand(-6, 6)];
        }
        const base = trailPoint((i + 1) * SPACING) || [fx - (i + 1) * SPACING * p.dir, fy];
        target = [base[0] + kid.jitter[0], base[1] + kid.jitter[1]];
      }
      const dx = target[0] - kid.x;
      const dy = target[1] - kid.y;
      const dist = Math.hypot(dx, dy);
      let moving = false;
      if (dist > 3) {
        const speed = Math.min(dist * 4, hurry || dragging ? 230 : 130);
        const move = Math.min(dist, speed * dt);
        kid.x += (dx / dist) * move;
        kid.y += (dy / dist) * move;
        if (Math.abs(dx) > 1) kid.dir = dx > 0 ? 1 : -1;
        moving = true;
      } else if (p.mode !== "move") {
        kid.dir = fx >= kid.x ? 1 : -1;
      }
      kid.x = Math.max(4, Math.min(window.innerWidth - 4, kid.x));
      kid.y = Math.max(20, Math.min(window.innerHeight - 4, kid.y));
      let art = "dk_walk0";
      if (inPuddle(kid.x, kid.y)) art = "dk_float";
      else if (moving) art = Math.floor(now / 110 + i) % 2 ? "dk_walk1" : "dk_walk0";
      else if (p.mode === "rest" || p.mode === "sleep") art = "dk_sit";
      if (kid.item.name !== art) p.setItemArt(kid.item, art);
      const flip = kid.dir < 0 ? "scaleX(-1)" : "";
      if (kid.item.canvas.style.transform !== flip) kid.item.canvas.style.transform = flip;
      kid.item.x = kid.x - kid.item.w / 2;
      kid.item.y = kid.y - kid.item.h;
      p.placeItem(kid.item);
    });
  };

  const goToPuddle = (p) => {
    if (!puddle || puddle.data.drying) return false;
    const [cx, cy] = p_center(puddle);
    const facing = cx >= p.x + p.w / 2 ? 1 : -1;
    const spot = p.standFor(p.art.feet[0], p.art.feet[1], cx - 10 * facing, cy + 2, facing);
    p.plan = "puddle";
    p.moveTo(spot[0], spot[1], "hurry");
    return true;
  };

  const startle = (p, line) => {
    p.say(line || "꽥! (삐약삐약)", 1100);
    let spot = p.spotNear(p.rand(200, 320));
    if (p.mouse) {
      const [cx, cy] = p.center();
      const ang = Math.atan2(cy - p.mouse.y, cx - p.mouse.x) + p.rand(-0.5, 0.5);
      spot = p.clampPoint(p.x + Math.cos(ang) * 260, p.y + Math.sin(ang) * 200);
    }
    p.plan = "";
    p.moveTo(spot[0], spot[1], "hurry");
    p.data.calmUntil = performance.now() + 5000;
  };

  const shakeOff = (p) => {
    p.setMode("flap", 1300);
    p.say(p.data.wet ? "(털털)" : "꽥!", 1000);
  };

  PetKit.create({
    key: "duck",
    label: "오리 가족",
    idleFrame: "stand",
    hello: "꽥! (삐약삐약)",
    bye: "꽥꽥!",
    dragLines: ["꽥?!", "꽤애액!", "(발 동동)"],
    hangFrameMs: 160,
    gaits: {
      waddle: { speed: 42, frameMs: 190, cycle: ["walk0", "walk1"] },
      hurry: { speed: 100, frameMs: 110, cycle: ["walk0", "walk1"] },
      paddle: { speed: 22, frameMs: 500, cycle: ["float0", "float1"] },
    },
    start(p) {
      makeKids(p);
      p.setMode("stand", 1500);
    },
    chooseNext(p) {
      if (puddle && !puddle.data.drying && !puddle.data.visited && !p.reducedMotion && goToPuddle(p)) return;
      const roll = Math.random();
      if (p.reducedMotion) {
        p.setMode(roll < 0.6 ? "stand" : "rest", p.rand(4000, 9000));
        return;
      }
      if (roll < 0.38) {
        p.moveTo(...p.spotNear(p.rand(100, 300)), "waddle");
      } else if (roll < 0.5) {
        p.setMode("quack", p.rand(1200, 2000));
        p.say(p.pick(["꽥꽥", "꽥!", "꽥꽥꽥"]), 1200);
      } else if (roll < 0.58) {
        shakeOff(p);
      } else if (roll < 0.68) {
        p.setMode("preen", p.rand(2500, 4000));
      } else if (roll < 0.82) {
        p.setMode("stand", p.rand(2500, 5000));
      } else if (roll < 0.93) {
        p.setMode("rest", p.rand(6000, 12000));
      } else {
        p.setMode("sleep", p.rand(10000, 20000));
      }
    },
    track(p, now) {
      // 뒤뚱뒤뚱: 걸을 때 몸을 좌우로 기우뚱한다.
      if (p.gait === "paddle") return null;
      p.spin = Math.sin((now / (p.gait === "hurry" ? 110 : 190)) * Math.PI) * 6;
      return null;
    },
    arrive(p, plan) {
      if (plan === "puddle") {
        if (puddle && !puddle.data.drying) {
          puddle.data.visited = true;
          p.data.swimUntil = performance.now() + p.rand(15000, 25000);
          p.data.wet = true;
          p.say("꽥! (첨벙)", 1200);
          p.setMode("swim", p.rand(2500, 4500));
        } else {
          p.setMode("stand", 1500);
        }
      } else if (plan === "paddle") {
        p.setMode("swim", p.rand(2000, 4000));
      } else if (plan === "ashore") {
        shakeOff(p);
      } else {
        p.setMode("stand", p.rand(1500, 3500));
      }
    },
    update(p, now) {
      const t = now - p.modeStart;
      const done = now > p.modeUntil;
      if (p.mode === "stand") {
        if (done) p.next();
        return now % 3400 < 140 ? "blink" : "stand";
      }
      if (p.mode === "quack") {
        if (done) p.setMode("stand", 1500);
        return Math.floor(t / 170) % 2 ? "stand" : "quack";
      }
      if (p.mode === "flap") {
        if (p.data.wet && Math.floor(t / 90) !== p.data.lastDrop) {
          p.data.lastDrop = Math.floor(t / 90);
          const [cx, cy] = p.center();
          p.puff(cx + p.rand(-20, 20), cy - p.rand(0, 16), "#7ec8f0", p.rand(-40, 40), p.rand(-30, 10), { size: 4, ms: 500, grow: 0.6 });
        }
        if (done) {
          p.data.wet = false;
          p.setMode("quack", 1000);
          p.say("꽥꽥!", 900);
        }
        return Math.floor(t / 130) % 2 ? "flap1" : "flap0";
      }
      if (p.mode === "preen") {
        if (done) p.next();
        return Math.floor(t / 700) % 3 === 2 ? "stand" : "preen";
      }
      if (p.mode === "rest") {
        if (done) p.next();
        return now % 3800 < 150 ? "sleep" : "rest";
      }
      if (p.mode === "sleep") {
        const z = ["z", "zZ", "zZz"][Math.floor(now / 800) % 3];
        if (p.bubbleText() !== z || !p.bubbleShown()) p.say(z, 900);
        if (done) {
          p.say("꽥?", 900);
          p.setMode("stand", 2000);
        }
        return "sleep";
      }
      if (p.mode === "swim" || p.mode === "dabble") {
        if (done) {
          if (now > p.data.swimUntil || !puddle || puddle.data.drying) {
            // 물에서 나와 웅덩이 옆에서 물기를 턴다.
            const [cx] = puddle ? p_center(puddle) : p.center();
            const side = p.x + p.w / 2 >= cx ? 1 : -1;
            p.plan = "ashore";
            p.moveTo(p.x + side * (puddle ? puddle.w / 2 + 30 : 60), p.y + p.rand(-10, 10), "waddle");
          } else if (Math.random() < 0.4) {
            p.setMode("dabble", p.rand(1800, 3000));
            p.say("(엉덩이 동동)", 1300);
          } else if (Math.random() < 0.5 && puddle) {
            const [cx, cy] = p_center(puddle);
            p.plan = "paddle";
            const tx = cx + p.rand(-puddle.w / 4, puddle.w / 4);
            const facing = tx >= p.x + p.w / 2 ? 1 : -1;
            p.moveTo(...p.standFor(p.art.feet[0], p.art.feet[1], tx, cy + 2, facing), "paddle");
          } else {
            p.setMode("swim", p.rand(2000, 3500));
            if (Math.random() < 0.5) p.say("꽥", 800);
          }
        }
        if (p.mode === "dabble") return Math.floor(t / 300) % 2 ? "dabble1" : "dabble0";
        if (p.bubbleShown() && p.bubbleText().indexOf("꽥") === 0) return "floatQuack";
        return Math.floor(now / 500) % 2 ? "float1" : "float0";
      }
      return "stand";
    },
    tick(p, now, dt) {
      if (!kids.length) makeKids(p);
      stepKids(p, now, dt, false);
      if (now > (p.data.calmUntil || 0) && p.mode !== "swim" && p.mode !== "dabble" && p.mouseDist() < STARTLE_DIST && p.mouseSpeed > STARTLE_SPEED && !p.reducedMotion) {
        startle(p);
        return;
      }
      if (puddle && puddle.data.dryAt && now > puddle.data.dryAt && !puddle.data.drying) {
        puddle.data.drying = true;
        p.removeItem(puddle, true);
        puddle = null;
      }
      if (!p.data.nextPuddleAt) p.data.nextPuddleAt = now + p.rand(25000, 60000);
      if (now > p.data.nextPuddleAt && !p.reducedMotion) {
        p.data.nextPuddleAt = now + p.rand(60000, 120000);
        if (!puddle) {
          const b = p.bounds();
          puddle = p.makeItem("puddle", p.rand(b.minX + 80, b.maxX + p.w - 80), p.rand(b.minY + p.h + 20, b.maxY + p.h - 20));
          puddle.data.dryAt = now + 70000;
          if (p.mode === "stand" || p.mode === "rest" || p.mode === "preen") {
            p.say("꽥!", 800);
            goToPuddle(p);
          }
        }
      }
    },
    whileDragged(p, now, dt) {
      stepKids(p, now, dt, true);
    },
    tap(p) {
      p.faceMouse();
      if (p.mode === "sleep") {
        p.say("…꽥?", 1000);
        p.setMode("stand", 2000);
      } else if (p.mode === "swim" || p.mode === "dabble") {
        p.say("꽥!", 900);
        p.setMode("swim", 1500);
      } else if (Math.random() < 0.7) {
        p.setMode("quack", 1400);
        p.say(p.pick(["꽥!", "꽥꽥?", "꽥! (삐약)"]), 1100);
      } else {
        shakeOff(p);
      }
    },
    dropped(p) {
      trail = [];
      p.data.wet = false;
      shakeOff(p);
    },
    cleanup() {
      kids = [];
      trail = [];
      puddle = null;
    },
  });
})();
