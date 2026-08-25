"use strict";

  /* ── 조준선 생성 ─────────────────────────── */

  /* (px,py) 를 지나고 방향이 ang 인 조준선을 만든다.
     원점은 화면 안쪽 테두리로 역산해 적 삼각형이 화면 가장자리에 보이도록 한다. */
  function makeRay(px, py, ang) {
    var cs = Math.cos(ang), sn = Math.sin(ang);
    var back = maxRay(px, py, -cs, -sn, EDGE_M);
    if (!isFinite(back) || back < 0) back = 0;
    var ox = px - cs * back, oy = py - sn * back;
    return {
      a: ang,
      ox: ox, oy: oy, dx: cs, dy: sn,
      sx: ox - cs * 200, sy: oy - sn * 200,   // 자기 발사선을 따라 미끄러져 들어온다
      x: ox - cs * 200, y: oy - sn * 200,
      reveal: 0
    };
  }

  /* 이번 웨이브의 "정답 위치" 후보. 바디에서 reach 안쪽이면서 제자리는 아닌 지점. */
  function pickSolutionPoint(b, reach) {
    var pad = BODY_R + 10;
    for (var i = 0; i < 30; i++) {
      var x = pad + Math.random() * (W - pad * 2);
      var y = pad + Math.random() * (H - pad * 2);
      var d = Math.hypot(x - b.x, y - b.y);
      if (d > reach || d < 40) continue;   // 이동을 강제한다 (제자리 해 배제)
      return { x: x, y: y };
    }
    var a = Math.random() * TAU, dd = Math.max(60, Math.min(reach, 200));
    return {
      x: Math.max(pad, Math.min(W - pad, b.x + Math.cos(a) * dd)),
      y: Math.max(pad, Math.min(H - pad, b.y + Math.sin(a) * dd))
    };
  }

  /* 배치 검증기 — 바디를 P 에 두었을 때 모든 본체가 모든 조준선을 피하는
     마우스 배치(방향 φ, 길이 r)가 실제로 존재하는지 기하로 직접 확인한다.
     근사식이 아니라 rayDist 를 그대로 쓰므로 여기서 찾은 해는 진짜 해다. */
  var PHI_STEPS = 180;
  var R_RATIOS = [1, 0.8, 0.6, 0.4];

  function findPlacement(P, rays, cfg) {
    var j;
    // 조건 1: 바디가 여유 있게 물리는 조준선이 최소 하나 있어야 한다
    var hit = false;
    for (j = 0; j < rays.length; j++) {
      var r0 = rays[j];
      if (rayDist(P.x, P.y, r0.ox, r0.oy, r0.dx, r0.dy) < BODY_R - BODY_MARGIN) { hit = true; break; }
    }
    if (!hit) return false;

    // 조건 2: 모든 본체가 모든 조준선을 피하는 (φ, r) 조합이 존재해야 한다
    var need = CORE_R + CORE_PAD + SAFE_MARGIN;
    var cores = cfg.cores;
    for (var s = 0; s < PHI_STEPS; s++) {
      var phi = (s / PHI_STEPS) * TAU;
      var ux = Math.cos(phi), uy = Math.sin(phi);
      for (var ri = 0; ri < R_RATIOS.length; ri++) {
        var len = cfg.L * R_RATIOS[ri];
        // updateCores() 와 같은 경계 제한과 회전식을 사용한다
        var layout = calculateBoundedCoreLayout(P.x, P.y, ux, uy, len, cores, CORE_R, W, H);
        var ok = true;
        for (var i = 0; i < layout.cores.length && ok; i++) {
          var cx = layout.cores[i].x, cy = layout.cores[i].y;
          for (j = 0; j < rays.length; j++) {
            var r1 = rays[j];
            if (rayDist(cx, cy, r1.ox, r1.oy, r1.dx, r1.dy) < need) { ok = false; break; }
          }
        }
        if (ok) return true;
      }
    }
    return false;
  }

  /* 안전망 — 조준선 1개짜리 웨이브.
     본체가 3개(120° 등분)여도 φ 를 30° 어긋나게 잡으면 세 본체 모두
     라인에서 0.5·L 이상 떨어지므로 수학적으로 항상 풀린다. */
  function fallbackThreats(cfg, b) {
    var P = pickSolutionPoint(b, cfg.reach);
    return { rays: [makeRay(P.x, P.y, Math.random() * TAU)], sol: P, tries: -1 };
  }

  /* 해가 될 지점 P 를 먼저 정하고 그 위로 조준선을 깐 뒤 검증한다.
     완전 랜덤 생성 후 검증하는 방식은 고웨이브에서 실패율이 급격히 오른다. */
  function generateThreats(cfg, b) {
    var minSep = Math.PI / (cfg.enemies + 2);
    for (var attempt = 1; attempt <= 60; attempt++) {
      var P = pickSolutionPoint(b, cfg.reach);
      var a0 = Math.random() * TAU;
      var angs = [a0];
      var rays = [makeRay(P.x, P.y, a0)];   // P 를 정확히 통과 → absorbed ≥ 1 달성 가능

      for (var k = 1; k < cfg.enemies; k++) {
        var a = Math.random() * TAU;
        for (var t = 0; t < 40; t++) {
          var cand = Math.random() * TAU, sep = true;
          for (var q = 0; q < angs.length; q++) {
            if (lineSep(cand, angs[q]) < minSep) { sep = false; break; }
          }
          if (sep) { a = cand; break; }
        }
        angs.push(a);
        // 화면 안쪽 임의의 점을 지나는 직선 — 바디와는 무관하게 배치된다
        var qx = 60 + Math.random() * (W - 120);
        var qy = 60 + Math.random() * (H - 120);
        rays.push(makeRay(qx, qy, a));
      }

      if (findPlacement(P, rays, cfg)) return { rays: rays, sol: P, tries: attempt };
    }
    return fallbackThreats(cfg, b);
  }

  function setupWave() {
    var cfg = waveConfig(g.wave);
    g.cfg = cfg;
    var made = generateThreats(cfg, g.body);
    AttackPatterns.reset();
    g.enemies = made.rays;
    AttackPatterns.assign(g.enemies, g.wave);
    var challenge = AttackPatterns.challengeForWave(g.wave);
    if (GameEffects.challengeStart) GameEffects.challengeStart(challenge);
    if (challenge && GameAudio.challenge) GameAudio.challenge();
    g.sol = made.sol;
    if (DEBUG) console.log("wave", g.wave, "rays", made.rays.length, "tries", made.tries);

    var n = g.enemies.length;
    var stagger = n > 1 ? Math.min(0.06, 0.3 / (n - 1)) : 0;
    g.enemies.forEach(function (e, i) { e.reveal = i * stagger; });   // 페이드인 연출용
    g.phase = "approach";
    g.t = 0;
    g.ghosts = [];
    g.popup = null;
    g.aim = 0;
    g.preview = 0;
  }
