"use strict";

(function () {
  var students = [], artworks = [], reviews = [];
  var tbody = document.getElementById("students-tbody");
  var filterLop = document.getElementById("filter-lop");
  var searchInput = document.getElementById("search-student");

  function sameId(a, b) { return a != null && b != null && String(a) === String(b); }

  function load() {
    Promise.all([
      apiGet("users").catch(function () { return []; }),
      apiGet("artworks").catch(function () { return []; }),
      apiGet("reviews").catch(function () { return []; })
    ]).then(function (res) {
      students = (res[0] || []).filter(function (u) { return u.role === "student"; });
      artworks = res[1] || [];
      reviews = res[2] || [];
      populateLopFilter();
      render();
    });
  }

  function populateLopFilter() {
    var lops = {};
    students.forEach(function (s) { if (s.lop) lops[s.lop] = true; });
    Object.keys(lops).sort().forEach(function (lop) {
      var opt = document.createElement("option");
      opt.value = lop; opt.textContent = lop;
      filterLop.appendChild(opt);
    });
  }

  function getStudentStats(student) {
    var studentArtworks = artworks.filter(function (a) { return sameId(a.studentId, student.id); });
    var studentReviews = reviews.filter(function (r) {
      return studentArtworks.some(function (a) { return sameId(a.id, r.artworkId); });
    });
    var avg = null;
    if (studentReviews.length) {
      var sum = 0, count = 0;
      studentReviews.forEach(function (r) {
        if (r.diemTong != null) { sum += Number(r.diemTong); count++; }
        else if (r.tieuChi) {
          var vals = [r.tieuChi.boCuc, r.tieuChi.mauSac, r.tieuChi.phoiCanh].filter(function (v) { return v != null; });
          if (vals.length) { sum += vals.reduce(function (a, b) { return a + b; }, 0) / vals.length; count++; }
        }
      });
      if (count) avg = Math.round((sum / count) * 10) / 10;
    }
    var lastArtwork = studentArtworks.sort(function (a, b) { return new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0); })[0];
    return { count: studentArtworks.length, avg: avg, lastArtwork: lastArtwork };
  }

  function render() {
    var lop = filterLop.value;
    var q = (searchInput.value || "").toLowerCase();
    var filtered = students.filter(function (s) {
      if (lop && s.lop !== lop) return false;
      if (q && !(s.hoTen || "").toLowerCase().includes(q)) return false;
      return true;
    });

    tbody.innerHTML = filtered.map(function (s) {
      var stats = getStudentStats(s);
      var lastDate = stats.lastArtwork ? new Date(stats.lastArtwork.updatedAt || stats.lastArtwork.createdAt).toLocaleDateString("vi-VN") : "—";
      return '<tr>' +
        '<td><strong>' + (s.hoTen || "—") + '</strong><br><small class="muted">' + (s.email || "") + '</small></td>' +
        '<td>' + (s.lop || "—") + '</td>' +
        '<td>' + stats.count + '</td>' +
        '<td>' + (stats.avg != null ? '<strong>' + stats.avg + '</strong>' : '<span class="muted">—</span>') + '</td>' +
        '<td>' + lastDate + '</td>' +
        '<td><button class="btn btn-outline btn-sm" data-student-id="' + s.id + '">Xem hồ sơ</button></td>' +
        '</tr>';
    }).join("");

    tbody.querySelectorAll("[data-student-id]").forEach(function (btn) {
      btn.addEventListener("click", function () { showDetail(btn.getAttribute("data-student-id")); });
    });
  }

  function showDetail(studentId) {
    var s = students.find(function (x) { return sameId(x.id, studentId); });
    if (!s) return;
    var stats = getStudentStats(s);
    var studentArtworks = artworks.filter(function (a) { return sameId(a.studentId, s.id); });

    var html = '<div style="display:flex;gap:16px;align-items:center;margin-bottom:16px">' +
      '<div style="width:48px;height:48px;border-radius:50%;background:var(--indigo);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:18px">' + (s.hoTen || "?").charAt(0).toUpperCase() + '</div>' +
      '<div><h3 style="margin:0">' + (s.hoTen || "—") + '</h3><p class="muted" style="margin:2px 0 0">' + (s.email || "") + ' · ' + (s.lop || "—") + '</p></div></div>';

    html += '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px">' +
      '<div class="sv-kpi" style="padding:10px"><p class="sv-kpi-label" style="font-size:11px">Số bài nộp</p><p class="sv-kpi-value" style="font-size:20px">' + stats.count + '</p></div>' +
      '<div class="sv-kpi" style="padding:10px"><p class="sv-kpi-label" style="font-size:11px">Điểm TB</p><p class="sv-kpi-value" style="font-size:20px">' + (stats.avg != null ? stats.avg : "—") + '</p></div>' +
      '<div class="sv-kpi" style="padding:10px"><p class="sv-kpi-label" style="font-size:11px">Bài gần nhất</p><p class="sv-kpi-value" style="font-size:14px">' + (stats.lastArtwork ? stats.lastArtwork.tieuDe : "—") + '</p></div></div>';

    html += '<h4 style="margin:12px 0 8px">Lịch sử bài nộp</h4>';
    if (studentArtworks.length) {
      html += '<table class="table-editorial" style="min-width:0"><thead><tr><th>Tác phẩm</th><th>Đề vẽ</th><th>Trạng thái</th><th>Ngày</th></tr></thead><tbody>';
      studentArtworks.sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); }).forEach(function (a) {
        html += '<tr><td>' + (a.tieuDe || "—") + '</td><td>' + (a.assignmentId ? "Bài #" + a.assignmentId : "Tự do") + '</td><td>' + (window.TeacherCommon ? window.TeacherCommon.getStatusBadge(a.status) : a.status) + '</td><td>' + new Date(a.createdAt).toLocaleDateString("vi-VN") + '</td></tr>';
      });
      html += '</tbody></table>';
    } else {
      html += '<p class="muted">Chưa có bài nộp.</p>';
    }

    document.getElementById("student-detail-title").textContent = "Hồ sơ: " + (s.hoTen || "");
    document.getElementById("student-detail-body").innerHTML = html;
    openModal("student-detail-modal");
  }

  filterLop.addEventListener("change", render);
  searchInput.addEventListener("input", render);
  load();
})();
