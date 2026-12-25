/* ============================================================
   ArtCanvas — js/teacher-dashboard.js
   Bảng điều khiển Giáo viên kết nối JSON Server (db.json)
   kèm bảng tin thông báo & danh sách bài cần chấm gấp.
   ============================================================ */

"use strict";

(function () {
  var ANN_KEY = "artcanvas_teacher_announcements";
  var T = window.TeacherCommon;

  function loadAnnouncements() {
    try {
      var raw = localStorage.getItem(ANN_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) { /* ignore */ }
    var seed = [
      {
        id: "ann-1",
        title: "Hạn nộp bài Quy tắc một phần ba",
        content: "Nhắc học sinh kiểm tra lưới bố cục 3×3 và chụp kèm bản phác trong xưởng trước hạn nộp.",
        createdAt: "2026-12-20",
        type: "deadline"
      },
      {
        id: "ann-2",
        title: "Chọn tranh Triển lãm Tiêu biểu",
        content: "Các bài đạt từ 8.0/10 trở lên sẽ được ưu tiên trưng bày tại phòng Triển lãm Khách tham quan.",
        createdAt: "2026-12-22",
        type: "exhibition"
      }
    ];
    try { localStorage.setItem(ANN_KEY, JSON.stringify(seed)); } catch (_) {}
    return seed;
  }

  function saveAnnouncements(list) {
    try { localStorage.setItem(ANN_KEY, JSON.stringify(list)); } catch (_) {}
  }

  function renderAnnouncements() {
    var listEl = document.getElementById("announcements-list");
    var items = loadAnnouncements().slice().sort(function (a, b) {
      return Date.parse(b.createdAt || "") - Date.parse(a.createdAt || "");
    });

    if (!items.length) {
      listEl.innerHTML = '<div class="state-empty"><p class="state-title">Chưa có thông báo</p><p class="state-note">Bấm "+ Thêm thông báo" để gửi nhắc nhở cho lớp.</p></div>';
      return;
    }

    listEl.innerHTML = items.map(function (a) {
      var cls = a.type === "deadline" ? " is-deadline" : (a.type === "exhibition" ? " is-exhibition" : "");
      var tag = a.type === "deadline" ? "Hạn nộp" : (a.type === "exhibition" ? "Triển lãm" : "Thông báo");
      var badgeCls = a.type === "deadline" ? "badge-vermilion" : (a.type === "exhibition" ? "badge-moss" : "badge-indigo");
      return (
        '<article class="tv-announcement-item' + cls + '">' +
          '<div class="tv-announcement-head">' +
            '<h3 class="tv-announcement-title">' + escapeHtml(a.title) + "</h3>" +
            '<span class="badge ' + badgeCls + '">' + tag + "</span>" +
          "</div>" +
          '<p class="tv-announcement-body">' + escapeHtml(a.content) + "</p>" +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
            '<span class="tv-announcement-meta">Ngày đăng: ' + escapeHtml(T.formatDate(a.createdAt)) + "</span>" +
            '<button class="btn btn-ghost btn-sm" type="button" data-del-ann="' + escapeHtml(a.id) + '">Xóa</button>' +
          "</div>" +
        "</article>"
      );
    }).join("");

    listEl.querySelectorAll("[data-del-ann]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-del-ann");
        saveAnnouncements(loadAnnouncements().filter(function (x) { return String(x.id) !== String(id); }));
        renderAnnouncements();
        showToast("Đã xóa thông báo.", "info");
      });
    });
  }

  function initAnnouncementForm() {
    var form = document.getElementById("announcement-form");
    document.getElementById("btn-open-ann").addEventListener("click", function () {
      form.reset();
      openModal("announcement-modal");
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var title = document.getElementById("ann-title").value.trim();
      var content = document.getElementById("ann-content").value.trim();
      var type = document.getElementById("ann-type").value;
      if (!title || !content) {
        showToast("Vui lòng nhập đầy đủ tiêu đề và nội dung.", "warning");
        return;
      }
      var list = loadAnnouncements();
      list.unshift({
        id: "ann-" + Date.now(),
        title: title,
        content: content,
        type: type,
        createdAt: new Date().toISOString()
      });
      saveAnnouncements(list);
      closeModal("announcement-modal");
      renderAnnouncements();
      showToast("Đã đăng thông báo mới.", "success");
    });
  }

  function renderUpcomingEvents(events) {
    var box = document.getElementById("upcoming-events");
    var upcoming = T.upcomingEvents(events, 5);

    if (!upcoming.length) {
      box.innerHTML = '<div class="state-empty"><p class="state-note">Chưa có sự kiện sắp tới. Bấm "+ Thêm sự kiện" để lên lịch cho lớp.</p></div>';
      return;
    }

    box.innerHTML = upcoming.map(function (ev) {
      var cfg = T.eventType(ev.type);
      var id = ev.id;
      return (
        '<article class="tv-announcement-item' + (ev.type === "deadline" ? " is-deadline" : (ev.type === "exhibition" ? " is-exhibition" : "")) + '">' +
          '<div class="tv-announcement-head">' +
            '<h3 class="tv-announcement-title">' + escapeHtml(ev.title) + "</h3>" +
            '<span class="badge ' + cfg.cls + '">' + cfg.label + "</span>" +
          "</div>" +
          (ev.description ? '<p class="tv-announcement-body">' + escapeHtml(ev.description) + "</p>" : "") +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
            '<span class="tv-announcement-meta">' + escapeHtml(T.formatDate(ev.date)) +
              (ev.time ? " · " + escapeHtml(ev.time) : "") + (ev.lop ? " · Lớp " + escapeHtml(ev.lop) : "") + "</span>" +
            '<button class="btn btn-ghost btn-sm" type="button" data-del-event="' + escapeHtml(id) + '">Xóa</button>' +
          "</div>" +
        "</article>"
      );
    }).join("");

    box.querySelectorAll("[data-del-event]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-del-event");
        apiDelete("calendarEvents/" + encodeURIComponent(id)).then(function () {
          showToast("Đã xóa sự kiện.", "info");
          T.loadDataset().then(renderDashboard);
        }).catch(function (err) {
          showToast("Lỗi xóa sự kiện: " + err.message, "error");
        });
      });
    });
  }

  function renderExhibitionStrip(data) {
    var strip = document.getElementById("exhibition-strip");
    var featured = data.artworks.filter(function (a) { return a.isFeatured && a.status !== "archived"; });
    document.getElementById("featured-count-badge").textContent = featured.length + " bài tiêu biểu";

    var exhibitions = (data.exhibitions || []).slice(0, 3);
    var head = exhibitions.length
      ? exhibitions.map(function (ex) {
          var isPublic = ex.trangThai === "published";
          var stCls = isPublic ? "badge-moss" : "badge-stone";
          var stLabel = isPublic ? "Đang trưng bày" : "Bản nháp";
          var count = (ex.artworkIds || []).length;
          return (
            '<div class="tv-exhibit-chip">' +
              '<span class="badge ' + stCls + '">' + stLabel + "</span>" +
              "<div><p class=\"tv-exhibit-name\">" + escapeHtml(ex.ten) + "</p>" +
              '<p class="tv-exhibit-meta">' + count + " tác phẩm · lập ngày " + escapeHtml(T.formatDate(ex.createdAt)) + "</p></div>" +
            "</div>"
          );
        }).join("")
      : '<p class="muted small" style="margin:0">Chưa có đợt triển lãm nào được lên kế hoạch.</p>';

    var thumbs = featured.slice(0, 6).map(function (a) {
      return '<img class="tv-thumb-mini" src="' + escapeHtml(T.resolveArtworkSrc(a, data.palettes)) + '" alt="' + escapeHtml(a.tieuDe) + '" title="' + escapeHtml(T.studentNameOf(a, data.users) + " — " + a.tieuDe) + '">';
    }).join("");

    strip.innerHTML = head + (thumbs
      ? '<div class="tv-exhibit-thumbs">' + thumbs + "</div>"
      : '<p class="muted small" style="margin:6px 0 0">Chưa có tác phẩm nào được chọn. Tick "Tiêu biểu" khi chấm điểm để đưa lên triển lãm.</p>');
  }

  function renderDiscussionMini(data) {
    var box = document.getElementById("discussion-mini");
    var list = (data.discussions || []).slice().sort(function (a, b) {
      var ta = Date.parse((a.messages && a.messages.length ? a.messages[a.messages.length - 1].createdAt : a.updatedAt) || 0);
      var tb = Date.parse((b.messages && b.messages.length ? b.messages[b.messages.length - 1].createdAt : b.updatedAt) || 0);
      return tb - ta;
    }).slice(0, 3);

    if (!list.length) {
      box.innerHTML = '<p class="muted small" style="margin:0">Chưa có thảo luận nào từ học sinh.</p>';
      return;
    }

    box.innerHTML = list.map(function (d) {
      var last = d.messages && d.messages.length ? d.messages[d.messages.length - 1] : null;
      var art = data.artworks.find(function (a) { return T.sameId(a.id, d.artworkId); });
      return (
        '<a class="tv-announcement-item" href="teacher-grading.html' + (art ? "?artworkId=" + encodeURIComponent(art.id) : "") + '">' +
          '<div class="tv-announcement-head">' +
            '<h3 class="tv-announcement-title" style="font-size:14px">' + escapeHtml(T.studentNameOf({ studentId: d.studentId }, data.users)) + "</h3>" +
            '<span class="badge badge-indigo">' + (d.messages || []).length + " tin</span>" +
          "</div>" +
          '<p class="tv-announcement-body">' + escapeHtml(art ? art.tieuDe : "Trao đổi chung") + "</p>" +
          (last ? '<p class="tv-announcement-meta">' + escapeHtml((last.noiDung || "").slice(0, 70)) + ((last.noiDung || "").length > 70 ? "…" : "") + "</p>" : "") +
        "</a>"
      );
    }).join("");
  }

  function initEventForm() {
    document.getElementById("btn-new-event").addEventListener("click", function () {
      document.getElementById("event-form").reset();
      document.getElementById("evt-date").value = new Date().toISOString().slice(0, 10);
      openModal("event-modal");
    });

    document.getElementById("event-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var title = document.getElementById("evt-title").value.trim();
      var date = document.getElementById("evt-date").value;
      if (!title || !date) {
        showToast("Vui lòng nhập tên sự kiện và ngày.", "warning");
        return;
      }
      apiPost("calendarEvents", {
        title: title,
        date: date,
        type: document.getElementById("evt-type").value,
        description: document.getElementById("evt-desc").value.trim(),
        lop: "MT12A",
        createdAt: new Date().toISOString()
      }).then(function () {
        closeModal("event-modal");
        T.loadDataset().then(renderDashboard);
        showToast("Đã thêm sự kiện vào lịch lớp.", "success");
      }).catch(function (err) {
        showToast("Lỗi thêm sự kiện: " + err.message, "error");
      });
    });
  }

  function renderDashboard(data) {
    var activeAssigns = data.assignments.filter(function (a) { return a.status === "active"; });
    var pendingArtworks = data.artworks.filter(function (a) {
      return a.status === "submitted" || a.status === "revised" || a.status === "pending";
    });
    var gradedArtworks = data.artworks.filter(function (a) { return a.status === "graded"; });
    var urgentArtworks = pendingArtworks.filter(function (a) {
      return a.status === "revised" || T.daysSince(a.updatedAt || a.createdAt) >= 2;
    });

    document.getElementById("kpi-assign").textContent = String(activeAssigns.length);
    document.getElementById("kpi-pending").textContent = String(pendingArtworks.length);
    document.getElementById("kpi-urgent").textContent = String(urgentArtworks.length);
    document.getElementById("kpi-graded").textContent = String(gradedArtworks.length);
    document.getElementById("urgent-count-badge").textContent = urgentArtworks.length + " bài";

    var urgentBody = document.getElementById("urgent-tbody");
    if (!urgentArtworks.length) {
      urgentBody.innerHTML = '<tr><td colspan="4" class="muted" style="text-align:center;padding:22px">Không có bài cần chấm gấp.</td></tr>';
    } else {
      urgentBody.innerHTML = urgentArtworks.map(function (a) {
        var studentName = T.studentNameOf(a, data.users);
        var assignName = T.assignmentTitleOf(a, data.assignments);
        var days = T.daysSince(a.updatedAt || a.createdAt);
        var waitBadge = a.status === "revised"
          ? '<span class="badge badge-vermilion">Bản sửa mới</span>'
          : '<span class="badge badge-amber">Chờ ' + days + " ngày</span>";
        return (
          "<tr>" +
            '<td><strong>' + escapeHtml(studentName) + '</strong><br><span class="muted small">' + escapeHtml(a.tieuDe) + "</span></td>" +
            "<td>" + escapeHtml(assignName) + "</td>" +
            "<td>" + waitBadge + "</td>" +
            '<td><a class="btn btn-primary btn-sm" href="teacher-grading.html?artworkId=' + encodeURIComponent(a.id) + '">Chấm ngay</a></td>' +
          "</tr>"
        );
      }).join("");
    }

    var recent = data.artworks.slice().sort(function (a, b) {
      return Date.parse(b.updatedAt || b.createdAt || "") - Date.parse(a.updatedAt || a.createdAt || "");
    }).slice(0, 6);

    var activityBody = document.getElementById("activity-tbody");
    if (!recent.length) {
      activityBody.innerHTML = '<tr><td colspan="4" class="muted" style="text-align:center;padding:22px">Chưa có hoạt động gần đây.</td></tr>';
    } else {
      activityBody.innerHTML = recent.map(function (a) {
        var studentName = T.studentNameOf(a, data.users);
        var assignName = T.assignmentTitleOf(a, data.assignments);
        return (
          "<tr>" +
            "<td>" + escapeHtml(T.formatDate(a.updatedAt || a.createdAt)) + "</td>" +
            "<td><strong>" + escapeHtml(studentName) + "</strong></td>" +
            "<td>" + escapeHtml(a.tieuDe) + ' <span class="muted small">(' + escapeHtml(assignName) + ")</span></td>" +
            "<td>" + T.getStatusBadge(a.status) + "</td>" +
          "</tr>"
        );
      }).join("");
    }

    renderUpcomingEvents(data.calendarEvents);
    renderExhibitionStrip(data);
    renderDiscussionMini(data);
  }

  document.addEventListener("DOMContentLoaded", function () {
    renderAnnouncements();
    initAnnouncementForm();
    initEventForm();
    T.loadDataset().then(renderDashboard);
  });
})();
