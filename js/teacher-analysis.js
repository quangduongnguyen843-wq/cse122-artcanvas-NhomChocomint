/* ============================================================
   ArtCanvas — js/teacher-analysis.js
   Phân tích lớp học từ db.json: KPI, bảng theo học sinh,
   theo đề vẽ, portfolio và biểu đồ phân bố điểm.
   ============================================================ */

"use strict";

(function () {
  var T = window.TeacherCommon;
  var dataset = null;
  var sortField = "name";
  var sortDir = 1;

  function gradeOf(avg, count) {
    if (!count || avg == null) return { label: "Chưa có điểm", cls: "badge-stone", key: "ungraded" };
    if (avg >= 8.0) return { label: "Giỏi", cls: "badge-moss", key: "excellent" };
    if (avg >= 6.5) return { label: "Khá", cls: "badge-indigo", key: "good" };
    return { label: "Cần cải thiện", cls: "badge-vermilion", key: "needs" };
  }

  function buildStudentSummaries() {
    var students = dataset.users.filter(function (u) { return u.role === "student"; });
    var map = {};
    students.forEach(function (u) {
      map[String(u.id)] = { id: u.id, name: u.hoTen, lop: u.lop || "MT12A", submitted: 0, graded: 0, sum: 0, scoredCount: 0, featured: 0, thumbs: [] };
    });

    dataset.artworks.forEach(function (a) {
      if (a.status === "archived") return;
      var k = String(a.studentId);
      if (!map[k]) {
        map[k] = { id: a.studentId, name: T.studentNameOf(a, dataset.users), lop: "MT12A", submitted: 0, graded: 0, sum: 0, scoredCount: 0, featured: 0, thumbs: [] };
      }
      map[k].submitted += 1;
      if (a.isFeatured) map[k].featured += 1;
      map[k].thumbs.push(T.resolveArtworkSrc(a, dataset.palettes));

      var review = dataset.reviews.find(function (r) { return T.sameId(r.artworkId, a.id); });
      var score = a.diem != null ? Number(a.diem) : T.computeReviewAvg(review);
      if (a.status === "graded") map[k].graded += 1;
      if (score != null && Number.isFinite(score)) {
        map[k].sum += score;
        map[k].scoredCount += 1;
      }
    });

    return Object.keys(map).map(function (k) {
      var s = map[k];
      var avg = s.scoredCount > 0 ? Math.round((s.sum / s.scoredCount) * 10) / 10 : null;
      var rate = s.submitted > 0 ? Math.round((s.graded / s.submitted) * 100) : 0;
      return {
        id: s.id,
        name: s.name,
        lop: s.lop,
        submitted: s.submitted,
        graded: s.graded,
        avg: avg,
        scoredCount: s.scoredCount,
        rate: rate,
        featured: s.featured,
        thumbs: s.thumbs.slice(0, 3)
      };
    });
  }

  function renderKpis(students) {
    var scored = dataset.artworks
      .map(function (a) {
        var r = dataset.reviews.find(function (x) { return T.sameId(x.artworkId, a.id); });
        return a.diem != null ? Number(a.diem) : T.computeReviewAvg(r);
      })
      .filter(function (v) { return v != null && Number.isFinite(v); });

    var totalWorks = dataset.artworks.filter(function (a) { return a.status !== "archived"; }).length;
    var gradedWorks = dataset.artworks.filter(function (a) { return a.status === "graded"; }).length;
    var avg = scored.length ? (scored.reduce(function (a, b) { return a + b; }, 0) / scored.length).toFixed(1) : "—";
    var cr = totalWorks ? Math.round((gradedWorks / totalWorks) * 100) : 0;
    var exc = scored.length ? Math.round((scored.filter(function (s) { return s >= 8.0; }).length / scored.length) * 100) : 0;

    document.getElementById("kpi-students").textContent = String(students.length);
    document.getElementById("kpi-avg").textContent = String(avg);
    document.getElementById("kpi-rate").textContent = cr + "%";
    document.getElementById("kpi-excellent").textContent = exc + "%";
  }

  function renderByStudent() {
    var filter = document.getElementById("filter-grade").value;
    var list = buildStudentSummaries().filter(function (s) {
      return !filter || gradeOf(s.avg, s.scoredCount).key === filter;
    });

    list.sort(function (a, b) {
      var va = a[sortField];
      var vb = b[sortField];
      if (va == null) va = -1;
      if (vb == null) vb = -1;
      if (typeof va === "string") return va.localeCompare(vb, "vi") * sortDir;
      return (va - vb) * sortDir;
    });

    var tbody = document.getElementById("student-tbody");
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="muted" style="text-align:center;padding:24px">Không có học sinh phù hợp.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(function (s) {
      var g = gradeOf(s.avg, s.scoredCount);
      var barCls = s.rate >= 70 ? "" : (s.rate >= 40 ? " is-mid" : " is-low");
      return (
        "<tr>" +
          '<td><strong>' + escapeHtml(s.name) + '</strong><br><span class="muted small">Lớp ' + escapeHtml(s.lop) + "</span></td>" +
          "<td>" + s.submitted + "</td>" +
          "<td>" + s.graded + "</td>" +
          '<td class="num"><strong>' + (s.avg != null ? s.avg + "/10" : "—") + "</strong></td>" +
          '<td><div class="tv-progress-bar"><div class="tv-progress-fill' + barCls + '" style="width:' + s.rate + '%"></div></div><span class="muted small">' + s.rate + "%</span></td>" +
          '<td><span class="badge ' + g.cls + '">' + g.label + "</span></td>" +
        "</tr>"
      );
    }).join("");
  }

  function renderByAssignment() {
    var tbody = document.getElementById("assign-analysis-tbody");
    tbody.innerHTML = dataset.assignments.map(function (a) {
      var works = dataset.artworks.filter(function (w) { return T.sameId(w.assignmentId, a.id) && w.status !== "archived"; });
      var graded = works.filter(function (w) { return w.status === "graded"; });
      var scores = works.map(function (w) {
        var r = dataset.reviews.find(function (x) { return T.sameId(x.artworkId, w.id); });
        return w.diem != null ? Number(w.diem) : T.computeReviewAvg(r);
      }).filter(function (n) { return n != null && Number.isFinite(n); });
      var avg = scores.length ? (scores.reduce(function (x, y) { return x + y; }, 0) / scores.length).toFixed(1) : "—";
      var rate = works.length ? Math.round((graded.length / works.length) * 100) : 0;
      var g = dataset.genres.find(function (x) { return T.sameId(x.id, a.genreId); });

      return (
        "<tr>" +
          "<td><strong>" + escapeHtml(a.tieuDe) + "</strong></td>" +
          '<td><span class="badge badge-indigo">' + escapeHtml(g ? g.ten : "Mỹ thuật") + "</span></td>" +
          "<td>" + works.length + "</td>" +
          "<td>" + graded.length + "</td>" +
          '<td class="num"><strong>' + (avg !== "—" ? avg + "/10" : "—") + "</strong></td>" +
          '<td><div class="tv-progress-bar"><div class="tv-progress-fill" style="width:' + rate + '%"></div></div><span class="muted small">' + rate + "%</span></td>" +
        "</tr>"
      );
    }).join("");
  }

  function renderPortfolio() {
    var list = buildStudentSummaries();
    var grid = document.getElementById("portfolio-grid");
    grid.innerHTML = list.map(function (s) {
      var thumbsHtml = s.thumbs.length
        ? '<div class="tv-portfolio-thumbs">' + s.thumbs.map(function (src) {
            return '<img src="' + escapeHtml(src) + '" alt="Tác phẩm của ' + escapeHtml(s.name) + '" loading="lazy">';
          }).join("") + "</div>"
        : '<span class="muted small">Chưa có tranh nộp</span>';

      return (
        '<article class="tv-portfolio-card">' +
          '<div class="tv-portfolio-head">' +
            '<span class="user-avatar">' + escapeHtml(s.name.split(" ").pop().charAt(0)) + "</span>" +
            '<div><p style="margin:0;font-weight:700">' + escapeHtml(s.name) + '</p><p class="muted small" style="margin:0">' + s.graded + "/" + s.submitted + " bài đã chấm</p></div>" +
          "</div>" +
          thumbsHtml +
          '<div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--line);padding-top:10px">' +
            '<span class="small">Điểm TB: <strong>' + (s.avg != null ? s.avg + "/10" : "—") + "</strong></span>" +
            '<span class="badge badge-indigo">' + s.featured + " triển lãm</span>" +
          "</div>" +
        "</article>"
      );
    }).join("");
  }

  function renderChart() {
    var ex = 0, gd = 0, ni = 0;
    dataset.artworks.forEach(function (a) {
      var r = dataset.reviews.find(function (x) { return T.sameId(x.artworkId, a.id); });
      var score = a.diem != null ? Number(a.diem) : T.computeReviewAvg(r);
      if (score == null || !Number.isFinite(score)) return;
      if (score >= 8.0) ex += 1;
      else if (score >= 6.5) gd += 1;
      else ni += 1;
    });

    document.getElementById("cnt-excellent").textContent = String(ex);
    document.getElementById("cnt-good").textContent = String(gd);
    document.getElementById("cnt-needs").textContent = String(ni);

    var max = Math.max(ex, gd, ni, 1);
    document.getElementById("score-chart").innerHTML =
      '<div class="tv-bar-col"><strong>' + ex + '</strong><div class="tv-bar-pill is-good" style="height:' + Math.max(12, Math.round((ex / max) * 140)) + 'px"></div><span class="small">Giỏi (≥ 8.0)</span></div>' +
      '<div class="tv-bar-col"><strong>' + gd + '</strong><div class="tv-bar-pill is-mid" style="height:' + Math.max(12, Math.round((gd / max) * 140)) + 'px"></div><span class="small">Khá (6.5–7.9)</span></div>' +
      '<div class="tv-bar-col"><strong>' + ni + '</strong><div class="tv-bar-pill is-low" style="height:' + Math.max(12, Math.round((ni / max) * 140)) + 'px"></div><span class="small">Cần cải thiện</span></div>';
  }

  function initTabsAndSort() {
    document.querySelectorAll("[data-analysis-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = btn.getAttribute("data-analysis-tab");
        document.querySelectorAll("[data-analysis-tab]").forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
          b.setAttribute("aria-selected", String(b === btn));
        });
        ["byStudent", "byAssignment", "portfolio", "overview"].forEach(function (k) {
          document.getElementById("panel-" + k).hidden = k !== target;
        });
      });
    });

    document.querySelectorAll("[data-sort-col]").forEach(function (th) {
      th.style.cursor = "pointer";
      th.addEventListener("click", function () {
        var col = th.getAttribute("data-sort-col");
        sortDir = sortField === col ? -sortDir : 1;
        sortField = col;
        renderByStudent();
      });
    });

    document.getElementById("filter-grade").addEventListener("change", renderByStudent);
  }

  document.addEventListener("DOMContentLoaded", function () {
    initTabsAndSort();
    T.loadDataset().then(function (data) {
      dataset = data;
      renderKpis(buildStudentSummaries());
      renderByStudent();
      renderByAssignment();
      renderPortfolio();
      renderChart();
    });
  });
})();
