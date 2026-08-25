"use strict";

  /* ── 캔버스 ──────────────────────────────── */
  var canvas = document.getElementById("c");
  var ctx = canvas.getContext("2d");
  var dpr = 1;
  var fieldCanvas = document.createElement("canvas");
  var fieldCtx = fieldCanvas.getContext("2d");

  // 정적인 필드 장식은 크기 변경 때만 생성해 매 프레임 gradient 생성을 피한다.
  function buildField() {
    fieldCanvas.width = W;
    fieldCanvas.height = H;
    fieldCtx.fillStyle = "#05070B";
    fieldCtx.fillRect(0, 0, W, H);

    var glow = fieldCtx.createRadialGradient(W * 0.5, H * 0.5, 8, W * 0.5, H * 0.5, W * 0.62);
    glow.addColorStop(0, "rgba(24,150,171,0.115)");
    glow.addColorStop(0.48, "rgba(10,65,79,0.045)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    fieldCtx.fillStyle = glow;
    fieldCtx.fillRect(0, 0, W, H);

    fieldCtx.lineWidth = 1;
    for (var x = 0; x <= W; x += 36) {
      fieldCtx.strokeStyle = x % 144 === 0 ? "rgba(52,210,224,0.060)" : "rgba(52,210,224,0.026)";
      fieldCtx.beginPath();
      fieldCtx.moveTo(x + 0.5, 0);
      fieldCtx.lineTo(x + 0.5, H);
      fieldCtx.stroke();
    }
    for (var y = 0; y <= H; y += 36) {
      fieldCtx.strokeStyle = y % 144 === 0 ? "rgba(52,210,224,0.060)" : "rgba(52,210,224,0.026)";
      fieldCtx.beginPath();
      fieldCtx.moveTo(0, y + 0.5);
      fieldCtx.lineTo(W, y + 0.5);
      fieldCtx.stroke();
    }
    fieldCtx.fillStyle = "rgba(255,255,255,0.010)";
    for (y = 2; y < H; y += 4) fieldCtx.fillRect(0, y, W, 1);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildField();
  }
  resize();
  window.addEventListener("resize", resize);

  /* ── 그리기 ──────────────────────────────── */
  var FAR = 1800;
  var SOLID_DASH = [];
  var APPROACH_DASH = [7, 9];

  function rayPath(x, y, dx, dy, jitter) {
    ctx.beginPath();
    ctx.moveTo(x + jitter, y);
    ctx.lineTo(x + dx * FAR + jitter, y + dy * FAR);
  }

  function drawNeonRay(x, y, dx, dy, jitter, alpha, locked) {
    ctx.strokeStyle = COL.enemy;
    ctx.globalAlpha = alpha * (locked ? 0.13 : 0.07);
    ctx.lineWidth = locked ? 9 : 6;
    rayPath(x, y, dx, dy, jitter);
    ctx.stroke();

    ctx.globalAlpha = alpha * (locked ? 0.45 : 0.30);
    ctx.lineWidth = locked ? 4 : 2.6;
    rayPath(x, y, dx, dy, jitter);
    ctx.stroke();

    ctx.strokeStyle = locked ? "#FF9B96" : "#F05A57";
    ctx.globalAlpha = alpha;
    ctx.lineWidth = locked ? 1.45 : 0.9;
    rayPath(x, y, dx, dy, jitter);
    ctx.stroke();
  }

  function drawEnemyEmitter(x, y, dx, dy, hidden, locked, alpha, recoil) {
    ctx.save();
    if (hidden) {
      ctx.translate(x, y);
      var memoryPulse = 0.5 + 0.5 * Math.abs(Math.sin(g.time * 8));
      ctx.strokeStyle = COL.enemy;
      ctx.globalAlpha = alpha * (0.12 + memoryPulse * 0.08);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 8 + memoryPulse * 2, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = alpha * (0.46 + memoryPulse * 0.26);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 5 + memoryPulse * 2, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = COL.enemy;
      ctx.globalAlpha = alpha * 0.65;
      ctx.beginPath();
      ctx.arc(0, 0, 1.7, 0, TAU);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.translate(x - dx * recoil, y - dy * recoil);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.strokeStyle = COL.enemy;
    ctx.globalAlpha = alpha * (locked ? 0.15 : 0.08);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(13, 0); ctx.lineTo(5, 10); ctx.lineTo(-8, 8);
    ctx.lineTo(-12, 0); ctx.lineTo(-8, -8); ctx.lineTo(5, -10); ctx.closePath();
    ctx.stroke();

    ctx.globalAlpha = alpha * (locked ? 0.95 : 0.62);
    ctx.lineWidth = locked ? 1.7 : 1.2;
    ctx.beginPath();
    ctx.moveTo(13, 0); ctx.lineTo(5, 10); ctx.lineTo(-8, 8);
    ctx.lineTo(-12, 0); ctx.lineTo(-8, -8); ctx.lineTo(5, -10); ctx.closePath();
    ctx.stroke();
    ctx.globalAlpha = alpha * 0.54;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, -3.5); ctx.lineTo(9.5, 0); ctx.lineTo(4, 3.5);
    ctx.stroke();
    ctx.fillStyle = locked ? COL.hit : COL.enemy;
    ctx.globalAlpha = alpha * (locked ? 1 : 0.72);
    ctx.beginPath();
    ctx.arc(0, 0, locked ? 2.3 : 1.7, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // 웨이브 시작부터 발사까지의 예고 진행도 (0 → 1)
  function telegraphP() {
    var total = APPROACH + g.cfg.lock;
    if (g.phase === "approach") return Math.min(1, g.t / total);
    if (g.phase === "lock") return Math.min(1, (APPROACH + g.t) / total);
    return 1;
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(fieldCanvas, 0, 0, W, H);

    ctx.save();
    if (g.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
    }

    var b = g.body, i;
    var telegraph = g.phase === "approach" || g.phase === "lock" || g.phase === "fire";
    var locked = g.phase === "lock" || g.phase === "fire";
    var lockPulse = locked ? 0.5 + 0.5 * Math.abs(Math.sin(g.time * 10)) : 0;

    // 조준선 — 웨이브 시작(approach)부터 보인다
    if (telegraph) {
      var p = telegraphP();
      var elapsed = g.phase === "approach" ? g.t : APPROACH + g.t;
      ctx.setLineDash(locked ? SOLID_DASH : APPROACH_DASH);
      ctx.lineDashOffset = locked ? 0 : -g.time * 12;
      for (i = 0; i < g.enemies.length; i++) {
        var e = g.enemies[i];
        var viewX = e.viewX === undefined ? e.x : e.viewX;
        var viewY = e.viewY === undefined ? e.y : e.viewY;
        var viewDx = e.viewDx === undefined ? e.dx : e.viewDx;
        var viewDy = e.viewDy === undefined ? e.dy : e.viewDy;
        var rv = Math.max(0, Math.min(1, (elapsed - e.reveal) / 0.25));
        if (rv <= 0) continue;
        var jit = p > 0.85 ? (Math.random() - 0.5) * 1.6 : 0;
        var patternAlpha = AttackPatterns.lineAlpha(e, g.phase, g.t, g.cfg.lock);
        if (patternAlpha > 0) {
          var rayAlpha = (locked ? rv * (0.72 + 0.16 * lockPulse) : rv * (0.18 + 0.24 * p)) * patternAlpha;
          drawNeonRay(viewX, viewY, viewDx, viewDy, jit, rayAlpha, locked);
        }
        AttackPatterns.drawCue(ctx, e, g.phase, g.t, g.cfg.lock, g.time);
      }
      ctx.setLineDash(SOLID_DASH);
      ctx.lineDashOffset = 0;
      ctx.globalAlpha = 1;
    }

    // 발사 잔상
    for (i = 0; i < g.ghosts.length; i++) {
      var gh = g.ghosts[i], qq = 1 - gh.t / 0.2;
      ctx.strokeStyle = COL.hit;
      ctx.globalAlpha = qq * 0.85;
      ctx.lineWidth = 1 + 5 * qq;
      ctx.beginPath();
      ctx.moveTo(gh.ox, gh.oy);
      ctx.lineTo(gh.ox + gh.dx * FAR, gh.oy + gh.dy * FAR);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    GameEffects.drawFireLines(ctx, FAR);

    // 적 — 실제 발사 방향을 향한다
    for (i = 0; i < g.enemies.length; i++) {
      var en = g.enemies[i];
      var enemyX = en.viewX === undefined ? en.x : en.viewX;
      var enemyY = en.viewY === undefined ? en.y : en.viewY;
      var enemyDx = en.viewDx === undefined ? en.dx : en.viewDx;
      var enemyDy = en.viewDy === undefined ? en.dy : en.viewDy;
      var directionHidden = AttackPatterns.withholdsFeedback(en, g.phase, g.t, g.cfg.lock);
      var recoil = GameEffects.recoilLevel() * 4;
      drawEnemyEmitter(enemyX, enemyY, enemyDx, enemyDy, directionHidden, locked,
        g.phase === "approach" ? 0.72 : 1, recoil);
    }
    ctx.globalAlpha = 1;

    // 디버그: 생성기가 찾은 해 지점
    if (DEBUG && g.sol) {
      ctx.strokeStyle = "rgba(120,255,120,0.6)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(g.sol.x, g.sol.y, BODY_R, 0, TAU);
      ctx.stroke();
    }

    // 줄 — 공격선보다 약하게 유지하되 위험한 코어의 연결 관계는 구분한다
    ctx.lineWidth = 1;
    for (i = 0; i < g.cores.length; i++) {
      ctx.strokeStyle = g.cores[i].warn ? "rgba(226,75,74,0.20)" : "rgba(255,255,255,0.11)";
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(g.cores[i].x, g.cores[i].y);
      ctx.stroke();
    }

    // 바디 (맞은 방향으로 찌그러짐 / 조준 여부에 따라 밝기 변화)
    var aimed = g.aim > 0;
    var coreDanger = false;
    for (i = 0; i < g.cores.length; i++) {
      if (g.cores[i].warn) {
        coreDanger = true;
        break;
      }
    }
    var bodyReady = aimed && !coreDanger && g.preview > 0;
    var bodyCol = bodyReady ? COL.hit : COL.body;
    var sc = 1 - 0.18 * g.squash;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(g.squashAng);
    ctx.scale(sc, 1 + (1 - sc) * 0.7);

    // 넓은 halo → 분절 accent → 실제 BODY_R 실루엣 순으로 중심을 선명하게 유지한다.
    ctx.strokeStyle = bodyCol;
    ctx.globalAlpha = bodyReady ? 0.10 : 0.055;
    ctx.lineWidth = bodyReady ? 10 : 7;
    ctx.beginPath();
    ctx.arc(0, 0, BODY_R + 5, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = bodyReady ? 0.7 : aimed ? 0.42 : 0.28;
    ctx.lineWidth = 1.2;
    for (var si = 0; si < 8; si++) {
      var sa = -Math.PI / 2 + si * TAU / 8;
      ctx.beginPath();
      ctx.arc(0, 0, BODY_R + 5, sa + 0.10, sa + 0.43);
      ctx.stroke();
    }

    ctx.fillStyle = COL.body;
    ctx.globalAlpha = bodyReady ? 0.22 : aimed ? 0.16 : 0.09;
    ctx.beginPath();
    ctx.arc(0, 0, BODY_R, 0, TAU);
    ctx.fill();
    var bodyFlash = GameEffects.bodyFlashLevel();
    if (bodyFlash > 0) {
      ctx.fillStyle = COL.hit;
      ctx.globalAlpha = bodyFlash * 0.68;
      ctx.beginPath();
      ctx.arc(0, 0, BODY_R, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.lineWidth = bodyReady ? 3.1 : aimed ? 2.4 : 2;
    ctx.strokeStyle = bodyCol;
    ctx.beginPath();
    ctx.arc(0, 0, BODY_R, 0, TAU);
    ctx.stroke();

    // 작은 내부 표식은 바디 중심을, 안쪽 눈금은 현재 맞은 공격선 수를 나타낸다
    ctx.strokeStyle = bodyCol;
    ctx.globalAlpha = bodyReady ? 0.9 : 0.55;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = bodyCol;
    ctx.globalAlpha = bodyReady ? 1 : 0.75;
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, TAU);
    ctx.fill();
    if (aimed) {
      var ticks = Math.min(g.aim, 12);
      ctx.strokeStyle = coreDanger ? COL.body : COL.hit;
      ctx.globalAlpha = coreDanger ? 0.45 : 0.95;
      ctx.lineWidth = 2;
      for (var ti = 0; ti < ticks; ti++) {
        var ta = -Math.PI / 2 + (ti / ticks) * TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ta) * (BODY_R - 5), Math.sin(ta) * (BODY_R - 5));
        ctx.lineTo(Math.cos(ta) * BODY_R, Math.sin(ta) * BODY_R);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // 코어 — 실제 반지름은 유지하고 외부 링과 표식으로 위험 상태만 강조한다
    for (i = 0; i < g.cores.length; i++) {
      var c = g.cores[i];
      var dangerBlink = c.warn && Math.floor(g.time * 14) % 2 === 0;
      var dangerPulse = c.warn ? 0.5 + 0.5 * Math.abs(Math.sin(g.time * 9)) : 0;
      ctx.strokeStyle = c.warn ? COL.enemy : COL.core;
      ctx.globalAlpha = c.warn ? 0.08 + dangerPulse * 0.08 : 0.055;
      ctx.lineWidth = c.warn ? 9 : 7;
      ctx.beginPath();
      ctx.arc(c.x, c.y, CORE_R + 4, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = dangerBlink ? COL.enemy : COL.core;
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(c.x, c.y, CORE_R, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = c.warn ? COL.enemy : COL.core;
      ctx.globalAlpha = c.warn ? 0.96 : 0.58;
      ctx.lineWidth = c.warn ? 2 : 1.2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, CORE_R + (c.warn ? 5 : 3), 0, TAU);
      ctx.stroke();
      ctx.fillStyle = c.warn ? COL.enemy : COL.hit;
      ctx.globalAlpha = c.warn ? 1 : 0.75;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 1.2, 0, TAU);
      ctx.fill();
      if (c.warn) {
        ctx.strokeStyle = COL.enemy;
        ctx.globalAlpha = 0.58 + dangerPulse * 0.38;
        ctx.lineWidth = 1.4;
        for (var ci = 0; ci < 4; ci++) {
          var ca = -Math.PI / 2 + ci * TAU / 4;
          ctx.beginPath();
          ctx.arc(c.x, c.y, CORE_R + 8, ca - 0.22, ca + 0.22);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    GameEffects.drawWorld(ctx);

    // 조준 상태 표시 — 지금 발사되면 몇 점인지 / 빗나가는지
    var hasFeedbackRay = AttackPatterns.hasFeedbackRay(g.enemies, g.phase, g.t, g.cfg.lock);
    var fullAbsorbPreview = g.phase === "lock" && !Tutorial.isActive() &&
      g.preview > 0 && g.aim === g.enemies.length;
    if (fullAbsorbPreview) {
      for (i = 0; i < g.enemies.length; i++) {
        if (AttackPatterns.withholdsFeedback(g.enemies[i], g.phase, g.t, g.cfg.lock)) {
          fullAbsorbPreview = false;
          break;
        }
      }
    }
    if (telegraph && !g.over && hasFeedbackRay) {
      var ay = b.y + BODY_R + 20;
      if (ay > H - 8) ay = b.y - BODY_R - 12;
      ctx.textAlign = "center";
      ctx.font = "700 16px ui-sans-serif, system-ui, sans-serif";
      if (g.preview > 0) {
        ctx.strokeStyle = COL.bg;
        ctx.lineWidth = 4;
        ctx.strokeText("+" + g.preview, b.x, ay);
        ctx.fillStyle = COL.hit;
        ctx.fillText("+" + g.preview, b.x, ay);
        if (fullAbsorbPreview) {
          ctx.font = "700 10px ui-sans-serif, system-ui, sans-serif";
          ctx.fillStyle = COL.body;
          ctx.fillText("FULL ABSORB", b.x, ay > b.y ? ay + 15 : ay - 17);
        }
      } else if (!aimed) {
        ctx.fillStyle = COL.enemy;
        ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(g.time * 6));
        ctx.fillText("미조준", b.x, ay);
        ctx.globalAlpha = 1;
      }
    }

    // 점수 팝업
    if (g.popup && g.popup.t < 0.9) {
      var pq = 1 - g.popup.t / 0.9;
      ctx.globalAlpha = Math.min(1, pq * 2);
      ctx.fillStyle = g.popup.fail ? COL.enemy : COL.hit;
      ctx.font = "600 20px ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "center";
      var popupY = b.y - 40 - (1 - pq) * 22;
      if (g.popup.label) {
        ctx.font = "700 12px ui-sans-serif, system-ui, sans-serif";
        ctx.fillStyle = COL.body;
        ctx.fillText(g.popup.label, b.x, popupY - 18);
        ctx.font = "700 22px ui-sans-serif, system-ui, sans-serif";
        ctx.fillStyle = COL.hit;
      }
      ctx.fillText(g.popup.text, b.x, popupY);
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    // 실패 플래시
    if (g.flash > 0) {
      ctx.fillStyle = COL.enemy;
      ctx.globalAlpha = Math.min(0.5, g.flash * 0.5);
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    GameEffects.drawOverlay(ctx);
    Tutorial.draw(ctx);

    // 화면(타이틀·랭킹·게임오버)이 떠 있을 때는 필드를 배경으로 눌러준다
    if (app.state !== "playing") {
      ctx.fillStyle = COL.bg;
      ctx.globalAlpha = 0.86;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
  }
