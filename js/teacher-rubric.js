"use strict";

(function () {
  var rubrics = [], artworks = [], users = [], assignments = [];
  var selectRubric = document.getElementById("select-rubric");
  var selectArtwork = document.getElementById("select-artwork");
  var formArea = document.getElementById("rubric-form-area");
  var previewArea = document.getElementById("rubric-artwork-preview");
  var totalArea = document.getElementById("rubric-total");
  var btnSave = document.getElementById("btn-save-rubric");
  var currentRubric = null, currentArtwork = null;
  var scores = {};

  function sameId(a, b) { return a != null && b != null && String(a) === String(b); }

  function load() {
    Promise.all([
      apiGet("rubrics").catch(function () { return []; }),
      apiGet("artworks").catch(function () { return []; }),
      apiGet("users").catch(function () { return []; }),
      apiGet("assignments").catch(function () { return []; })
    ]).then(function (res) {
      rubrics = res[0] || [];
      artworks = (res[1] || []).filter(function (a) { return a.status === "submitted" || a.status === "revised"; });
      users = res[2] || [];
      assignments = res[3] || [];
      populateSelects();
    });
  }

  function populateSelects() {
    rubrics.forEach(function (r) {
      var opt = document.createElement("option");
      opt.value = r.id; opt.textContent = r.ten;
      selectRubric.appendChild(opt);
    });
    artworks.forEach(function (a) {
      var student = users.find(function (u) { return sameId(u.id, a.studentId); });
      var assignment = assignments.find(function (as) { return sameId(as.id, a.assignmentId); });
      var opt = document.createElement("option");
      opt.value = a.id;
      opt.textContent = (student ? student.hoTen : "HS#" + a.studentId) + " — " + (a.tieuDe || "") + (assignment ? " (" + assignment.tieuDe + ")" : "");
      selectArtwork.appendChild(opt);
    });
  }

  function renderRubricForm() {
    if (!currentRubric) { formArea.innerHTML = '<p class="muted">Chọn rubric để hiển thị bảng tiêu chí.</p>'; return; }
    var html = '<table class="table-editorial" style="min-width:0"><thead><tr><th>Tiêu chí</th><th>Mô tả</th><th>Trọng số</th><th>Điểm (0-10)</th></tr></thead><tbody>';
    currentRubric.tieuChi.forEach(function (tc, i) {
      html += '<tr><td><strong>' + tc.ten + '</strong></td><td style="font-size:12.5px;color:var(--stone)">' + (tc.moTa || "") + '</td><td>' + tc.trongSo + '%</td>' +
        '<td><input type="number" class="form-control rubric-score" data-index="' + i + '" min="0" max="10" step="0.5" value="' + (scores[i] != null ? scores[i] : "") + '" style="width:80px"></td></tr>';
    });
    html += '</tbody></table>';
    formArea.innerHTML = html;

    formArea.querySelectorAll(".rubric-score").forEach(function (input) {
      input.addEventListener("input", function () {
        scores[Number(input.getAttribute("data-index"))] = Number(input.value);
        updateTotal();
      });
    });
    updateTotal();
  }

  function updateTotal() {
    if (!currentRubric) { totalArea.textContent = ""; btnSave.disabled = true; return; }
    var total = 0, allFilled = true;
    currentRubric.tieuChi.forEach(function (tc, i) {
      var s = scores[i];
      if (s == null || isNaN(s)) { allFilled = false; return; }
      total += (s / 10) * tc.trongSo;
    });
    totalArea.textContent = allFilled ? "Tổng: " + Math.round(total * 10) / 10 + " / 10" : "Chấm đủ các tiêu chí để xem tổng điểm.";
    btnSave.disabled = !allFilled || !currentArtwork;
  }

  function renderPreview() {
    if (!currentArtwork) { previewArea.innerHTML = '<p class="muted">Chọn bài nộp để xem trước.</p>'; return; }
    var student = users.find(function (u) { return sameId(u.id, currentArtwork.studentId); });
    var src = window.TeacherCommon ? window.TeacherCommon.resolveArtworkSrc(currentArtwork, []) : "";
    previewArea.innerHTML = '<img src="' + src + '" alt="' + (currentArtwork.tieuDe || "") + '" style="max-width:100%;max-height:360px;border-radius:8px;border:1px solid var(--soft-border)">' +
      '<p style="margin-top:10px"><strong>' + (currentArtwork.tieuDe || "—") + '</strong></p>' +
      '<p class="muted">' + (student ? student.hoTen : "—") + ' · ' + new Date(currentArtwork.createdAt).toLocaleDateString("vi-VN") + '</p>';
  }

  selectRubric.addEventListener("change", function () {
    currentRubric = rubrics.find(function (r) { return sameId(r.id, selectRubric.value); }) || null;
    scores = {};
    renderRubricForm();
  });

  selectArtwork.addEventListener("change", function () {
    currentArtwork = artworks.find(function (a) { return sameId(a.id, selectArtwork.value); }) || null;
    renderPreview();
    updateTotal();
  });

  btnSave.addEventListener("click", function () {
    if (!currentRubric || !currentArtwork) return;
    var tieuChi = {};
    var total = 0;
    currentRubric.tieuChi.forEach(function (tc, i) {
      var key = tc.ten.toLowerCase().replace(/\s+/g, "");
      tieuChi[key] = scores[i];
      total += (scores[i] / 10) * tc.trongSo;
    });
    var reviewData = {
      artworkId: Number(currentArtwork.id),
      teacherId: 2,
      nhanXet: "Chấm theo rubric: " + currentRubric.ten,
      tieuChi: tieuChi,
      diemTong: Math.round(total * 10) / 10,
      createdAt: new Date().toISOString()
    };
    apiPost("reviews", reviewData).then(function () {
      showToast("Đã lưu chấm điểm: " + Math.round(total * 10) / 10 + "/10", "success");
      scores = {};
      renderRubricForm();
    }).catch(function (e) { showToast(e.message, "error"); });
  });

  load();
})();
