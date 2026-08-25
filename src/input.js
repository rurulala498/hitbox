"use strict";

  var keys = {};

  /* ── 입력 ────────────────────────────────── */
  var blocked = { ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, " ": 1 };

  window.addEventListener("keydown", function (e) {
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") {
      if (e.key === "Enter") submitScore();   // 닉네임 입력 중에는 게임 키를 먹지 않는다
      return;
    }
    if (e.key.toLowerCase() === "m") {
      if (!e.repeat) {
        GameAudio.toggleMuted();
        syncAudioButton();
      }
      e.preventDefault();
      return;
    }
    // ESC 처리는 여기 한 곳에 모은다
    if (e.key === "Escape") {
      if (app.state === "playing") pauseGame();
      else if (app.state === "paused") resumeGame();
      else if (app.state === "ranking" || app.state === "over") showScreen("title");
      return;
    }
    if (app.state === "playing") {
      keys[e.key.toLowerCase()] = true;
      if (blocked[e.key]) e.preventDefault();
      return;
    }
    if (app.state === "title" && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      startGame();
    }
  });
  window.addEventListener("keyup", function (e) { keys[e.key.toLowerCase()] = false; });
  window.addEventListener("blur", function () { keys = {}; });

  function toCanvas(cx, cy) {
    var r = canvas.getBoundingClientRect();
    g.mouse.x = (cx - r.left) * (W / r.width);
    g.mouse.y = (cy - r.top) * (H / r.height);
  }
  window.addEventListener("mousemove", function (e) {
    if (app.state === "playing") toCanvas(e.clientX, e.clientY);
  });
  function onTouch(e) {
    if (!e.touches[0]) return;
    toCanvas(e.touches[0].clientX, e.touches[0].clientY);
    e.preventDefault();
  }
  canvas.addEventListener("touchstart", onTouch, { passive: false });
  canvas.addEventListener("touchmove", onTouch, { passive: false });
