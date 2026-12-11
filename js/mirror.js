/* Static mirror helper.
 * 1) Pages were saved per query string as "name@query.html". When a page is
 *    opened as "name.html?query", jump to the saved copy for that query.
 * 2) There is no server here: login/logout answer locally so the pages can
 *    still be browsed. Other server requests are left as they are.
 */
(function () {
  var saved = {"Lib/file_down": ["type=notice&fname="], "board/notice_edit": ["no=2", "no=4", "no=3", "no=1"], "board/notice_list": ["find=", "page=1"], "board/notice_view": ["no=2", "no=4", "no=3", "no=1", "no="], "device/statistics_personal_ti": ["bdate="], "out/list": ["type=", "page=1", "page=2"], "point/edit": ["no="], "point/list": ["tab=1&page=1"], "point/statistics_personal_i": ["view=", "bdate=2026_2-3-1&edate=2026_2-12-31&item1=", "bdate=2026_2-3-1&edate=2026_2-12-31&item1=3&item2=", "bdate=2026_2-3-1&edate=2026_2-12-31&item1=3&item2=4&item3=", "view=table&bdate=", "bdate=2026_2-3-1&edate=2026_2-12-31&item1=3&item2=4&item3=9&page=1", "bdate=2026_2-3-1&edate=2026_2-12-31&item1=3&item2=4&item3=9&page=2", "bdate=2026_2-3-1&edate=2026_2-12-31&item1=3&item2=4&item3=9&page=3", "bdate=2026_2-3-1&edate=2026_2-12-31&item1=3&item2=4&item3=9&page=4"], "point/statistics_personal_ti": ["tab=1&bdate=2026_2-3-1&edate=2026_2-12-31", "tab=2&bdate=2026_2-3-1&edate=2026_2-12-31", "tab=1&bdate=", "tab=1&bdate=2026_2-3-1&edate=2026_2-12-31&page=1", "tab=2&bdate=", "tab=2&bdate=2026_2-3-1&edate=2026_2-12-31&page=1", "tab=2&bdate=2026_2-3-1&edate=2026_2-12-31&page=2"], "study/list": ["page=1", "page=2", "page=3", "page=4"], "study/statistics_personal": ["bdate=2026_2-3-1&edate=2026-12-11", "bdate="], "study/status_act_type": ["grade=0&class=0&class_number=0&bdate=", "bdate=&edate=&grade=0&class=0&class_number=0", "bdate=2026_2-3-1&edate=2026-12-11&grade=0&class=0&class_number=0"], "study/status_other": ["bdate=&edate=&grade=0&class=0&class_number=0", "bdate=2026_2-3-1&edate=2026-12-11&grade=0&class=0&class_number=0", "grade=0&class=0&class_number=0&bdate="], "study/status_subject": ["bdate=&edate=&grade=0&class=0&class_number=0", "grade=0&class=0&class_number=0&bdate=", "bdate=2026_2-3-1&edate=2026-12-11&grade=0&class=0&class_number=0"]};

  function parse(q) {
    var out = {};
    q.split("&").forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf("=");
      var k = i < 0 ? kv : kv.slice(0, i);
      var v = i < 0 ? "" : kv.slice(i + 1);
      out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, " "));
    });
    return out;
  }

  var search = location.search.replace(/^\?/, "");
  var m = location.pathname.match(/([^\/]+\/[^\/@]+)\.html$/);
  if (search && m) {
    var dir = m[1].split("/")[0], name = m[1].split("/")[1];
    var list = saved[dir + "/" + name] || [];
    var pick = list.indexOf(search) >= 0 ? search : null;
    if (!pick) {
      // closest saved copy: has every non-empty value that was asked for
      var want = parse(search), best = null, bestExtra = 1e9;
      list.forEach(function (q) {
        var have = parse(q), ok = true, extra = 0, k;
        for (k in want) if (want[k] !== "" && have[k] !== want[k]) ok = false;
        for (k in have) if (!(k in want)) extra++;
        if (ok && extra < bestExtra) { best = q; bestExtra = extra; }
      });
      pick = best;
    }
    if (pick) location.replace(name + "@" + pick + ".html" + location.hash);
  }

  // --- Local store for 외출·외박 applications (no server in the mirror) ---
  var OUT_KEY = "mirror_out_apply";

  function outLoad() {
    try { return JSON.parse(localStorage.getItem(OUT_KEY)) || []; }
    catch (e) { return []; }
  }
  function outSave(list) {
    try { localStorage.setItem(OUT_KEY, JSON.stringify(list)); } catch (e) {}
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function fmtKST(ts, withTime) {
    var d = new Date((Number(ts) + 9 * 3600) * 1000);
    var s = d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
    if (withTime) s += " " + pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes());
    return s;
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function typeLabel(t) { return String(t) === "2" ? "외박" : "외출"; }

  function renderOut() {
    if (!/\/out\/list([@.]|$)/.test(location.pathname)) return;
    var $ = window.jQuery;
    if (!$) return;

    // honour a type filter coming from the URL (search() builds list.html?type=N)
    var qType = parse(location.search.replace(/^\?/, "")).type || "";
    var pathType = (location.pathname.match(/list@[^.]*\btype=([^&.]*)/) || [])[1] || "";
    var typeFilter = qType || pathType || "";

    var items = outLoad();
    var shown = items.filter(function (it) {
      return !typeFilter || String(it.type) === String(typeFilter);
    });

    var $tbody = $("table.table tbody");
    var $m = $(".m-table");
    $tbody.empty();
    $m.empty();

    // newest first; number descending so the newest carries the highest 번호
    for (var i = shown.length - 1, num = shown.length; i >= 0; i--, num--) {
      var it = shown[i];
      var time = fmtKST(it.bdate, true) + " ~ " + fmtKST(it.edate, true);
      // 외출은 자유라 바로 승인, 외박은 사감 확인이 필요해 보류
      var status = String(it.type) === "2"
        ? '<span style="color:#888;">보류</span>'
        : '<span class="appro">승인</span>';   // 원본 사이트의 승인 스타일(초록)

      $tbody.append(
        '<tr>' +
          '<td><input type="checkbox" name="itemCheck" value="' + esc(it.id) + '"></td>' +
          '<td>' + num + '</td>' +
          '<td>' + typeLabel(it.type) + '</td>' +
          '<td>' + esc(time) + '</td>' +
          '<td class="table-left">' + esc(it.reason) + '</td>' +
          '<td>' + esc(it.appliedAt) + '</td>' +
          '<td>' + status + '</td>' +
        '</tr>'
      );

      $m.append(
        '<ul class="title" style="padding:11px 5px;">' +
          '<div>' +
            '<li class="notice-title">' +
              '<input type="checkbox" name="itemCheck_m" value="' + esc(it.id) + '" style="margin-right:8px;">' +
              '[' + typeLabel(it.type) + '] ' + esc(it.reason) +
            '</li>' +
            '<li class="notice-info">' + esc(time) + ' · ' + status + '</li>' +
          '</div>' +
        '</ul>'
      );
    }
  }

  function hook() {
    var $ = window.jQuery;
    if (!$ || $.__mirror) return;
    $.__mirror = true;
    var post = $.post;
    $.post = function (url, data, cb) {
      if (typeof url === "string" && url.indexOf("user.action.php") >= 0 && data) {
        if (typeof data === "function") { cb = data; data = {}; }
        var res = null;
        if (data.mode === "login") {
          res = JSON.stringify({ code: "PW_VERIFY_SUCCESS", rating: "2", grade: "0", "class": "0", class_number: "0" });
        } else if (data.mode === "logout") {
          res = "OK";
        }
        if (res !== null) {
          setTimeout(function () { if (cb) cb(res); }, 0);
          return $.Deferred().resolve(res).promise();
        }
      }

      // 외출·외박 신청/삭제 — handled locally so the mirror behaves
      if (typeof url === "string" && url.indexOf("school_out.action.php") >= 0 && data) {
        if (typeof data === "function") { cb = data; data = {}; }
        var out = null;
        if (data.mode === "apply") {
          var list = outLoad();
          list.push({
            id: String(Date.now()),
            type: String(data.type),
            bdate: data.bdate,
            edate: data.edate,
            reason: data.reason,
            appliedAt: fmtKST(Math.floor(Date.now() / 1000), false)
          });
          outSave(list);
          out = JSON.stringify({ header: "OK" });
        } else if (data.mode === "apply_del") {
          var del = String(data.del_items || "").split(",");
          var kept = outLoad().filter(function (it) { return del.indexOf(String(it.id)) < 0; });
          outSave(kept);
          out = "OK";
        }
        if (out !== null) {
          setTimeout(function () { if (cb) cb(out); }, 0);
          return $.Deferred().resolve(out).promise();
        }
      }

      return post.apply(this, arguments);
    };

    $(function () { renderOut(); });
  }
  hook();
})();
