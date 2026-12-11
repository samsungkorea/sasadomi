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

  // --- 로그인한 학생 (아이디 s2026010203 = 2026학년도 1학년 2반 3번) ---
  var USER_KEY = "mirror_user";

  function parseStudentId(id) {
    var m = /^s(\d{4})(0[1-3])(\d{2})(\d{2})$/.exec(String(id || "").toLowerCase());
    if (!m || Number(m[3]) < 1 || Number(m[4]) < 1) return null;
    return { year: Number(m[1]), grade: Number(m[2]), cls: Number(m[3]), num: Number(m[4]) };
  }
  function currentUser() {
    try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch (e) { return null; }
  }

  // --- Local store for 외출·외박 applications (no server in the mirror) ---
  // 학생마다 따로 저장 (로그인 전에 쓰던 기록은 예전 키에 그대로 남음)
  var OUT_KEY = "mirror_out_apply";
  // 학생별 저장 전에 쓰던 테스트 기록은 한 번만 지움 (학생별 기록 "mirror_out_apply:아이디"는 그대로)
  try {
    if (!localStorage.getItem("mirror_legacy_out_cleared")) {
      localStorage.removeItem(OUT_KEY);
      localStorage.setItem("mirror_legacy_out_cleared", "1");
    }
  } catch (e) {}
  function outKey(userId) {
    if (!userId) { var u = currentUser(); userId = u && u.id; }
    return userId ? OUT_KEY + ":" + userId : OUT_KEY;
  }

  function outLoad(userId) {
    var list, key = outKey(userId);
    try { list = JSON.parse(localStorage.getItem(key)) || []; }
    catch (e) { return []; }
    // 중복 검사가 생기기 전에 같은 시간으로 여러 번 들어간 신청은 먼저 신청한 하나만 남김
    var seen = {};
    var clean = list.filter(function (it) {
      var k = it.type + "|" + it.bdate + "|" + it.edate;
      if (seen[k]) return false;
      seen[k] = true;
      return true;
    });
    if (clean.length !== list.length) outSave(clean, userId);
    return clean;
  }
  function outSave(list, userId) {
    try { localStorage.setItem(outKey(userId), JSON.stringify(list)); } catch (e) {}
  }

  // --- 기록 불러오기: 예전 앱 목록에서 복사한 글을 읽어 저장 ---
  // 한 건 예) 승인12-11(금)11:14외박 | 12-11(금) 17:00 - 12-13(일) 21:00사유 귀가
  //          (승인/보류/거절, 신청 시각, 구분 | 시작 - 끝, 사유) — 줄바꿈·띄어쓰기는 상관없음
  var R_DATE = "(\\d{1,2})-(\\d{1,2})(?:\\s*\\([^)]*\\))?";
  var R_TIME = "(\\d{1,2}):(\\d{2})";
  var R_HEAD = "(승인|보류|거절)?\\s*" + R_DATE + "\\s*" + R_TIME + "\\s*(외출|외박)\\s*\\|?\\s*" +
               R_DATE + "\\s*" + R_TIME + "\\s*[-~]\\s*" + R_DATE + "\\s*" + R_TIME + "\\s*(?:사유\\s*)?";
  var R_NEXT = "(?=(?:승인|보류|거절)?\\s*\\d{1,2}-\\d{1,2}(?:\\s*\\([^)]*\\))?\\s*\\d{1,2}:\\d{2}\\s*(?:외출|외박)|$)";

  function parseOutText(text, schoolYear) {
    var src = String(text || "").replace(/ /g, " ").replace(/\s+/g, " ");
    var re = new RegExp(R_HEAD + "([\\s\\S]*?)" + R_NEXT, "g");
    // 기록에는 연도가 없음: 3~12월은 학년도 그해, 1~2월은 다음 해
    function ts(mo, d, h, mi) {
      mo = Number(mo);
      var y = mo >= 3 ? schoolYear : schoolYear + 1;
      return Date.UTC(y, mo - 1, Number(d), Number(h), Number(mi)) / 1000 - 9 * 3600;
    }
    var out = [], m;
    while ((m = re.exec(src)) !== null) {
      if (!m[0]) { re.lastIndex++; continue; }
      var b = ts(m[7], m[8], m[9], m[10]), e = ts(m[11], m[12], m[13], m[14]);
      if (!(e > b)) continue;
      var applied = ts(m[2], m[3], m[4], m[5]);
      out.push({
        type: m[6] === "외박" ? "2" : "1",
        bdate: b,
        edate: e,
        reason: m[15].trim(),
        status: m[1] === "보류" ? "pending" : m[1] === "거절" ? "refused" : "approved",
        appliedAt: fmtKST(applied, false),
        appliedTs: applied
      });
    }
    return out;
  }

  function importText(userId, text) {
    var info = parseStudentId(userId);
    var found = parseOutText(text, info ? info.year : new Date().getFullYear());
    var list = outLoad(userId);
    var have = {};
    list.forEach(function (it) { have[it.type + "|" + it.bdate + "|" + it.edate] = true; });
    var added = 0;
    found.forEach(function (it) {
      var k = it.type + "|" + it.bdate + "|" + it.edate;
      if (have[k]) return;
      have[k] = true;
      it.id = "imp" + it.type + it.bdate;
      list.push(it);
      added++;
    });
    outSave(list, userId);
    return { found: found.length, added: added, dup: found.length - added };
  }
  window.mirrorOut = { importText: importText, parse: parseOutText };

  // 사이드바의 "이름 / 0학년 0반 0번"을 로그인한 학생으로
  function fillUser() {
    var $ = window.jQuery, u = currentUser();
    if (!$ || !u) return;
    var info = parseStudentId(u.id);
    $(".user_wrap p").each(function () {
      var $p = $(this);
      if ($p.hasClass("class-info")) {
        if (info) $p.html($p.html().replace(/\d+학년 \d+반 \d+번/, info.grade + "학년 " + info.cls + "반 " + info.num + "번"));
      } else if ($.trim($p.text()) === "이름") {
        $p.text(u.name);
      }
    });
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

    // URL 값 읽기: list.html?type=1&page=2 또는 저장본 list@page=2.html 둘 다
    function param(name) {
      var q = parse(location.search.replace(/^\?/, ""))[name];
      if (q) return q;
      var m = location.pathname.match(new RegExp("list@[^/]*\\b" + name + "=([^&.]*)"));
      return m ? decodeURIComponent(m[1]) : "";
    }
    var typeFilter = param("type");

    var items = outLoad();
    var shown = items.filter(function (it) {
      return !typeFilter || String(it.type) === String(typeFilter);
    });
    // 최신이 위로
    shown.sort(function (a, b) {
      return (Number(b.bdate) - Number(a.bdate)) || ((b.appliedTs || 0) - (a.appliedTs || 0));
    });

    // 한 페이지에 14건
    var PER_PAGE = 14;
    var pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
    var page = Math.min(Math.max(parseInt(param("page"), 10) || 1, 1), pages);
    var start = (page - 1) * PER_PAGE;
    var pageItems = shown.slice(start, start + PER_PAGE);

    var $tbody = $("table.table tbody");
    var $m = $(".m-table");
    $tbody.empty();
    $m.empty();

    // 번호는 전체 기준으로, 최신이 가장 큰 번호
    for (var i = 0; i < pageItems.length; i++) {
      var num = shown.length - (start + i);
      var it = pageItems[i];
      // 좁은 화면에서 "12-11(금) / 14:00"처럼 끊기지 않게, 줄바꿈은 " - "에서만
      var nw = function (s) { return '<span style="white-space:nowrap;">' + s + '</span>'; };
      var mTime = nw(fmtShort(it.bdate)) + " - " + nw(fmtShort(it.edate));
      // 불러온 기록은 적힌 상태 그대로, 새 신청은 외출=승인 / 외박=보류
      var state = it.status || (String(it.type) === "2" ? "pending" : "approved");
      var LABEL = { approved: "승인", pending: "보류", refused: "거절" };
      var BADGE = { approved: "appro", pending: "applying", refused: "refuse" };
      var TEXT = {
        approved: '<span class="appro">승인</span>',
        pending: '<span style="color:#888;">보류</span>',
        refused: '<span class="refuse">거절</span>'
      };
      // 원본 규칙: 승인·거절된 항목은 삭제할 수 없으므로 보류 항목에만 체크박스
      var approved = state !== "pending";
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
          '<td>' + TEXT[state] + '</td>' +
        '</tr>'
      );

      // 모바일: 원본 사이트의 ul.title 목록 구조
      $m.append(
        '<ul class="title" style="padding:14px 0 12px;">' +
          (approved ? "" :
            '<li style="position:absolute;left:0;top:14px;width:10%;text-align:center;">' +
              '<input type="checkbox" name="itemCheck_m" value="' + esc(it.id) + '">' +
            '</li>') +
          '<li class="confirm ' + BADGE[state] + '" style="font-weight:bold;">' + LABEL[state] + '</li>' +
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

    // 페이지 번호 — 원본 사이트(공지사항 목록)와 같은 마크업: « ‹ 번호 › »
    $(".fixed-lecture-page-links.out-pages").remove();
    if (shown.length) {
      var href = function (n) { return "list.html?" + (typeFilter ? "type=" + encodeURIComponent(typeFilter) + "&" : "") + "page=" + n; };
      var link = function (n, inner) { return "<li><a href='" + href(n) + "' class='page-link'>" + inner + "</a></li>"; };
      var icon = function (name) { return "<i class='fas fa-angle-" + name + "'></i>"; };
      // 번호는 현재 페이지 주변 5개까지
      var from = Math.max(1, Math.min(page - 2, pages - 4)), to = Math.min(pages, from + 4);
      var html = link(1, icon("double-left")) +
        (page > 1 ? link(page - 1, icon("left")) : "<li>" + icon("left") + "</li>");
      for (var n = from; n <= to; n++) {
        html += n === page ? "<li class='current-page'><span>" + n + "</span></li>" : link(n, n);
      }
      html += (page < pages ? link(page + 1, icon("right")) : "<li>" + icon("right") + "</li>") +
        link(pages, icon("double-right"));
      $(".del-btn-wrap").after(
        '<div class="col align-center text-center fixed-lecture-page-links out-pages" style="clear:both;padding-top:20px;">' +
          "<ul class='page'>" + html + "</ul>" +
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
          // 비밀번호 대신 이름으로 로그인. 아이디에서 학년·반·번호를 읽음
          var info = parseStudentId(data.id);
          if (!info) {
            res = JSON.stringify({ code: "USER_NOT_EXIST" });
          } else {
            try {
              localStorage.setItem(USER_KEY, JSON.stringify({ id: String(data.id).toLowerCase(), name: String(data.name || "") }));
            } catch (e) {}
            res = JSON.stringify({ code: "PW_VERIFY_SUCCESS", rating: "2",
              grade: String(info.grade), "class": String(info.cls), class_number: String(info.num) });
          }
        } else if (data.mode === "logout") {
          try { localStorage.removeItem(USER_KEY); } catch (e) {}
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

    $(function () { fillUser(); renderOut(); });
  }
  hook();
})();
