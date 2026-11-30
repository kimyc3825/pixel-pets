// 픽셀 고슴도치. 그림은 sprites/hedgehog.js(tools/hedgehog_build.py가 만든다).
// - 짧은 다리로 종종종 걷고, 코를 바닥에 대고 킁킁 냄새를 맡는다. 땅을 뒤져 지렁이를 찾으면 후루룩 먹는다.
// - 놀라면 가시 공으로 동그랗게 몸을 만다. 잠시 뒤 한쪽 눈으로 슬쩍 내다보고 다시 편다.
//   몸을 만 채로 또 놀라면 데굴데굴 굴러서 달아난다.
// - 귀찮게 하면 가시를 바짝 세우고 "퓨퓨!" 콧김을 뿜는다.
// - 가끔 사과가 떨어진다. 사과 위로 데굴 굴러 가시에 꽂고 한동안 등에 지고 다니다가 내려놓고 아삭아삭 먹는다.
// - 드래그하면 가시 공 그대로 들려 발만 꼼지락거린다.
(() => {
  const BACK = [8.0, 3.0];
  const MOUTH = [19.0, 11.5];
  const STARTLE_DIST = 90;
  const STARTLE_SPEED = 1100;

  let apple = null;
  let worm = null;

  const appleOnBack = (p) => apple && apple.data.onBack;

  // 사과를 등에 꽂고 있으면 매 프레임 등 위에 붙인다. 걸을 때 몸과 함께 살짝 흔들린다.
  const holdApple = (p, now) => {
    if (!appleOnBack(p)) return;
    const [bx, by] = p.gridToScreen(BACK[0], BACK[1]);
    const bob = p.mode === "move" ? (Math.floor(now / 120) % 2) * 1.5 : 0;
    apple.x = bx - apple.w / 2;
    apple.y = by - apple.h + 6 - bob;
    p.placeItem(apple);
  };

  // 몸을 말면 등의 사과가 굴러떨어진다.
  const dropApple = (p) => {
    if (!appleOnBack(p)) return;
    apple.data.onBack = false;
    apple.el.style.zIndex = "";
    const [cx] = p.center();
    apple.x = cx + p.rand(20, 40) * (Math.random() < 0.5 ? -1 : 1) - apple.w / 2;
    apple.y = p.y + p.h - apple.h;
    p.placeItem(apple);
  };

  const curl = (p, ms, line) => {
    dropApple(p);
    p.plan = "";
    p.setMode("curl", ms || p.rand(2500, 4500));
    if (line) p.say(line, 1000);
    p.data.calmUntil = performance.now() + 1200;
  };

  const rollTo = (p, tx, ty, plan) => {
    dropApple(p);
    p.plan = plan || "rolled";
    p.data.roll = 0;
    p.data.rollPos = null;
    p.moveTo(tx, ty, "roll");
  };

  const rollAway = (p) => {
    let spot = p.spotNear(p.rand(220, 360));
    if (p.mouse) {
      const [cx, cy] = p.center();
      const ang = Math.atan2(cy - p.mouse.y, cx - p.mouse.x) + p.rand(-0.4, 0.4);
      spot = p.clampPoint(p.x + Math.cos(ang) * 300, p.y + Math.sin(ang) * 220);
    }
    p.say("(데굴데굴)", 1200);
    rollTo(p, spot[0], spot[1], "rolled");
  };

  const goForApple = (p) => {
    if (!apple || apple.data.onBack) return false;
    const [ax, ay] = p.itemCenter(apple);
    // 사과가 등 한가운데 오도록 사과 위에 선다.
    const facing = ax >= p.x + p.w / 2 ? 1 : -1;
    const spot = p.standFor(BACK[0], p.H - 2, ax, ay + apple.h / 2, facing);
    p.plan = "apple";
    p.moveTo(spot[0], spot[1], "walk");
    return true;
  };

  PetKit.create({
    key: "hedgehog",
    label: "고슴도치",
    idleFrame: "stand",
    hello: "(킁킁)",
    bye: "(종종종)",
    dragLines: ["(동글)", "(가시 바짝)", "퓨퓨!", "…"],
    hangFrameMs: 300,
    gaits: {
      walk: { speed: 48, frameMs: 85, cycle: ["walk0", "walk1"] },
      trot: { speed: 90, frameMs: 60, cycle: ["walk0", "walk1"] },
      roll: { speed: 240, frameMs: 1000, cycle: ["ball"] },
    },
    start(p) {
      p.setMode("sniff", 2000);
    },
    chooseNext(p) {
      if (apple && !apple.data.onBack && !p.reducedMotion && goForApple(p)) return;
      const roll = Math.random();
      if (p.reducedMotion) {
        p.setMode(roll < 0.5 ? "stand" : roll < 0.8 ? "sniff" : "sleep", p.rand(3000, 8000));
        return;
      }
      if (appleOnBack(p) && performance.now() - apple.data.since > apple.data.keep) {
        // 사과를 충분히 지고 다녔으면 내려놓고 먹는다.
        apple.data.onBack = false;
        apple.el.style.zIndex = "";
        const [mx, my] = p.gridToScreen(MOUTH[0] + 3, MOUTH[1] - 1);
        apple.x = mx - apple.w / 2;
        apple.y = my - apple.h / 2;
        p.placeItem(apple);
        p.setMode("eatApple", p.rand(5000, 7000));
        p.say("아삭아삭", 1500);
        return;
      }
      if (appleOnBack(p)) {
        // 사과를 지고 있는 동안은 자랑하듯 돌아다니기만 한다(몸을 말거나 자면 떨어지므로).
        if (roll < 0.55) p.moveTo(...p.spotNear(p.rand(60, 200)), "walk");
        else if (roll < 0.8) p.setMode("sniff", p.rand(1500, 3000));
        else p.setMode("stand", p.rand(1500, 3000));
        return;
      }
      if (roll < 0.3) {
        p.moveTo(...p.spotNear(p.rand(60, 200)), "walk");
      } else if (roll < 0.4) {
        p.moveTo(...p.spotNear(p.rand(120, 260)), "trot");
      } else if (roll < 0.58) {
        p.setMode("sniff", p.rand(2000, 4000));
      } else if (roll < 0.68) {
        p.setMode("dig", p.rand(1800, 2800));
      } else if (roll < 0.74) {
        curl(p, p.rand(3000, 5000), "(동글)");
      } else if (roll < 0.88) {
        p.setMode("stand", p.rand(2500, 5000));
      } else {
        p.setMode("sleep", p.rand(9000, 20000));
      }
    },
    track(p) {
      if (p.gait !== "roll") return null;
      // 굴러간 거리만큼 공을 돌린다(반지름 약 15px).
      const last = p.data.rollPos || [p.x, p.y];
      const moved = Math.hypot(p.x - last[0], p.y - last[1]);
      p.data.rollPos = [p.x, p.y];
      p.data.roll = (p.data.roll || 0) + (moved / 15) * (180 / Math.PI);
      p.spin = p.data.roll * p.dir;
      return null;
    },
    arrive(p, plan) {
      if (plan === "rolled") {
        p.setMode("curl", p.rand(1200, 2200));
      } else if (plan === "apple") {
        if (apple && !apple.data.onBack) {
          // 사과 위에서 한 바퀴 굴러 가시에 꽂는다.
          p.setMode("skewer", 700);
        } else {
          p.setMode("stand", 1500);
        }
      } else {
        p.setMode(Math.random() < 0.5 ? "sniff" : "stand", p.rand(1500, 3000));
      }
    },
    update(p, now) {
      const t = now - p.modeStart;
      const done = now > p.modeUntil;
      if (p.mode === "stand") {
        if (done) p.next();
        return now % 3600 < 150 ? "blink" : "stand";
      }
      if (p.mode === "sniff") {
        if (done) p.next();
        if (Math.floor(t / 1600) !== p.data.lastSniffSay && Math.random() < 0.02) {
          p.data.lastSniffSay = Math.floor(t / 1600);
          p.say("(킁킁)", 900);
        }
        return Math.floor(t / 150) % 2 ? "sniff1" : "sniff0";
      }
      if (p.mode === "dig") {
        if (Math.floor(t / 130) !== p.data.lastDust) {
          p.data.lastDust = Math.floor(t / 130);
          const [mx, my] = p.gridToScreen(MOUTH[0], MOUTH[1] + 2);
          p.puff(mx, my, "#8a6a45", p.rand(-10, 10), -p.rand(4, 12));
        }
        if (done) {
          if (!worm && Math.random() < 0.45) {
            const [mx, my] = p.gridToScreen(MOUTH[0] + 1, MOUTH[1] + 1);
            worm = p.makeItem("worm0", mx, my);
            p.say("!", 700);
            p.setMode("eatWorm", 2200);
          } else {
            p.next();
          }
        }
        return Math.floor(t / 130) % 2 ? "sniff1" : "sniff0";
      }
      if (p.mode === "eatWorm") {
        if (worm) {
          const name = Math.floor(t / 160) % 2 ? "worm1" : "worm0";
          if (worm.name !== name) p.setItemArt(worm, name);
          // 후루룩 빨려 들어가듯 입 쪽으로 끌려간다.
          const [mx, my] = p.gridToScreen(MOUTH[0], MOUTH[1]);
          const k = Math.min(1, t / 2000);
          worm.x = mx - worm.w / 2 + (1 - k) * 10 * p.dir;
          worm.y = my - worm.h / 2 + (1 - k) * 4;
          p.placeItem(worm);
          if (t > 1300 && !p.data.slurped) {
            p.data.slurped = true;
            p.say("후루룩", 900);
          }
        }
        if (done) {
          if (worm) p.removeItem(worm);
          worm = null;
          p.data.slurped = false;
          p.say("♥", 800);
          p.setMode("stand", 2000);
        }
        return Math.floor(t / 140) % 2 ? "sniff1" : "sniff0";
      }
      if (p.mode === "curl") {
        if (done) {
          p.say(p.pick(["(빼꼼)", "…?"]), 900);
          p.setMode("uncurl", 700);
        }
        // 한참 말고 있다가 끝날 무렵 한쪽 눈으로 슬쩍 내다본다.
        return p.modeUntil - now < 900 && Math.floor(now / 300) % 2 ? "ballPeek" : "ball";
      }
      if (p.mode === "uncurl") {
        if (done) p.setMode("sniff", 1500);
        return "ballPeek";
      }
      if (p.mode === "huff") {
        if (Math.floor(t / 300) !== p.data.lastHuff) {
          p.data.lastHuff = Math.floor(t / 300);
          const [mx, my] = p.gridToScreen(MOUTH[0] + 1, MOUTH[1]);
          p.puff(mx, my, "#ffffff", 12 * p.dir, -4, { size: 5, ms: 400 });
        }
        if (done) p.setMode("stand", 1500);
        return "huff";
      }
      if (p.mode === "skewer") {
        p.spin = Math.min(1, t / 600) * 360 * p.dir;
        if (done) {
          if (apple && !apple.data.onBack) {
            apple.data.onBack = true;
            apple.data.since = now;
            apple.data.keep = p.rand(25000, 45000);
            apple.el.style.zIndex = "5501";
            p.say(p.pick(["(사과 득템)", "♪"]), 1300);
          }
          p.setMode("stand", 1200);
        }
        return "ball";
      }
      if (p.mode === "eatApple") {
        if (apple) {
          const k = Math.max(0.25, 1 - t / (p.modeUntil - p.modeStart));
          apple.canvas.style.transform = `scale(${k.toFixed(2)})`;
          if (Math.floor(t / 400) !== p.data.lastBite) {
            p.data.lastBite = Math.floor(t / 400);
            const [ax, ay] = p.itemCenter(apple);
            p.puff(ax, ay, p.pick(["#dc3a40", "#f5e6b8"]), p.rand(-10, 10), p.rand(-8, 2), { size: 3, ms: 500, grow: 1 });
          }
        }
        if (done) {
          if (apple) p.removeItem(apple);
          apple = null;
          p.say("♥", 900);
          p.setMode("sleep", p.rand(6000, 12000));
        }
        return Math.floor(t / 160) % 2 ? "sniff1" : "sniff0";
      }
      if (p.mode === "sleep") {
        const z = ["z", "zZ", "zZz"][Math.floor(now / 800) % 3];
        if (p.bubbleText() !== z || !p.bubbleShown()) p.say(z, 900);
        if (done) p.setMode("uncurl", 700);
        return "ball";
      }
      return "stand";
    },
    tick(p, now) {
      holdApple(p, now);
      const startled = now > (p.data.calmUntil || 0) && p.mouseDist() < STARTLE_DIST && p.mouseSpeed > STARTLE_SPEED && !p.reducedMotion;
      if (startled) {
        // 처음 놀라면 몸을 말고, 말고 있는데 또 놀라면 굴러서 달아난다.
        if (p.mode === "curl" || p.mode === "sleep") rollAway(p);
        else if (p.gait !== "roll" || p.mode !== "move") curl(p, p.rand(2500, 4000), "(동글)");
        return;
      }
      if (!p.data.nextAppleAt) p.data.nextAppleAt = now + p.rand(40000, 100000);
      if (now > p.data.nextAppleAt && !p.reducedMotion) {
        p.data.nextAppleAt = now + p.rand(60000, 140000);
        if (!apple) {
          const b = p.bounds();
          apple = p.makeItem("apple", p.rand(b.minX + 40, b.maxX + p.w - 40), p.rand(b.minY + p.h, b.maxY + p.h - 10));
          if (p.mode === "stand" || p.mode === "sniff") {
            p.say("!", 700);
            goForApple(p);
          }
        }
      }
    },
    tap(p) {
      p.faceMouse();
      if (p.mode === "curl" || p.mode === "sleep") {
        p.say("(빼꼼)", 900);
        p.setMode("curl", 1500);
      } else if (p.mode === "eatApple" || p.mode === "eatWorm") {
        p.say("퓨퓨!", 900);
      } else if (Math.random() < 0.6) {
        curl(p, p.rand(2500, 4000), "(동글)");
      } else {
        p.setMode("huff", 1500);
        p.say("퓨퓨!", 1200);
      }
    },
    grabbed(p) {
      dropApple(p);
      if (worm) p.removeItem(worm);
      worm = null;
    },
    dropped(p) {
      curl(p, p.rand(1500, 2500));
    },
    cleanup() {
      apple = null;
      worm = null;
    },
  });
})();
