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

  /* Aim Vector의 방향과 Core 간 회전 관계를 유지하면서 모든 Core 원이
     Canvas 안에 들어오는 최대 길이로만 줄인다. */
  function calculateBoundedCoreLayout(bx, by, aimX, aimY, requestedLength, coreAngles, coreRadius, width, height) {
    var mag = Math.hypot(aimX, aimY);
    if (mag <= 0 || requestedLength <= 0) {
      return {
        length: 0,
        cores: coreAngles.map(function () { return { x: bx, y: by }; })
      };
    }

    var ux = aimX / mag, uy = aimY / mag;
    var length = requestedLength;
    for (var i = 0; i < coreAngles.length; i++) {
      var c = Math.cos(coreAngles[i]), s = Math.sin(coreAngles[i]);
      var dx = ux * c - uy * s, dy = ux * s + uy * c;
      if (dx > 1e-6) length = Math.min(length, (width - coreRadius - bx) / dx);
      else if (dx < -1e-6) length = Math.min(length, (coreRadius - bx) / dx);
      if (dy > 1e-6) length = Math.min(length, (height - coreRadius - by) / dy);
      else if (dy < -1e-6) length = Math.min(length, (coreRadius - by) / dy);
    }
    length = Math.max(0, length);

    var mx = length === mag ? aimX : ux * length;
    var my = length === mag ? aimY : uy * length;
    return {
      length: length,
      cores: coreAngles.map(function (a) {
        var c = Math.cos(a), s = Math.sin(a);
        return { x: bx + (mx * c - my * s), y: by + (mx * s + my * c) };
      })
    };
  }
