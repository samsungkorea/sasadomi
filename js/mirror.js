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
    var list;
    try { list = JSON.parse(localStorage.getItem(OUT_KEY)) || []; }
    catch (e) { return []; }
    // 중복 검사가 생기기 전에 같은 시간으로 여러 번 들어간 신청은 먼저 신청한 하나만 남김
    var seen = {};
    var clean = list.filter(function (it) {
      var k = it.type + "|" + it.bdate + "|" + it.edate;
      if (seen[k]) return false;
      seen[k] = true;
      return true;
    });
    if (clean.length !== list.length) outSave(clean);
    return clean;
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
  // "12-11(금) 12:00" — 원본 사이트 목록의 날짜 표기
  var WEEK = ["일", "월", "화", "수", "목", "금", "토"];
  function fmtShort(ts, withTime) {
    var d = new Date((Number(ts) + 9 * 3600) * 1000);
    var s = pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()) + "(" + WEEK[d.getUTCDay()] + ")";
    if (withTime !== false) s += " " + pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes());
    return s;
  }
  function appliedLabel(it) {
    if (it.appliedTs) return fmtShort(it.appliedTs);
    // 예전에 저장된 신청은 날짜만 있음
    var t = Date.parse((it.appliedAt || "") + "T00:00:00+09:00") / 1000;
    return isNaN(t) ? esc(it.appliedAt) : fmtShort(t, false);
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
      // 좁은 화면에서 "12-11(금) / 14:00"처럼 끊기지 않게, 줄바꿈은 " - "에서만
      var nw = function (s) { return '<span style="white-space:nowrap;">' + s + '</span>'; };
      var mTime = nw(fmtShort(it.bdate)) + " - " + nw(fmtShort(it.edate));
      // 외출은 자유라 바로 승인, 외박은 사감 확인이 필요해 보류
      var approved = String(it.type) !== "2";
      // 원본 규칙: 승인·거절된 항목은 삭제할 수 없으므로 보류 항목에만 체크박스
      var check = approved ? "" :
        '<input type="checkbox" name="itemCheck" value="' + esc(it.id) + '">';

      $tbody.append(
        '<tr>' +
          '<td>' + check + '</td>' +
          '<td>' + num + '</td>' +
          '<td>' + typeLabel(it.type) + '</td>' +
          '<td>' + mTime + '</td>' +
          '<td class="table-left">' + esc(it.reason) + '</td>' +
          '<td>' + appliedLabel(it) + '</td>' +
          '<td>' + (approved ? '<span class="appro">승인</span>'
                             : '<span style="color:#888;">보류</span>') + '</td>' +
        '</tr>'
      );

      // 모바일: 원본 사이트의 ul.title 목록 구조
      $m.append(
        '<ul class="title" style="padding:14px 0 12px;">' +
          (approved ? "" :
            '<li style="position:absolute;left:0;top:14px;width:10%;text-align:center;">' +
              '<input type="checkbox" name="itemCheck_m" value="' + esc(it.id) + '">' +
            '</li>') +
          '<li class="confirm ' + (approved ? 'appro' : 'applying') + '" style="font-weight:bold;">' +
            (approved ? '승인' : '보류') +
          '</li>' +
          '<li class="info appli" style="float:right;width:auto;padding-right:12px;">' + appliedLabel(it) + '</li>' +
          '<li class="info application" style="width:88% !important;margin-top:8px;">' +
            typeLabel(it.type) +
            '<span style="display:inline-block;width:1px;height:1em;background:#ccc;margin:0 7px;vertical-align:-2px;"></span>' +
            mTime +
          '</li>' +
          '<li class="info reason" style="font-size:11pt;">' +
            '<b style="color:#333;margin-right:4px;">사유</b>' + esc(it.reason) +
          '</li>' +
        '</ul>'
      );
    }

    // 페이지 번호 — 원본 사이트(공지사항 목록)와 같은 마크업
    $(".fixed-lecture-page-links.out-pages").remove();
    if (shown.length) {
      $(".del-btn-wrap").after(
        '<div class="col align-center text-center fixed-lecture-page-links out-pages" style="clear:both;padding-top:20px;">' +
          "<ul class='page'>" +
            "<li><a href='list.html' class='page-link'><i class='fas fa-angle-double-left'></i></a></li>" +
            "<li><i class='fas fa-angle-left'></i></li>" +
            "<li class='current-page'><span>1</span></li>" +
            "<li><i class='fas fa-angle-right'></i></li>" +
            "<li><a href='list.html' class='page-link'><i class='fas fa-angle-double-right'></i></a></li>" +
          "</ul>" +
        '</div>'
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
          // 원본 사이트 규칙: 이미 신청한 시간과 겹치면 APPLY_INFO_EXIST
          // (끝나는 시각에 바로 이어서 시작하는 건 겹침이 아님)
          var nb = Number(data.bdate), ne = Number(data.edate);
          var overlap = list.some(function (it) {
            return nb < Number(it.edate) && Number(it.bdate) < ne;
          });
          if (overlap) {
            out = JSON.stringify({ header: "FAIL", content: "APPLY_INFO_EXIST" });
            setTimeout(function () { if (cb) cb(out); }, 0);
            return $.Deferred().resolve(out).promise();
          }
          list.push({
            id: String(Date.now()),
            type: String(data.type),
            bdate: data.bdate,
            edate: data.edate,
            reason: data.reason,
            appliedAt: fmtKST(Math.floor(Date.now() / 1000), false),
            appliedTs: Math.floor(Date.now() / 1000)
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
