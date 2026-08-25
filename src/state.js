"use strict";

  /* ── 상태 ────────────────────────────────── */
  var best = RankingStore.getBest();
  var app = { state: "title" };
  var g;

  function newGame() {
    return {
      wave: 1, score: 0, lives: 3, best: best, over: false, overT: 0,
      phase: "approach", t: 0, time: 0,
      body: { x: W / 2, y: H / 2, vx: 0, vy: 0 },
      mouse: { x: W / 2, y: H / 2 - 130 },
      cfg: waveConfig(1),
      enemies: [], cores: [], sol: null, aim: 0, preview: 0,
      hitstop: 0, shake: 0, flash: 0, slow: 0,
      squash: 0, squashAng: 0,
      ghosts: [], popup: null
    };
  }

  function pushBest(score) {
    if (score > best) { best = score; RankingStore.setBest(best); }
    g.best = best;
  }
