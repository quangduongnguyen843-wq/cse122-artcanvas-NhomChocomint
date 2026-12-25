"use strict";

(function () {
  var events = [];
  var currentYear, currentMonth;
  var grid = document.getElementById("calendar-grid");
  var monthLabel = document.getElementById("calendar-month-label");
  var upcomingList = document.getElementById("upcoming-list");

  var TYPE_CONFIG = {
    deadline: { label: "Hạn nộp", color: "var(--vermilion)", icon: "⏰" },
    grading: { label: "Chấm bài", color: "var(--indigo)", icon: "✎" },
    lesson: { label: "Bài giảng", color: "var(--moss)", icon: "📖" },
    exhibition: { label: "Triển lãm", color: "var(--amber)", icon: "🖼" },
    other: { label: "Khác", color: "var(--stone)", icon: "📌" }
  };

  function load() {
    var now = new Date();
    currentYear = now.getFullYear();
    currentMonth = now.getMonth();

    apiGet("calendarEvents").then(function (data) {
      events = data || [];
      renderCalendar();
      renderUpcoming();
    }).catch(function () { events = []; renderCalendar(); renderUpcoming(); });
  }

  function renderCalendar() {
    var monthNames = ["Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4", "Tháng 5", "Tháng 6",
      "Tháng 7", "Tháng 8", "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12"];
    monthLabel.textContent = monthNames[currentMonth] + " " + currentYear;

    var firstDay = new Date(currentYear, currentMonth, 1);
    var lastDay = new Date(currentYear, currentMonth + 1, 0);
    var startDow = firstDay.getDay();
    var daysInMonth = lastDay.getDate();

    var today = new Date();
    var todayStr = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");

    var html = '<div class="calendar-header-row">';
    ["CN", "T2", "T3", "T4", "T5", "T6", "T7"].forEach(function (d) {
      html += '<div class="calendar-dow">' + d + '</div>';
    });
    html += '</div><div class="calendar-days-grid">';

    for (var i = 0; i < startDow; i++) {
      html += '<div class="calendar-day calendar-day-empty"></div>';
    }

    for (var day = 1; day <= daysInMonth; day++) {
      var dateStr = currentYear + "-" + String(currentMonth + 1).padStart(2, "0") + "-" + String(day).padStart(2, "0");
      var dayEvents = events.filter(function (e) { return e.date === dateStr; });
      var isToday = dateStr === todayStr;

      html += '<div class="calendar-day' + (isToday ? " calendar-day-today" : "") + '">';
      html += '<span class="calendar-day-num">' + day + '</span>';
      dayEvents.forEach(function (ev) {
        var cfg = TYPE_CONFIG[ev.type] || TYPE_CONFIG.other;
        html += '<div class="calendar-event-dot" style="background:' + cfg.color + '" title="' + (ev.title || "") + '"></div>';
      });
      html += '</div>';
    }

    html += '</div>';
    grid.innerHTML = html;
  }

  function renderUpcoming() {
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var upcoming = events
      .filter(function (e) { return new Date(e.date) >= today; })
      .sort(function (a, b) { return new Date(a.date) - new Date(b.date); })
      .slice(0, 8);

    if (!upcoming.length) {
      upcomingList.innerHTML = '<p class="muted">Không có sự kiện sắp tới.</p>';
      return;
    }

    upcomingList.innerHTML = upcoming.map(function (ev) {
      var cfg = TYPE_CONFIG[ev.type] || TYPE_CONFIG.other;
      var dateObj = new Date(ev.date);
      var dateStr = dateObj.toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });
      return '<div class="tv-announcement-item" style="border-left-color:' + cfg.color + '">' +
        '<div class="tv-announcement-head">' +
        '<h3 class="tv-announcement-title">' + cfg.icon + ' ' + (ev.title || "—") + '</h3>' +
        '<span class="badge" style="background:' + cfg.color + ';color:#fff;font-size:11px">' + cfg.label + '</span>' +
        '</div>' +
        '<p class="tv-announcement-body">' + (ev.description || "") + '</p>' +
        '<p class="tv-announcement-meta">' + dateStr + (ev.time ? " · " + ev.time : "") + (ev.lop ? " · Lớp " + ev.lop : "") + '</p>' +
        '</div>';
    }).join("");
  }

  document.getElementById("btn-prev-month").addEventListener("click", function () {
    currentMonth--;
    if (currentMonth < 0) { currentMonth = 11; currentYear--; }
    renderCalendar();
  });

  document.getElementById("btn-next-month").addEventListener("click", function () {
    currentMonth++;
    if (currentMonth > 11) { currentMonth = 0; currentYear++; }
    renderCalendar();
  });

  document.getElementById("btn-add-event").addEventListener("click", function () {
    openModal("event-modal");
  });

  document.getElementById("event-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var title = document.getElementById("evt-title").value.trim();
    var date = document.getElementById("evt-date").value;
    var time = document.getElementById("evt-time").value;
    var type = document.getElementById("evt-type").value;
    var desc = document.getElementById("evt-desc").value.trim();
    if (!title || !date) return;

    apiPost("calendarEvents", { title: title, date: date, time: time, type: type, description: desc, lop: "MT12A" })
      .then(function () {
        showToast("Đã thêm sự kiện: " + title, "success");
        closeModal("event-modal");
        document.getElementById("event-form").reset();
        load();
      }).catch(function (err) { showToast(err.message, "error"); });
  });

  load();
})();
