/* ============================================================
   ArtCanvas — student-submission.js
   Nộp bài: countdown, form validation, version history, revise.
   ============================================================ */
"use strict";

(function () {
  var user = getCurrentUser();
  var studentId = user && user.id ? Number(user.id) : null;

  var allAssignments = [];
  var allArtworks = [];
  var allReviews = [];
  var countdownTimer = null;

  document.addEventListener("DOMContentLoaded", function () {
    if (!studentId) {
      showToast("Vui lòng đăng nhập để nộp bài.", "error");
      return;
    }
    loadData();
    initForm();
  });

  function loadData() {
    Promise.all([
      apiGet("assignments", { status: "active" }).catch(function () { return []; }),
      apiGet("artworks", { studentId: studentId }).catch(function () { return []; }),
      apiGet("reviews").catch(function () { return []; })
    ]).then(function (results) {
      allAssignments = results[0] || [];
      allArtworks = results[1] || [];
      allReviews = results[2] || [];
      renderAssignments();
      populateFormSelects();
      renderVersionTable();
      startCountdown();
    });
  }

  /* ---------- Assignment cards with countdown ---------- */
  function renderAssignments() {
    var container = document.getElementById("submission-assignments");
    container.innerHTML = "";

    if (allAssignments.length === 0) {
      container.innerHTML = '<div class="state-empty"><span class="state-icon" aria-hidden="true">◌</span><p class="state-title">Chưa có đề vẽ</p><p class="state-note">Giáo viên chưa ra bài tập nào.</p></div>';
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
        return a.assignmentId === assignment.id && (a.status === "submitted" || a.status === "graded");
      }).length;

      card.innerHTML =
        '<div class="sv-assignment-head">' +
          '<p class="sv-assignment-title">' + escapeHtml(assignment.tieuDe) + '</p>' +
          '<span class="' + countdownClass + '" data-countdown>' + (isExpired ? "Đã quá hạn" : formatCountdown(diff)) + '</span>' +
        '</div>' +
        '<p class="sv-assignment-req">' + escapeHtml(assignment.yeuCau) + '</p>' +
        '<div class="sv-lesson-meta">' +
          '<span class="badge badge-vermilion">Thang điểm: ' + assignment.thangDiem + '</span>' +
          '<span class="badge badge-stone">Hạn: ' + escapeHtml(formatDate(assignment.hanNop)) + '</span>' +
          '<span class="badge badge-indigo">Đã nộp: ' + submittedCount + '</span>' +
        '</div>';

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
      opt.value = a.id;
      opt.textContent = a.tieuDe + (isExpired ? " (QUÁ HẠN)" : "");
      if (isExpired) opt.disabled = true;
      assignSelect.appendChild(opt);
    });

    artworkSelect.innerHTML = '<option value="">— Chọn tác phẩm từ Xưởng —</option>';
    var draftArtworks = allArtworks.filter(function (a) {
      return a.status === "draft" || a.status === "revised";
    });
    draftArtworks.forEach(function (a) {
      var opt = document.createElement("option");
      opt.value = a.id;
      opt.textContent = a.tieuDe + " (v" + a.version + " — " + getStatusLabel(a.status) + ")";
      artworkSelect.appendChild(opt);
    });

    assignSelect.addEventListener("change", function () {
      checkReviseButton();
    });
    artworkSelect.addEventListener("change", function () {
      updatePreview();
      checkReviseButton();
    });
  }

  function updatePreview() {
    var preview = document.getElementById("submit-preview");
    var artworkId = document.getElementById("submit-artwork").value;
    if (!artworkId) {
      preview.innerHTML = "<span>Chọn tác phẩm để xem trước</span>";
      return;
    }
    var artwork = allArtworks.find(function (a) { return String(a.id) === String(artworkId); });
    if (!artwork) {
      preview.innerHTML = "<span>Không tìm thấy tác phẩm</span>";
      return;
    }
    var src = artwork.canvasData || artwork.thumbnail;
    if (src) {
      preview.innerHTML = '<img src="' + src + '" alt="' + escapeHtml(artwork.tieuDe) + '">';
    } else {
      preview.innerHTML = "<span>Tác phẩm chưa có ảnh</span>";
    }
  }

  function checkReviseButton() {
    var assignSelect = document.getElementById("submit-assignment");
    var artworkSelect = document.getElementById("submit-artwork");
    var reviseBtn = document.getElementById("submit-revise-btn");

    var artworkId = artworkSelect.value;
    if (!artworkId) {
      reviseBtn.hidden = true;
      return;
    }
    var artwork = allArtworks.find(function (a) { return String(a.id) === String(artworkId); });
    if (artwork && artwork.status === "graded") {
      reviseBtn.hidden = false;
    } else {
      reviseBtn.hidden = true;
    }
  }

  function initForm() {
    var form = document.getElementById("submit-form");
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

    var assignment = allAssignments.find(function (a) { return String(a.id) === String(assignmentId); });
    if (assignment && new Date(assignment.hanNop) <= new Date()) {
      showToast("Đề vẽ đã quá hạn nộp. Không thể nộp bài.", "error");
      return;
    }

    var artwork = allArtworks.find(function (a) { return String(a.id) === String(artworkId); });
    if (!artwork) {
      showToast("Không tìm thấy tác phẩm.", "error");
      return;
    }

    if (isRevise) {
      var newPayload = {
        studentId: studentId,
        assignmentId: Number(assignmentId),
        tieuDe: artwork.tieuDe + " (bản sửa theo nhận xét)",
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
      }).catch(function (err) {
        showToast("Lỗi: " + err.message, "error");
      });
    } else {
      apiPatch("artworks/" + artworkId, {
        status: "submitted",
        assignmentId: Number(assignmentId),
        ideaNote: note,
        updatedAt: new Date().toISOString()
      }).then(function () {
        showToast("Đã nộp bài thành công!", "success");
        artwork.status = "submitted";
        artwork.assignmentId = Number(assignmentId);
        artwork.ideaNote = note;
        renderVersionTable();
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

    var myArtworks = allArtworks.filter(function (a) {
      return a.studentId === studentId;
    }).sort(function (a, b) {
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });

    if (myArtworks.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--stone)">Chưa có tác phẩm nào.</td></tr>';
      return;
    }

    myArtworks.forEach(function (artwork) {
      var review = allReviews.find(function (r) { return r.artworkId === artwork.id; });
      var tr = document.createElement("tr");

      var reviewText = review ? escapeHtml(truncate(review.nhanXet, 60)) : '<span class="muted">—</span>';
      var scoreText = artwork.diem != null ? artwork.diem + "" : "—";
      var statusBadge = getStatusBadge(artwork.status);

      var actionsHtml = "";
      if (artwork.status === "draft") {
        actionsHtml = '<a class="btn btn-ghost btn-sm" href="student-canvas.html?artworkId=' + artwork.id + '">Sửa</a>';
      } else if (artwork.status === "graded") {
        actionsHtml = '<button class="btn btn-ghost btn-sm" type="button" data-revise="' + artwork.id + '">Sửa theo nhận xét</button>';
      } else {
        actionsHtml = '<span class="muted small">—</span>';
      }

      tr.innerHTML =
        '<td>v' + artwork.version + '</td>' +
        '<td>' + escapeHtml(artwork.tieuDe) + '</td>' +
        '<td>' + statusBadge + '</td>' +
        '<td>' + escapeHtml(formatDate(artwork.updatedAt)) + '</td>' +
        '<td class="num">' + scoreText + '</td>' +
        '<td>' + reviewText + '</td>' +
        '<td>' + actionsHtml + '</td>';

      tbody.appendChild(tr);
    });

    tbody.querySelectorAll("[data-revise]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-revise");
        reviseFromTable(id);
      });
    });
  }

  function reviseFromTable(artworkId) {
    var artwork = allArtworks.find(function (a) { return String(a.id) === String(artworkId); });
    if (!artwork) return;

    var newPayload = {
      studentId: studentId,
      assignmentId: artwork.assignmentId,
      tieuDe: artwork.tieuDe + " (bản sửa theo nhận xét)",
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
      revised: { cls: "badge-vermilion", label: "Sửa lại" }
    };
    var info = map[status] || { cls: "badge-stone", label: status || "?" };
    return '<span class="badge ' + info.cls + '">' + info.label + '</span>';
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
