"use strict";

  /* ── Procedural SFX ────────────────────────
     외부 음원 없이 짧은 Oscillator만 만들고, 종료 즉시 모든 노드를 분리한다. */
  var GameAudio = (function () {
    var AudioCtor = window.AudioContext || window.webkitAudioContext;
    var ctx = null;
    var master = null;
    var muted = false;
    var lastPlayed = {};
    var activeVoices = 0;
    var cooldowns = {
      lock: 0.05, fire: 0.04, body: 0.04, bodyLayer: 0.04,
      core: 0.08, miss: 0.08, waveA: 0.06, waveB: 0.06,
      overA: 0.2, overB: 0.2
    };

    function applyMute() {
      if (!master || !ctx) return;
      try { master.gain.setValueAtTime(muted ? 0 : 1, ctx.currentTime); } catch (err) { /* sound only */ }
    }

    function unlock() {
      if (!AudioCtor) return Promise.resolve(false);
      try {
        if (!ctx) {
          ctx = new AudioCtor();
          master = ctx.createGain();
          master.gain.value = muted ? 0 : 1;
          master.connect(ctx.destination);
        }
        if (ctx.state === "suspended" && ctx.resume) {
          var resumed = ctx.resume();
          if (resumed && resumed.then) {
            return resumed.then(function () { applyMute(); return true; }).catch(function () { return false; });
          }
        }
        applyMute();
        return Promise.resolve(true);
      } catch (err) {
        ctx = null;
        master = null;
        return Promise.resolve(false);
      }
    }

    function tone(key, frequency, endFrequency, duration, type, volume, delay) {
      if (!ctx || !master || ctx.state !== "running" || muted) return false;
      var now = ctx.currentTime;
      var cooldown = cooldowns[key] || 0.04;
      if (lastPlayed[key] !== undefined && now - lastPlayed[key] < cooldown) return false;
      lastPlayed[key] = now;
      var oscillator = null, gain = null, counted = false;
      try {
        var start = now + (delay || 0);
        oscillator = ctx.createOscillator();
        gain = ctx.createGain();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(Math.max(1, frequency), start);
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(volume, start + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        oscillator.connect(gain);
        gain.connect(master);
        activeVoices += 1;
        counted = true;
        oscillator.onended = function () {
          try { oscillator.disconnect(); } catch (err) { /* already disconnected */ }
          try { gain.disconnect(); } catch (err2) { /* already disconnected */ }
          activeVoices = Math.max(0, activeVoices - 1);
        };
        oscillator.start(start);
        oscillator.stop(start + duration + 0.02);
        return true;
      } catch (err) {
        try { if (oscillator) oscillator.disconnect(); } catch (err2) { /* sound only */ }
        try { if (gain) gain.disconnect(); } catch (err3) { /* sound only */ }
        if (counted) activeVoices = Math.max(0, activeVoices - 1);
        return false;
      }
    }

    function setMuted(value) {
      muted = !!value;
      applyMute();
      return muted;
    }

    function toggleMuted() {
      unlock();
      return setMuted(!muted);
    }

    function lock() {
      tone("lock", 620, 480, 0.045, "square", 0.022, 0);
    }

    function fire(enemyCount) {
      var level = Math.min(4, Math.max(1, enemyCount || 1));
      tone("fire", 310 + level * 12, 105, 0.085, "sawtooth", 0.026 + level * 0.002, 0);
    }

    function bodyHit(hits) {
      var level = Math.min(4, Math.max(1, hits || 1));
      tone("body", 155 + level * 7, 82, 0.12, "sine", 0.042 + level * 0.004, 0);
      if (level >= 2) tone("bodyLayer", 230 + level * 12, 120, 0.09, "triangle", 0.012 + level * 0.002, 0.01);
    }

    function coreHit() {
      tone("core", 860, 175, 0.15, "square", 0.045, 0);
    }

    function miss() {
      tone("miss", 125, 68, 0.18, "sine", 0.032, 0);
    }

    function waveClear() {
      tone("waveA", 410, 540, 0.08, "triangle", 0.022, 0);
      tone("waveB", 590, 760, 0.1, "triangle", 0.019, 0.075);
    }

    function gameOver() {
      tone("overA", 270, 135, 0.2, "sawtooth", 0.03, 0.12);
      tone("overB", 175, 62, 0.3, "triangle", 0.027, 0.28);
    }

    function debugState() {
      return {
        supported: !!AudioCtor,
        initialized: !!ctx,
        state: ctx ? ctx.state : "unavailable",
        muted: muted,
        activeVoices: activeVoices
      };
    }

    return {
      unlock: unlock,
      setMuted: setMuted,
      toggleMuted: toggleMuted,
      isMuted: function () { return muted; },
      lock: lock,
      fire: fire,
      bodyHit: bodyHit,
      coreHit: coreHit,
      miss: miss,
      waveClear: waveClear,
      gameOver: gameOver,
      debugState: debugState
    };
  })();
