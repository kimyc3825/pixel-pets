// 픽셀 토끼(더치 토끼). 그림은 sprites/rabbit.js(tools/rabbit_build.py가 만든다).
// - 웅크렸다 뛰고 앞발부터 내려앉는 깡충 걸음으로 다닌다. 신나면 빠르게 몇 바퀴 질주한다.
// - 앉아 있으면 코를 씰룩이고, 가끔 한쪽 귀를 젖힌다. 뒷발로 서서 멀리 살피고, 앞발로 세수한다.
// - 기분이 좋으면 공중에서 몸을 비틀며 뛰어오르고(빙키), 아주 편하면 옆으로 벌러덩 누워 존다.
// - 가끔 당근이 나타난다. 깡충깡충 가서 아삭아삭 끝에서부터 갉아 먹고, 다 먹으면 빙키를 한다.
// - 커서가 가까이에서 휙 움직이면 뒷발로 "쿵! 쿵!" 바닥을 구르고 달아난다.
// - 드래그하면 겨드랑이를 잡혀 긴 몸이 늘어지고 뒷발을 버둥댄다. 놓으면 화가 나서 쿵 구르고 간다.
(() => {
  const MOUTH_EAT = [19.0, 14.0];
  const STARTLE_DIST = 90;
  const STARTLE_SPEED = 1200;

  let carrot = null;

  const hopMotion = (height) => (phase) => {
    if (phase < 0.22) return { frame: "crouch", speed: 0, lift: 0 };
    if (phase < 0.78) {
      const q = (phase - 0.22) / 0.56;
      return { frame: "leap", speed: 2.6, lift: Math.sin(Math.PI * q) * height };
    }
    return { frame: "land", speed: 0.5, lift: 0 };
  };

  // 당근 끝(잎 반대쪽)에 입이 닿게 서는 자리. 토끼가 왼쪽에서 오면 당근을 뒤집어 끝이 토끼 쪽을 보게 한다.
  const carrotSpot = (p) => {
    const [cx, cy] = p.itemCenter(carrot);
    const fromLeft = p.x + p.w / 2 < cx;
    carrot.canvas.style.transform = fromLeft ? "scaleX(-1)" : "";
    const tipX = fromLeft ? carrot.x + 6 : carrot.x + carrot.w - 6;
    const facing = fromLeft ? 1 : -1;
    return { facing, spot: p.standFor(MOUTH_EAT[0], MOUTH_EAT[1], tipX, cy, facing) };
  };

  const goForCarrot = (p) => {
    if (!carrot) return false;
    p.plan = "carrot";
    p.moveTo(...carrotSpot(p).spot, "hop");
    return true;
  };

  const binky = (p, count) => {
    p.data.binkies = count || 1;
    p.setMode("binky", 650);
    p.say("♪", 900);
  };

  const thump = (p, line) => {
    p.setMode("thump", 1300);
    p.say(line || "쿵!", 1000);
    p.data.lastStomp = -1;
    p.data.calmUntil = performance.now() + 5000;
  };

  const hopAway = (p) => {
    let tx;
    let ty;
    if (p.mouse) {
      const [cx, cy] = p.center();
      const ang = Math.atan2(cy - p.mouse.y, cx - p.mouse.x) + p.rand(-0.6, 0.6);
      [tx, ty] = p.clampPoint(p.x + Math.cos(ang) * 260, p.y + Math.sin(ang) * 200);
    } else {
      [tx, ty] = p.spotNear(240);
    }
    p.plan = "";
    p.moveTo(tx, ty, "zoom");
  };

  PetKit.create({
    key: "rabbit",
    label: "토끼",
    idleFrame: "sit",
    hello: "(씰룩씰룩)",
    bye: "(깡총)",
    dragLines: ["끼잉?!", "(발버둥)", "(뒷발 파닥파닥)"],
    hangFrameMs: 200,
    gaits: {
      hop: { speed: 95, frameMs: 100, cycle: ["crouch", "leap", "land"], period: 560, motion: hopMotion(14) },
      zoom: { speed: 175, frameMs: 80, cycle: ["crouch", "leap", "land"], period: 360, motion: hopMotion(20) },
    },
    start(p) {
      p.setMode("sit", 1500);
    },
    chooseNext(p) {
      if (carrot && !p.reducedMotion && goForCarrot(p)) return;
      const roll = Math.random();
      if (p.reducedMotion) {
        p.setMode(roll < 0.5 ? "sit" : roll < 0.8 ? "groom" : "flop", p.rand(3000, 8000));
        return;
      }
      if (roll < 0.25) {
        p.moveTo(...p.spotNear(p.rand(80, 260)), "hop");
      } else if (roll < 0.32) {
        // 신나서 몇 군데를 빠르게 질주한 뒤 빙키
        p.data.zooms = Math.floor(p.rand(2, 5));
        p.plan = "zoom";
        p.moveTo(...p.randomSpot(), "zoom");
      } else if (roll < 0.42 && p.mouse) {
        p.plan = "owner";
        const side = p.mouse.x >= p.x + p.w / 2 ? -1 : 1;
        p.moveTo(p.mouse.x + side * 60 - p.w / 2, p.mouse.y + 10 - p.h / 2, "hop");
      } else if (roll < 0.5) {
        binky(p, Math.random() < 0.4 ? 2 : 1);
      } else if (roll < 0.6) {
        p.setMode("up", p.rand(2000, 3500));
      } else if (roll < 0.7) {
        p.setMode("groom", p.rand(2500, 4000));
      } else if (roll < 0.76) {
        p.setMode("dig", p.rand(1500, 2500));
      } else if (roll < 0.88) {
        p.setMode("sit", p.rand(3000, 6000));
      } else {
        p.setMode("flop", p.rand(7000, 14000));
        p.say("(벌러덩)", 1300);
      }
    },
    arrive(p, plan) {
      if (plan === "zoom") {
        p.data.zooms = (p.data.zooms || 1) - 1;
        if (p.data.zooms > 0) {
          p.plan = "zoom";
          p.moveTo(...p.randomSpot(), "zoom");
        } else {
          binky(p, 2);
        }
      } else if (plan === "owner") {
        p.faceMouse();
        p.setMode("up", p.rand(2000, 3000));
      } else if (plan === "carrot") {
        if (!carrot) {
          p.setMode("sit", 1500);
          return;
        }
        p.dir = carrotSpot(p).facing;
        p.data.bites = 0;
        p.setMode("eat", 2400);
        p.say("아삭아삭", 1400);
      } else {
        p.setMode("sit", p.rand(1500, 4000));
      }
    },
    update(p, now) {
      const t = now - p.modeStart;
      const done = now > p.modeUntil;
      if (p.mode === "sit") {
        if (done) p.next();
        // 코를 쉬지 않고 씰룩인다(2초 씰룩, 1초 쉼). 가끔 귀를 젖히고 눈을 깜빡인다.
        if (now % 7000 < 450) return "earFlick";
        if (now % 3300 < 130) return "blink";
        if (now % 3000 < 2000) return Math.floor(now / 110) % 2 ? "nose" : "sit";
        return "sit";
      }
      if (p.mode === "content") {
        if (done) p.setMode("sit", 2000);
        return "blink";
      }
      if (p.mode === "up") {
        if (done) p.next();
        return Math.floor(now / 120) % 2 ? "upNose" : "up";
      }
      if (p.mode === "groom") {
        if (done) p.next();
        return Math.floor(t / 240) % 2 ? "groom1" : "groom0";
      }
      if (p.mode === "dig") {
        if (Math.floor(t / 120) !== p.data.lastDust) {
          p.data.lastDust = Math.floor(t / 120);
          const [gx, gy] = p.gridToScreen(17, 17);
          p.puff(gx, gy, "#8a6a45", -p.rand(8, 18) * p.dir, -p.rand(6, 14));
        }
        if (done) p.next();
        return Math.floor(t / 120) % 2 ? "dig1" : "dig0";
      }
      if (p.mode === "binky") {
        const q = Math.min(1, t / 650);
        p.lift = Math.sin(Math.PI * q) * 30;
        p.spin = Math.sin(Math.PI * 2 * q) * 26 * p.dir;
        if (done) {
          p.data.binkies = (p.data.binkies || 1) - 1;
          if (p.data.binkies > 0) {
            p.dir = -p.dir;
            p.setMode("binky", 650);
          } else {
            p.setMode("sit", p.rand(1500, 3000));
          }
        }
        return q > 0.12 && q < 0.88 ? "binky" : "crouch";
      }
      if (p.mode === "flop") {
        const z = ["z", "zZ", "zZz"][Math.floor(now / 800) % 3];
        if (t > 4000 && (p.bubbleText() !== z || !p.bubbleShown())) p.say(z, 900);
        if (done) {
          p.say("(기지개)", 1000);
          p.setMode("sit", 2000);
        }
        if (t < 1500) return "flopAwake";
        return Math.floor(t / 1500) % 2 ? "flop1" : "flop0";
      }
      if (p.mode === "thump") {
        const beat = Math.floor(t / 230);
        const raised = beat % 2 === 0;
        if (!raised && beat !== p.data.lastStomp) {
          p.data.lastStomp = beat;
          const [gx, gy] = p.gridToScreen(7, 17);
          for (let i = 0; i < 3; i += 1) p.puff(gx + p.rand(-6, 6), gy, "#c9b99c", p.rand(-16, 16), p.rand(-10, -2));
          if (beat > 1) p.say(p.pick(["쿵!", "쿵! 쿵!"]), 700);
        }
        if (done) hopAway(p);
        return raised ? "thump1" : "thump0";
      }
      if (p.mode === "eat") {
        if (Math.floor(t / 300) !== p.data.lastBite && carrot) {
          p.data.lastBite = Math.floor(t / 300);
          const [mx, my] = p.gridToScreen(MOUTH_EAT[0], MOUTH_EAT[1]);
          p.puff(mx, my, "#f28c28", p.rand(-8, 8), p.rand(-8, 2), { size: 3, ms: 500, grow: 1 });
        }
        if (done) {
          // 당근을 한 마디씩 줄인다. 다 먹으면 신나서 빙키.
          const next = { carrot3: "carrot2", carrot2: "carrot1" };
          if (carrot && next[carrot.name]) {
            // 짧아진 만큼 당근을 밀어 갉는 끝이 계속 입에 닿게 한다(한 마디 = 3칸).
            const flipped = carrot.canvas.style.transform !== "";
            p.setItemArt(carrot, next[carrot.name]);
            carrot.x += (flipped ? -3 : 3) * PetKit.SCALE;
            p.placeItem(carrot);
            p.setMode("eat", 2400);
          } else {
            if (carrot) p.removeItem(carrot);
            carrot = null;
            binky(p, 2);
          }
        }
        return Math.floor(t / 160) % 2 ? "eat1" : "eat0";
      }
      return "sit";
    },
    tick(p, now) {
      if (p.mode !== "thump" && p.mode !== "binky" && now > (p.data.calmUntil || 0) && p.mouseDist() < STARTLE_DIST && p.mouseSpeed > STARTLE_SPEED && !p.reducedMotion) {
        thump(p, "!");
        return;
      }
      if (!p.data.nextCarrotAt) p.data.nextCarrotAt = now + p.rand(40000, 100000);
      if (now > p.data.nextCarrotAt && !p.reducedMotion) {
        p.data.nextCarrotAt = now + p.rand(50000, 120000);
        if (!carrot) {
          const b = p.bounds();
          carrot = p.makeItem("carrot3", p.rand(b.minX + 40, b.maxX + p.w - 40), p.rand(b.minY + p.h, b.maxY + p.h - 10));
          if (p.mode === "sit" || p.mode === "up" || p.mode === "groom") {
            p.say("!", 700);
            goForCarrot(p);
          }
        }
      }
    },
    tap(p) {
      p.faceMouse();
      if (p.mode === "flop") {
        p.say("…?", 1000);
        p.setMode("sit", 2000);
      } else if (p.mode === "eat" || p.mode === "move") {
        p.say("(씰룩)", 800);
      } else {
        const roll = Math.random();
        if (roll < 0.35) binky(p, 1);
        else if (roll < 0.7) {
          // 머리를 쓰다듬으면 눈을 지그시 감고 이를 살살 간다(토끼가 좋을 때 내는 소리).
          p.say("(사각사각) ♥", 1500);
          p.setMode("content", 1800);
        } else {
          p.say("?", 900);
          p.setMode("up", 2200);
        }
      }
    },
    dropped(p) {
      thump(p, "쿵!");
    },
    cleanup() {
      carrot = null;
    },
  });
})();
