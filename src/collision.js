"use strict";

  /* ── 조준 상태 ────────────────────────────── */
  var FULL_ABSORB_BONUS_RATIO = 0.5;

  function evaluateShot(body, cores, enemies) {
    var absorbed = 0, coreHit = false, hx = 0, hy = 0;
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (rayDist(body.x, body.y, e.ox, e.oy, e.dx, e.dy) < BODY_R) {
        absorbed++; hx += e.dx; hy += e.dy;
      }
      for (var j = 0; j < cores.length; j++) {
        var c = cores[j];
        if (rayDist(c.x, c.y, e.ox, e.oy, e.dx, e.dy) < CORE_R + CORE_PAD) coreHit = true;
      }
    }
    var success = !coreHit && absorbed > 0;
    var totalRays = enemies.length;
    var baseScore = absorbed * absorbed;
    var fullAbsorb = success && absorbed === totalRays;
    var fullAbsorbBonus = fullAbsorb ? Math.ceil(baseScore * FULL_ABSORB_BONUS_RATIO) : 0;
    return {
      absorbed: absorbed,
      coreHit: coreHit,
      success: success,
      baseScore: baseScore,
      totalRays: totalRays,
      fullAbsorb: fullAbsorb,
      fullAbsorbBonus: fullAbsorbBonus,
      score: baseScore + fullAbsorbBonus,
      hx: hx,
      hy: hy
    };
  }

  function evaluateCurrentShot() {
    return evaluateShot(g.body, g.cores, g.enemies);
  }

  function updateAim() {
    var shot = evaluateCurrentShot();
    g.aim = shot.absorbed;
    g.preview = shot.success ? shot.score : 0;
  }

  /* ── 판정 ────────────────────────────────── */
  function resolve() {
    var shot = evaluateCurrentShot();
    var absorbed = shot.absorbed, coreHit = shot.coreHit, hx = shot.hx, hy = shot.hy;
    for (var i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      g.ghosts.push({ ox: e.ox, oy: e.oy, dx: e.dx, dy: e.dy, t: 0 });
    }

    if (coreHit || absorbed === 0) {
      if (coreHit) {
        GameEffects.coreHit(g.cores, g.enemies);
        GameAudio.coreHit();
      } else {
        GameEffects.miss(g.body);
        GameAudio.miss();
      }
      g.flash = 1;
      g.slow = 0.4;
      g.lives -= 1;
      g.popup = { text: coreHit ? "본체 피격" : "빗나감", fail: true, t: 0 };
      if (g.lives <= 0) {
        g.lives = 0;
        g.over = true;
        g.overT = 0;
        pushBest(g.score);
        GameEffects.gameOver();
        GameAudio.gameOver();
      }
      g.phase = "fail";
      g.t = 0;
    } else {
      var gain = shot.score;
      GameEffects.bodyHit(g.body, shot, shot.fullAbsorb);
      GameEffects.waveClear(g.wave);
      GameAudio.bodyHit(absorbed, shot.fullAbsorb);
      GameAudio.waveClear();
      g.score += gain;
      pushBest(g.score);
      g.hitstop = Math.min(0.14, 0.06 + (absorbed - 1) * 0.02);
      g.shake = Math.min(14, 4 + (absorbed - 1) * 2.5);
      g.squash = 1;
      g.squashAng = Math.atan2(hy, hx);
      g.popup = { text: "+" + gain, label: shot.fullAbsorb ? "FULL ABSORB" : "", fail: false, t: 0 };
      g.phase = "result";
      g.t = 0;
    }
    sync();
  }

  function warnCores() {
    for (var n = 0; n < g.cores.length; n++) {
      var c = g.cores[n], md = Infinity;
      for (var q = 0; q < g.enemies.length; q++) {
        var ee = g.enemies[q];
        if (typeof AttackPatterns !== "undefined" &&
            AttackPatterns.withholdsFeedback(ee, g.phase, g.t, g.cfg.lock)) continue;
        var distance = g.phase === "approach"
          ? AttackPatterns.displayRayDistance(c.x, c.y, ee)
          : rayDist(c.x, c.y, ee.ox, ee.oy, ee.dx, ee.dy);
        md = Math.min(md, distance);
      }
      c.warn = md < WARN_DIST ? 1 : 0;
    }
  }
