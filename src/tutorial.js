"use strict";

  /* ── Wave 0 Tutorial ───────────────────────
     일반 Wave와 분리된 고정 상황에서 기존 판정값만 읽어 진행한다. */
  var Tutorial = (function () {
    var KEY = "hitbox.tutorial.v1";
    var HOLD_TIME = 0.45;
    var STEP_DELAY = 0.45;
    var COMPLETE_DELAY = 0.72;
    var active = false;
    var stepIndex = 0;
    var hold = 0;
    var transition = 0;
    var inputUsed = false;
    var startBodyX = 0, startBodyY = 0, startMouseX = 0, startMouseY = 0;
    var lastShot = null;
    var completing = false;
    var messages = [
      "BODY를 공격선 위로 이동하세요",
      "CORE를 공격선 밖으로 이동하세요",
      "BODY는 맞히고, CORE는 피하세요"
    ];

    function isCompleted() {
      try { return window.localStorage.getItem(KEY) === "1"; } catch (err) { return false; }
    }

    function markCompleted() {
      try { window.localStorage.setItem(KEY, "1"); } catch (err) { /* tutorial만 다시 표시 */ }
    }

    function tutorialRay(px, py, angle) {
      var ray = makeRay(px, py, angle);
      ray.x = ray.ox;
      ray.y = ray.oy;
      ray.sx = ray.ox;
      ray.sy = ray.oy;
      ray.reveal = 0;
      ray.attackType = "fixed";
      return ray;
    }

    function hasWarning() {
      for (var i = 0; i < g.cores.length; i++) {
        if (g.cores[i].warn) return true;
      }
      return false;
    }

    function setupStep(nextStep) {
      stepIndex = nextStep;
      hold = 0;
      transition = 0;
      inputUsed = false;
      completing = false;
      lastShot = null;

      var cfg = waveConfig(1);
      cfg.enemies = 1;
      cfg.cores = C1;
      g.cfg = cfg;
      g.wave = 1;
      g.score = 0;
      g.lives = 3;
      g.over = false;
      g.overT = 0;
      g.hitstop = 0;
      g.slow = 0;
      g.flash = 0;
      g.shake = 0;
      g.squash = 0;
      g.ghosts = [];
      g.popup = null;
      g.aim = 0;
      g.preview = 0;
      g.phase = "lock";
      g.t = 0;

      if (stepIndex === 0) {
        var guideX = Math.min(W - BODY_R - 70, g.body.x + 110);
        g.enemies = [tutorialRay(guideX, H / 2, Math.PI / 2)];
        g.mouse.x = g.body.x;
        g.mouse.y = 40;
      } else if (stepIndex === 1) {
        g.enemies = [tutorialRay(g.body.x, g.body.y, 0)];
        g.mouse.x = Math.min(W - CORE_R, g.body.x + g.cfg.L);
        g.mouse.y = g.body.y;
      } else {
        var targetY = g.body.y <= H / 2 ? g.body.y + 90 : g.body.y - 90;
        targetY = Math.max(BODY_R + 40, Math.min(H - BODY_R - 40, targetY));
        g.enemies = [tutorialRay(g.body.x, targetY, 0)];
        g.mouse.x = Math.min(W - CORE_R, g.body.x + g.cfg.L);
        g.mouse.y = targetY;
      }

      updateCores();
      updateAim();
      warnCores();
      if (stepIndex < 2) g.preview = 0;
      else {
        var setupShot = evaluateCurrentShot();
        g.preview = setupShot.success ? setupShot.baseScore : 0;
      }
      startBodyX = g.body.x;
      startBodyY = g.body.y;
      startMouseX = g.mouse.x;
      startMouseY = g.mouse.y;
      GameEffects.lock(g.enemies);
      GameAudio.lock();
      sync();
    }

    function start() {
      active = true;
      setupStep(0);
    }

    function stop() {
      active = false;
      hold = 0;
      transition = 0;
      completing = false;
      lastShot = null;
    }

    function triggerSuccess(shot) {
      hold = HOLD_TIME;
      g.preview = 0;
      g.popup = { text: stepIndex === 2 ? "GOOD · 실전 시작" : "GOOD", fail: false, t: 0 };

      if (stepIndex === 0) {
        GameEffects.bodyHit(g.body, shot);
        GameAudio.bodyHit(Math.max(1, shot.absorbed));
        transition = STEP_DELAY;
      } else if (stepIndex === 1) {
        GameEffects.lock(g.enemies);
        GameAudio.lock();
        transition = STEP_DELAY;
      } else {
        completing = true;
        transition = COMPLETE_DELAY;
        g.phase = "result";
        g.t = 0;
        GameEffects.fire(g.enemies);
        GameAudio.fire(g.enemies.length);
        for (var i = 0; i < g.enemies.length; i++) {
          var e = g.enemies[i];
          g.ghosts.push({ ox: e.ox, oy: e.oy, dx: e.dx, dy: e.dy, t: 0 });
        }
        GameEffects.bodyHit(g.body, shot);
        GameAudio.bodyHit(shot.absorbed);
        GameAudio.waveClear();
        g.shake = Math.min(14, 4 + (shot.absorbed - 1) * 2.5);
        g.squash = 1;
        g.squashAng = Math.atan2(shot.hy, shot.hx);
      }
    }

    function updateInputState() {
      if (stepIndex === 0) {
        if (Math.hypot(g.body.x - startBodyX, g.body.y - startBodyY) > 4) inputUsed = true;
      } else {
        if (Math.hypot(g.mouse.x - startMouseX, g.mouse.y - startMouseY) > 4) inputUsed = true;
      }
    }

    function update(dt) {
      if (!active) return false;
      updateInputState();

      if (transition > 0) {
        transition = Math.max(0, transition - dt);
        if (transition === 0) {
          if (completing) {
            markCompleted();
            stop();
            return true;
          }
          setupStep(stepIndex + 1);
        }
        return false;
      }

      updateAim();
      warnCores();
      lastShot = evaluateCurrentShot();
      var warning = hasWarning();
      if (stepIndex < 2) g.preview = 0;
      else g.preview = lastShot.success ? lastShot.baseScore : 0;

      var ready;
      if (stepIndex === 0) ready = lastShot.absorbed >= 1;
      else if (stepIndex === 1) ready = !lastShot.coreHit && !warning;
      else ready = lastShot.success && !warning;

      if (ready) hold += dt;
      else hold = 0;
      if (hold >= HOLD_TIME) triggerSuccess(lastShot);
      return false;
    }

    function secondaryMessage() {
      if (transition > 0) return completing ? "잠시 후 WAVE 1" : "다음 연습으로 이동합니다";
      if (stepIndex === 0) return "WASD / 방향키로 이동";
      if (stepIndex === 1) return hasWarning() ? "마우스로 붉은 경고를 없애세요" : "안전 상태를 잠시 유지하세요";
      if (lastShot && (lastShot.coreHit || hasWarning())) return "CORE를 선에서 떼어내세요";
      if (lastShot && lastShot.absorbed === 0) return "BODY를 선 위로 이동하세요";
      return "두 조건을 동시에 유지하세요";
    }

    function draw(ctx) {
      if (!active) return;
      var pulse = 0.65 + 0.35 * Math.abs(Math.sin(g.time * 5));
      var title = transition > 0 ? (completing ? "GOOD · 실전 시작" : "GOOD") : messages[stepIndex];
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "700 16px ui-sans-serif, system-ui, sans-serif";
      ctx.strokeStyle = COL.bg;
      ctx.lineWidth = 5;
      ctx.strokeText(title, W / 2, 34);
      ctx.fillStyle = transition > 0 ? COL.hit : COL.body;
      ctx.globalAlpha = 0.95;
      ctx.fillText(title, W / 2, 34);

      ctx.font = "500 12px ui-sans-serif, system-ui, sans-serif";
      ctx.fillStyle = COL.hit;
      ctx.globalAlpha = inputUsed ? 0.35 : 0.68;
      ctx.fillText(secondaryMessage(), W / 2, 54);

      if (transition === 0 && hold > 0) {
        ctx.fillStyle = COL.body;
        ctx.globalAlpha = 0.7;
        ctx.fillRect(W / 2 - 42, 62, 84 * Math.min(1, hold / HOLD_TIME), 2);
      }

      if (transition === 0 && stepIndex === 0) {
        ctx.strokeStyle = COL.body;
        ctx.globalAlpha = pulse * 0.65;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(g.body.x, g.body.y, BODY_R + 10, 0, TAU);
        ctx.stroke();
      } else if (transition === 0 && stepIndex === 1) {
        for (var i = 0; i < g.cores.length; i++) {
          var c = g.cores[i];
          ctx.strokeStyle = c.warn ? COL.enemy : COL.core;
          ctx.globalAlpha = pulse * 0.75;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(c.x, c.y, CORE_R + 12, 0, TAU);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function debugState() {
      return {
        active: active,
        step: stepIndex,
        hold: hold,
        transition: transition,
        completing: completing,
        inputUsed: inputUsed,
        completed: isCompleted(),
        shot: lastShot ? {
          absorbed: lastShot.absorbed,
          coreHit: lastShot.coreHit,
          success: lastShot.success
        } : null
      };
    }

    return {
      key: KEY,
      isActive: function () { return active; },
      isCompleted: isCompleted,
      shouldRun: function () { return !isCompleted(); },
      markCompleted: markCompleted,
      start: start,
      stop: stop,
      update: update,
      draw: draw,
      hudLabel: function () { return active ? "튜토리얼 " + String.fromCharCode(65 + stepIndex) : ""; },
      debugState: debugState
    };
  })();
