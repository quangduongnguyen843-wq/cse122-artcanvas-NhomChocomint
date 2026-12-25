/* ============================================================
   ArtCanvas — js/student-submission.js
   Nộp bài: countdown, form validation, version history, revise.
   ============================================================ */
"use strict";

(function () {
  var user = getCurrentUser();
  var studentId = user && user.role === "student" && user.id != null ? user.id : 4;
  var sameId = function (a, b) { return a != null && b != null && String(a) === String(b); };
  var SAMPLE_IMAGES = {
    "Bình gốm bên cửa sổ": "assets/visitor/ceramic.png",
    "Bình gốm bên cửa sổ (bản sửa theo nhận xét)": "assets/visitor/ceramic.png",
    "Ao súng buổi sớm": "assets/visitor/pond.png"
  };

  var allAssignments = [];
  var allArtworks = [];
  var allReviews = [];
  var countdownTimer = null;
  var lastAiResult = null;

  document.addEventListener("DOMContentLoaded", function () {
    loadData();
    initForm();
    initAiGrading();
    initLucyChat();
  });

  function loadData() {
    Promise.all([
      apiGet("assignments", { status: "active" }).catch(function () { return []; }),
      apiGet("artworks").catch(function () { return []; }),
      apiGet("reviews").catch(function () { return []; })
    ]).then(function (results) {
      allAssignments = results[0] || [];
      allArtworks = (results[1] || []).filter(function (a) { return sameId(a.studentId, studentId); });
      allReviews = results[2] || [];
      renderAssignments();
      populateFormSelects();
      populateAiSelect();
      renderVersionTable();
      startCountdown();
    });
  }

  /* ---------- Assignment cards with countdown ---------- */
  function renderAssignments() {
    var container = document.getElementById("submission-assignments");
    container.innerHTML = "";

    if (allAssignments.length === 0) {
      container.innerHTML = '<div class="state-empty" style="grid-column:1/-1"><span class="state-icon" aria-hidden="true">◌</span><p class="state-title">Chưa có đề vẽ</p><p class="state-note">Giáo viên chưa ra bài tập nào.</p></div>';
      return;
    }

    allAssignments.forEach(function (assignment) {
      var deadline = new Date(assignment.hanNop);
      var now = new Date();
      var diff = deadline - now;
      var isExpired = diff <= 0;
      var isUrgent = !isExpired && diff < 3 * 24 * 60 * 60 * 1000;

      var card = document.createElement("div");
      card.className = "sv-assignment-card" + (isUrgent ? " sv-urgent" : "");
      card.setAttribute("data-deadline", assignment.hanNop);
      card.setAttribute("data-id", assignment.id);

      var countdownClass = "sv-countdown";
      if (isExpired) countdownClass += " sv-expired";
      else if (isUrgent) countdownClass += " sv-urgent";

      var submittedCount = allArtworks.filter(function (a) {
        return sameId(a.assignmentId, assignment.id) &&
          (a.status === "submitted" || a.status === "graded" || a.status === "revised");
      }).length;

      card.innerHTML =
        "<div>" +
          '<div class="sv-assignment-head">' +
            '<p class="sv-assignment-title">' + escapeHtml(assignment.tieuDe) + "</p>" +
            '<span class="' + countdownClass + '" data-countdown>' + (isExpired ? "Đã quá hạn" : formatCountdown(diff)) + "</span>" +
          "</div>" +
          '<p class="sv-assignment-req">' + escapeHtml(assignment.yeuCau) + "</p>" +
        "</div>" +
        '<div class="sv-lesson-meta">' +
          '<span class="badge badge-vermilion">Thang điểm: ' + assignment.thangDiem + "</span>" +
          '<span class="badge badge-stone">Hạn: ' + escapeHtml(formatDate(assignment.hanNop)) + "</span>" +
          '<span class="badge badge-indigo">Đã nộp: ' + submittedCount + "</span>" +
        "</div>";

      container.appendChild(card);
    });
  }

  function startCountdown() {
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = setInterval(function () {
      var cards = document.querySelectorAll(".sv-assignment-card[data-deadline]");
      var now = new Date();
      cards.forEach(function (card) {
        var deadline = new Date(card.getAttribute("data-deadline"));
        var diff = deadline - now;
        var el = card.querySelector("[data-countdown]");
        if (!el) return;
        if (diff <= 0) {
          el.textContent = "Đã quá hạn";
          el.className = "sv-countdown sv-expired";
          card.classList.remove("sv-urgent");
        } else if (diff < 3 * 24 * 60 * 60 * 1000) {
          el.textContent = formatCountdown(diff);
          el.className = "sv-countdown sv-urgent";
          card.classList.add("sv-urgent");
        } else {
          el.textContent = formatCountdown(diff);
          el.className = "sv-countdown";
        }
      });
    }, 30000);
  }

  /* ---------- Form ---------- */
  function populateFormSelects() {
    var assignSelect = document.getElementById("submit-assignment");
    var artworkSelect = document.getElementById("submit-artwork");

    assignSelect.innerHTML = '<option value="">— Chọn đề vẽ —</option>';
    allAssignments.forEach(function (a) {
      var deadline = new Date(a.hanNop);
      var isExpired = deadline <= new Date();
      var opt = document.createElement("option");
      opt.value = String(a.id);
      opt.textContent = a.tieuDe + (isExpired ? " (QUÁ HẠN)" : "");
      if (isExpired) opt.disabled = true;
      assignSelect.appendChild(opt);
    });

    artworkSelect.innerHTML = '<option value="">— Chọn tác phẩm từ Xưởng —</option>';
    var selectable = allArtworks.filter(function (a) {
      return a.status === "draft" || a.status === "revised" || a.status === "graded";
    });
    selectable.forEach(function (a) {
      var opt = document.createElement("option");
      opt.value = String(a.id);
      opt.textContent = a.tieuDe + " (v" + a.version + " — " + getStatusLabel(a.status) + ")";
      artworkSelect.appendChild(opt);
    });

    assignSelect.onchange = checkReviseButton;
    artworkSelect.onchange = function () {
      updatePreview();
      checkReviseButton();
    };
  }

  function updatePreview() {
    var preview = document.getElementById("submit-preview");
    var artworkId = document.getElementById("submit-artwork").value;
    if (!artworkId) {
      preview.innerHTML = "<span>Chọn tác phẩm để xem trước</span>";
      return;
    }
    var artwork = allArtworks.find(function (a) { return sameId(a.id, artworkId); });
    if (!artwork) {
      preview.innerHTML = "<span>Không tìm thấy tác phẩm</span>";
      return;
    }
    var src = artwork.canvasData || artwork.thumbnail || SAMPLE_IMAGES[artwork.tieuDe];
    if (src) {
      preview.innerHTML = '<img src="' + escapeHtml(src) + '" alt="' + escapeHtml(artwork.tieuDe) + '">';
    } else {
      preview.innerHTML = "<span>Tác phẩm chưa có ảnh xem trước</span>";
    }
  }

  function checkReviseButton() {
    var artworkSelect = document.getElementById("submit-artwork");
    var reviseBtn = document.getElementById("submit-revise-btn");
    var submitBtn = document.getElementById("submit-btn");

    var artworkId = artworkSelect.value;
    if (!artworkId) {
      reviseBtn.hidden = true;
      submitBtn.disabled = false;
      return;
    }
    var artwork = allArtworks.find(function (a) { return sameId(a.id, artworkId); });
    var isGraded = artwork && artwork.status === "graded";
    reviseBtn.hidden = !isGraded;
    submitBtn.disabled = Boolean(isGraded);
  }

  function initForm() {
    var form = document.getElementById("submit-form");
    var note = document.getElementById("submit-idea-note");
    var counter = document.getElementById("idea-note-count");

    if (note && counter) {
      note.addEventListener("input", function () {
        counter.textContent = String(note.value.trim().length);
      });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      handleSubmit(false);
    });

    document.getElementById("submit-revise-btn").addEventListener("click", function () {
      handleSubmit(true);
    });
  }

  function handleSubmit(isRevise) {
    var assignSelect = document.getElementById("submit-assignment");
    var artworkSelect = document.getElementById("submit-artwork");
    var ideaNote = document.getElementById("submit-idea-note");
    var errorEl = document.getElementById("idea-note-error");

    errorEl.hidden = true;
    errorEl.textContent = "";

    var assignmentId = assignSelect.value;
    var artworkId = artworkSelect.value;
    var note = ideaNote.value.trim();

    if (!assignmentId) {
      showToast("Vui lòng chọn đề vẽ.", "warning");
      return;
    }
    if (!artworkId) {
      showToast("Vui lòng chọn tác phẩm.", "warning");
      return;
    }
    if (note.length < 15) {
      errorEl.textContent = "Mô tả ý tưởng cần ít nhất 15 ký tự (hiện tại: " + note.length + ").";
      errorEl.hidden = false;
      ideaNote.parentElement.classList.add("has-error");
      ideaNote.focus();
      return;
    }
    ideaNote.parentElement.classList.remove("has-error");

    var assignment = allAssignments.find(function (a) { return sameId(a.id, assignmentId); });
    if (assignment && new Date(assignment.hanNop) <= new Date()) {
      showToast("Đề vẽ đã quá hạn nộp. Không thể nộp bài.", "error");
      return;
    }

    var artwork = allArtworks.find(function (a) { return sameId(a.id, artworkId); });
    if (!artwork) {
      showToast("Không tìm thấy tác phẩm.", "error");
      return;
    }

    var assignIdValue = Number.isFinite(Number(assignmentId)) ? Number(assignmentId) : assignmentId;

    if (isRevise) {
      var newPayload = {
        studentId: Number.isFinite(Number(studentId)) ? Number(studentId) : studentId,
        assignmentId: assignIdValue,
        tieuDe: artwork.tieuDe + " (bản sửa v" + ((artwork.version || 1) + 1) + ")",
        version: (artwork.version || 1) + 1,
        parentArtworkId: artwork.id,
        status: "revised",
        ideaNote: note,
        canvasData: artwork.canvasData,
        thumbnail: artwork.thumbnail,
        paletteId: artwork.paletteId,
        brushPresetId: artwork.brushPresetId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      apiPost("artworks", newPayload).then(function (result) {
        showToast("Đã tạo bản sửa v" + newPayload.version + "!", "success");
        allArtworks.push(result);
        renderVersionTable();
        populateFormSelects();
        renderAssignments();
      }).catch(function (err) {
        showToast("Lỗi: " + err.message, "error");
      });
    } else {
      apiPatch("artworks/" + encodeURIComponent(artworkId), {
        status: "submitted",
        assignmentId: assignIdValue,
        ideaNote: note,
        updatedAt: new Date().toISOString()
      }).then(function () {
        showToast("Đã nộp bài thành công!", "success");
        artwork.status = "submitted";
        artwork.assignmentId = assignIdValue;
        artwork.ideaNote = note;
        artwork.updatedAt = new Date().toISOString();
        renderVersionTable();
        populateFormSelects();
        renderAssignments();
      }).catch(function (err) {
        showToast("Lỗi nộp bài: " + err.message, "error");
      });
    }
  }

  /* ---------- Version table ---------- */
  function renderVersionTable() {
    var tbody = document.getElementById("version-tbody");
    tbody.innerHTML = "";

    var myArtworks = allArtworks.slice().sort(function (a, b) {
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });

    if (myArtworks.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--stone)">Chưa có tác phẩm nào.</td></tr>';
      return;
    }

    myArtworks.forEach(function (artwork) {
      var review = allReviews.find(function (r) { return sameId(r.artworkId, artwork.id); });
      var tr = document.createElement("tr");

      var reviewFull = review && review.nhanXet ? review.nhanXet : "";
      var reviewText = reviewFull ? '<span title="' + escapeHtml(reviewFull) + '">' + escapeHtml(truncate(reviewFull, 72)) + "</span>" : '<span class="muted">—</span>';
      var scoreText = artwork.diem != null ? artwork.diem + "/10" : "—";
      var statusBadge = getStatusBadge(artwork.status);

      var actionsHtml = '<div class="sv-table-actions">';
      actionsHtml += '<button class="btn btn-outline btn-sm sv-btn-nowrap" type="button" data-ai-grade="' + escapeHtml(artwork.id) + '">Chấm AI</button>';
      if (artwork.status === "draft" || artwork.status === "revised") {
        actionsHtml += '<a class="btn btn-ghost btn-sm sv-btn-nowrap" href="student-canvas.html?artworkId=' + encodeURIComponent(artwork.id) + '">Vẽ tiếp</a>';
      } else if (artwork.status === "graded") {
        actionsHtml += '<button class="btn btn-indigo btn-sm sv-btn-nowrap" type="button" data-revise="' + escapeHtml(artwork.id) + '">Sửa lại</button>';
      }
      actionsHtml += '</div>';

      tr.innerHTML =
        '<td data-label="Phiên bản"><strong>v' + escapeHtml(artwork.version || 1) + "</strong></td>" +
        '<td data-label="Tác phẩm">' + escapeHtml(artwork.tieuDe) + "</td>" +
        '<td data-label="Trạng thái">' + statusBadge + "</td>" +
        '<td data-label="Ngày nộp">' + escapeHtml(formatDate(artwork.updatedAt)) + "</td>" +
        '<td data-label="Điểm" class="num"><strong>' + escapeHtml(scoreText) + "</strong></td>" +
        '<td data-label="Nhận xét">' + reviewText + "</td>" +
        '<td data-label="Hành động">' + actionsHtml + "</td>";

      tbody.appendChild(tr);
    });

    tbody.querySelectorAll("[data-revise]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        reviseFromTable(btn.getAttribute("data-revise"));
      });
    });
    tbody.querySelectorAll("[data-ai-grade]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-ai-grade");
        var sel = document.getElementById("ai-artwork-select");
        if (sel) sel.value = String(id);
        var sec = document.getElementById("ai-grading-section");
        if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
        runAiGrading(id);
      });
    });
  }

  /* ---------- Chấm điểm cùng Cô giáo AI ---------- */
  function initAiGrading() {
    var gradeBtn = document.getElementById("btn-ai-grade");
    var saveBtn = document.getElementById("btn-ai-save");
    var sel = document.getElementById("ai-artwork-select");
    if (!gradeBtn || !sel) return;

    gradeBtn.addEventListener("click", function () {
      if (!sel.value) {
        showToast("Hãy chọn một tác phẩm để Cô Lucy chấm nhé.", "warning");
        return;
      }
      runAiGrading(sel.value);
    });

    if (saveBtn) {
      saveBtn.addEventListener("click", saveAiGradeToTable);
    }
  }

  function populateAiSelect() {
    var sel = document.getElementById("ai-artwork-select");
    if (!sel) return;
    var prev = sel.value;
    sel.innerHTML = '<option value="">— Chọn tác phẩm —</option>';
    var sorted = allArtworks.slice().sort(function (a, b) {
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });
    sorted.forEach(function (a) {
      var opt = document.createElement("option");
      opt.value = String(a.id);
      opt.textContent = a.tieuDe + " (v" + (a.version || 1) + " — " + getStatusLabel(a.status) + ")";
      sel.appendChild(opt);
    });
    if (prev && sorted.some(function (a) { return sameId(a.id, prev); })) {
      sel.value = prev;
    } else if (sorted.length > 0) {
      sel.value = String(sorted[0].id);
    }
  }

  function runAiGrading(artworkId) {
    var artwork = allArtworks.find(function (a) { return sameId(a.id, artworkId); });
    if (!artwork) return;

    var statusEl = document.getElementById("ai-status-msg");
    var resultPanel = document.getElementById("ai-result-panel");
    var saveBtn = document.getElementById("btn-ai-save");
    var gradeBtn = document.getElementById("btn-ai-grade");

    if (statusEl) statusEl.hidden = false;
    if (resultPanel) resultPanel.hidden = true;
    if (saveBtn) saveBtn.hidden = true;
    if (gradeBtn) gradeBtn.disabled = true;

    var src = artwork.canvasData || artwork.thumbnail || SAMPLE_IMAGES[artwork.tieuDe] || "";

    analyzeArtworkImage(src, artwork).then(function (evaluation) {
      window.setTimeout(function () {
        lastAiResult = evaluation;
        renderAiResult(artwork, src, evaluation);
        if (statusEl) statusEl.hidden = true;
        if (resultPanel) resultPanel.hidden = false;
        if (saveBtn) saveBtn.hidden = false;
        if (gradeBtn) gradeBtn.disabled = false;
        showToast("Cô Lucy đã chấm xong bài \"" + artwork.tieuDe + "\" (" + evaluation.total + "/10).", "success");
      }, 650);
    });
  }

  function analyzeArtworkImage(src, artwork) {
    if (!src) {
      return Promise.resolve(buildEvaluationFromMetrics(null, artwork));
    }
    return new Promise(function (resolve) {
      var img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = function () {
        try {
          var w = 160;
          var h = 106;
          var off = document.createElement("canvas");
          off.width = w;
          off.height = h;
          var octx = off.getContext("2d");
          octx.fillStyle = "#FFFFFF";
          octx.fillRect(0, 0, w, h);
          octx.drawImage(img, 0, 0, w, h);
          var pixels = octx.getImageData(0, 0, w, h).data;
          var metrics = computeImageMetrics(pixels, w, h);
          resolve(buildEvaluationFromMetrics(metrics, artwork));
        } catch (err) {
          resolve(buildEvaluationFromMetrics(null, artwork));
        }
      };
      img.onerror = function () {
        resolve(buildEvaluationFromMetrics(null, artwork));
      };
      img.src = src;
    });
  }

  function computeImageMetrics(data, w, h) {
    var totalPx = w * h;
    var paintedPx = 0;
    var minLuma = 255, maxLuma = 0;
    var warmCount = 0, coolCount = 0;
    var leftMass = 0, rightMass = 0, topMass = 0, bottomMass = 0;
    var focalMass = 0;
    var edgeCount = 0;
    var bins = {};

    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var idx = (y * w + x) * 4;
        var r = data[idx], g = data[idx + 1], b = data[idx + 2];
        var luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (luma < minLuma) minLuma = luma;
        if (luma > maxLuma) maxLuma = luma;

        var isBg = r > 244 && g > 244 && b > 244;
        if (!isBg) {
          paintedPx++;
          if (r > b + 16) warmCount++;
          else if (b > r + 16) coolCount++;

          if (x < w / 2) leftMass++; else rightMass++;
          if (y < h / 2) topMass++; else bottomMass++;

          // Gần 4 giao điểm quy tắc 1/3
          var nx = x / w, ny = y / h;
          if ((Math.abs(nx - 0.33) < 0.14 || Math.abs(nx - 0.67) < 0.14) &&
              (Math.abs(ny - 0.33) < 0.14 || Math.abs(ny - 0.67) < 0.14)) {
            focalMass++;
          }

          var qr = Math.round(r / 32) * 32;
          var qg = Math.round(g / 32) * 32;
          var qb = Math.round(b / 32) * 32;
          var key = Math.min(255, qr) + "," + Math.min(255, qg) + "," + Math.min(255, qb);
          bins[key] = (bins[key] || 0) + 1;
        }

        if (x > 0 && y > 0) {
          var lIdx = (y * w + (x - 1)) * 4;
          var tIdx = ((y - 1) * w + x) * 4;
          var diff = Math.abs(r - data[lIdx]) + Math.abs(g - data[lIdx + 1]) + Math.abs(b - data[lIdx + 2]) +
                     Math.abs(r - data[tIdx]) + Math.abs(g - data[tIdx + 1]) + Math.abs(b - data[tIdx + 2]);
          if (diff > 75) edgeCount++;
        }
      }
    }

    var sortedBins = Object.keys(bins).sort(function (a, b) { return bins[b] - bins[a]; });
    var topColors = sortedBins.slice(0, 5).map(function (k) {
      var p = k.split(",").map(Number);
      return "#" + p.map(function (v) { return v.toString(16).padStart(2, "0"); }).join("").toUpperCase();
    });

    return {
      fillRatio: paintedPx / totalPx,
      contrast: (maxLuma - minLuma) / 255,
      colorBuckets: sortedBins.length,
      warmRatio: paintedPx ? warmCount / paintedPx : 0,
      coolRatio: paintedPx ? coolCount / paintedPx : 0,
      lrBalance: paintedPx ? 1 - Math.abs(leftMass - rightMass) / paintedPx : 0.5,
      tbBalance: paintedPx ? 1 - Math.abs(topMass - bottomMass) / paintedPx : 0.5,
      focalRatio: paintedPx ? focalMass / paintedPx : 0,
      edgeDensity: edgeCount / totalPx,
      palette: topColors
    };
  }

  function clampScore(n) {
    return Math.round(Math.max(4.5, Math.min(9.8, n)) * 10) / 10;
  }

  function buildEvaluationFromMetrics(m, artwork) {
    var colorScore, detailScore, compScore, aestheticScore;
    var palette;
    var strengths = [];
    var tips = [];

    if (!m || m.fillRatio < 0.008) {
      // Bản vẽ chưa có nét hoặc là dữ liệu mẫu chưa có file ảnh
      var seed = String(artwork.id || artwork.tieuDe || "1").split("").reduce(function (s, ch) { return s + ch.charCodeAt(0); }, 0);
      if (m && m.fillRatio < 0.008) {
        colorScore = 5.0;
        detailScore = 4.5;
        compScore = 5.0;
        aestheticScore = 4.8;
        palette = ["#FFFFFF", "#E5E7EB"];
        tips.push("Khung vẽ hiện còn rất ít nét, em hãy thêm hình khối chính và phác mảng màu nền nhé.");
        tips.push("Thử dùng bộ màu kinh điển hoặc công cụ Học pha màu để chọn 3 màu hài hòa cho bức tranh.");
      } else {
        colorScore = clampScore(7.6 + ((seed % 14) / 10));
        detailScore = clampScore(7.2 + (((seed * 3) % 16) / 10));
        compScore = clampScore(7.4 + (((seed * 5) % 15) / 10));
        aestheticScore = clampScore((colorScore + detailScore + compScore) / 3 + 0.1);
        palette = ["#1E3A5F", "#C2410C", "#F2C14E", "#6B8F71", "#F5EFE0"];
        strengths.push("Đề tài \"" + artwork.tieuDe + "\" có ý tưởng rõ ràng.");
        tips.push("Hãy mở bài trong Xưởng vẽ và lưu lại bản có hình ảnh nét vẽ đầy đủ để cô phân tích chi tiết từng mảng màu nhé.");
      }
    } else {
      palette = m.palette.length ? m.palette : ["#1C1917", "#E5E7EB"];

      // 1. Phối màu (dựa trên độ đa dạng màu + tương phản sáng tối + cân bằng nóng/lạnh)
      colorScore = 5.5 + Math.min(2.2, m.colorBuckets * 0.14) + Math.min(1.3, m.contrast * 1.4);
      if (m.warmRatio > 0.1 && m.coolRatio > 0.1) colorScore += 0.6;
      colorScore = clampScore(colorScore);

      // 2. Họa tiết & đường nét (mật độ cạnh + diện tích vẽ)
      detailScore = 5.4 + Math.min(2.4, m.edgeDensity * 18) + Math.min(1.4, m.fillRatio * 2.2);
      detailScore = clampScore(detailScore);

      // 3. Bố cục & cân đối (trọng tâm 1/3 + cân đối trái/phải)
      compScore = 5.6 + m.lrBalance * 1.8 + m.tbBalance * 1.0 + Math.min(1.2, m.focalRatio * 3.5);
      compScore = clampScore(compScore);

      // 4. Thẩm mỹ tổng thể
      aestheticScore = clampScore(colorScore * 0.35 + detailScore * 0.3 + compScore * 0.35 + (m.fillRatio > 0.25 ? 0.3 : -0.2));

      if (colorScore >= 8) strengths.push("Phối màu có chiều sâu và độ tương phản sáng tối khá tốt.");
      else tips.push("Thử thêm một màu nhấn ấm hoặc lạnh để bức tranh nổi bật hơn.");

      if (detailScore >= 8) strengths.push("Họa tiết và đường nét phong phú, có sự đầu tư tỉ mỉ.");
      else if (m.fillRatio < 0.18) tips.push("Diện tích vẽ còn khá thoáng, em có thể bổ sung nền hoặc chi tiết tiền cảnh.");
      else tips.push("Thêm vài nét nhấn mảnh (bút mực kim hoặc chì 2B) để tăng sắc nét cho họa tiết.");

      if (compScore >= 8) strengths.push("Bố cục cân đối, trọng tâm thị giác hợp lý.");
      else tips.push("Hãy bật lưới 1/3 trong Xưởng vẽ để căn chủ thể gần giao điểm vàng.");
    }

    var total = clampScore(colorScore * 0.3 + detailScore * 0.25 + compScore * 0.25 + aestheticScore * 0.2);
    var rank = total >= 8.5 ? { label: "Xuất sắc", cls: "badge-moss" }
             : total >= 7.5 ? { label: "Khá tốt", cls: "badge-indigo" }
             : total >= 6.0 ? { label: "Đạt yêu cầu", cls: "badge-amber" }
             : { label: "Cần luyện thêm", cls: "badge-vermilion" };

    var summary =
      "Cô Lucy đánh giá bài \"" + artwork.tieuDe + "\" đạt " + total + "/10 (" + rank.label + "). " +
      (strengths.length ? strengths.join(" ") : "Em đã hoàn thành bước phác thảo đầu tiên khá cố gắng.");

    if (tips.length === 0) {
      tips.push("Giữ phong độ rất tốt! Em có thể thử lưu bản mới để so sánh Trước & Sau trong Phòng tranh.");
    }

    return {
      artworkId: artwork.id,
      total: total,
      rank: rank,
      palette: palette,
      criteria: [
        { key: "color", label: "Phối màu & hòa sắc", score: colorScore },
        { key: "detail", label: "Họa tiết & đường nét", score: detailScore },
        { key: "comp", label: "Bố cục & cân đối", score: compScore },
        { key: "aesthetic", label: "Thẩm mỹ tổng thể", score: aestheticScore }
      ],
      summary: summary,
      tips: tips
    };
  }

  function renderAiResult(artwork, src, ev) {
    var preview = document.getElementById("ai-art-preview");
    if (preview) {
      preview.innerHTML = src
        ? '<img src="' + escapeHtml(src) + '" alt="' + escapeHtml(artwork.tieuDe) + '">'
        : '<span>Tác phẩm chưa có ảnh xem trước</span>';
    }

    var pal = document.getElementById("ai-extracted-palette");
    if (pal) {
      pal.innerHTML = ev.palette.map(function (hex) {
        return '<span class="sv-ai-swatch" style="background:' + escapeHtml(hex) + '" title="' + escapeHtml(hex) + '"></span>';
      }).join("");
    }

    var scoreEl = document.getElementById("ai-total-score");
    if (scoreEl) scoreEl.textContent = String(ev.total);
    var rankEl = document.getElementById("ai-grade-rank");
    if (rankEl) {
      rankEl.textContent = ev.rank.label;
      rankEl.className = "badge " + ev.rank.cls;
    }

    var list = document.getElementById("ai-criteria-list");
    if (list) {
      list.innerHTML = ev.criteria.map(function (c) {
        return (
          '<div class="sv-ai-criterion">' +
            '<div class="sv-ai-criterion-head">' +
              '<span>' + escapeHtml(c.label) + '</span>' +
              '<strong>' + c.score + '/10</strong>' +
            '</div>' +
            '<div class="sv-ai-bar"><span style="width:' + Math.round(c.score * 10) + '%"></span></div>' +
          '</div>'
        );
      }).join("");
    }

    var sumEl = document.getElementById("ai-feedback-summary");
    if (sumEl) sumEl.textContent = ev.summary;

    var tipsEl = document.getElementById("ai-feedback-tips");
    if (tipsEl) {
      tipsEl.innerHTML = ev.tips.map(function (t) {
        return '<li>' + escapeHtml(t) + '</li>';
      }).join("");
    }
  }

  function saveAiGradeToTable() {
    if (!lastAiResult) return;
    var artwork = allArtworks.find(function (a) { return sameId(a.id, lastAiResult.artworkId); });
    if (!artwork) return;

    var reviewText = "[Cô Lucy - Giáo viên AI] " + lastAiResult.summary + " Gợi ý: " + lastAiResult.tips.join(" ");
    var patchData = {
      diem: lastAiResult.total,
      status: "graded",
      updatedAt: new Date().toISOString()
    };

    var reviewPayload = {
      artworkId: Number.isFinite(Number(artwork.id)) ? Number(artwork.id) : artwork.id,
      teacherId: 0,
      nhanXet: reviewText,
      tieuChi: {
        boCuc: lastAiResult.criteria[2].score,
        mauSac: lastAiResult.criteria[0].score,
        phoiCanh: lastAiResult.criteria[1].score
      },
      diemTong: lastAiResult.total,
      createdAt: new Date().toISOString()
    };

    Promise.all([
      apiPatch("artworks/" + encodeURIComponent(artwork.id), patchData).catch(function () { return null; }),
      apiPost("reviews", reviewPayload).catch(function () { return reviewPayload; })
    ]).then(function (res) {
      artwork.diem = lastAiResult.total;
      artwork.status = "graded";
      artwork.updatedAt = patchData.updatedAt;
      var savedReview = res[1] || reviewPayload;
      var idx = allReviews.findIndex(function (r) { return sameId(r.artworkId, artwork.id); });
      if (idx >= 0) allReviews[idx] = savedReview;
      else allReviews.unshift(savedReview);
      renderVersionTable();
      populateAiSelect();
      showToast("Đã lưu điểm " + lastAiResult.total + "/10 và nhận xét của Cô Lucy vào bảng!", "success");
    });
  }

  /* ---------- Chatbox hỏi bài cùng Cô Lucy ---------- */
  var LUCY_CHAT_KEY = "artcanvas.lucyChat.v1";
  var lucyChatHistory = [];

  function initLucyChat() {
    var form = document.getElementById("lucy-chat-form");
    var input = document.getElementById("lucy-chat-input");
    var clearBtn = document.getElementById("lucy-chat-clear");
    if (!form || !input) return;

    try {
      var saved = localStorage.getItem(LUCY_CHAT_KEY);
      if (saved) {
        var parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          lucyChatHistory = parsed;
        }
      }
    } catch (ignored) {}

    if (lucyChatHistory.length === 0) {
      lucyChatHistory.push({
        role: "lucy",
        text: "Chào em! Cô là Lucy — giáo viên AI môn Mỹ thuật. Em có thể hỏi cô về cách pha màu, quy tắc bố cục 1/3, phối cảnh, đề vẽ đang mở hoặc cách cải thiện điểm bài làm nhé!"
      });
    }

    renderLucyMessages();

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = input.value.trim();
      if (!text) return;
      input.value = "";
      sendLucyQuestion(text);
    });

    document.querySelectorAll("[data-lucy-q]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        sendLucyQuestion(chip.getAttribute("data-lucy-q") || chip.textContent);
      });
    });

    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        lucyChatHistory = [{
          role: "lucy",
          text: "Cô đã làm mới cuộc trò chuyện rồi. Em cần cô hỗ trợ gì tiếp theo nào?"
        }];
        saveLucyChat();
        renderLucyMessages();
      });
    }
  }

  function sendLucyQuestion(text) {
    lucyChatHistory.push({ role: "student", text: text });
    renderLucyMessages();
    saveLucyChat();

    var box = document.getElementById("lucy-chat-messages");
    var typing = document.createElement("div");
    typing.className = "sv-chat-msg is-lucy is-typing";
    typing.innerHTML =
      '<img class="sv-chat-msg-avatar" src="assets/student/teacher-lucy.png" alt="Cô Lucy">' +
      '<div class="sv-chat-bubble">Cô Lucy đang suy nghĩ…</div>';
    if (box) {
      box.appendChild(typing);
      box.scrollTop = box.scrollHeight;
    }

    window.setTimeout(function () {
      var reply = generateLucyReply(text);
      lucyChatHistory.push({ role: "lucy", text: reply });
      if (lucyChatHistory.length > 40) lucyChatHistory = lucyChatHistory.slice(-40);
      saveLucyChat();
      renderLucyMessages();
    }, 350);
  }

  function saveLucyChat() {
    try {
      localStorage.setItem(LUCY_CHAT_KEY, JSON.stringify(lucyChatHistory));
    } catch (ignored) {}
  }

  function renderLucyMessages() {
    var box = document.getElementById("lucy-chat-messages");
    if (!box) return;
    box.innerHTML = "";
    lucyChatHistory.forEach(function (msg) {
      var row = document.createElement("div");
      row.className = "sv-chat-msg " + (msg.role === "student" ? "is-student" : "is-lucy");
      var avatarHtml = msg.role === "lucy"
        ? '<img class="sv-chat-msg-avatar" src="assets/student/teacher-lucy.png" alt="Cô Lucy">'
        : "";
      var safeText = escapeHtml(msg.text).replace(/\n/g, "<br>");
      row.innerHTML = avatarHtml + '<div class="sv-chat-bubble">' + safeText + "</div>";
      box.appendChild(row);
    });
    box.scrollTop = box.scrollHeight;
  }

  function generateLucyReply(rawQuestion) {
    var q = rawQuestion.toLowerCase();

    if (/(xin chào|chào cô|hello|hi\b|hey\b)/.test(q)) {
      return "Chào em! Hôm nay em đang vẽ bài nào? Cứ hỏi cô về phối màu, bố cục, cách dùng bút hay góp ý cho bức tranh nhé.";
    }

    if (/(cảm ơn|cam on|thank)/.test(q)) {
      return "Không có gì đâu em! Chúc em vẽ thật vui và sáng tạo. Khi nào xong bản mới nhớ gửi cô Lucy xem lại nhé.";
    }

    if (/(điểm|tang diem|tăng điểm|cải thiện|cai thien|nhận xét|bài của em|chấm)/.test(q)) {
      if (lastAiResult) {
        var weakest = lastAiResult.criteria.slice().sort(function (a, b) { return a.score - b.score; })[0];
        return (
          "Ở bài vừa chấm, em đạt " + lastAiResult.total + "/10 (" + lastAiResult.rank.label + ").\n" +
          "Tiêu chí cần ưu tiên nâng lên là \"" + weakest.label + "\" (" + weakest.score + "/10).\n" +
          "Gợi ý của cô: " + lastAiResult.tips.join(" ")
        );
      }
      return "Em hãy chọn tác phẩm ở mục phía trên rồi nhấn \"Chấm điểm cùng Cô Lucy\" trước nhé. Sau khi có điểm, cô sẽ chỉ rõ phần nào nên sửa để tăng điểm nhanh nhất!";
    }

    if (/(60-30-10|60 30 10|hài hòa|phối màu|phoi mau)/.test(q)) {
      return (
        "Quy tắc phối màu 60-30-10 rất dễ áp dụng:\n" +
        "• 60%: màu chủ đạo (thường là nền trời, mặt nước, phông nền).\n" +
        "• 30%: màu phụ trợ (tương đồng với màu chủ đạo để chuyển sắc mượt).\n" +
        "• 10%: màu nhấn (đối diện trên vòng tròn màu để hút mắt vào chủ thể)."
      );
    }

    if (/(pha màu|mix màu|trộn màu|tron mau|cam|xanh lục|tím|nâu|hồng phấn)/.test(q)) {
      return (
        "Công thức pha màu cơ bản em có thể thử ngay ở mục \"Học pha màu & Vòng tròn màu sắc\" bên trang Xưởng vẽ Canvas:\n" +
        "• Đỏ + Vàng = Cam ấm\n" +
        "• Lam + Vàng = Xanh lục lá\n" +
        "• Đỏ + Lam = Tím\n" +
        "• Thêm Trắng để làm màu sáng dịu (tint), thêm Đen hoặc màu bổ túc để giảm chói tự nhiên."
      );
    }

    if (/(1\/3|một phần ba|bố cục|bo cuc|đường chân trời)/.test(q)) {
      return (
        "Quy tắc một phần ba (3×3): em bật nút Lưới 1/3 trong Xưởng vẽ Canvas rồi đặt chủ thể chính gần 1 trong 4 giao điểm, đường chân trời nằm ở vạch 1/3 trên hoặc dưới. Bức tranh sẽ tự nhiên và có chiều sâu hơn nhiều so với đặt chính giữa."
      );
    }

    if (/(phối cảnh|phoi canh|điểm tụ|diem tu|chiều sâu|3d)/.test(q)) {
      return (
        "Với phối cảnh 1 điểm tụ: (1) kẻ đường chân trời ngang tầm mắt, (2) chấm 1 điểm tụ trên đường đó, (3) kéo các đường song song như mép đường, hàng cây hội tụ về điểm tụ. Nhớ nguyên tắc: vật càng xa càng nhỏ, nhạt màu và ít chi tiết hơn."
      );
    }

    if (/(bút|cọ|màu nước|chì|sơn dầu|phấn tiên|nét)/.test(q)) {
      return (
        "Mẹo chọn bút trong Xưởng vẽ Canvas:\n" +
        "• Dựng hình phác thảo: Chì 2B ký họa hoặc Bút mực kim.\n" +
        "• Chuyển nền dịu: Màu nước loang mềm, Phấn tiên mềm hoặc Cọ phun mịn.\n" +
        "• Đánh bóng đậm: Than chì 6B.\n" +
        "• Nhấn chi tiết sắc: Bút lông thư pháp hoặc Cọ sơn dầu bản phẳng."
      );
    }

    if (/(đề vẽ|bài tập|hạn nộp|deadline|khi nào)/.test(q)) {
      if (allAssignments.length === 0) {
        return "Hiện tại chưa có đề vẽ nào đang mở. Em có thể luyện vẽ tự do trong Xưởng vẽ Canvas và hỏi cô góp ý nhé!";
      }
      var lines = allAssignments.map(function (a) {
        return "• " + a.tieuDe + " (hạn: " + formatDate(a.hanNop) + ")";
      });
      return "Các đề vẽ đang mở hiện nay:\n" + lines.join("\n") + "\nEm nhớ lưu bản hoàn thiện rồi chọn đề tương ứng ở biểu mẫu Nộp bài nhé!";
    }

    return (
      "Câu hỏi hay lắm! Em có thể hỏi cô cụ thể hơn về:\n" +
      "• Cách pha/phối màu (ví dụ: quy tắc 60-30-10, pha màu cam/xanh lục)\n" +
      "• Bố cục 1/3 và phối cảnh 1 điểm tụ\n" +
      "• Cách chọn bút vẽ trong Xưởng vẽ\n" +
      "• Đề vẽ đang mở hoặc cách tăng điểm cho bài vừa chấm."
    );
  }

  function reviseFromTable(artworkId) {
    var artwork = allArtworks.find(function (a) { return sameId(a.id, artworkId); });
    if (!artwork) return;

    var newPayload = {
      studentId: Number.isFinite(Number(studentId)) ? Number(studentId) : studentId,
      assignmentId: artwork.assignmentId,
      tieuDe: artwork.tieuDe + " (bản sửa v" + ((artwork.version || 1) + 1) + ")",
      version: (artwork.version || 1) + 1,
      parentArtworkId: artwork.id,
      status: "revised",
      canvasData: artwork.canvasData,
      thumbnail: artwork.thumbnail,
      paletteId: artwork.paletteId,
      brushPresetId: artwork.brushPresetId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    apiPost("artworks", newPayload).then(function (result) {
      showToast("Đã tạo bản sửa v" + newPayload.version + "!", "success");
      allArtworks.push(result);
      renderVersionTable();
      populateFormSelects();
      renderAssignments();
    }).catch(function (err) {
      showToast("Lỗi: " + err.message, "error");
    });
  }

  /* ---------- Helpers ---------- */
  function getStatusLabel(status) {
    var map = { draft: "Nháp", submitted: "Đã nộp", graded: "Đã chấm", revised: "Sửa lại" };
    return map[status] || status;
  }

  function getStatusBadge(status) {
    var map = {
      draft: { cls: "badge-stone", label: "Nháp" },
      submitted: { cls: "badge-indigo", label: "Đã nộp" },
      graded: { cls: "badge-moss", label: "Đã chấm" },
      revised: { cls: "badge-vermilion", label: "Sửa lại" },
      archived: { cls: "badge-stone", label: "Đã lưu trữ" }
    };
    var info = map[status] || { cls: "badge-stone", label: status || "?" };
    return '<span class="badge ' + info.cls + '">' + info.label + "</span>";
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDate(iso) {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
    } catch (e) {
      return "—";
    }
  }

  function formatCountdown(ms) {
    var days = Math.floor(ms / (1000 * 60 * 60 * 24));
    var hours = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    if (days > 0) return days + " ngày " + hours + " giờ";
    var minutes = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60));
    if (hours > 0) return hours + " giờ " + minutes + " phút";
    return minutes + " phút";
  }

  function truncate(str, len) {
    if (!str) return "";
    return str.length > len ? str.slice(0, len) + "…" : str;
  }
})();
