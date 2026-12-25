/* ============================================================
   ArtCanvas — js/teacher-theory.js
   Quản lý Bài giảng lý thuyết (kết nối db.json /lessons),
   Bài tập tự luận (chế độ Giáo viên / Học sinh dùng thử)
   và Thư viện Tác phẩm Danh họa tham khảo.
   ============================================================ */

"use strict";

(function () {
  var T = window.TeacherCommon;
  var REF_KEY = "artcanvas_teacher_references";
  var PRAC_KEY = "artclass.theoryPractice";

  var allLessons = [];
  var allGenres = [];

  var DEFAULT_REFS = [
    { id: "r5", title: "Thiếu nữ bên hoa huệ", artist: "Tô Ngọc Vân (Việt Nam)", year: "1943", genre: "Màu sắc", imageUrl: "assets/themes/vn-to-ngoc-van-hoa-hue.jpg" },
    { id: "r6", title: "Hai thiếu nữ và em bé", artist: "Tô Ngọc Vân (Việt Nam)", year: "1944", genre: "Bố cục", imageUrl: "assets/themes/vn-to-ngoc-van-hai-thieu-nu.jpg" },
    { id: "r7", title: "Thuyền trên bến Sông Hồng", artist: "Đỗ Đức Thuận (Việt Nam)", year: "Khoảng 1935", genre: "Phối cảnh", imageUrl: "assets/themes/vn-do-duc-thuan-song-hong.jpg" },
    { id: "r8", title: "Đám cưới chuột", artist: "Tranh dân gian Đông Hồ (Việt Nam)", year: "Truyền thống", genre: "Bố cục", imageUrl: "assets/themes/vn-dong-ho-dam-cuoi-chuot.jpg" },
    { id: "r1", title: "Đêm đầy sao (The Starry Night)", artist: "Vincent van Gogh", year: "1889", genre: "Màu sắc", imageUrl: "assets/themes/van-gogh-starry-night.jpg" },
    { id: "r2", title: "Ao hoa súng (Nymphéas)", artist: "Claude Monet", year: "1905", genre: "Màu sắc", imageUrl: "assets/themes/monet-water-lilies.jpg" },
    { id: "r3", title: "Sóng lừng Kanagawa", artist: "Katsushika Hokusai", year: "1831", genre: "Bố cục", imageUrl: "assets/themes/hokusai-great-wave.jpg" },
    { id: "r4", title: "Thiếu nữ đeo khuyên tai ngọc trai", artist: "Johannes Vermeer", year: "1665", genre: "Bố cục", imageUrl: "assets/themes/vermeer-pearl-earring.jpg" }
  ];

  function genreNameOf(id) {
    var g = allGenres.find(function (x) { return T.sameId(x.id, id); });
    return g ? g.ten : "Mỹ thuật";
  }

  function populateGenreSelects() {
    var active = allGenres.filter(function (g) { return g.status === "active"; });
    document.getElementById("filter-genre").innerHTML =
      '<option value="">Tất cả học phần</option>' +
      active.map(function (g) { return '<option value="' + escapeHtml(g.id) + '">' + escapeHtml(g.ten) + "</option>"; }).join("");
    document.getElementById("lesson-genre").innerHTML =
      active.map(function (g) { return '<option value="' + escapeHtml(g.id) + '">' + escapeHtml(g.ten) + "</option>"; }).join("");
  }

  /* ---------- Tabs ---------- */
  function initTabs() {
    document.querySelectorAll("[data-tv-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = btn.getAttribute("data-tv-tab");
        document.querySelectorAll("[data-tv-tab]").forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
          b.setAttribute("aria-selected", String(b === btn));
        });
        document.getElementById("panel-lessons").hidden = target !== "lessons";
        document.getElementById("panel-practice").hidden = target !== "practice";
        document.getElementById("panel-references").hidden = target !== "references";
      });
    });
  }

  /* ---------- Tab 1: Lessons (db.json) ---------- */
  function openLessonModal(id) {
    var form = document.getElementById("lesson-form");
    form.reset();
    document.getElementById("lesson-id").value = "";

    if (id) {
      var l = allLessons.find(function (x) { return T.sameId(x.id, id); });
      if (!l) return;
      document.getElementById("lesson-modal-title").textContent = "Chỉnh sửa bài giảng";
      document.getElementById("lesson-id").value = l.id;
      document.getElementById("lesson-title").value = l.tieuDe || "";
      document.getElementById("lesson-genre").value = String(l.genreId || "");
      document.getElementById("lesson-duration").value = l.thoiLuong || "20 phút";
      document.getElementById("lesson-content").value = l.moTa || "";
      document.getElementById("lesson-goal").value = l.mucTieu || "";
      document.getElementById("lesson-status").value = l.status || "active";
    } else {
      document.getElementById("lesson-modal-title").textContent = "Tạo bài giảng mới";
      document.getElementById("lesson-duration").value = "20 phút";
    }
    openModal("lesson-modal");
  }

  function renderLessons() {
    var s = (document.getElementById("lesson-search").value || "").toLowerCase().trim();
    var g = document.getElementById("filter-genre").value;
    var st = document.getElementById("filter-status").value;

    var filtered = allLessons.filter(function (l) {
      if (g && !T.sameId(l.genreId, g)) return false;
      if (st && l.status !== st) return false;
      if (s && !((l.tieuDe || "") + " " + (l.moTa || "")).toLowerCase().includes(s)) return false;
      return true;
    });

    var tbody = document.getElementById("lessons-tbody");
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="muted" style="text-align:center;padding:24px">Không có bài giảng nào.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(function (l) {
      var fcCount = Array.isArray(l.flashcards) ? l.flashcards.length : 0;
      var qCount = Array.isArray(l.quiz) ? l.quiz.length : 0;
      var statusBadge = l.status === "active"
        ? '<span class="badge badge-moss">Đang dùng</span>'
        : '<span class="badge badge-stone">Lưu trữ</span>';
      return (
        "<tr>" +
          '<td><strong>' + escapeHtml(l.tieuDe) + '</strong><br><span class="muted small">' + escapeHtml((l.moTa || "").slice(0, 85)) + "</span></td>" +
          '<td><span class="badge badge-indigo">' + escapeHtml(genreNameOf(l.genreId)) + "</span></td>" +
          "<td>" + escapeHtml(l.thoiLuong || "20 phút") + "</td>" +
          '<td class="small">' + fcCount + " thẻ · " + qCount + " câu</td>" +
          "<td>" + statusBadge + "</td>" +
          '<td><div class="action-group">' +
            '<button class="btn btn-outline btn-sm" type="button" data-edit-lesson="' + escapeHtml(l.id) + '">Sửa</button>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-toggle-lesson="' + escapeHtml(l.id) + '">' + (l.status === "archived" ? "Mở" : "Lưu trữ") + "</button>" +
            '<button class="btn btn-danger btn-sm" type="button" data-del-lesson="' + escapeHtml(l.id) + '">Xóa</button>' +
          "</div></td>" +
        "</tr>"
      );
    }).join("");

    tbody.querySelectorAll("[data-edit-lesson]").forEach(function (b) {
      b.addEventListener("click", function () { openLessonModal(b.getAttribute("data-edit-lesson")); });
    });

    tbody.querySelectorAll("[data-toggle-lesson]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-toggle-lesson");
        var l = allLessons.find(function (x) { return T.sameId(x.id, id); });
        if (!l) return;
        var nextStatus = l.status === "archived" ? "active" : "archived";
        apiPatch("lessons/" + encodeURIComponent(id), { status: nextStatus }).then(function () {
          l.status = nextStatus;
          renderLessons();
          showToast(nextStatus === "active" ? "Đã phát hành bài giảng." : "Đã lưu trữ bài giảng.", "success");
        }).catch(function (err) {
          showToast("Lỗi cập nhật: " + err.message, "error");
        });
      });
    });

    tbody.querySelectorAll("[data-del-lesson]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-del-lesson");
        apiDelete("lessons/" + encodeURIComponent(id)).then(function () {
          allLessons = allLessons.filter(function (x) { return !T.sameId(x.id, id); });
          renderLessons();
          showToast("Đã xóa bài giảng.", "info");
        }).catch(function (err) {
          showToast("Lỗi xóa bài: " + err.message, "error");
        });
      });
    });
  }

  function initLessonForm() {
    document.getElementById("btn-new-lesson").addEventListener("click", function () { openLessonModal(); });
    document.getElementById("lesson-search").addEventListener("input", renderLessons);
    document.getElementById("filter-genre").addEventListener("change", renderLessons);
    document.getElementById("filter-status").addEventListener("change", renderLessons);

    document.getElementById("lesson-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var id = document.getElementById("lesson-id").value;
      var gVal = document.getElementById("lesson-genre").value;
      var payload = {
        tieuDe: document.getElementById("lesson-title").value.trim(),
        genreId: Number.isFinite(Number(gVal)) ? Number(gVal) : gVal,
        thoiLuong: document.getElementById("lesson-duration").value.trim() || "20 phút",
        moTa: document.getElementById("lesson-content").value.trim(),
        mucTieu: document.getElementById("lesson-goal").value.trim() || "Nắm vững kiến thức cốt lõi và vận dụng vào bài vẽ.",
        status: document.getElementById("lesson-status").value
      };

      if (!payload.tieuDe || !payload.moTa) {
        showToast("Vui lòng nhập tiêu đề và mô tả nội dung.", "warning");
        return;
      }

      if (id) {
        apiPatch("lessons/" + encodeURIComponent(id), payload).then(function (updated) {
          var idx = allLessons.findIndex(function (x) { return T.sameId(x.id, id); });
          if (idx !== -1) allLessons[idx] = updated;
          closeModal("lesson-modal");
          renderLessons();
          showToast("Đã cập nhật bài giảng!", "success");
        }).catch(function (err) {
          showToast("Lỗi lưu: " + err.message, "error");
        });
      } else {
        payload.flashcards = [];
        payload.quiz = [];
        apiPost("lessons", payload).then(function (created) {
          allLessons.push(created);
          closeModal("lesson-modal");
          renderLessons();
          showToast("Đã tạo bài giảng mới!", "success");
        }).catch(function (err) {
          showToast("Lỗi tạo bài: " + err.message, "error");
        });
      }
    });
  }

  /* ---------- Tab 2: Practice (Bài tập tự luận) ---------- */
  function loadPractice() {
    try {
      var raw = localStorage.getItem(PRAC_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    var seed = {
      assignments: [
        {
          id: "p1",
          title: "Phân tích Đêm đầy sao & Quy tắc tương phản nóng – lạnh",
          instructions: "Trả lời ngắn gọn từ 3–5 câu cho mỗi ý.",
          state: "published",
          questions: [
            { topic: "Lý thuyết màu", prompt: "Van Gogh đã dùng cặp màu bổ túc nào để vầng trăng nổi bật giữa bầu trời đêm?", points: 5 },
            { topic: "Bố cục thị giác", prompt: "Cây bách tối ở phía trái có tác dụng gì đối với điểm nhìn của người xem?", points: 5 }
          ]
        }
      ],
      submissions: []
    };
    try { localStorage.setItem(PRAC_KEY, JSON.stringify(seed)); } catch (_) {}
    return seed;
  }

  function savePractice(data) {
    try { localStorage.setItem(PRAC_KEY, JSON.stringify(data)); } catch (_) {}
  }

  function initPractice() {
    var mode = "teacher";
    var studentCode = "";
    var listEl = document.getElementById("practice-list");
    var toolbarEl = document.getElementById("practice-actions");

    function renderPractice() {
      var data = loadPractice();
      toolbarEl.innerHTML = "";
      listEl.innerHTML = "";

      if (mode === "teacher") {
        var addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "btn btn-primary btn-sm";
        addBtn.textContent = "+ Soạn bài tập tự luận";
        addBtn.addEventListener("click", function () { openPracticeCreateModal(); });
        toolbarEl.appendChild(addBtn);
      } else {
        var wrap = document.createElement("form");
        wrap.className = "action-group";
        wrap.innerHTML =
          '<input class="form-control" id="prac-student-code" placeholder="Nhập mã HS (VD: HS01)" value="' + escapeHtml(studentCode) + '" style="width:200px">' +
          '<button class="btn btn-indigo btn-sm" type="submit">Xem bài tập</button>';
        wrap.addEventListener("submit", function (e) {
          e.preventDefault();
          studentCode = (document.getElementById("prac-student-code").value || "").trim().toUpperCase();
          renderPractice();
        });
        toolbarEl.appendChild(wrap);
        if (!studentCode) {
          listEl.innerHTML = '<div class="state-empty"><p class="state-title">Chế độ xem thử Học sinh</p><p class="state-note">Nhập mã học sinh bất kỳ (VD: HS01) để thử làm bài và xem kết quả.</p></div>';
          return;
        }
      }

      var items = data.assignments.filter(function (a) { return mode === "teacher" || a.state !== "draft"; });
      if (!items.length) {
        listEl.innerHTML = '<div class="state-empty"><p class="state-title">Chưa có bài tập lý thuyết</p><p class="state-note">Tạo đề mới ở chế độ Giáo viên.</p></div>';
        return;
      }

      items.forEach(function (a) {
        var totalPts = a.questions.reduce(function (s, q) { return s + Number(q.points || 0); }, 0);
        var subs = data.submissions.filter(function (s) { return s.assignmentId === a.id; });
        var stateLabel = a.state === "draft" ? "Bản nháp" : (a.state === "published" ? "Đang nhận bài" : "Đã đóng");
        var badgeCls = a.state === "published" ? "badge-moss" : "badge-stone";

        var card = document.createElement("article");
        card.className = "tv-practice-item";
        card.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
            "<h3>" + escapeHtml(a.title) + "</h3>" +
            '<span class="badge ' + badgeCls + '">' + stateLabel + " · " + a.questions.length + " câu (" + totalPts + "đ)</span>" +
          "</div>" +
          (a.instructions ? '<p class="muted small" style="margin:0">' + escapeHtml(a.instructions) + "</p>" : "") +
          '<div class="action-group" data-prac-btns></div>';

        var btns = card.querySelector("[data-prac-btns]");
        if (mode === "teacher") {
          if (a.state === "draft") {
            var pubBtn = document.createElement("button");
            pubBtn.type = "button";
            pubBtn.className = "btn btn-primary btn-sm";
            pubBtn.textContent = "Giao bài";
            pubBtn.addEventListener("click", function () {
              a.state = "published";
              savePractice(data);
              renderPractice();
              showToast("Đã giao bài tập.", "success");
            });
            btns.appendChild(pubBtn);
          } else if (a.state === "published") {
            var closeBtn = document.createElement("button");
            closeBtn.type = "button";
            closeBtn.className = "btn btn-outline btn-sm";
            closeBtn.textContent = "Đóng nhận bài";
            closeBtn.addEventListener("click", function () {
              a.state = "closed";
              savePractice(data);
              renderPractice();
            });
            btns.appendChild(closeBtn);
          }
          var info = document.createElement("span");
          info.className = "muted small";
          info.textContent = subs.length + " bài nộp";
          btns.appendChild(info);
        } else {
          var sub = subs.find(function (s) { return s.code === studentCode; });
          if (sub) {
            var doneTag = document.createElement("span");
            doneTag.className = "badge badge-moss";
            doneTag.textContent = "Đã nộp bài (" + studentCode + ")";
            btns.appendChild(doneTag);
          } else if (a.state === "published") {
            var doBtn = document.createElement("button");
            doBtn.type = "button";
            doBtn.className = "btn btn-primary btn-sm";
            doBtn.textContent = "Làm bài ngay";
            doBtn.addEventListener("click", function () { openPracticeAnswerModal(a, studentCode); });
            btns.appendChild(doBtn);
          }
        }

        listEl.appendChild(card);
      });
    }

    function openPracticeCreateModal() {
      var body = document.getElementById("practice-modal-body");
      document.getElementById("practice-modal-title").textContent = "Soạn bài tập tự luận mới";
      body.innerHTML =
        '<form id="prac-create-form">' +
          '<div class="form-group"><label for="pc-title">Tên bài tập *</label><input class="form-control" id="pc-title" required placeholder="VD: Phân tích màu sắc trong tranh Ấn tượng"></div>' +
          '<div class="form-group"><label for="pc-inst">Hướng dẫn</label><input class="form-control" id="pc-inst" placeholder="Trả lời ngắn gọn 3–5 câu"></div>' +
          '<div class="form-group"><label for="pc-q1">Câu hỏi 1 *</label><textarea class="form-control" id="pc-q1" required placeholder="Nhập nội dung câu hỏi tự luận…"></textarea></div>' +
          '<div class="action-group" style="justify-content:flex-end"><button class="btn btn-outline btn-sm" type="button" data-modal-close>Hủy</button><button class="btn btn-primary btn-sm" type="submit">Lưu &amp; Giao bài</button></div>' +
        "</form>";
      openModal("practice-modal");
      document.getElementById("prac-create-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var data = loadPractice();
        data.assignments.unshift({
          id: "p-" + Date.now(),
          title: document.getElementById("pc-title").value.trim(),
          instructions: document.getElementById("pc-inst").value.trim(),
          state: "published",
          questions: [{ topic: "Lý thuyết mỹ thuật", prompt: document.getElementById("pc-q1").value.trim(), points: 10 }]
        });
        savePractice(data);
        closeModal("practice-modal");
        renderPractice();
        showToast("Đã tạo và giao bài tập!", "success");
      });
    }

    function openPracticeAnswerModal(assignment, code) {
      var body = document.getElementById("practice-modal-body");
      document.getElementById("practice-modal-title").textContent = assignment.title;
      body.innerHTML =
        '<form id="prac-ans-form">' +
          assignment.questions.map(function (q, idx) {
            return '<fieldset class="tv-practice-fieldset"><legend>Câu ' + (idx + 1) + " · " + q.points + "đ</legend><p style='margin:0 0 8px'>" + escapeHtml(q.prompt) + '</p><textarea class="form-control" data-ans-idx="' + idx + '" required placeholder="Nhập câu trả lời…"></textarea></fieldset>';
          }).join("") +
          '<div class="action-group" style="justify-content:flex-end"><button class="btn btn-outline btn-sm" type="button" data-modal-close>Hủy</button><button class="btn btn-primary btn-sm" type="submit">Nộp bài (' + escapeHtml(code) + ")</button></div>" +
        "</form>";
      openModal("practice-modal");
      document.getElementById("prac-ans-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var data = loadPractice();
        var ans = Array.from(body.querySelectorAll("[data-ans-idx]")).map(function (t) { return t.value.trim(); });
        data.submissions.push({ assignmentId: assignment.id, code: code, answers: ans, submittedAt: new Date().toISOString() });
        savePractice(data);
        closeModal("practice-modal");
        renderPractice();
        showToast("Đã nộp bài thử thành công!", "success");
      });
    }

    document.querySelectorAll("[data-prac-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        mode = btn.getAttribute("data-prac-mode");
        document.querySelectorAll("[data-prac-mode]").forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
        });
        renderPractice();
      });
    });

    renderPractice();
  }

  /* ---------- Tab 3: References (Thư viện Danh họa) ---------- */
  function loadRefs() {
    try {
      var raw = localStorage.getItem(REF_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          var seen = {};
          parsed.forEach(function (item) { if (item && item.id) seen[item.id] = true; });
          var missing = DEFAULT_REFS.filter(function (item) { return !seen[item.id]; });
          if (missing.length) {
            var merged = missing.concat(parsed);
            try { localStorage.setItem(REF_KEY, JSON.stringify(merged)); } catch (_) {}
            return merged;
          }
          return parsed;
        }
      }
    } catch (_) {}
    try { localStorage.setItem(REF_KEY, JSON.stringify(DEFAULT_REFS)); } catch (_) {}
    return DEFAULT_REFS.slice();
  }

  function renderRefs() {
    var grid = document.getElementById("ref-grid");
    var refs = loadRefs();
    grid.innerHTML = refs.map(function (r) {
      return (
        '<article class="tv-ref-card">' +
          '<img class="tv-ref-thumb" src="' + escapeHtml(T.safeUrl(r.imageUrl)) + '" alt="' + escapeHtml(r.title) + '" loading="lazy">' +
          '<div class="tv-ref-body">' +
            '<span class="badge badge-indigo" style="align-self:flex-start">' + escapeHtml(r.genre || "Mỹ thuật") + "</span>" +
            '<h3 style="font-size:16px;margin:4px 0 2px">' + escapeHtml(r.title) + "</h3>" +
            '<p class="muted small" style="margin:0">' + escapeHtml(r.artist) + " · " + escapeHtml(r.year) + "</p>" +
          "</div>" +
        "</article>"
      );
    }).join("");
  }

  function initRefForm() {
    document.getElementById("btn-add-ref").addEventListener("click", function () {
      document.getElementById("ref-form").reset();
      openModal("ref-modal");
    });
    document.getElementById("ref-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var title = document.getElementById("ref-title").value.trim();
      var artist = document.getElementById("ref-artist").value.trim();
      var year = document.getElementById("ref-year").value.trim();
      var url = document.getElementById("ref-url").value.trim();
      var genre = document.getElementById("ref-genre").value;
      if (!title || !artist || !url) return;
      var list = loadRefs();
      list.unshift({ id: "r-" + Date.now(), title: title, artist: artist, year: year || "—", genre: genre, imageUrl: url });
      try { localStorage.setItem(REF_KEY, JSON.stringify(list)); } catch (_) {}
      closeModal("ref-modal");
      renderRefs();
      showToast("Đã thêm tác phẩm tham khảo.", "success");
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initTabs();
    initLessonForm();
    initPractice();
    initRefForm();
    renderRefs();
    T.loadDataset().then(function (data) {
      allLessons = data.lessons;
      allGenres = data.genres;
      populateGenreSelects();
      renderLessons();
    });
  });
})();
