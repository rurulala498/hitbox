"use strict";

  /* ── 랭킹 저장소 어댑터 ───────────────────
     localStorage 구현. 전역 랭킹이 필요해지면 이 객체만 서버 구현으로 교체하면 된다.
     load()/add() 가 Promise 를 돌려주므로 호출부는 그대로 둘 수 있다.
       load()      -> Promise<Entry[]>
       add(entry)  -> Promise<Entry[]>   (정렬·상위 MAX 개 정리된 전체 목록)
     Entry = { name, score, wave, at }                                        */
  var RankingStore = (function () {
    var KEY = "hitbox.ranking.v1";
    var BEST_KEY = "hitbox.best.v1";
    var MAX = 20;
    var memo = null;   // localStorage 가 막힌 환경(시크릿 모드 등)에서의 메모리 폴백

    function read(key) {
      try { return window.localStorage.getItem(key); } catch (err) { return null; }
    }
    function write(key, val) {
      try { window.localStorage.setItem(key, val); return true; } catch (err) { return false; }
    }

    // 손상되거나 조작된 저장값을 걸러낸다
    function sanitize(raw) {
      if (!Array.isArray(raw)) return [];
      var out = [];
      for (var i = 0; i < raw.length; i++) {
        var e = raw[i];
        if (!e || typeof e.name !== "string") continue;
        var score = Number(e.score), wave = Number(e.wave);
        if (!isFinite(score) || !isFinite(wave)) continue;
        var name = e.name.trim().slice(0, 8);
        if (!name) continue;
        out.push({
          name: name,
          score: Math.max(0, Math.floor(score)),
          wave: Math.max(1, Math.floor(wave)),
          at: typeof e.at === "string" ? e.at : ""
        });
      }
      return out;
    }

    // 점수 내림차순, 동점이면 먼저 달성한 쪽이 위
    function sortTrim(list) {
      list.sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        return a.at < b.at ? -1 : a.at > b.at ? 1 : 0;
      });
      return list.slice(0, MAX);
    }

    function all() {
      if (memo) return memo.slice();
      var txt = read(KEY);
      if (!txt) return [];
      try { return sortTrim(sanitize(JSON.parse(txt))); } catch (err) { return []; }
    }

    return {
      load: function () { return Promise.resolve(all()); },
      add: function (entry) {
        var list = sortTrim(all().concat(sanitize([entry])));
        if (write(KEY, JSON.stringify(list))) memo = null;
        else memo = list;
        return Promise.resolve(list);
      },
      getBest: function () {
        var n = Number(read(BEST_KEY));
        return isFinite(n) && n > 0 ? Math.floor(n) : 0;
      },
      setBest: function (n) { write(BEST_KEY, String(n)); }
    };
  })();
