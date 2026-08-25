"use strict";

  /* ── Cosmetic FX ───────────────────────────
     판정 상태를 읽어 짧은 시각 효과만 만든다. 게임 상태와 충돌에는 관여하지 않는다. */
  var GameEffects = (function () {
    var MAX_PARTICLES = 100;
    var MAX_RINGS = 16;
    var MAX_MUZZLES = 24;
    var particles = [];
    var rings = [];
    var muzzles = [];
    var fireRays = [];
    var bodyFlashT = 0, bodyFlashD = 0.16;
    var fireT = 0, fireD = 0.10;
    var failT = 0, failD = 0.32, failKind = "";
    var waveT = 0, waveD = 0.45, waveLabel = "";
    var challengeT = 0, challengeD = 0.68, challengeLabel = "";
    var gameOverT = 0, gameOverD = 0.8;
    var SOLID = [], BROKEN = [4, 4];

    function cappedPush(list, item, max) {
      if (list.length >= max) list.splice(0, list.length - max + 1);
      list.push(item);
    }

    function addRing(kind, x, y, r0, r1, duration, color, alpha) {
      cappedPush(rings, {
        kind: kind, x: x, y: y, r0: r0, r1: r1,
        t: 0, d: duration, color: color, alpha: alpha
      }, MAX_RINGS);
    }

    function burst(x, y, color, count, speed, angle, spread) {
      for (var i = 0; i < count; i++) {
        var a = angle + (Math.random() - 0.5) * spread;
        var v = speed * (0.55 + Math.random() * 0.7);
        cappedPush(particles, {
          x: x, y: y,
          vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          t: 0, d: 0.18 + Math.random() * 0.16,
          color: color, size: 1 + Math.random() * 1.4
        }, MAX_PARTICLES);
      }
    }

    function reset() {
      particles.length = 0;
      rings.length = 0;
      muzzles.length = 0;
      fireRays.length = 0;
      bodyFlashT = 0;
      fireT = 0;
      failT = 0;
      failKind = "";
      waveT = 0;
      waveLabel = "";
      challengeT = 0;
      challengeLabel = "";
      gameOverT = 0;
    }

    function update(dt) {
      var i, p;
      bodyFlashT = Math.max(0, bodyFlashT - dt);
      fireT = Math.max(0, fireT - dt);
      failT = Math.max(0, failT - dt);
      waveT = Math.max(0, waveT - dt);
      challengeT = Math.max(0, challengeT - dt);
      if (challengeT === 0) challengeLabel = "";
      gameOverT = Math.max(0, gameOverT - dt);
      if (fireT === 0) fireRays.length = 0;

      for (i = particles.length - 1; i >= 0; i--) {
        p = particles[i];
        p.t += dt;
        if (p.t >= p.d) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.05, dt);
        p.vy *= Math.pow(0.05, dt);
      }
      for (i = rings.length - 1; i >= 0; i--) {
        rings[i].t += dt;
        if (rings[i].t >= rings[i].d) rings.splice(i, 1);
      }
      for (i = muzzles.length - 1; i >= 0; i--) {
        muzzles[i].t += dt;
        if (muzzles[i].t >= muzzles[i].d) muzzles.splice(i, 1);
      }
    }

    function lock(enemies) {
      for (var i = 0; i < enemies.length; i++) {
        var e = enemies[i];
        cappedPush(muzzles, {
          kind: "lock", x: e.x + e.dx * 10.5, y: e.y + e.dy * 10.5,
          t: 0, d: 0.16
        }, MAX_MUZZLES);
      }
    }

    function fire(enemies) {
      fireT = fireD;
      fireRays.length = 0;
      for (var i = 0; i < enemies.length; i++) {
        var e = enemies[i];
        fireRays.push({ ox: e.ox, oy: e.oy, dx: e.dx, dy: e.dy });
        cappedPush(muzzles, {
          kind: "fire", x: e.x + e.dx * 10.5, y: e.y + e.dy * 10.5,
          t: 0, d: 0.11
        }, MAX_MUZZLES);
      }
    }

    function bodyHit(body, shot, fullReward) {
      var hits = Math.max(1, shot.absorbed);
      var level = Math.min(4, hits);
      var count = Math.min(18, 4 + hits * 3);
      var mag = Math.hypot(shot.hx, shot.hy);
      var angle = mag > 0.001 ? Math.atan2(shot.hy, shot.hx) + Math.PI : Math.random() * TAU;
      bodyFlashD = Math.min(0.19, 0.12 + level * 0.015);
      bodyFlashT = bodyFlashD;
      addRing("body", body.x, body.y, BODY_R, 43 + level * 5, 0.25 + level * 0.015, COL.hit, 0.95);
      if (hits >= 3) addRing("body", body.x, body.y, BODY_R + 4, 54 + level * 5, 0.34, COL.body, 0.55);
      burst(body.x, body.y, COL.body, count, 90 + level * 18, angle, Math.PI * 1.15);
      if (fullReward) fullAbsorb(body, shot);
    }

    function fullAbsorb(body, shot) {
      var mag = Math.hypot(shot.hx, shot.hy);
      var angle = mag > 0.001 ? Math.atan2(shot.hy, shot.hx) + Math.PI : Math.random() * TAU;
      bodyFlashD = Math.max(bodyFlashD, 0.21);
      bodyFlashT = bodyFlashD;
      addRing("full", body.x, body.y, BODY_R + 8, 72, 0.38, COL.hit, 0.9);
      burst(body.x, body.y, COL.hit, 6, 150, angle, Math.PI * 0.9);
    }

    function coreHit(cores, enemies) {
      challengeT = 0;
      challengeLabel = "";
      failKind = "core";
      failD = 0.32;
      failT = failD;
      bodyFlashT = 0;
      for (var i = 0; i < cores.length; i++) {
        var c = cores[i], hit = false;
        for (var j = 0; j < enemies.length; j++) {
          var e = enemies[j];
          if (rayDist(c.x, c.y, e.ox, e.oy, e.dx, e.dy) < CORE_R + CORE_PAD) {
            hit = true;
            break;
          }
        }
        if (!hit) continue;
        addRing("core", c.x, c.y, CORE_R + 3, 32, 0.34, COL.enemy, 1);
        burst(c.x, c.y, "#FF8A4C", 11, 135, Math.random() * TAU, TAU);
      }
    }

    function miss(body) {
      challengeT = 0;
      challengeLabel = "";
      failKind = "miss";
      failD = 0.26;
      failT = failD;
      bodyFlashT = 0;
      addRing("miss", body.x, body.y, BODY_R + 2, 42, 0.32, "#9CA3AF", 0.55);
    }

    function waveClear(wave) {
      waveLabel = "WAVE " + wave + " CLEAR";
      waveT = waveD;
    }

    function challengeStart(challenge) {
      challengeLabel = challenge ? challenge.label : "";
      challengeT = challenge ? challengeD : 0;
    }

    function gameOver() {
      challengeT = 0;
      challengeLabel = "";
      gameOverT = gameOverD;
    }

    function bodyFlashLevel() {
      return bodyFlashD > 0 ? bodyFlashT / bodyFlashD : 0;
    }

    function recoilLevel() {
      return fireD > 0 ? fireT / fireD : 0;
    }

    function drawFireLines(ctx, far) {
      if (fireT <= 0) return;
      var q = fireT / fireD;
      ctx.save();
      for (var i = 0; i < fireRays.length; i++) {
        var r = fireRays[i];
        ctx.strokeStyle = COL.body;
        ctx.globalAlpha = q * 0.13;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(r.ox, r.oy);
        ctx.lineTo(r.ox + r.dx * far, r.oy + r.dy * far);
        ctx.stroke();
        ctx.strokeStyle = COL.hit;
        ctx.globalAlpha = q * 0.38;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(r.ox, r.oy);
        ctx.lineTo(r.ox + r.dx * far, r.oy + r.dy * far);
        ctx.stroke();
        ctx.globalAlpha = q * 0.88;
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(r.ox, r.oy);
        ctx.lineTo(r.ox + r.dx * far, r.oy + r.dy * far);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawWorld(ctx) {
      var i, q, r, p, m;
      ctx.save();
      for (i = 0; i < rings.length; i++) {
        r = rings[i];
        q = Math.min(1, r.t / r.d);
        var ease = 1 - Math.pow(1 - q, 2);
        ctx.setLineDash(r.kind === "core" ? BROKEN : SOLID);
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = (1 - q) * r.alpha * 0.16;
        ctx.lineWidth = r.kind === "core" ? 8 : 7;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * ease, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = (1 - q) * r.alpha;
        ctx.lineWidth = r.kind === "core" ? 2.2 : 1.3 + (1 - q);
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * ease, 0, TAU);
        ctx.stroke();
      }
      ctx.setLineDash(SOLID);

      for (i = 0; i < particles.length; i++) {
        p = particles[i];
        q = 1 - p.t / p.d;
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = q * 0.9;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025);
        ctx.stroke();
      }

      for (i = 0; i < muzzles.length; i++) {
        m = muzzles[i];
        q = 1 - m.t / m.d;
        ctx.strokeStyle = m.kind === "fire" ? COL.hit : COL.enemy;
        ctx.globalAlpha = q * (m.kind === "fire" ? 0.95 : 0.55);
        ctx.lineWidth = m.kind === "fire" ? 2 : 1;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 3 + (1 - q) * (m.kind === "fire" ? 9 : 5), 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawOverlay(ctx) {
      var q;
      ctx.save();
      if (failT > 0) {
        q = failT / failD;
        if (failKind === "core") {
          ctx.strokeStyle = COL.enemy;
          ctx.globalAlpha = q * 0.72;
          ctx.lineWidth = 5 + q * 4;
          ctx.strokeRect(4, 4, W - 8, H - 8);
        } else {
          ctx.fillStyle = "#9CA3AF";
          ctx.globalAlpha = q * 0.08;
          ctx.fillRect(0, 0, W, H);
        }
      }
      if (gameOverT > 0) {
        q = gameOverT / gameOverD;
        ctx.strokeStyle = COL.enemy;
        ctx.globalAlpha = q * 0.35;
        ctx.lineWidth = 3;
        ctx.strokeRect(10, 10, W - 20, H - 20);
      }
      if (waveT > 0) {
        q = 1 - waveT / waveD;
        ctx.globalAlpha = Math.sin(q * Math.PI) * 0.9;
        ctx.fillStyle = COL.body;
        ctx.font = "700 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(waveLabel, W / 2, 44 - (1 - q) * 5);
      }
      if (challengeT > 0) {
        var challengeElapsed = challengeD - challengeT;
        var challengeAlpha = Math.min(1, challengeElapsed / 0.1) * Math.min(1, challengeT / 0.18);
        var challengePulse = 0.5 + 0.5 * Math.sin(challengeElapsed * 18);
        ctx.strokeStyle = COL.body;
        ctx.globalAlpha = challengeAlpha * (0.18 + challengePulse * 0.08);
        ctx.lineWidth = 1;
        var edge = 22;
        ctx.beginPath();
        ctx.moveTo(12, 12 + edge); ctx.lineTo(12, 12); ctx.lineTo(12 + edge, 12);
        ctx.moveTo(W - 12 - edge, 12); ctx.lineTo(W - 12, 12); ctx.lineTo(W - 12, 12 + edge);
        ctx.moveTo(12, H - 12 - edge); ctx.lineTo(12, H - 12); ctx.lineTo(12 + edge, H - 12);
        ctx.moveTo(W - 12 - edge, H - 12); ctx.lineTo(W - 12, H - 12); ctx.lineTo(W - 12, H - 12 - edge);
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.fillStyle = COL.body;
        ctx.globalAlpha = challengeAlpha * 0.92;
        ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
        ctx.fillText("CHALLENGE", W / 2, 30);
        ctx.fillStyle = COL.hit;
        ctx.font = "700 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
        ctx.fillText(challengeLabel, W / 2, 48);
      }
      ctx.restore();
    }

    function debugState() {
      return {
        particles: particles.length,
        rings: rings.length,
        muzzles: muzzles.length,
        fireRays: fireRays.length,
        bodyFlash: bodyFlashT,
        fire: fireT,
        fail: failT,
        wave: waveT,
        challenge: challengeT,
        challengeLabel: challengeLabel,
        gameOver: gameOverT,
        maxParticles: MAX_PARTICLES
      };
    }

    return {
      reset: reset,
      update: update,
      lock: lock,
      fire: fire,
      bodyHit: bodyHit,
      coreHit: coreHit,
      miss: miss,
      waveClear: waveClear,
      challengeStart: challengeStart,
      gameOver: gameOver,
      bodyFlashLevel: bodyFlashLevel,
      recoilLevel: recoilLevel,
      drawFireLines: drawFireLines,
      drawWorld: drawWorld,
      drawOverlay: drawOverlay,
      debugState: debugState
    };
  })();
