/*
 * KangoGrowth — 看護サポート（kangobansou.github.io）共通成長モジュール
 * 同じドメイン配下の全ツールで localStorage を共有します。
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

  function add(cat, label, xp) {
    var pts = Number(xp) || 10;
    var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    var entry = { cat: cat, label: label, xp: pts, date: todayIso(), ts: Date.now() };
    localStorage.setItem(WIN_PREFIX + id, JSON.stringify(entry));
    return entry;
  }

  function isUnlocked(rewardId) {
    return localStorage.getItem(UNLOCK_PREFIX + rewardId) === "1";
  }

  function totalXP() {
    return readAllWins().reduce(function (sum, item) { return sum + (Number(item.xp) || 10); }, 0);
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
    add: add,
    readAllWins: readAllWins,
    totalXP: totalXP,
    balance: balance,
    isUnlocked: isUnlocked,
    unlock: unlock
  };
})(window);
