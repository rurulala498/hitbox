"use strict";

  /* ── 플레이어 / Core ──────────────────────── */
  function updateCores() {
    var b = g.body;
    var mx = g.mouse.x - b.x, my = g.mouse.y - b.y;
    var len = Math.hypot(mx, my), L = g.cfg.L;
    var layout = calculateBoundedCoreLayout(
      b.x, b.y, mx, my, Math.min(len, L), g.cfg.cores, CORE_R, W, H
    );
    g.cores = layout.cores.map(function (c) {
      return { x: c.x, y: c.y, warn: 0 };
    });
  }

  function startRegularGame() {
    GameAudio.unlock();
    GameEffects.reset();
    Tutorial.stop();
    g = newGame();
    setupWave();
    updateCores();
    updateAim();
    sync();
    showScreen("playing");
  }

  function startTutorialGame() {
    GameAudio.unlock();
    GameEffects.reset();
    AttackPatterns.reset();
    g = newGame();
    Tutorial.start();
    sync();
    showScreen("playing");
  }

  function startGame() {
    if (Tutorial.shouldRun()) startTutorialGame();
    else startRegularGame();
  }

  function skipTutorialGame() {
    Tutorial.markCompleted();
    startRegularGame();
  }

  elBtnStart.addEventListener("click", startGame);
  elBtnAgain.addEventListener("click", startGame);
  elBtnHowTo.addEventListener("click", startTutorialGame);
  elBtnTutorialSkip.addEventListener("click", skipTutorialGame);
  elBtnRanks.addEventListener("click", function () { openRanks(null); });
  elBtnClose.addEventListener("click", function () { showScreen("title"); });
  elBtnSkip.addEventListener("click", function () { showScreen("title"); });
  elBtnSubmit.addEventListener("click", submitScore);
  elBtnAudio.addEventListener("click", function () {
    elBtnAudio.blur();
    GameAudio.toggleMuted();
    syncAudioButton();
  });
  // blur: 포커스가 남으면 재개 후 Space·Enter 로 다시 눌릴 수 있다
  elBtnPause.addEventListener("click", function () { elBtnPause.blur(); pauseGame(); });
  elBtnResume.addEventListener("click", resumeGame);
  elBtnQuit.addEventListener("click", function () { Tutorial.stop(); AttackPatterns.reset(); GameEffects.reset(); showScreen("title"); });

  /* ── 갱신 ────────────────────────────────── */
  function update(dt) {
    g.time += dt;
    GameEffects.update(dt);

    for (var i = 0; i < g.ghosts.length; i++) g.ghosts[i].t += dt;
    g.ghosts = g.ghosts.filter(function (gh) { return gh.t < 0.2; });
    g.shake *= Math.pow(0.001, dt);
    g.flash = Math.max(0, g.flash - dt * 3.2);
    g.squash = Math.max(0, g.squash - dt / 0.15);
    if (g.popup) g.popup.t += dt;

    if (g.hitstop > 0) { g.hitstop -= dt; return; }

    // 사망 연출을 다 보여준 뒤 게임 오버 화면으로 넘어간다
    if (g.over) {
      g.overT += dt;
      updateCores();
      if (g.overT >= 1.0) showGameOver();
      return;
    }

    var sdt = g.slow > 0 ? dt * 0.35 : dt;
    g.slow = Math.max(0, g.slow - dt);

    // 바디 이동
    var ix = 0, iy = 0;
    if (keys["a"] || keys["arrowleft"])  ix -= 1;
    if (keys["d"] || keys["arrowright"]) ix += 1;
    if (keys["w"] || keys["arrowup"])    iy -= 1;
    if (keys["s"] || keys["arrowdown"])  iy += 1;
    var il = Math.hypot(ix, iy);
    if (il > 0) { ix /= il; iy /= il; }

    var b = g.body, step = sdt * 60;
    b.vx += ix * 1.35 * step;
    b.vy += iy * 1.35 * step;
    var damp = Math.pow(0.86, step);
    b.vx *= damp; b.vy *= damp;
    b.x = Math.max(BODY_R, Math.min(W - BODY_R, b.x + b.vx * step));
    b.y = Math.max(BODY_R, Math.min(H - BODY_R, b.y + b.vy * step));

    updateCores();
    g.t += sdt;

    if (Tutorial.isActive()) {
      if (Tutorial.update(sdt)) startRegularGame();
      return;
    }

    if (g.phase === "approach") {
      var p = Math.min(1, g.t / APPROACH);
      AttackPatterns.updateApproach(g.enemies, p, g.body);
      updateAim();
      AttackPatterns.applyFeedback(g);
      warnCores();
      if (g.t >= APPROACH) {
        AttackPatterns.lockAll(g.enemies);
        g.phase = "lock";
        g.t = 0;
        GameEffects.lock(g.enemies);
        GameAudio.lock();
      }

    } else if (g.phase === "lock") {
      updateAim();
      AttackPatterns.applyFeedback(g);
      warnCores();
      if (g.t >= g.cfg.lock) {
        g.phase = "fire";
        g.t = 0;
        GameEffects.fire(g.enemies);
        GameAudio.fire(g.enemies.length);
        resolve();
      }

    } else if (g.phase === "fire") {
      if (g.t >= 0.25) { g.phase = "result"; g.t = 0; }

    } else if (g.phase === "result") {
      if (g.t >= 0.5) { g.wave += 1; setupWave(); updateCores(); updateAim(); sync(); }

    } else if (g.phase === "fail") {
      if (g.t >= 0.9) { setupWave(); updateCores(); updateAim(); }
    }
  }

  // 본체가 조준선에 너무 가까우면 경고

  /* ── 루프 ────────────────────────────────── */
  var last = performance.now();
  function loop(now) {
    var dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (app.state === "playing") update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  // 부팅: 게임을 시작하지 않고 타이틀 화면부터 보여준다
  g = newGame();
  sync();
  syncAudioButton();
  showScreen("title");
  requestAnimationFrame(loop);
