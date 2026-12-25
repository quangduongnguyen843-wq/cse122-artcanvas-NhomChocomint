"use strict";

(function () {
  var reports = [], students = [], artworks = [], users = [];
  var tbody = document.getElementById("reports-tbody");
  var selectStudent = document.getElementById("rpt-student");

  function sameId(a, b) { return a != null && b != null && String(a) === String(b); }

  function load() {
    Promise.all([
      apiGet("parentReports").catch(function () { return []; }),
      apiGet("users").catch(function () { return []; }),
      apiGet("artworks").catch(function () { return []; })
    ]).then(function (res) {
      reports = res[0] || [];
      users = res[1] || [];
      artworks = res[2] || [];
      students = users.filter(function (u) { return u.role === "student"; });
      populateStudentSelect();
      render();
    });
  }

  function populateStudentSelect() {
    students.forEach(function (s) {
      var opt = document.createElement("option");
      opt.value = s.id; opt.textContent = s.hoTen + " (" + (s.lop || "") + ")";
      selectStudent.appendChild(opt);
    });
  }

  function render() {
    if (!reports.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="muted" style="text-align:center;padding:20px">Chưa có báo cáo nào.</td></tr>';
      return;
    }
    tbody.innerHTML = reports.map(function (r) {
      var student = students.find(function (s) { return sameId(s.id, r.studentId); });
      return '<tr>' +
        '<td><strong>' + (student ? student.hoTen : "—") + '</strong></td>' +
        '<td>' + (r.hocKy || "—") + '</td>' +
        '<td><strong>' + (r.tongDiem != null ? r.tongDiem : "—") + '</strong></td>' +
        '<td>' + (r.soBaiNop || 0) + '</td>' +
        '<td>' + new Date(r.createdAt).toLocaleDateString("vi-VN") + '</td>' +
        '<td><button class="btn btn-outline btn-sm" data-report-id="' + r.id + '">Xem</button></td>' +
        '</tr>';
    }).join("");

    tbody.querySelectorAll("[data-report-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var r = reports.find(function (x) { return sameId(x.id, btn.getAttribute("data-report-id")); });
        if (r) showPreview(r);
      });
    });
  }

  function showPreview(report) {
    var student = students.find(function (s) { return sameId(s.id, report.studentId); });
    var html = '<div style="border:1px solid var(--soft-border);border-radius:12px;padding:20px;background:var(--paper)">';
    html += '<div style="text-align:center;margin-bottom:16px"><h2 style="margin:0;font-family:var(--font-display)">ArtCanvas</h2>';
    html += '<p class="muted" style="margin:4px 0 0">Báo cáo Tiến độ Học tập Mỹ thuật</p></div>';
    html += '<hr style="border:none;border-top:1px solid var(--soft-border);margin:14px 0">';
    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px">';
    html += '<div><strong>Học sinh:</strong> ' + (student ? student.hoTen : "—") + '</div>';
    html += '<div><strong>Lớp:</strong> ' + (student ? student.lop || "—" : "—") + '</div>';
    html += '<div><strong>Học kỳ:</strong> ' + (report.hocKy || "—") + '</div>';
    html += '<div><strong>Điểm TB:</strong> <strong style="color:var(--indigo);font-size:18px">' + (report.tongDiem != null ? report.tongDiem : "—") + '/10</strong></div>';
    html += '</div>';

    if (report.diemTheoTieuChi) {
      html += '<h4 style="margin:12px 0 8px">Điểm theo tiêu chí</h4>';
      html += '<table class="table-editorial" style="min-width:0"><thead><tr><th>Tiêu chí</th><th>Điểm</th></tr></thead><tbody>';
      var labels = { boCuc: "Bố cục", mauSac: "Màu sắc", kyThuat: "Kỹ thuật", sangTao: "Sáng tạo", hoanThien: "Hoàn thiện" };
      Object.keys(report.diemTheoTieuChi).forEach(function (key) {
        html += '<tr><td>' + (labels[key] || key) + '</td><td><strong>' + report.diemTheoTieuChi[key] + '</strong>/10</td></tr>';
      });
      html += '</tbody></table>';
    }

    html += '<h4 style="margin:12px 0 8px">Nhận xét chung</h4>';
    html += '<p style="background:var(--surface);padding:10px 14px;border-radius:8px;font-size:13.5px;line-height:1.55;margin:0">' + (report.nhanXetChung || "—") + '</p>';

    if (report.tacPhamTieuBieu && report.tacPhamTieuBieu.length) {
      var tp = artworks.filter(function (a) { return report.tacPhamTieuBieu.some(function (id) { return sameId(id, a.id); }); });
      if (tp.length) {
        html += '<h4 style="margin:12px 0 8px">Tác phẩm tiêu biểu</h4>';
        html += '<div style="display:flex;gap:10px;flex-wrap:wrap">';
        tp.forEach(function (a) {
          var src = window.TeacherCommon ? window.TeacherCommon.resolveArtworkSrc(a, []) : "";
          html += '<div style="width:120px"><img src="' + src + '" style="width:100%;border-radius:6px;border:1px solid var(--soft-border)"><p style="font-size:11px;margin:4px 0 0;text-align:center">' + (a.tieuDe || "") + '</p></div>';
        });
        html += '</div>';
      }
    }

    html += '</div>';
    document.getElementById("report-preview-body").innerHTML = html;
    openModal("report-preview-modal");
  }

  document.getElementById("btn-create-report").addEventListener("click", function () {
    openModal("report-modal");
  });

  document.getElementById("report-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var studentId = document.getElementById("rpt-student").value;
    var term = document.getElementById("rpt-term").value.trim();
    var avg = Number(document.getElementById("rpt-avg").value);
    var comment = document.getElementById("rpt-comment").value.trim();
    if (!studentId || !term || !comment) return;

    var studentArtworks = artworks.filter(function (a) { return sameId(a.studentId, studentId); });
    apiPost("parentReports", {
      studentId: studentId, teacherId: 2, hocKy: term, tongDiem: avg,
      soBaiNop: studentArtworks.length, soBaiCham: studentArtworks.filter(function (a) { return a.status === "graded"; }).length,
      nhanXetChung: comment, diemTheoTieuChi: { boCuc: 8, mauSac: 8, kyThuat: 7.5, sangTao: 8, hoanThien: 8.5 },
      tacPhamTieuBieu: studentArtworks.filter(function (a) { return a.diem >= 8; }).map(function (a) { return String(a.id); }),
      createdAt: new Date().toISOString()
    }).then(function () {
      showToast("Đã tạo báo cáo cho " + (students.find(function (s) { return sameId(s.id, studentId); }) || {}).hoTen, "success");
      closeModal("report-modal");
      document.getElementById("report-form").reset();
      load();
    }).catch(function (e) { showToast(e.message, "error"); });
  });

  document.getElementById("btn-export-pdf").addEventListener("click", function () {
    showToast("Đang xuất PDF… (tính năng demo — dùng Ctrl+P để in trang)", "info");
  });

  load();
})();
