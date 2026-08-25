"use strict";

  /* ── Procedural SFX ────────────────────────
     Minimal Neon Arcade palette. 외부 음원 없이 짧은 Voice만 예약하며,
     각 Source 종료 시 연결한 모든 임시 Node를 즉시 분리한다. */
  var GameAudio = (function () {
    var AudioCtor = window.AudioContext || window.webkitAudioContext;
    var ctx = null;
    var master = null;
    var limiter = null;
    var noiseBuffer = null;
    var muted = false;
    var lastPlayed = {};
    var activeVoices = 0;
    var peakVoices = 0;
    var fullRewardAt = -Infinity;
    var MAX_AUDIO_VOICES = 18;
    var MASTER_LEVEL = 0.58;
    var stats = { started: 0, cooldownDrops: 0, capDrops: 0 };
    var cooldowns = {
      lock: 0.08,
      fire: 0.055,
      fireNoise: 0.055,
      body: 0.045,
      bodyClick: 0.045,
      fullBloom: 0.18,
      core: 0.11,
      coreBody: 0.11,
      coreNoise: 0.11,
      miss: 0.11,
      challengeA: 0.35,
      challengeB: 0.35,
      waveA: 0.10,
      waveB: 0.10,
      overA: 0.45,
      overB: 0.45
    };

    function applyMute() {
      if (!master || !ctx) return;
      try {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setValueAtTime(muted ? 0 : MASTER_LEVEL, ctx.currentTime);
      } catch (err) { /* sound only */ }
    }

    function buildNoiseBuffer() {
      if (!ctx || noiseBuffer) return;
      var length = Math.max(1, Math.floor(ctx.sampleRate * 0.08));
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      var data = noiseBuffer.getChannelData(0);
      for (var i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }

    function unlock() {
      if (!AudioCtor) return Promise.resolve(false);
      try {
        if (!ctx) {
          ctx = new AudioCtor();
          master = ctx.createGain();
          limiter = ctx.createDynamicsCompressor();
          master.gain.value = muted ? 0 : MASTER_LEVEL;
          limiter.threshold.value = -12;
          limiter.knee.value = 10;
          limiter.ratio.value = 4;
          limiter.attack.value = 0.003;
          limiter.release.value = 0.12;
          master.connect(limiter);
          limiter.connect(ctx.destination);
          buildNoiseBuffer();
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
        try { if (master) master.disconnect(); } catch (err2) { /* sound only */ }
        try { if (limiter) limiter.disconnect(); } catch (err3) { /* sound only */ }
        ctx = null;
        master = null;
        limiter = null;
        noiseBuffer = null;
        return Promise.resolve(false);
      }
    }

    function reserveVoice(key) {
      if (!ctx || !master || ctx.state !== "running" || muted) return null;
      var now = ctx.currentTime;
      var cooldown = cooldowns[key] || 0.04;
      if (lastPlayed[key] !== undefined && now - lastPlayed[key] < cooldown) {
        stats.cooldownDrops++;
        return null;
      }
      if (activeVoices >= MAX_AUDIO_VOICES) {
        stats.capDrops++;
        return null;
      }
      lastPlayed[key] = now;
      activeVoices++;
      peakVoices = Math.max(peakVoices, activeVoices);
      stats.started++;
      return now;
    }

    function releaseVoice(nodes) {
      for (var i = 0; i < nodes.length; i++) {
        try { if (nodes[i]) nodes[i].disconnect(); } catch (err) { /* already disconnected */ }
      }
      activeVoices = Math.max(0, activeVoices - 1);
    }

    function tone(key, frequency, endFrequency, duration, type, volume, delay, options) {
      var now = reserveVoice(key);
      if (now === null) return false;
      var oscillator = null, gain = null, filter = null, ended = false;
      options = options || {};
      try {
        var start = now + (delay || 0);
        var attack = Math.min(duration * 0.3, options.attack === undefined ? 0.004 : options.attack);
        oscillator = ctx.createOscillator();
        gain = ctx.createGain();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(Math.max(1, frequency), start);
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), start + Math.max(0.001, attack));
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

        if (options.filterType && options.filterFrequency) {
          filter = ctx.createBiquadFilter();
          filter.type = options.filterType;
          filter.frequency.setValueAtTime(options.filterFrequency, start);
          filter.Q.value = options.filterQ || 0.7;
          oscillator.connect(filter);
          filter.connect(gain);
        } else {
          oscillator.connect(gain);
        }
        gain.connect(master);
        oscillator.onended = function () {
          if (ended) return;
          ended = true;
          releaseVoice([oscillator, filter, gain]);
        };
        oscillator.start(start);
        oscillator.stop(start + duration + 0.012);
        return true;
      } catch (err) {
        if (!ended) {
          ended = true;
          releaseVoice([oscillator, filter, gain]);
        }
        return false;
      }
    }

    function noise(key, duration, volume, filterType, filterFrequency, delay) {
      var now = reserveVoice(key);
      if (now === null) return false;
      var source = null, gain = null, filter = null, ended = false;
      try {
        buildNoiseBuffer();
        var start = now + (delay || 0);
        source = ctx.createBufferSource();
        gain = ctx.createGain();
        filter = ctx.createBiquadFilter();
        source.buffer = noiseBuffer;
        filter.type = filterType;
        filter.frequency.setValueAtTime(filterFrequency, start);
        filter.Q.value = 0.8;
        gain.gain.setValueAtTime(Math.max(0.0001, volume), start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        source.onended = function () {
          if (ended) return;
          ended = true;
          releaseVoice([source, filter, gain]);
        };
        source.start(start, 0, duration);
        source.stop(start + duration + 0.008);
        return true;
      } catch (err) {
        if (!ended) {
          ended = true;
          releaseVoice([source, filter, gain]);
        }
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

    // 짧은 중고역 tick. Enemy 수와 무관하게 Phase 전환당 한 번만 호출된다.
    function lock() {
      tone("lock", 920, 690, 0.046, "square", 0.012, 0,
        { attack: 0.002, filterType: "highpass", filterFrequency: 520 });
    }

    // Energy discharge: 거친 transient와 짧은 mid body를 서로 다른 대역에 둔다.
    function fire(enemyCount) {
      var level = Math.min(4, Math.max(1, enemyCount || 1));
      tone("fire", 430 + level * 8, 145, 0.105, "sawtooth", 0.027 + level * 0.001, 0,
        { attack: 0.002, filterType: "lowpass", filterFrequency: 1850 });
      noise("fireNoise", 0.030, 0.010, "bandpass", 2350, 0);
    }

    // Low-mid absorption impact + 작은 digital click. Multi 강도는 4 Hit에서 고정된다.
    function bodyHit(hits, fullAbsorb) {
      var level = Math.min(4, Math.max(1, hits || 1));
      tone("body", 145 + level * 8, 78, 0.125, "sine", 0.040 + level * 0.003, 0,
        { attack: 0.003, filterType: "lowpass", filterFrequency: 720 });
      tone("bodyClick", 520 + level * 34, 330 + level * 10, 0.048 + level * 0.006,
        "triangle", 0.007 + level * 0.0025, 0.004,
        { attack: 0.002, filterType: "highpass", filterFrequency: 300 });

      if (fullAbsorb) {
        fullRewardAt = ctx ? ctx.currentTime : fullRewardAt;
        tone("fullBloom", 430, 820, 0.245, "triangle", 0.022, 0.055,
          { attack: 0.006, filterType: "highpass", filterFrequency: 240 });
      }
    }

    // 가장 선명한 실패: 빠른 pitch drop와 짧은 metallic/noise transient.
    function coreHit() {
      tone("core", 940, 155, 0.165, "square", 0.054, 0,
        { attack: 0.002, filterType: "lowpass", filterFrequency: 2600 });
      tone("coreBody", 510, 92, 0.185, "triangle", 0.024, 0.010,
        { attack: 0.003, filterType: "bandpass", filterFrequency: 620, filterQ: 1.1 });
      noise("coreNoise", 0.042, 0.015, "bandpass", 1750, 0);
    }

    // Core Hit보다 낮고 둔한 energy decay.
    function miss() {
      tone("miss", 118, 54, 0.175, "sine", 0.027, 0,
        { attack: 0.004, filterType: "lowpass", filterFrequency: 410 });
    }

    function challenge() {
      tone("challengeA", 340, 430, 0.105, "triangle", 0.015, 0,
        { attack: 0.004, filterType: "highpass", filterFrequency: 220 });
      tone("challengeB", 560, 710, 0.120, "triangle", 0.013, 0.085,
        { attack: 0.004, filterType: "highpass", filterFrequency: 320 });
    }

    // Full Absorb 직후에는 낮은 gain의 완료음을 뒤로 보내 Reward를 가리지 않는다.
    function waveClear() {
      var delay = ctx && ctx.currentTime - fullRewardAt < 0.35 ? 0.155 : 0;
      tone("waveA", 390, 500, 0.075, "triangle", 0.013, delay,
        { attack: 0.004, filterType: "highpass", filterFrequency: 230 });
      tone("waveB", 540, 690, 0.090, "triangle", 0.011, delay + 0.065,
        { attack: 0.004, filterType: "highpass", filterFrequency: 300 });
    }

    function gameOver() {
      tone("overA", 265, 108, 0.230, "sawtooth", 0.025, 0.040,
        { attack: 0.005, filterType: "lowpass", filterFrequency: 1200 });
      tone("overB", 170, 55, 0.420, "triangle", 0.024, 0.160,
        { attack: 0.006, filterType: "lowpass", filterFrequency: 520 });
    }

    function debugState() {
      return {
        supported: !!AudioCtor,
        initialized: !!ctx,
        state: ctx ? ctx.state : "unavailable",
        muted: muted,
        activeVoices: activeVoices,
        peakVoices: peakVoices,
        maxVoices: MAX_AUDIO_VOICES,
        masterLevel: MASTER_LEVEL,
        limiter: !!limiter,
        started: stats.started,
        cooldownDrops: stats.cooldownDrops,
        capDrops: stats.capDrops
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
      challenge: challenge,
      waveClear: waveClear,
      gameOver: gameOver,
      debugState: debugState
    };
  })();
