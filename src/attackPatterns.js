"use strict";

  /* ── 공격 패턴 ─────────────────────────────
     생성기가 확정한 e.ox/oy/dx/dy 는 건드리지 않고 Approach 표시값만 바꾼다. */
  var AttackPatterns = (function () {
    var FIXED = "fixed";
    var SWEEP = "sweep";
    var TRACKING_LOCK = "tracking_lock";
    var FLASH_MEMORY = "flash_memory";
    var CHALLENGES = [
      { id: "sweep_focus", label: "SWEEP FOCUS" },
      { id: "tracking_focus", label: "TRACKING FOCUS" },
      { id: "memory_focus", label: "MEMORY FOCUS" },
      { id: "mixed", label: "MIXED" }
    ];
    var SWEEP_MIN = 25 * Math.PI / 180;
    var SWEEP_MAX = 45 * Math.PI / 180;
    var TRACK_END = 0.55;
    var MEMORY_RATIO = 0.38;
    var MEMORY_MIN = 0.38;
    var MEMORY_MAX = 0.55;
    var MEMORY_FADE = 0.12;
    var feedbackRays = [];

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
      if (wave <= 3) return { fixed: 1, sweep: 0, tracking: 0, flash: 0, maxSpecial: 0, maxFlash: 0, maxComplexity: 0 };
      if (wave <= 5) return { fixed: 0.75, sweep: 0.25, tracking: 0, flash: 0, maxSpecial: 1, maxFlash: 0, maxComplexity: 1 };
      if (wave <= 7) return { fixed: 0.56, sweep: 0.27, tracking: 0.17, flash: 0, maxSpecial: 2, maxFlash: 0, maxComplexity: 2 };
      if (wave <= 11) return { fixed: 0.51, sweep: 0.23, tracking: 0.16, flash: 0.10, maxSpecial: 2, maxFlash: 1, maxComplexity: 3 };
      return { fixed: 0.40, sweep: 0.23, tracking: 0.20, flash: 0.17, maxSpecial: 3, maxFlash: 1, maxComplexity: 4 };
    }

    function complexityFor(type) {
      if (type === FLASH_MEMORY) return 2;
      if (type === SWEEP || type === TRACKING_LOCK) return 1;
      return 0;
    }

    function firstAppearanceForWave(wave) {
      if (wave === 4) return SWEEP;
      if (wave === 6) return TRACKING_LOCK;
      if (wave === 8) return FLASH_MEMORY;
      return null;
    }

    function challengeForWave(wave) {
      if (wave < 10 || wave % 5 !== 0) return null;
      return CHALLENGES[((wave - 10) / 5) % CHALLENGES.length];
    }

    function challengeTypes(challenge) {
      if (challenge.id === "sweep_focus") return [SWEEP, SWEEP];
      if (challenge.id === "tracking_focus") return [TRACKING_LOCK, TRACKING_LOCK];
      if (challenge.id === "memory_focus") return [FLASH_MEMORY];
      return [FLASH_MEMORY, SWEEP, TRACKING_LOCK];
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

      var challenge = challengeForWave(wave);
      if (challenge) {
        for (i = indices.length - 1; i > 0; i--) {
          var challengeJ = Math.floor(random() * (i + 1));
          var challengeTmp = indices[i];
          indices[i] = indices[challengeJ];
          indices[challengeJ] = challengeTmp;
        }
        var candidates = challengeTypes(challenge);
        var challengeSpecial = 0;
        var challengeFlash = 0;
        var challengeComplexity = 0;
        for (i = 0; i < candidates.length && i < indices.length; i++) {
          var candidate = candidates[i];
          var candidateComplexity = complexityFor(candidate);
          if (challengeSpecial >= policy.maxSpecial ||
              (candidate === FLASH_MEMORY && challengeFlash >= policy.maxFlash) ||
              challengeComplexity + candidateComplexity > policy.maxComplexity) continue;
          initializeRay(rays[indices[i]], candidate, random);
          challengeSpecial++;
          challengeComplexity += candidateComplexity;
          if (candidate === FLASH_MEMORY) challengeFlash++;
        }
        return rays;
      }

      var firstAppearance = firstAppearanceForWave(wave);
      if (firstAppearance && rays.length > 0) {
        var firstIndex = Math.floor(random() * rays.length);
        initializeRay(rays[firstIndex], firstAppearance, random);
        return rays;
      }

      for (i = indices.length - 1; i > 0; i--) {
        var j = Math.floor(random() * (i + 1));
        var tmp = indices[i];
        indices[i] = indices[j];
        indices[j] = tmp;
      }

      var special = 0;
      var flash = 0;
      var complexity = 0;
      var selectedIndices = [];
      var selectedTypes = [];
      for (i = 0; i < indices.length && special < policy.maxSpecial; i++) {
        var roll = random();
        var type = FIXED;
        if (roll < policy.fixed) type = FIXED;
        else if (roll < policy.fixed + policy.sweep) type = SWEEP;
        else if (roll < policy.fixed + policy.sweep + policy.tracking) type = TRACKING_LOCK;
        else type = FLASH_MEMORY;
        if (type === FLASH_MEMORY && flash >= policy.maxFlash) type = FIXED;
        if (complexity + complexityFor(type) > policy.maxComplexity) type = FIXED;
        if (type !== FIXED) {
          selectedIndices.push(indices[i]);
          selectedTypes.push(type);
          special++;
          complexity += complexityFor(type);
          if (type === FLASH_MEMORY) flash++;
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
      return ray.attackType === SWEEP || ray.attackType === TRACKING_LOCK || ray.attackType === FLASH_MEMORY;
    }

    function isMoving(ray) {
      return ray.attackType === SWEEP || ray.attackType === TRACKING_LOCK;
    }

    function shouldHidePreview(phase, rays) {
      if (phase !== "approach") return false;
      for (var i = 0; i < rays.length; i++) {
        if (isMoving(rays[i])) return true;
      }
      return false;
    }

    function memoryGap(lockDuration) {
      return Math.min(MEMORY_MAX, Math.max(MEMORY_MIN, lockDuration * MEMORY_RATIO));
    }

    function memoryFadeStart(lockDuration) {
      return lockDuration - memoryGap(lockDuration);
    }

    function getDisplayState(ray, phase, phaseTime, lockDuration) {
      if (ray.attackType !== FLASH_MEMORY || phase === "approach") return "visible";
      if (phase !== "lock") return phase === "fire" ? "hidden" : "visible";
      var fadeStart = memoryFadeStart(lockDuration);
      if (phaseTime < fadeStart) return "visible";
      if (phaseTime < fadeStart + MEMORY_FADE) return "fading";
      return "hidden";
    }

    function lineAlpha(ray, phase, phaseTime, lockDuration) {
      var state = getDisplayState(ray, phase, phaseTime, lockDuration);
      if (state === "visible") return 1;
      if (state === "hidden") return 0;
      return clamp01(1 - (phaseTime - memoryFadeStart(lockDuration)) / MEMORY_FADE);
    }

    function withholdsFeedback(ray, phase, phaseTime, lockDuration) {
      return ray.attackType === FLASH_MEMORY && getDisplayState(ray, phase, phaseTime, lockDuration) !== "visible";
    }

    function hasFeedbackRay(rays, phase, phaseTime, lockDuration) {
      for (var i = 0; i < rays.length; i++) {
        if (!withholdsFeedback(rays[i], phase, phaseTime, lockDuration)) return true;
      }
      return false;
    }

    function applyFeedback(game) {
      if (shouldHidePreview(game.phase, game.enemies)) {
        game.preview = 0;
        return;
      }
      if (game.phase !== "lock") return;
      var withheld = false;
      feedbackRays.length = 0;
      for (var i = 0; i < game.enemies.length; i++) {
        var ray = game.enemies[i];
        if (withholdsFeedback(ray, game.phase, game.t, game.cfg.lock)) withheld = true;
        else feedbackRays.push(ray);
      }
      if (!withheld) return;
      if (feedbackRays.length === 0) {
        game.aim = 0;
        game.preview = 0;
        return;
      }
      var shot = evaluateShot(game.body, game.cores, feedbackRays);
      game.aim = shot.absorbed;
      game.preview = shot.success ? shot.baseScore : 0;
    }

    function reset() {
      feedbackRays.length = 0;
    }

    function timingForLock(lockDuration) {
      var gap = memoryGap(lockDuration);
      return {
        lock: lockDuration,
        visible: lockDuration - gap,
        fade: MEMORY_FADE,
        hidden: gap - MEMORY_FADE
      };
    }

    function displayRayDistance(px, py, ray) {
      var x = ray.viewX === undefined ? ray.x : ray.viewX;
      var y = ray.viewY === undefined ? ray.y : ray.viewY;
      var dx = ray.viewDx === undefined ? ray.dx : ray.viewDx;
      var dy = ray.viewDy === undefined ? ray.dy : ray.viewDy;
      return rayDist(px, py, x, y, dx, dy);
    }

    function drawCue(ctx, ray, phase, phaseTime, lockDuration, time) {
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
        if (phase !== "approach") { ctx.restore(); return; }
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
      } else if (ray.attackType === TRACKING_LOCK) {
        if (phase !== "approach") { ctx.restore(); return; }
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
      } else {
        var state = getDisplayState(ray, phase, phaseTime, lockDuration);
        var pulse = 0.5 + 0.5 * Math.abs(Math.sin(time * 7));
        var size = state === "visible" ? 6 : 4.5;
        ctx.globalAlpha = state === "visible" ? 0.52 + pulse * 0.28 : 0.34 + pulse * 0.22;
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.strokeRect(-size, -size, size * 2, size * 2);
        ctx.rotate(-Math.PI / 4);
        ctx.beginPath();
        ctx.arc(0, 0, 10 + pulse * 3, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }

    return {
      FIXED: FIXED,
      SWEEP: SWEEP,
      TRACKING_LOCK: TRACKING_LOCK,
      FLASH_MEMORY: FLASH_MEMORY,
      TRACK_END: TRACK_END,
      MEMORY_FADE: MEMORY_FADE,
      policyForWave: policyForWave,
      complexityFor: complexityFor,
      challengeForWave: challengeForWave,
      assign: assign,
      updateApproach: updateApproach,
      lockAll: lockAll,
      shouldHidePreview: shouldHidePreview,
      getDisplayState: getDisplayState,
      lineAlpha: lineAlpha,
      withholdsFeedback: withholdsFeedback,
      hasFeedbackRay: hasFeedbackRay,
      applyFeedback: applyFeedback,
      timingForLock: timingForLock,
      reset: reset,
      displayRayDistance: displayRayDistance,
      drawCue: drawCue
    };
  })();
