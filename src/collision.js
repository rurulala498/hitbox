"use strict";

  /* ── 조준 상태 ────────────────────────────── */
  function updateAim() {
    var n = 0, b = g.body;
    for (var i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      if (rayDist(b.x, b.y, e.ox, e.oy, e.dx, e.dy) < BODY_R) n++;
    }
    g.aim = n;
  }

  /* ── 판정 ────────────────────────────────── */
  function resolve() {
    var absorbed = 0, coreHit = false, hx = 0, hy = 0;
    for (var i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      g.ghosts.push({ ox: e.ox, oy: e.oy, dx: e.dx, dy: e.dy, t: 0 });
      if (rayDist(g.body.x, g.body.y, e.ox, e.oy, e.dx, e.dy) < BODY_R) {
        absorbed++; hx += e.dx; hy += e.dy;
      }
      for (var j = 0; j < g.cores.length; j++) {
        var c = g.cores[j];
        if (rayDist(c.x, c.y, e.ox, e.oy, e.dx, e.dy) < CORE_R + CORE_PAD) coreHit = true;
      }
    }

    if (coreHit || absorbed === 0) {
      g.flash = 1;
      g.slow = 0.4;
      g.lives -= 1;
      g.popup = { text: coreHit ? "본체 피격" : "빗나감", fail: true, t: 0 };
      if (g.lives <= 0) {
        g.lives = 0;
        g.over = true;
        g.overT = 0;
        pushBest(g.score);
      }
      g.phase = "fail";
      g.t = 0;
    } else {
      var gain = absorbed * absorbed;
      g.score += gain;
      pushBest(g.score);
      g.hitstop = Math.min(0.14, 0.06 + (absorbed - 1) * 0.02);
      g.shake = Math.min(14, 4 + (absorbed - 1) * 2.5);
      g.squash = 1;
      g.squashAng = Math.atan2(hy, hx);
      g.popup = { text: "+" + gain, fail: false, t: 0 };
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
        md = Math.min(md, rayDist(c.x, c.y, ee.ox, ee.oy, ee.dx, ee.dy));
      }
      c.warn = md < WARN_DIST ? 1 : 0;
    }
  }
