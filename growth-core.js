/*
 * KangoGrowth — 看護サポート（kangobansou.github.io）共通成長モジュール
 * 同じドメイン配下の全ツールで localStorage を共有します。
 *
 * 連打カンスト防止ルール（デフォルト）:
 *   - 同じ項目（同じ日付 & 同じ label）は1日1回だけXP付与
 *   - 1日の合計XP上限は DAILY_XP_CAP（50XP）
 *   - 自由入力の振り返り記録などは allowDuplicate: true で記録自体は常に保存し、
 *     上限超過分は xp: 0（記録のみ）として残すことができます。
 *
 * 使い方（各ツールのHTMLに1行読み込み）:
 *   <script src="/growth-core.js"></script>
 *
 * ポイント付与（完了イベントの場所に1行）:
 *   KangoGrowth.add('rep', 'SBARチェック完了', 15);
 *   KangoGrowth.add('tec', '計算クイズを1問正解', 10);
 *   KangoGrowth.add('tec', 'BLS 2分サイクル完走', 15);
 *   KangoGrowth.add('rec', '14項目を整理した', 15);
 *   KangoGrowth.add('car', '4コマ漫画でひと休み', 5);
 */
(function (global) {
  "use strict";

  var WIN_PREFIX = "kango_growth_win:";
  var UNLOCK_PREFIX = "kango_growth_unlock:";
  var DAILY_XP_CAP = 50;

  function todayIso() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  function readAllWins() {
    var items = [];
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (!k || k.indexOf(WIN_PREFIX) !== 0) continue;
      try {
        var obj = JSON.parse(localStorage.getItem(k));
        if (obj && obj.label) items.push(obj);
      } catch (e) {}
    }
    items.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    return items;
  }

  function todayWins() {
    var t = todayIso();
    return readAllWins().filter(function (w) { return w.date === t; });
  }

  function todayXP() {
    return todayWins().reduce(function (sum, item) {
      return sum + (Number(item.xp) || 0);
    }, 0);
  }

  function dailyRemaining() {
    return Math.max(0, DAILY_XP_CAP - todayXP());
  }

  function hasTodayLabel(label) {
    var target = String(label || "").trim();
    return todayWins().some(function (w) {
      return String(w.label || "").trim() === target;
    });
  }

  function add(cat, label, xp, options) {
    var opts = options || {};
    var cleanLabel = String(label || "").trim();
    var requested = Math.max(0, Number(xp) || 10);
    var already = hasTodayLabel(cleanLabel);

    if (already && !opts.allowDuplicate) {
      return {
        saved: false,
        cat: cat,
        label: cleanLabel,
        xp: 0,
        xpAwarded: 0,
        requestedXp: requested,
        reason: "duplicate",
        date: todayIso()
      };
    }

    var remaining = dailyRemaining();
    var awarded = opts.ignoreCap ? requested : Math.min(requested, remaining);
    var reason = null;
    if (!opts.ignoreCap && awarded === 0) reason = "daily_cap";
    else if (!opts.ignoreCap && awarded < requested) reason = "partial_cap";

    var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    var entry = {
      cat: cat,
      label: cleanLabel,
      xp: awarded,
      date: todayIso(),
      ts: Date.now()
    };
    if (reason) entry.reason = reason;

    localStorage.setItem(WIN_PREFIX + id, JSON.stringify(entry));
    entry.saved = true;
    entry.xpAwarded = awarded;
    entry.requestedXp = requested;
    entry.dailyRemaining = Math.max(0, remaining - awarded);
    return entry;
  }

  function isUnlocked(rewardId) {
    return localStorage.getItem(UNLOCK_PREFIX + rewardId) === "1";
  }

  function totalXP() {
    return readAllWins().reduce(function (sum, item) {
      return sum + (Number(item.xp) || 0);
    }, 0);
  }

  function balance(costMap) {
    var spent = 0;
    if (costMap) {
      Object.keys(costMap).forEach(function (rewardId) {
        if (isUnlocked(rewardId)) spent += Number(costMap[rewardId]) || 0;
      });
    }
    return Math.max(0, totalXP() - spent);
  }

  function unlock(rewardId, cost, costMap) {
    if (isUnlocked(rewardId)) return { ok: true, already: true };
    var current = balance(costMap);
    if (current < cost) return { ok: false, shortage: cost - current };
    localStorage.setItem(UNLOCK_PREFIX + rewardId, "1");
    return { ok: true, balance: current - cost };
  }

  global.KangoGrowth = {
    DAILY_XP_CAP: DAILY_XP_CAP,
    add: add,
    readAllWins: readAllWins,
    todayWins: todayWins,
    todayXP: todayXP,
    dailyRemaining: dailyRemaining,
    hasTodayLabel: hasTodayLabel,
    totalXP: totalXP,
    balance: balance,
    isUnlocked: isUnlocked,
    unlock: unlock
  };
})(window);
