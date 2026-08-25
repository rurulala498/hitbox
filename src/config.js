"use strict";

  /* ── 상수 ────────────────────────────────── */
  var W = 720, H = 540;
  var BODY_R = 22, CORE_R = 5, CORE_PAD = 2, WARN_DIST = 18;
  var BODY_MARGIN = 4;   // 해 검증 시 바디가 조준선을 "여유 있게" 물어야 하는 폭
  var SAFE_MARGIN = 5;   // 해 검증 시 본체가 조준선에서 떨어져야 하는 추가 여유
  var APPROACH = 0.7;    // 적 진입 연출 시간 (조준선은 이 시점부터 보인다)
  var EDGE_M = 20;       // 조준선 원점을 놓을 화면 안쪽 여백
  var TAU = Math.PI * 2;
  var DEBUG = false;     // true 로 두면 생성기가 찾은 해 지점을 화면에 표시한다
  var COL = {
    bg: "#0B0B10",
    body: "#4ECDC4",
    core: "#FFD34D",
    tether: "rgba(255,255,255,0.18)",
    enemy: "#E24B4A",
    hit: "#FFFFFF"
  };

  /* ── 난이도 ──────────────────────────────── */
  var C1 = [0];
  var C2 = [0, Math.PI];
  var C3 = [0, TAU / 3, (TAU * 2) / 3];

  function waveConfig(w) {
    var c;
    if (w <= 2)       c = { enemies: 2, L: 210, cores: C1, lock: 2.2 };
    else if (w <= 5)  c = { enemies: 3, L: 190, cores: C1, lock: 2.0 };
    else if (w <= 8)  c = { enemies: 3, L: 150, cores: C2, lock: 1.8 };
    else if (w <= 12) c = { enemies: 4, L: 130, cores: C2, lock: 1.5 };
    else if (w <= 17) c = { enemies: 5, L: 115, cores: C3, lock: 1.3 };
    else {
      var t = Math.min(1, (w - 18) / 10);
      c = {
        enemies: Math.round(5 + 2 * t),
        L: Math.round(100 - 15 * t),
        cores: C3,
        lock: 1.15 - 0.15 * t
      };
    }
    /* 예고 시간 안에 바디가 이동할 수 있는 거리.
       종단속도 ≈497px/s, 가감속 정착에 ≈0.25s 소요된다. */
    c.reach = Math.max(260, Math.min(900, 460 * (APPROACH + c.lock - 0.25)));
    return c;
  }
