/* ============================================================
   ArtCanvas — js/teacher-grading.js
   Chấm điểm & Nhận xét bài nộp trực tiếp vào db.json (reviews & artworks):
   hỗ trợ lọc, bật/tắt Triển lãm Tiêu biểu và vẽ chú thích trên ảnh nộp.
   ============================================================ */

"use strict";

(function () {
  var T = window.TeacherCommon;
  var allArtworks = [];
  var allReviews = [];
  var allAssignments = [];
  var allUsers = [];
  var allPalettes = [];

  var currentTool = null;
  var annotations = [];
  var isDrawing = false;
  var startX = 0;
  var startY = 0;

  function populateFilters() {
    var sel = document.getElementById("filter-assignment");
    sel.innerHTML = '<option value="">Tất cả đề vẽ</option>' +
      allAssignments.map(function (a) {
        return '<option value="' + escapeHtml(a.id) + '">' + escapeHtml(a.tieuDe) + "</option>";
      }).join("");
  }

  function redrawAnnotations() {
    var canvas = document.getElementById("annotation-canvas");
    var ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    annotations.forEach(function (a) {
      ctx.strokeStyle = "#C2410C";
      ctx.fillStyle = "#C2410C";
      ctx.lineWidth = 2.5;
      if (a.type === "pen") {
        ctx.beginPath();
        ctx.moveTo(a.x1, a.y1);
        ctx.lineTo(a.x2, a.y2);
        ctx.stroke();
      } else if (a.type === "circle") {
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (a.type === "text") {
        ctx.font = "bold 13px Inter, sans-serif";
        var pad = 4;
        var w = ctx.measureText(a.text).width + pad * 2;
        ctx.fillStyle = "rgba(255, 252, 245, 0.9)";
        ctx.fillRect(a.x - pad, a.y - 14, w, 20);
        ctx.fillStyle = "#B91C1C";
        ctx.fillText(a.text, a.x, a.y);
      }
    });
  }

  function resizeAnnotationCanvas() {
    var canvas = document.getElementById("annotation-canvas");
    var stage = document.getElementById("artwork-stage");
    if (!stage || !stage.offsetWidth || !stage.offsetHeight) return;
    canvas.width = stage.offsetWidth;
    canvas.height = stage.offsetHeight;
    redrawAnnotations();
  }

  function setupAnnotationTools() {
    var canvas = document.getElementById("annotation-canvas");
    var ctx = canvas.getContext("2d");

    function setTool(tool, btnId) {
      currentTool = currentTool === tool ? null : tool;
      document.querySelectorAll("[data-ann-tool]").forEach(function (b) {
        b.classList.toggle("is-active", b.id === btnId && currentTool !== null);
      });
    }

    document.getElementById("tool-pen").addEventListener("click", function () { setTool("pen", "tool-pen"); });
    document.getElementById("tool-circle").addEventListener("click", function () { setTool("circle", "tool-circle"); });
    document.getElementById("tool-text").addEventListener("click", function () { setTool("text", "tool-text"); });
    document.getElementById("tool-clear").addEventListener("click", function () {
      annotations = [];
      redrawAnnotations();
    });

    canvas.addEventListener("pointerdown", function (e) {
      if (!currentTool) return;
      var rect = canvas.getBoundingClientRect();
      startX = e.clientX - rect.left;
      startY = e.clientY - rect.top;

      if (currentTool === "text") {
        var noteInput = document.getElementById("annotation-label-input");
        var label = (noteInput.value || "").trim() || "Xem lại điểm nhấn";
        annotations.push({ type: "text", x: startX, y: startY, text: label });
        noteInput.value = "";
        redrawAnnotations();
        return;
      }

      isDrawing = true;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener("pointermove", function (e) {
      if (!isDrawing || !currentTool) return;
      var rect = canvas.getBoundingClientRect();
      var x = e.clientX - rect.left;
      var y = e.clientY - rect.top;
      redrawAnnotations();
      ctx.strokeStyle = "#C2410C";
      ctx.lineWidth = 2.5;
      if (currentTool === "pen") {
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(x, y);
        ctx.stroke();
      } else if (currentTool === "circle") {
        var r = Math.sqrt(Math.pow(x - startX, 2) + Math.pow(y - startY, 2));
        ctx.beginPath();
        ctx.arc(startX, startY, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    canvas.addEventListener("pointerup", function (e) {
      if (!isDrawing) return;
      isDrawing = false;
      var rect = canvas.getBoundingClientRect();
      var x = e.clientX - rect.left;
      var y = e.clientY - rect.top;
      if (currentTool === "pen") {
        annotations.push({ type: "pen", x1: startX, y1: startY, x2: x, y2: y });
      } else if (currentTool === "circle") {
        annotations.push({ type: "circle", x: startX, y: startY, radius: Math.sqrt(Math.pow(x - startX, 2) + Math.pow(y - startY, 2)) });
      }
      redrawAnnotations();
    });

    window.addEventListener("resize", resizeAnnotationCanvas);
  }

  function updateLiveTotal() {
    var b = parseFloat(document.getElementById("score-composition").value);
    var m = parseFloat(document.getElementById("score-color").value);
    var p = parseFloat(document.getElementById("score-perspective").value);
    var el = document.getElementById("live-total-score");
    if ([b, m, p].every(function (v) { return Number.isFinite(v); })) {
      var avg = Math.round(((b + m + p) / 3) * 10) / 10;
      el.textContent = avg + " / 10";
    } else {
      el.textContent = "— / 10";
    }
  }

  function openGradingModal(artworkId) {
    var artwork = allArtworks.find(function (a) { return T.sameId(a.id, artworkId); });
    if (!artwork) return;

    var review = allReviews.find(function (r) { return T.sameId(r.artworkId, artwork.id); });
    var studentName = T.studentNameOf(artwork, allUsers);
    var assignTitle = T.assignmentTitleOf(artwork, allAssignments);
    var imgSrc = T.resolveArtworkSrc(artwork, allPalettes);

    document.getElementById("grading-artwork-id").value = artwork.id;
    document.getElementById("grading-modal-title").textContent = "Chấm bài: " + (artwork.tieuDe || "Tác phẩm");

    var preview = document.getElementById("artwork-preview");
    preview.innerHTML = '<img src="' + escapeHtml(imgSrc) + '" alt="' + escapeHtml(artwork.tieuDe) + '">';
    var img = preview.querySelector("img");
    if (img) {
      if (img.complete) setTimeout(resizeAnnotationCanvas, 40);
      else img.addEventListener("load", function () { setTimeout(resizeAnnotationCanvas, 40); }, { once: true });
    }

    document.getElementById("grading-meta").innerHTML =
      '<p style="margin:0 0 4px"><strong>Học sinh:</strong> ' + escapeHtml(studentName) + "</p>" +
      '<p style="margin:0 0 4px"><strong>Đề vẽ:</strong> ' + escapeHtml(assignTitle) + "</p>" +
      '<p style="margin:0"><strong>Ngày nộp:</strong> ' + escapeHtml(T.formatDate(artwork.updatedAt || artwork.createdAt)) + " · v" + escapeHtml(artwork.version || 1) + "</p>";

    var ideaBox = document.getElementById("grading-idea-box");
    if (artwork.ideaNote) {
      ideaBox.hidden = false;
      ideaBox.innerHTML = '<strong>Ý tưởng học sinh:</strong> "' + escapeHtml(artwork.ideaNote) + '"';
    } else {
      ideaBox.hidden = true;
    }

    document.getElementById("score-composition").value = review && review.tieuChi ? review.tieuChi.boCuc : (artwork.diem != null ? artwork.diem : 8);
    document.getElementById("score-color").value = review && review.tieuChi ? review.tieuChi.mauSac : (artwork.diem != null ? artwork.diem : 8);
    document.getElementById("score-perspective").value = review && review.tieuChi ? review.tieuChi.phoiCanh : (artwork.diem != null ? artwork.diem : 8);
    document.getElementById("grading-comment").value = review ? (review.nhanXet || "") : "";
    document.getElementById("is-featured-check").checked = Boolean(artwork.isFeatured);
    annotations = review && Array.isArray(review.annotations) ? review.annotations.slice() : [];

    updateLiveTotal();
    openModal("grading-modal");
    setTimeout(resizeAnnotationCanvas, 80);
  }

  function renderArtworks() {
    var search = (document.getElementById("search-student").value || "").toLowerCase().trim();
    var status = document.getElementById("filter-status").value;
    var assignId = document.getElementById("filter-assignment").value;

    var filtered = allArtworks.filter(function (a) {
      if (a.status === "archived") return false;
      var studentName = T.studentNameOf(a, allUsers).toLowerCase();
      var title = (a.tieuDe || "").toLowerCase();
      if (search && !studentName.includes(search) && !title.includes(search)) return false;
      if (status) {
        if (status === "pending" && a.status !== "submitted" && a.status !== "revised" && a.status !== "pending") return false;
        if (status !== "pending" && a.status !== status) return false;
      }
      if (assignId && !T.sameId(a.assignmentId, assignId)) return false;
      return true;
    });

    var tbody = document.getElementById("artworks-tbody");
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="muted" style="text-align:center;padding:24px">Không có tác phẩm nào phù hợp bộ lọc.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(function (a) {
      var review = allReviews.find(function (r) { return T.sameId(r.artworkId, a.id); });
      var score = a.diem != null ? a.diem : T.computeReviewAvg(review);
      var scoreHtml = score != null ? "<strong>" + escapeHtml(score) + "/10</strong>" : '<span class="muted">—</span>';
      var imgSrc = T.resolveArtworkSrc(a, allPalettes);

      return (
        "<tr>" +
          '<td><img class="tv-thumb-mini" src="' + escapeHtml(imgSrc) + '" alt="' + escapeHtml(a.tieuDe) + '"></td>' +
          '<td><strong>' + escapeHtml(T.studentNameOf(a, allUsers)) + '</strong><br><span class="muted small">' + escapeHtml(a.tieuDe) + " (v" + escapeHtml(a.version || 1) + ")</span></td>" +
          "<td>" + escapeHtml(T.assignmentTitleOf(a, allAssignments)) + "</td>" +
          "<td>" + scoreHtml + "</td>" +
          '<td><label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-size:13px"><input type="checkbox" style="accent-color:var(--vermilion)" data-feature-id="' + escapeHtml(a.id) + '"' + (a.isFeatured ? " checked" : "") + "> Tiêu biểu</label></td>" +
          "<td>" + T.getStatusBadge(a.status) + "</td>" +
          '<td><button class="btn btn-primary btn-sm" type="button" data-grade-id="' + escapeHtml(a.id) + '">' + (review || a.diem != null ? "Sửa điểm" : "Chấm điểm") + "</button></td>" +
        "</tr>"
      );
    }).join("");

    tbody.querySelectorAll("[data-grade-id]").forEach(function (btn) {
      btn.addEventListener("click", function () { openGradingModal(btn.getAttribute("data-grade-id")); });
    });

    tbody.querySelectorAll("[data-feature-id]").forEach(function (chk) {
      chk.addEventListener("change", function () {
        var id = chk.getAttribute("data-feature-id");
        var isFeatured = chk.checked;
        apiPatch("artworks/" + encodeURIComponent(id), { isFeatured: isFeatured }).then(function () {
          var a = allArtworks.find(function (x) { return T.sameId(x.id, id); });
          if (a) a.isFeatured = isFeatured;
          showToast(isFeatured ? "Đã đưa lên Triển lãm Tiêu biểu." : "Đã gỡ khỏi Triển lãm Tiêu biểu.", "info");
        }).catch(function (err) {
          chk.checked = !isFeatured;
          showToast("Lỗi cập nhật triển lãm: " + err.message, "error");
        });
      });
    });
  }

  function initEvents() {
    document.getElementById("search-student").addEventListener("input", renderArtworks);
    document.getElementById("filter-status").addEventListener("change", renderArtworks);
    document.getElementById("filter-assignment").addEventListener("change", renderArtworks);

    ["score-composition", "score-color", "score-perspective"].forEach(function (id) {
      document.getElementById(id).addEventListener("input", updateLiveTotal);
    });

    document.getElementById("grading-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var artworkId = document.getElementById("grading-artwork-id").value;
      var boCuc = parseFloat(document.getElementById("score-composition").value);
      var mauSac = parseFloat(document.getElementById("score-color").value);
      var phoiCanh = parseFloat(document.getElementById("score-perspective").value);
      if ([boCuc, mauSac, phoiCanh].some(function (n) { return Number.isNaN(n) || n < 0 || n > 10; })) {
        showToast("Điểm mỗi tiêu chí phải từ 0 đến 10.", "warning");
        return;
      }

      var diemTong = Math.round(((boCuc + mauSac + phoiCanh) / 3) * 10) / 10;
      var nhanXet = document.getElementById("grading-comment").value.trim();
      var isFeatured = document.getElementById("is-featured-check").checked;
      if (!nhanXet) {
        showToast("Vui lòng nhập nhận xét chi tiết cho học sinh.", "warning");
        return;
      }

      var existingReview = allReviews.find(function (r) { return T.sameId(r.artworkId, artworkId); });
      var teacherId = (getCurrentUser() && getCurrentUser().id) || 2;
      var reviewPayload = {
        artworkId: Number.isFinite(Number(artworkId)) ? Number(artworkId) : artworkId,
        teacherId: Number.isFinite(Number(teacherId)) ? Number(teacherId) : teacherId,
        tieuChi: { boCuc: boCuc, mauSac: mauSac, phoiCanh: phoiCanh },
        diemTong: diemTong,
        nhanXet: nhanXet,
        annotations: annotations,
        createdAt: new Date().toISOString()
      };

      var saveRevPromise = existingReview
        ? apiPatch("reviews/" + encodeURIComponent(existingReview.id), reviewPayload)
        : apiPost("reviews", reviewPayload);

      Promise.all([
        saveRevPromise,
        apiPatch("artworks/" + encodeURIComponent(artworkId), {
          status: "graded",
          diem: diemTong,
          isFeatured: isFeatured,
          updatedAt: new Date().toISOString()
        })
      ]).then(function (results) {
        var savedReview = results[0];
        if (existingReview) {
          var rIdx = allReviews.findIndex(function (r) { return T.sameId(r.id, existingReview.id); });
          if (rIdx !== -1) allReviews[rIdx] = savedReview;
        } else {
          allReviews.push(savedReview);
        }
        var a = allArtworks.find(function (x) { return T.sameId(x.id, artworkId); });
        if (a) {
          a.status = "graded";
          a.diem = diemTong;
          a.isFeatured = isFeatured;
        }
        closeModal("grading-modal");
        renderArtworks();
        showToast("Đã lưu điểm (" + diemTong + "/10) và nhận xét!", "success");
      }).catch(function (err) {
        showToast("Lỗi lưu chấm điểm: " + err.message, "error");
      });
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    setupAnnotationTools();
    initEvents();
    T.loadDataset().then(function (data) {
      allArtworks = data.artworks;
      allReviews = data.reviews;
      allAssignments = data.assignments;
      allUsers = data.users;
      allPalettes = data.palettes;
      populateFilters();
      renderArtworks();

      var qId = new URLSearchParams(window.location.search).get("artworkId");
      if (qId) openGradingModal(qId);
    });
  });
})();
