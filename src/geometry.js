"use strict";

  /* ── 기하 ────────────────────────────────── */
  function rayDist(px, py, ox, oy, dx, dy) {
    var t = Math.max(0, (px - ox) * dx + (py - oy) * dy);
    var cx = ox + dx * t, cy = oy + dy * t;
    return Math.hypot(px - cx, py - cy);
  }

  function maxRay(x, y, dx, dy, m) {
    var t = Infinity;
    if (dx > 1e-6) t = Math.min(t, (W - m - x) / dx);
    else if (dx < -1e-6) t = Math.min(t, (m - x) / dx);
    if (dy > 1e-6) t = Math.min(t, (H - m - y) / dy);
    else if (dy < -1e-6) t = Math.min(t, (m - y) / dy);
    return t;
  }

  function angDist(a, b) {
    var d = Math.abs(a - b) % TAU;
    return d > Math.PI ? TAU - d : d;
  }

  // 직선끼리의 각 차이 (방향이 반대여도 같은 직선으로 본다)
  function lineSep(a, b) {
    var d = Math.abs(a - b) % Math.PI;
    return d > Math.PI / 2 ? Math.PI - d : d;
  }
