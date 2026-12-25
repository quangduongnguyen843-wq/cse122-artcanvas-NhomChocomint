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

  var CRITERION_LABELS = {
    boCuc: "Bố cục",
    mauSac: "Màu sắc",
    phoiCanh: "Phối cảnh",
    kyThuat: "Kỹ thuật",
    sangTao: "Sáng tạo",
    hoanThien: "Hoàn thiện"
  };

  function summaryOf(studentId) {
    return buildStudentSummaries().find(function (s) { return T.sameId(s.id, studentId); });
  }

  function criterionAverages(studentId) {
    var buckets = {};
    dataset.artworks.forEach(function (a) {
      if (!T.sameId(a.studentId, studentId) || a.status === "archived") return;
      var review = dataset.reviews.find(function (r) { return T.sameId(r.artworkId, a.id); });
      var source = review && review.tieuChi ? review.tieuChi : (a.diem != null ? { tongHop: Number(a.diem) } : null);
      if (!source) return;
      Object.keys(source).forEach(function (key) {
        var v = Number(source[key]);
        if (!Number.isFinite(v)) return;
        if (!buckets[key]) buckets[key] = { sum: 0, n: 0 };
        buckets[key].sum += v;
        buckets[key].n += 1;
      });
    });
    var out = {};
    Object.keys(buckets).forEach(function (key) {
      out[key] = Math.round((buckets[key].sum / buckets[key].n) * 10) / 10;
    });
    return out;
  }

  function populateClassFilter() {
    var sel = document.getElementById("filter-class");
    var classes = {};
    dataset.users.forEach(function (u) {
      if (u.role === "student" && u.lop) classes[u.lop] = true;
    });
    sel.innerHTML = '<option value="">Tất cả lớp</option>' +
      Object.keys(classes).map(function (c) { return '<option value="' + escapeHtml(c) + '">' + escapeHtml(c) + "</option>"; }).join("");
  }

  function renderRoster() {
    var tbody = document.getElementById("roster-tbody");
    var search = (document.getElementById("student-search").value || "").toLowerCase().trim();
    var cls = document.getElementById("filter-class").value;

    var list = buildStudentSummaries().filter(function (s) {
      if (cls && s.lop !== cls) return false;
      if (search && !((s.name + " " + s.lop).toLowerCase().includes(search))) return false;
      return true;
    });

    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="muted" style="text-align:center;padding:24px">Chưa có học sinh nào trong lớp.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(function (s) {
      var user = dataset.users.find(function (u) { return T.sameId(u.id, s.id); }) || {};
      var g = gradeOf(s.avg, s.scoredCount);
      var isPaused = user.status && user.status !== "active";
      return (
        "<tr>" +
          '<td><strong>' + escapeHtml(s.name) + '</strong><br><span class="muted small">Vào lớp ' + escapeHtml(T.formatDate(user.createdAt)) + "</span></td>" +
          '<td><input class="form-control" style="width:96px;padding:5px 8px;font-size:13px" data-lop-for="' + escapeHtml(s.id) + '" value="' + escapeHtml(s.lop || "") + '"></td>' +
          "<td>" + escapeHtml(user.email || "—") + "</td>" +
          "<td>" + s.submitted + " <span class='muted small'>/ " + s.graded + " đã chấm</span></td>" +
          '<td class="num"><strong>' + (s.avg != null ? s.avg + "/10" : "—") + '</strong> <span class="badge ' + g.cls + '">' + g.label + "</span></td>" +
          "<td>" + (isPaused ? '<span class="badge badge-stone">Tạm dừng</span>' : '<span class="badge badge-moss">Đang học</span>') + "</td>" +
          '<td><div class="action-group">' +
            '<button class="btn btn-outline btn-sm" type="button" data-save-student="' + escapeHtml(s.id) + '">Lưu</button>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-toggle-student="' + escapeHtml(s.id) + '">' + (isPaused ? "Hồi hoạt" : "Tạm dừng") + "</button>" +
            '<button class="btn btn-primary btn-sm" type="button" data-report-for="' + escapeHtml(s.id) + '">Báo cáo</button>' +
          "</div></td>" +
        "</tr>"
      );
    }).join("");

    tbody.querySelectorAll("[data-save-student]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-save-student");
        var lop = tbody.querySelector('[data-lop-for="' + id + '"]').value.trim();
        if (!lop) { showToast("Lớp không được để trống.", "warning"); return; }
        apiPatch("users/" + encodeURIComponent(id), { lop: lop }).then(function () {
          var u = dataset.users.find(function (x) { return T.sameId(x.id, id); });
          if (u) u.lop = lop;
          populateClassFilter();
          renderRoster();
          renderByStudent();
          showToast("Đã cập nhật lớp " + lop + ".", "success");
        }).catch(function (err) { showToast("Lỗi cập nhật: " + err.message, "error"); });
      });
    });

    tbody.querySelectorAll("[data-toggle-student]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-toggle-student");
        var u = dataset.users.find(function (x) { return T.sameId(x.id, id); });
        if (!u) return;
        var next = u.status === "active" ? "suspended" : "active";
        apiPatch("users/" + encodeURIComponent(id), { status: next }).then(function () {
          u.status = next;
          renderRoster();
          showToast(next === "active" ? "Đã kích hoạt lại học sinh." : "Đã tạm dừng tài khoản.", "info");
        }).catch(function (err) { showToast("Lỗi cập nhật: " + err.message, "error"); });
      });
    });

    tbody.querySelectorAll("[data-report-for]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openReportModal(btn.getAttribute("data-report-for"));
      });
    });
  }

  function renderReports() {
    var tbody = document.getElementById("reports-tbody");
    var reports = dataset.parentReports || [];
    if (!reports.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="muted" style="text-align:center;padding:24px">Chưa có báo cáo nào. Bấm "+ Tạo báo cáo" để tổng kết tiến độ gửi phụ huynh.</td></tr>';
      return;
    }
    tbody.innerHTML = reports.map(function (r) {
      var s = summaryOf(r.studentId) || { name: "Học sinh #" + r.studentId };
      return (
        "<tr>" +
          "<td><strong>" + escapeHtml(s.name) + '</strong><br><span class="muted small">Lớp ' + escapeHtml(s.lop || "—") + "</span></td>" +
          "<td>" + escapeHtml(r.hocKy || "—") + "</td>" +
          '<td class="num"><strong>' + (r.tongDiem != null ? escapeHtml(r.tongDiem) + "/10" : "—") + "</strong></td>" +
          "<td>" + (r.soBaiNop || 0) + " bài · đã chấm " + (r.soBaiCham || 0) + "</td>" +
          "<td>" + escapeHtml(T.formatDate(r.createdAt)) + "</td>" +
          '<td><button class="btn btn-outline btn-sm" type="button" data-view-report="' + escapeHtml(r.id) + '">Xem trước</button></td>' +
        "</tr>"
      );
    }).join("");

    tbody.querySelectorAll("[data-view-report]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var r = reports.find(function (x) { return T.sameId(x.id, btn.getAttribute("data-view-report")); });
        if (r) previewReport(r);
      });
    });
  }

  function populateReportSelect() {
    var sel = document.getElementById("rpt-student");
    sel.innerHTML = buildStudentSummaries().map(function (s) {
      return '<option value="' + escapeHtml(s.id) + '">' + escapeHtml(s.name) + " (" + escapeHtml(s.lop || "—") + ")" + "</option>";
    }).join("");
  }

  function openReportModal(studentId) {
    populateReportSelect();
    document.getElementById("report-form").reset();
    if (studentId) document.getElementById("rpt-student").value = String(studentId);
    var s = summaryOf(document.getElementById("rpt-student").value);
    document.getElementById("rpt-avg").value = s && s.avg != null ? s.avg : "";
    openModal("report-modal");
  }

  function previewReport(report) {
    var s = summaryOf(report.studentId) || { name: "Học sinh #" + report.studentId, lop: "—" };
    var criteria = report.diemTheoTieuChi || {};
    var rows = Object.keys(criteria).map(function (key) {
      return '<div class="tv-rubric-row"><span class="tv-rubric-name">' + escapeHtml(CRITERION_LABELS[key] || key) + '</span><strong>' + escapeHtml(criteria[key]) + "/10</strong></div>";
    }).join("");

    var featured = dataset.artworks.filter(function (a) {
      return T.sameId(a.studentId, report.studentId) && a.isFeatured;
    }).slice(0, 4).map(function (a) {
      return '<div style="width:130px"><img class="tv-thumb-mini" style="width:100%;height:88px" src="' + escapeHtml(T.resolveArtworkSrc(a, dataset.palettes)) + '" alt="' + escapeHtml(a.tieuDe) + '">' +
        '<p class="muted small" style="margin:4px 0 0;text-align:center">' + escapeHtml(a.tieuDe) + "</p></div>";
    }).join("");

    document.getElementById("report-preview-body").innerHTML =
      '<div style="background:var(--paper);border:1px solid var(--soft-border);border-radius:12px;padding:20px">' +
        '<div style="text-align:center;margin-bottom:12px">' +
          '<h2 style="margin:0;font-family:var(--font-display)">ArtCanvas</h2>' +
          '<p class="muted" style="margin:4px 0 0">Báo cáo Tiến độ Học tập Mỹ thuật · ' + escapeHtml(report.hocKy || "") + "</p>" +
        "</div>" +
        '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;font-size:13.5px;margin-bottom:14px">' +
          "<div><strong>Học sinh:</strong> " + escapeHtml(s.name) + "</div>" +
          "<div><strong>Lớp:</strong> " + escapeHtml(s.lop || "—") + "</div>" +
          "<div><strong>Bài nộp:</strong> " + (report.soBaiNop || 0) + " · Đã chấm: " + (report.soBaiCham || 0) + "</div>" +
          "<div><strong>Điểm TB:</strong> <strong style='color:var(--indigo);font-size:17px'>" + (report.tongDiem != null ? escapeHtml(report.tongDiem) + "/10" : "—") + "</strong></div>" +
        "</div>" +
        (rows ? '<p class="small-caps" style="margin:0 0 4px;color:var(--stone)">Điểm theo tiêu chí</p>' + rows : "") +
        '<p class="small-caps" style="margin:14px 0 4px;color:var(--stone)">Nhận xét chung</p>' +
        '<p style="margin:0;font-size:13.5px;line-height:1.6;background:var(--surface);padding:10px 14px;border-radius:10px">' + escapeHtml(report.nhanXetChung || "—") + "</p>" +
        (featured ? '<p class="small-caps" style="margin:14px 0 6px;color:var(--stone)">Tác phẩm tiêu biểu</p><div style="display:flex;gap:10px;flex-wrap:wrap">' + featured + "</div>" : "") +
      "</div>";
    openModal("report-preview-modal");
  }

  function initRosterAndReports() {
    document.getElementById("student-search").addEventListener("input", renderRoster);
    document.getElementById("filter-class").addEventListener("change", renderRoster);
    document.getElementById("btn-new-report").addEventListener("click", function () { openReportModal(); });
    document.getElementById("rpt-student").addEventListener("change", function () {
      var s = summaryOf(this.value);
      document.getElementById("rpt-avg").value = s && s.avg != null ? s.avg : "";
    });

    document.getElementById("report-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var studentId = document.getElementById("rpt-student").value;
      var s = summaryOf(studentId) || {};
      apiPost("parentReports", {
        studentId: studentId,
        teacherId: (getCurrentUser() && getCurrentUser().id) || 2,
        hocKy: document.getElementById("rpt-term").value.trim(),
        tongDiem: Number(document.getElementById("rpt-avg").value) || (s.avg != null ? s.avg : null),
        soBaiNop: s.submitted || 0,
        soBaiCham: s.graded || 0,
        nhanXetChung: document.getElementById("rpt-comment").value.trim(),
        diemTheoTieuChi: criterionAverages(studentId),
        createdAt: new Date().toISOString()
      }).then(function (created) {
        dataset.parentReports.push(created);
        closeModal("report-modal");
        renderReports();
        showToast("Đã tạo báo cáo phụ huynh.", "success");
      }).catch(function (err) {
        showToast("Lỗi tạo báo cáo: " + err.message, "error");
      });
    });

    document.getElementById("btn-print-report").addEventListener("click", function () {
      window.print();
    });
  }

  function initTabsAndSort() {
    document.querySelectorAll("[data-analysis-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = btn.getAttribute("data-analysis-tab");
        document.querySelectorAll("[data-analysis-tab]").forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
          b.setAttribute("aria-selected", String(b === btn));
        });
        ["byStudent", "byAssignment", "portfolio", "overview", "students", "reports"].forEach(function (k) {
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

    var hash = (window.location.hash || "").replace("#", "");
    var deepLink = document.querySelector('[data-analysis-tab="' + hash + '"]');
    if (deepLink) deepLink.click();
  }

  document.addEventListener("DOMContentLoaded", function () {
    initTabsAndSort();
    initRosterAndReports();
    T.loadDataset().then(function (data) {
      dataset = data;
      populateClassFilter();
      renderKpis(buildStudentSummaries());
      renderByStudent();
      renderByAssignment();
      renderPortfolio();
      renderChart();
      renderRoster();
      renderReports();
    });
  });
})();
