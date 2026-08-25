"use strict";

  /* ── HUD ─────────────────────────────────── */
  var elScore = document.querySelector("#score b");
  var elLives = document.getElementById("lives");
  var elWave  = document.getElementById("wave");
  var elBest  = document.getElementById("best");

  function sync() {
    elScore.textContent = g.score;
    elLives.textContent = "목숨 " + (g.lives > 0 ? "●".repeat(g.lives) : "—");
    elWave.textContent = Tutorial.isActive() ? Tutorial.hudLabel() : "웨이브 " + g.wave;
    elBest.textContent = "최고 " + g.best;
  }

  /* ── 화면 전환 ───────────────────────────── */
  var elOverlay   = document.getElementById("overlay");
  var elBtnStart  = document.getElementById("btn-start");
  var elBtnHowTo  = document.getElementById("btn-howto");
  var elBtnTutorialSkip = document.getElementById("btn-tutorial-skip");
  var elBtnRanks  = document.getElementById("btn-ranks");
  var elBtnClose  = document.getElementById("btn-rank-close");
  var elBtnSubmit = document.getElementById("btn-submit");
  var elBtnAgain  = document.getElementById("btn-again");
  var elBtnSkip   = document.getElementById("btn-skip");
  var elRankList  = document.getElementById("rank-list");
  var elRankEmpty = document.getElementById("rank-empty");
  var elNick      = document.getElementById("nick");
  var elNickErr   = document.getElementById("nick-err");
  var elOvScore   = document.getElementById("ov-score");
  var elOvSub     = document.getElementById("ov-sub");
  var elBtnPause  = document.getElementById("btn-pause");
  var elBtnAudio  = document.getElementById("btn-audio");
  var elBtnResume = document.getElementById("btn-resume");
  var elBtnQuit   = document.getElementById("btn-quit");
  var elPzSub     = document.getElementById("pz-sub");

  function syncAudioButton() {
    var muted = GameAudio.isMuted();
    elBtnAudio.textContent = muted ? "SFX OFF" : "SFX ON";
    elBtnAudio.setAttribute("aria-pressed", muted ? "true" : "false");
  }

  function syncTutorialButtons() {
    elBtnTutorialSkip.hidden = Tutorial.isCompleted();
  }

  function showScreen(name) {
    app.state = name;
    elOverlay.dataset.screen = name;
    keys = {};   // 화면 전환 중 눌려 있던 키 잔상 제거 (이어하기 시 자동 이동 방지)
    elBtnPause.style.display = name === "playing" ? "block" : "none";
    if (name === "over") {
      elNick.value = "";
      elNickErr.textContent = "";
      elBtnSubmit.disabled = false;
      setTimeout(function () { elNick.focus(); }, 0);
    } else if (name === "title") {
      syncTutorialButtons();
      setTimeout(function () { elBtnStart.focus(); }, 0);
    } else if (name === "paused") {
      setTimeout(function () { elBtnResume.focus(); }, 0);
    }
  }

  // 닉네임은 반드시 textContent 로 넣는다 — innerHTML 을 쓰면 저장값이 그대로 실행된다
  function renderRanks(list, hi) {
    elRankList.textContent = "";
    list.forEach(function (e, i) {
      var li = document.createElement("li");
      if (hi && e.at === hi.at && e.name === hi.name && e.score === hi.score) li.className = "hi";
      var parts = [
        ["rk", String(i + 1)],
        ["nm", e.name],
        ["wv", "W" + e.wave],
        ["sc", String(e.score)]
      ];
      parts.forEach(function (p) {
        var sp = document.createElement("span");
        sp.className = p[0];
        sp.textContent = p[1];
        li.appendChild(sp);
      });
      elRankList.appendChild(li);
    });
    elRankEmpty.style.display = list.length ? "none" : "block";
  }

  /* 일시정지 — 루프가 update() 를 건너뛰므로 상태 전환만으로 완전히 멈춘다.
     loop() 는 매 프레임 last 를 갱신하므로 재개 시 dt 급증도 없다. */
  function pauseGame() {
    if (app.state !== "playing") return;
    elPzSub.textContent = Tutorial.isActive() ? Tutorial.hudLabel() : g.score + "점 · 웨이브 " + g.wave;
    showScreen("paused");
  }

  function resumeGame() {
    if (app.state !== "paused") return;
    showScreen("playing");
  }

  function showGameOver() {
    AttackPatterns.reset();
    elOvScore.textContent = g.score;
    elOvSub.textContent = "웨이브 " + g.wave + " 도달 · 최고 " + g.best + "점";
    showScreen("over");
  }

  function openRanks(hi) {
    RankingStore.load().then(function (list) {
      renderRanks(list, hi || null);
      showScreen("ranking");
    });
  }

  function submitScore() {
    if (app.state !== "over" || elBtnSubmit.disabled) return;
    var name = elNick.value.trim().slice(0, 8);
    if (!name) {
      elNickErr.textContent = "닉네임을 입력해 주세요.";
      elNick.focus();
      return;
    }
    var entry = { name: name, score: g.score, wave: g.wave, at: new Date().toISOString() };
    elBtnSubmit.disabled = true;
    RankingStore.add(entry).then(function (list) {
      renderRanks(list, entry);
      showScreen("ranking");
    });
  }
