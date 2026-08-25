"use strict";

  /* ── 캔버스 ──────────────────────────────── */
  var canvas = document.getElementById("c");
  var ctx = canvas.getContext("2d");
  var dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener("resize", resize);

  /* ── 그리기 ──────────────────────────────── */
  var FAR = 1800;

  // 웨이브 시작부터 발사까지의 예고 진행도 (0 → 1)
  function telegraphP() {
    var total = APPROACH + g.cfg.lock;
    if (g.phase === "approach") return Math.min(1, g.t / total);
    if (g.phase === "lock") return Math.min(1, (APPROACH + g.t) / total);
    return 1;
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = COL.bg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    if (g.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
    }

    var b = g.body, i;
    var telegraph = g.phase === "approach" || g.phase === "lock" || g.phase === "fire";

    // 조준선 — 웨이브 시작(approach)부터 보인다
    if (telegraph) {
      var p = telegraphP();
      var elapsed = g.phase === "approach" ? g.t : APPROACH + g.t;
      for (i = 0; i < g.enemies.length; i++) {
        var e = g.enemies[i];
        var rv = Math.max(0, Math.min(1, (elapsed - e.reveal) / 0.25));
        if (rv <= 0) continue;
        var jit = p > 0.85 ? (Math.random() - 0.5) * 1.6 : 0;
        ctx.strokeStyle = COL.enemy;
        ctx.globalAlpha = rv * (0.22 + 0.68 * p);
        ctx.lineWidth = 1 + 2 * p;
        ctx.beginPath();
        ctx.moveTo(e.x + jit, e.y);
        ctx.lineTo(e.x + e.dx * FAR + jit, e.y + e.dy * FAR);
        ctx.stroke();
      }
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

    // 적 — 실제 발사 방향을 향한다
    for (i = 0; i < g.enemies.length; i++) {
      var en = g.enemies[i];
      ctx.save();
      ctx.translate(en.x, en.y);
      ctx.rotate(Math.atan2(en.dy, en.dx));
      ctx.fillStyle = COL.enemy;
      ctx.globalAlpha = g.phase === "approach" ? 0.6 : 1;
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-7, 7);
      ctx.lineTo(-7, -7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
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

    // 줄
    ctx.strokeStyle = COL.tether;
    ctx.lineWidth = 1;
    for (i = 0; i < g.cores.length; i++) {
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(g.cores[i].x, g.cores[i].y);
      ctx.stroke();
    }

    // 바디 (맞은 방향으로 찌그러짐 / 조준 여부에 따라 밝기 변화)
    var aimed = g.aim > 0;
    var bodyCol = aimed ? COL.hit : COL.body;
    var sc = 1 - 0.18 * g.squash;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(g.squashAng);
    ctx.scale(sc, 1 + (1 - sc) * 0.7);
    ctx.shadowColor = bodyCol;
    ctx.shadowBlur = aimed ? 30 : 16;
    ctx.fillStyle = COL.body;
    ctx.globalAlpha = aimed ? 0.3 : 0.14;
    ctx.beginPath();
    ctx.arc(0, 0, BODY_R, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = aimed ? 3.5 : 2;
    ctx.strokeStyle = bodyCol;
    ctx.beginPath();
    ctx.arc(0, 0, BODY_R, 0, TAU);
    ctx.stroke();
    ctx.restore();
    ctx.shadowBlur = 0;

    // 본체
    for (i = 0; i < g.cores.length; i++) {
      var c = g.cores[i];
      var danger = c.warn && Math.floor(g.time * 14) % 2 === 0;
      ctx.fillStyle = danger ? COL.enemy : COL.core;
      ctx.shadowColor = danger ? COL.enemy : COL.core;
      ctx.shadowBlur = danger ? 16 : 10;
      ctx.beginPath();
      ctx.arc(c.x, c.y, CORE_R, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      if (danger) {
        ctx.strokeStyle = COL.enemy;
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(c.x, c.y, CORE_R + 6, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // 조준 상태 표시 — 지금 발사되면 몇 점인지 / 빗나가는지
    if (telegraph && !g.over) {
      var ay = b.y + BODY_R + 20;
      if (ay > H - 8) ay = b.y - BODY_R - 12;
      ctx.textAlign = "center";
      ctx.font = "700 15px ui-sans-serif, system-ui, sans-serif";
      if (g.preview > 0) {
        ctx.fillStyle = COL.hit;
        ctx.fillText("+" + g.preview, b.x, ay);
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
      ctx.fillText(g.popup.text, b.x, b.y - 40 - (1 - pq) * 22);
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

    // 화면(타이틀·랭킹·게임오버)이 떠 있을 때는 필드를 배경으로 눌러준다
    if (app.state !== "playing") {
      ctx.fillStyle = COL.bg;
      ctx.globalAlpha = 0.86;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
  }
