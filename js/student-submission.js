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
      return a.status === "draft" || a.status === "revised" || a.status === "graded" || a.status === "submitted";
    });
    selectable.sort(function (a, b) {
      return new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0);
    });
    selectable.forEach(function (a) {
      var opt = document.createElement("option");
      opt.value = String(a.id);
      opt.textContent = a.tieuDe + " (v" + (a.version || 1) + " — " + getStatusLabel(a.status) + ")";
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
    var solidPx = 0;
    var smoothPx = 0;
    var minLuma = 255, maxLuma = 0;
    var warmCount = 0, coolCount = 0;
    var leftMass = 0, rightMass = 0, topMass = 0, bottomMass = 0;
    var focalMass = 0;
    var cornerMass = 0;
    var edgeCount = 0;
    var bins = {};
    var lumaBins = [0, 0, 0, 0, 0, 0, 0, 0];

    var isPainted = new Uint8Array(totalPx);
    var lumas = new Float32Array(totalPx);

    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var pIdx = y * w + x;
        var idx = pIdx * 4;
        var r = data[idx], g = data[idx + 1], b = data[idx + 2];
        var luma = 0.299 * r + 0.587 * g + 0.114 * b;
        lumas[pIdx] = luma;
        if (luma < minLuma) minLuma = luma;
        if (luma > maxLuma) maxLuma = luma;

        var sat = Math.max(r, g, b) - Math.min(r, g, b);
        var isBg = r > 240 && g > 240 && b > 240 && sat < 14;
        if (!isBg) {
          isPainted[pIdx] = 1;
          paintedPx++;
          var lBin = Math.min(7, Math.floor((luma / 256) * 8));
          lumaBins[lBin]++;

          if (r > b + 18) warmCount++;
          else if (b > r + 18) coolCount++;

          if (x < w / 2) leftMass++; else rightMass++;
          if (y < h / 2) topMass++; else bottomMass++;

          var nx = x / w, ny = y / h;
          if ((Math.abs(nx - 0.33) < 0.14 || Math.abs(nx - 0.67) < 0.14) &&
              (Math.abs(ny - 0.33) < 0.14 || Math.abs(ny - 0.67) < 0.14)) {
            focalMass++;
          }
          if ((nx < 0.15 || nx > 0.85) && (ny < 0.15 || ny > 0.85)) {
            cornerMass++;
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

    // Phân biệt mảng màu/khối thật vs nét vẽ nguệch ngoạc mỏng trên nền trắng
    for (var sy = 1; sy < h - 1; sy++) {
      for (var sx = 1; sx < w - 1; sx++) {
        var sp = sy * w + sx;
        if (!isPainted[sp]) continue;
        var si = sp * 4;
        var sr = data[si], sg = data[si + 1], sb = data[si + 2];
        var paintedNeighbors = 0;
        var similarNeighbors = 0;
        for (var dy = -1; dy <= 1; dy++) {
          for (var dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            var np = (sy + dy) * w + (sx + dx);
            if (!isPainted[np]) continue;
            paintedNeighbors++;
            var ni = np * 4;
            var cd = Math.abs(sr - data[ni]) + Math.abs(sg - data[ni + 1]) + Math.abs(sb - data[ni + 2]);
            if (cd < 68) similarNeighbors++;
          }
        }
        if (paintedNeighbors >= 6) solidPx++;
        if (similarNeighbors >= 5) smoothPx++;
      }
    }

    // Đếm số dải sắc độ thực sự có ý nghĩa (>= 3% diện tích đã vẽ)
    var activeToneBands = 0;
    if (paintedPx > 0) {
      for (var bi = 0; bi < lumaBins.length; bi++) {
        if (lumaBins[bi] / paintedPx >= 0.03) activeToneBands++;
      }
    }

    var sortedBins = Object.keys(bins).sort(function (a, b) { return bins[b] - bins[a]; });
    var topColors = sortedBins.slice(0, 5).map(function (k) {
      var p = k.split(",").map(Number);
      return "#" + p.map(function (v) { return v.toString(16).padStart(2, "0"); }).join("").toUpperCase();
    });

    // Tỷ lệ 3 màu chủ đạo (kiểm tra hòa sắc 60-30-10 thay vì rối màu cầu vồng)
    var top3Sum = 0;
    for (var ti = 0; ti < Math.min(3, sortedBins.length); ti++) {
      top3Sum += bins[sortedBins[ti]];
    }
    var harmonyRatio = paintedPx ? top3Sum / paintedPx : 0;

    // So sánh mật độ điểm mạnh 1/3 so với mật độ trung bình (tránh rối đều toàn khung)
    var fillRatio = paintedPx / totalPx;
    var solidRatio = paintedPx ? solidPx / paintedPx : 0;
    var smoothRatio = paintedPx ? smoothPx / paintedPx : 0;
    var edgeDensity = edgeCount / totalPx;
    var edgeToFill = fillRatio > 0.02 ? edgeDensity / fillRatio : 0;
    var focalDensity = focalMass / (totalPx * 0.31);
    var cornerDensity = cornerMass / (totalPx * 0.09);

    // Mức độ nguệch ngoạc / đường nét hỗn loạn không có mảng khối
    var isScribble = fillRatio >= 0.02 && (
      (solidRatio < 0.42 && edgeToFill > 0.55) ||
      (solidRatio < 0.30 && smoothRatio < 0.28)
    );

    // Mức độ đồng đều hỗn loạn (vẽ kín/rối đều cả góc lẫn tâm, không có điểm nhấn)
    var lrBalance = paintedPx ? 1 - Math.abs(leftMass - rightMass) / paintedPx : 0.5;
    var tbBalance = paintedPx ? 1 - Math.abs(topMass - bottomMass) / paintedPx : 0.5;

    return {
      fillRatio: fillRatio,
      solidRatio: solidRatio,
      smoothRatio: smoothRatio,
      toneBands: activeToneBands,
      contrast: (maxLuma - minLuma) / 255,
      colorBuckets: sortedBins.length,
      harmonyRatio: harmonyRatio,
      warmRatio: paintedPx ? warmCount / paintedPx : 0,
      coolRatio: paintedPx ? coolCount / paintedPx : 0,
      lrBalance: lrBalance,
      tbBalance: tbBalance,
      focalRatio: paintedPx ? focalMass / paintedPx : 0,
      focalContrast: focalDensity - cornerDensity,
      edgeDensity: edgeDensity,
      edgeToFill: edgeToFill,
      isScribble: isScribble,
      palette: topColors
    };
  }

  function clampScore(n) {
    return Math.round(Math.max(0.0, Math.min(9.8, n)) * 10) / 10;
  }

  function buildEvaluationFromMetrics(m, artwork) {
    var colorScore, detailScore, compScore, aestheticScore;
    var palette;
    var strengths = [];
    var tips = [];

    if (!m) {
      // Không có dữ liệu ảnh thật — tuyệt đối KHÔNG bịa điểm cao
      colorScore = 0.0;
      detailScore = 0.0;
      compScore = 0.0;
      aestheticScore = 0.0;
      palette = ["#FFFFFF", "#E5E7EB"];
      tips.push("Không đọc được hình ảnh tác phẩm nên cô không thể chấm điểm. Hãy mở Xưởng vẽ, vẽ và lưu lại bản có ảnh rõ ràng.");
    } else if (m.fillRatio < 0.015) {
      // Khung vẽ trống hoặc chỉ quẹt vài chấm
      colorScore = 0.5;
      detailScore = 0.5;
      compScore = 0.5;
      aestheticScore = 0.5;
      palette = ["#FFFFFF", "#E5E7EB"];
      tips.push("Bài vẽ gần như trống (diện tích vẽ dưới 1,5%). Chưa đủ cơ sở để chấm đạt.");
      tips.push("Cần dựng hình chủ thể chính, lên mảng màu nền và tạo sắc độ sáng–tối trước khi nộp.");
    } else if (m.fillRatio < 0.08 && m.solidRatio < 0.35) {
      // Vài nét phác thảo sơ sài
      colorScore = clampScore(1.5 + Math.min(1.0, m.colorBuckets * 0.15));
      detailScore = clampScore(1.2 + m.solidRatio * 2.0);
      compScore = clampScore(1.8 + m.lrBalance * 0.6);
      aestheticScore = clampScore(1.5);
      palette = m.palette.length ? m.palette : ["#1C1917", "#FFFFFF"];
      tips.push("Bài mới dừng ở vài nét phác cực sơ sài (chưa đến 8% khung tranh), chưa có hình khối hay mảng màu.");
      tips.push("Hãy hoàn thiện chủ thể chính, thêm nền và tách rõ vùng sáng – vùng tối.");
    } else {
      palette = m.palette.length ? m.palette : ["#1C1917", "#E5E7EB"];

      // 1. Phối màu & hòa sắc (bắt đầu thấp, thưởng độ hài hòa 60-30-10 & dải sắc độ)
      colorScore = 1.6;
      colorScore += Math.min(2.6, m.contrast * 2.8);                // tương phản sáng-tối
      colorScore += Math.min(2.4, m.toneBands * 0.42);              // chiều sâu sắc độ
      colorScore += Math.min(1.6, m.harmonyRatio * 1.9);            // màu chủ đạo mạch lạc
      if (m.warmRatio > 0.08 && m.coolRatio > 0.08) colorScore += 0.8;
      if (m.colorBuckets > 18 && m.harmonyRatio < 0.45) colorScore -= 1.2; // quá rối màu
      if (m.isScribble) colorScore -= 1.8;                          // nét nguệch ngoạc không mảng màu
      colorScore = clampScore(colorScore);

      // 2. Hình khối, sắc độ & kỹ thuật (phạt nặng nét vẽ rối thiếu mảng khối!)
      detailScore = 1.2;
      detailScore += Math.min(3.8, m.solidRatio * 4.4);             // mảng màu/hình khối liền mạch
      detailScore += Math.min(2.2, m.smoothRatio * 2.8);            // chuyển sắc/mảng mịn
      detailScore += Math.min(1.8, m.fillRatio * 2.2);              // mức độ hoàn thiện diện tích
      detailScore += Math.min(1.0, m.toneBands * 0.16);
      if (m.edgeToFill > 0.65 && m.solidRatio < 0.45) detailScore -= 2.2; // nét rối, gạch bừa
      if (m.fillRatio < 0.20) detailScore -= 1.0;                   // bỏ trống quá nhiều
      detailScore = clampScore(detailScore);

      // 3. Bố cục & điểm nhấn (không thưởng cho việc vẽ rối đều toàn trang!)
      compScore = 1.8;
      compScore += Math.min(2.6, Math.max(0, m.focalContrast) * 3.8 + m.focalRatio * 1.8);
      compScore += m.solidRatio * 1.8;
      compScore += (m.lrBalance * 1.0 + m.tbBalance * 0.7) * Math.min(1, m.solidRatio * 1.6);
      if (m.isScribble) compScore -= 1.8;
      if (m.fillRatio < 0.22) compScore -= 0.8;
      compScore = clampScore(compScore);

      // 4. Thẩm mỹ tổng thể (tổng hợp khắt khe)
      aestheticScore = colorScore * 0.32 + detailScore * 0.38 + compScore * 0.30;
      if (m.isScribble) aestheticScore -= 1.2;
      if (m.solidRatio < 0.35) aestheticScore -= 0.9;
      if (m.fillRatio < 0.18) aestheticScore -= 0.7;
      aestheticScore = clampScore(aestheticScore);

      // Nhận xét thẳng thắn, không thảo mai
      if (m.isScribble) {
        tips.push("Bài vẽ chủ yếu là nét gạch/đan chéo rời rạc trên nền trắng (chỉ " + Math.round(m.solidRatio * 100) + "% mảng khối liền mạch), chưa thành hình hay chủ thể rõ ràng.");
      }
      if (m.fillRatio < 0.25) {
        tips.push("Diện tích hoàn thiện còn quá ít (" + Math.round(m.fillRatio * 100) + "%), bỏ trống phần lớn nền tranh.");
      }
      if (m.toneBands <= 2) {
        tips.push("Thiếu sắc độ sáng – trung gian – tối, tranh bị phẳng và thiếu chiều sâu khối.");
      }
      if (m.solidRatio >= 0.65 && m.toneBands >= 4) {
        strengths.push("Hình khối và mảng màu liền mạch, có phân tầng sắc độ tốt.");
      }
      if (colorScore >= 7.0) {
        strengths.push("Màu sắc tương đối hài hòa và có tương phản sáng–tối rõ.");
      } else {
        tips.push("Phối màu chưa đạt: nên chốt rõ 1 màu chủ đạo (60%), 1 màu phụ (30%) và 1 màu nhấn (10%).");
      }
      if (compScore >= 7.0) {
        strengths.push("Bố cục rõ điểm nhấn và cân đối hợp lý.");
      } else {
        tips.push("Bố cục thiếu trọng tâm — hãy bật Lưới 1/3 trong Xưởng vẽ và gom chủ thể chính về 1 điểm mạnh.");
      }
    }

    var total = clampScore(colorScore * 0.3 + detailScore * 0.3 + compScore * 0.25 + aestheticScore * 0.15);
    var rank = total >= 8.5 ? { label: "Xuất sắc", cls: "badge-moss" }
             : total >= 7.0 ? { label: "Khá tốt", cls: "badge-indigo" }
             : total >= 5.5 ? { label: "Trung bình – Đạt", cls: "badge-amber" }
             : total >= 4.0 ? { label: "Yếu – Chưa đạt", cls: "badge-vermilion" }
             : { label: "Kém – Cần vẽ lại", cls: "badge-vermilion" };

    var verdict;
    if (total >= 8.0) {
      verdict = strengths.join(" ");
    } else if (total >= 5.5) {
      verdict = (strengths.length ? strengths.join(" ") + " " : "") + "Tuy nhiên vẫn còn lỗi cần sửa để đạt mức khá.";
    } else if (!m) {
      verdict = "Chưa có dữ liệu ảnh hợp lệ để chấm.";
    } else if (m.fillRatio < 0.015) {
      verdict = "Khung vẽ gần như bỏ trống.";
    } else if (m.isScribble) {
      verdict = "Chấm thẳng: đây là nét vẽ nguệch ngoạc, chưa có hình khối, nền hay bố cục hoàn chỉnh.";
    } else {
      verdict = "Chất lượng bài còn thấp, thiếu mảng màu, sắc độ và trọng tâm rõ ràng.";
    }

    var summary = "Cô Lucy chấm bài \"" + artwork.tieuDe + "\" đạt " + total + "/10 (" + rank.label + "). " + verdict;

    if (tips.length === 0) {
      tips.push("Bài đạt chất lượng tốt. Có thể thử thêm chi tiết vi mô ở tiền cảnh để nâng lên mức 9+.");
    }

    return {
      artworkId: artwork.id,
      total: total,
      rank: rank,
      palette: palette,
      criteria: [
        { key: "color", label: "Phối màu & hòa sắc", score: colorScore },
        { key: "detail", label: "Hình khối, sắc độ & kỹ thuật", score: detailScore },
        { key: "comp", label: "Bố cục & điểm nhấn", score: compScore },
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
