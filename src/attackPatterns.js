"use strict";

  /* ── 공격 패턴 ─────────────────────────────
     생성기가 확정한 e.ox/oy/dx/dy 는 건드리지 않고 Approach 표시값만 바꾼다. */
  var AttackPatterns = (function () {
    var FIXED = "fixed";
    var SWEEP = "sweep";
    var TRACKING_LOCK = "tracking_lock";
    var SWEEP_MIN = 25 * Math.PI / 180;
    var SWEEP_MAX = 45 * Math.PI / 180;
    var TRACK_END = 0.55;

    function clamp01(value) {
      return Math.max(0, Math.min(1, value));
    }

    function smoothstep(value) {
      var t = clamp01(value);
      return t * t * (3 - 2 * t);
    }

    function angleDelta(from, to) {
      return Math.atan2(Math.sin(to - from), Math.cos(to - from));
    }

    function lerpAngle(from, to, amount) {
      return from + angleDelta(from, to) * amount;
    }

    function policyForWave(wave) {
      if (wave <= 3) return { fixed: 1, sweep: 0, tracking: 0, maxSpecial: 0 };
      if (wave <= 5) return { fixed: 0.75, sweep: 0.25, tracking: 0, maxSpecial: 1 };
      if (wave <= 9) return { fixed: 0.56, sweep: 0.27, tracking: 0.17, maxSpecial: 2 };
      return { fixed: 0.42, sweep: 0.33, tracking: 0.25, maxSpecial: 3 };
    }

    function initializeRay(ray, type, random) {
      ray.attackType = type;
      ray.patternOffset = 0;
      ray.trackingAngle = null;
      if (type === SWEEP) {
        var magnitude = SWEEP_MIN + (SWEEP_MAX - SWEEP_MIN) * random();
        ray.patternOffset = (random() < 0.5 ? -1 : 1) * magnitude;
      }
      setView(ray, ray.x, ray.y, ray.a);
    }

    function assign(rays, wave, randomFn) {
      var random = randomFn || Math.random;
      var policy = policyForWave(wave);
      var indices = [];
      var i;
      for (i = 0; i < rays.length; i++) {
        initializeRay(rays[i], FIXED, random);
        indices.push(i);
      }
      if (policy.maxSpecial === 0) return rays;

      for (i = indices.length - 1; i > 0; i--) {
        var j = Math.floor(random() * (i + 1));
        var tmp = indices[i];
        indices[i] = indices[j];
        indices[j] = tmp;
      }

      var special = 0;
      var selectedIndices = [];
      var selectedTypes = [];
      for (i = 0; i < indices.length && special < policy.maxSpecial; i++) {
        var roll = random();
        var type = FIXED;
        if (roll >= policy.fixed && roll < policy.fixed + policy.sweep) type = SWEEP;
        else if (roll >= policy.fixed + policy.sweep) type = TRACKING_LOCK;
        if (type !== FIXED) {
          selectedIndices.push(indices[i]);
          selectedTypes.push(type);
          special++;
        }
      }
      for (i = 0; i < selectedIndices.length; i++) {
        initializeRay(rays[selectedIndices[i]], selectedTypes[i], random);
      }
      return rays;
    }

    function setView(ray, x, y, angle) {
      ray.viewX = x;
      ray.viewY = y;
      ray.viewAngle = angle;
      ray.viewDx = Math.cos(angle);
      ray.viewDy = Math.sin(angle);
    }

    function lockRay(ray) {
      ray.x = ray.ox;
      ray.y = ray.oy;
      ray.viewX = ray.ox;
      ray.viewY = ray.oy;
      ray.viewAngle = ray.a;
      ray.viewDx = ray.dx;
      ray.viewDy = ray.dy;
    }

    function lockAll(rays) {
      for (var i = 0; i < rays.length; i++) lockRay(rays[i]);
    }

    function updateApproach(rays, progress, body) {
      var p = clamp01(progress);
      var moveEase = 1 - Math.pow(1 - p, 3);
      for (var i = 0; i < rays.length; i++) {
        var ray = rays[i];
        if (p >= 1) {
          lockRay(ray);
          continue;
        }

        var x = ray.sx + (ray.ox - ray.sx) * moveEase;
        var y = ray.sy + (ray.oy - ray.sy) * moveEase;
        var angle = ray.a;
        if (ray.attackType === SWEEP) {
          angle = ray.a + ray.patternOffset * (1 - smoothstep(p));
        } else if (ray.attackType === TRACKING_LOCK) {
          if (p <= TRACK_END) {
            angle = Math.atan2(body.y - y, body.x - x);
            ray.trackingAngle = angle;
          } else {
            if (ray.trackingAngle === null) ray.trackingAngle = Math.atan2(body.y - y, body.x - x);
            angle = lerpAngle(ray.trackingAngle, ray.a, smoothstep((p - TRACK_END) / (1 - TRACK_END)));
          }
        }
        ray.x = x;
        ray.y = y;
        setView(ray, x, y, angle);
      }
    }

    function isSpecial(ray) {
      return ray.attackType === SWEEP || ray.attackType === TRACKING_LOCK;
    }

    function shouldHidePreview(phase, rays) {
      if (phase !== "approach") return false;
      for (var i = 0; i < rays.length; i++) {
        if (isSpecial(rays[i])) return true;
      }
      return false;
    }

    function displayRayDistance(px, py, ray) {
      var x = ray.viewX === undefined ? ray.x : ray.viewX;
      var y = ray.viewY === undefined ? ray.y : ray.viewY;
      var dx = ray.viewDx === undefined ? ray.dx : ray.viewDx;
      var dy = ray.viewDy === undefined ? ray.dy : ray.viewDy;
      return rayDist(px, py, x, y, dx, dy);
    }

    function drawApproachCue(ctx, ray, time) {
      if (!isSpecial(ray)) return;
      var x = ray.viewX, y = ray.viewY;
      var dx = ray.viewDx, dy = ray.viewDy;
      ctx.save();
      ctx.strokeStyle = COL.enemy;
      ctx.fillStyle = COL.enemy;
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = 0.68;
      ctx.setLineDash([]);

      if (ray.attackType === SWEEP) {
        var a = ray.viewAngle;
        var sign = ray.patternOffset < 0 ? -1 : 1;
        ctx.beginPath();
        ctx.arc(x, y, 15, a - sign * 0.72, a, sign < 0);
        ctx.stroke();
        var ax = x + Math.cos(a) * 15;
        var ay = y + Math.sin(a) * 15;
        ctx.beginPath();
        ctx.arc(ax, ay, 2.1, 0, TAU);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, 14, -0.55, 0.55);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, 14, Math.PI - 0.55, Math.PI + 0.55);
        ctx.stroke();
        var travel = 20 + 10 * ((time * 1.8) % 1);
        ctx.beginPath();
        ctx.arc(x + dx * travel, y + dy * travel, 2, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    return {
      FIXED: FIXED,
      SWEEP: SWEEP,
      TRACKING_LOCK: TRACKING_LOCK,
      TRACK_END: TRACK_END,
      policyForWave: policyForWave,
      assign: assign,
      updateApproach: updateApproach,
      lockAll: lockAll,
      shouldHidePreview: shouldHidePreview,
      displayRayDistance: displayRayDistance,
      drawApproachCue: drawApproachCue
    };
  })();
