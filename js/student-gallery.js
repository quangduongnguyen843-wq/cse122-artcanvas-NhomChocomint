/* ============================================================
   ArtCanvas — student-gallery.js
   Phòng tranh: lưới tác phẩm, lọc/sắp xếp, review modal, so sánh Trước/Sau.
   ============================================================ */
"use strict";

(function () {
  var user = getCurrentUser();
  var studentId = user && user.id ? Number(user.id) : null;

  var allArtworks = [];
  var allReviews = [];
  var allAssignments = [];
  var allPalettes = [];

  document.addEventListener("DOMContentLoaded", function () {
    if (!studentId) {
      showToast("Vui lòng đăng nhập để xem phòng tranh.", "error");
      return;
    }
    loadGallery();
    initFilters();
  });

  function loadGallery() {
    Promise.all([
      apiGet("artworks", { studentId: studentId }).catch(function () { return []; }),
      apiGet("reviews").catch(function () { return []; }),
      apiGet("assignments").catch(function () { return []; }),
      apiGet("colorPalettes").catch(function () { return []; })
    ]).then(function (results) {
      allArtworks = results[0] || [];
      allReviews = results[1] || [];
      allAssignments = results[2] || [];
      allPalettes = results[3] || [];
      renderGallery();
      renderCompareSection();
    });
  }

  /* ---------- Gallery grid ---------- */
  function initFilters() {
    document.getElementById("gallery-search").addEventListener("input", renderGallery);
    document.getElementById("gallery-status-filter").addEventListener("change", renderGallery);
    document.getElementById("gallery-sort").addEventListener("change", renderGallery);
  }

  function renderGallery() {
    var container = document.getElementById("gallery-grid");
    container.innerHTML = "";

    var search = (document.getElementById("gallery-search").value || "").toLowerCase().trim();
    var statusFilter = document.getElementById("gallery-status-filter").value;
    var sort = document.getElementById("gallery-sort").value;

    var filtered = allArtworks.filter(function (a) {
      if (statusFilter && a.status !== statusFilter) return false;
      if (search && !(a.tieuDe || "").toLowerCase().includes(search)) return false;
      return true;
    });

    filtered.sort(function (a, b) {
      switch (sort) {
        case "updated-asc":
          return new Date(a.updatedAt) - new Date(b.updatedAt);
        case "score-desc":
          return (Number(b.diem) || 0) - (Number(a.diem) || 0);
        case "score-asc":
          return (Number(a.diem) || 0) - (Number(b.diem) || 0);
        default:
          return new Date(b.updatedAt) - new Date(a.updatedAt);
      }
    });

    if (filtered.length === 0) {
      container.innerHTML = '<div class="state-empty" style="grid-column:1/-1"><span class="state-icon" aria-hidden="true">◌</span><p class="state-title">Không tìm thấy tác phẩm</p><p class="state-note">Thử thay đổi bộ lọc hoặc vào Xưởng vẽ để sáng tác.</p></div>';
      return;
    }

    filtered.forEach(function (artwork) {
      var card = document.createElement("article");
      card.className = "sv-artwork-card";

      var statusBadge = getStatusBadge(artwork.status);
      var scoreText = artwork.diem != null ? artwork.diem + "/10" : "Chưa chấm";
      var assignment = allAssignments.find(function (a) { return a.id === artwork.assignmentId; });
      var assignmentName = assignment ? assignment.tieuDe : "—";
      var palette = allPalettes.find(function (p) { return p.id === artwork.paletteId; });
      var paletteName = palette ? palette.ten : "";

      var thumbHtml;
      if (artwork.thumbnail) {
        thumbHtml = '<img src="' + escapeHtml(artwork.thumbnail) + '" alt="' + escapeHtml(artwork.tieuDe) + '">';
      } else if (artwork.canvasData) {
        thumbHtml = '<img src="' + artwork.canvasData + '" alt="' + escapeHtml(artwork.tieuDe) + '">';
      } else {
        thumbHtml = '<span aria-hidden="true">🎨</span>';
      }

      var actionsHtml = '<div class="sv-artwork-actions">';
      if (artwork.status === "draft") {
        actionsHtml += '<a class="btn btn-primary btn-sm" href="student-canvas.html?artworkId=' + artwork.id + '">Mở trong Xưởng vẽ</a>';
      }
      actionsHtml += '<button class="btn btn-ghost btn-sm" type="button" data-review-id="' + artwork.id + '" aria-label="Xem đánh giá">Xem nhận xét</button>';
      actionsHtml += '<button class="btn btn-ghost btn-sm" type="button" data-share-id="' + artwork.id + '" aria-label="Chia sẻ link">Chia sẻ</button>';
      actionsHtml += '<button class="btn btn-ghost btn-sm" type="button" data-archive-id="' + artwork.id + '" aria-label="Lưu trữ">Lưu trữ</button>';
      actionsHtml += '</div>';

      card.innerHTML =
        '<div class="sv-artwork-thumb">' + thumbHtml + '</div>' +
        '<div class="sv-artwork-body">' +
          '<p class="sv-artwork-title">' + escapeHtml(artwork.tieuDe) + '</p>' +
          '<div class="sv-artwork-meta">' +
            statusBadge +
            '<span class="badge badge-stone">v' + artwork.version + '</span>' +
            '<span class="badge badge-stone">' + escapeHtml(scoreText) + '</span>' +
          '</div>' +
          '<p class="muted small" style="margin:4px 0">Đề: ' + escapeHtml(assignmentName) + '</p>' +
          (paletteName ? '<p class="muted small" style="margin:0 0 8px">Bộ màu: ' + escapeHtml(paletteName) + '</p>' : '') +
          '<p class="muted small" style="margin:0 0 10px">Cập nhật: ' + escapeHtml(formatDate(artwork.updatedAt)) + '</p>' +
          actionsHtml +
        '</div>';

      container.appendChild(card);
    });

    container.querySelectorAll("[data-review-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        showReviewModal(Number(btn.getAttribute("data-review-id")));
      });
    });
    container.querySelectorAll("[data-share-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-share-id");
        var url = window.location.origin + "/student-canvas.html?artworkId=" + id;
        if (navigator.clipboard) {
          navigator.clipboard.writeText(url).then(function () {
            showToast("Đã sao chép link tác phẩm.", "success");
          });
        } else {
          showToast("Link: " + url, "info");
        }
      });
    });
    container.querySelectorAll("[data-archive-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-archive-id");
        apiPatch("artworks/" + id, { status: "archived" }).then(function () {
          showToast("Đã lưu trữ tác phẩm.", "success");
          allArtworks = allArtworks.filter(function (a) { return String(a.id) !== String(id); });
          renderGallery();
          renderCompareSection();
        }).catch(function (err) {
          showToast("Lỗi: " + err.message, "error");
        });
      });
    });
  }

  function getStatusBadge(status) {
    var map = {
      draft: { cls: "badge-stone", label: "Nháp" },
      submitted: { cls: "badge-indigo", label: "Đã nộp" },
      graded: { cls: "badge-moss", label: "Đã chấm" },
      revised: { cls: "badge-vermilion", label: "Sửa lại" },
      archived: { cls: "badge-stone", label: "Lưu trữ" }
    };
    var info = map[status] || { cls: "badge-stone", label: status || "?" };
    return '<span class="badge ' + info.cls + '">' + info.label + '</span>';
  }

  /* ---------- Review modal ---------- */
  function showReviewModal(artworkId) {
    var artwork = allArtworks.find(function (a) { return a.id === artworkId; });
    var review = allReviews.find(function (r) { return r.artworkId === artworkId; });

    var title = document.getElementById("review-modal-title");
    var body = document.getElementById("review-modal-body");

    title.textContent = artwork ? artwork.tieuDe : "Tác phẩm";

    if (!review) {
      body.innerHTML = '<div class="state-empty"><span class="state-icon" aria-hidden="true">◌</span><p class="state-title">Chưa có nhận xét</p><p class="state-note">Giáo viên chưa chấm tác phẩm này.</p></div>';
    } else {
      var criteriaHtml = "";
      if (review.tieuChi) {
        criteriaHtml = '<div style="display:flex;gap:12px;flex-wrap:wrap;margin:12px 0">';
        Object.keys(review.tieuChi).forEach(function (key) {
          var labels = { boCuc: "Bố cục", mauSac: "Màu sắc", phoiCanh: "Phối cảnh" };
          criteriaHtml += '<span class="badge badge-indigo">' + (labels[key] || key) + ': ' + review.tieuChi[key] + '/10</span>';
        });
        criteriaHtml += '</div>';
      }

      var scoreHtml = review.diemTong != null
        ? '<p class="sv-kpi-value" style="font-size:28px;margin:8px 0">' + review.diemTong + '/10</p>'
        : '<p class="muted" style="margin:8px 0">Chưa có điểm tổng</p>';

      body.innerHTML =
        scoreHtml +
        criteriaHtml +
        '<div class="sv-compare-review" style="margin-top:16px">' +
          '<p style="margin:0">' + escapeHtml(review.nhanXet) + '</p>' +
          '<cite>— Giáo viên</cite>' +
        '</div>';
    }

    openModal("review-modal");
  }

  /* ---------- Compare Before/After ---------- */
  function renderCompareSection() {
    var container = document.getElementById("compare-container");
    container.innerHTML = "";

    var pairs = findComparePairs();
    if (pairs.length === 0) {
      container.innerHTML = '<div class="state-empty"><span class="state-icon" aria-hidden="true">◌</span><p class="state-title">Chưa có cặp so sánh</p><p class="state-note">Khi bạn sửa lại tác phẩm theo nhận xét, cặp Trước/Sau sẽ xuất hiện ở đây.</p></div>';
      return;
    }

    pairs.forEach(function (pair, idx) {
      var review = allReviews.find(function (r) { return r.artworkId === pair.original.id; });
      var pairDiv = document.createElement("div");
      pairDiv.className = "sv-compare-pair";

      var reviewHtml = "";
      if (review) {
        reviewHtml =
          '<div class="sv-compare-review">' +
            '<p style="margin:0">' + escapeHtml(review.nhanXet) + '</p>' +
            '<cite>— Nhận xét giáo viên (bản v' + pair.original.version + ')</cite>' +
          '</div>';
      }

      pairDiv.innerHTML =
        '<p class="sv-compare-title">Tác phẩm: ' + escapeHtml(pair.original.tieuDe) + '</p>' +
        '<div class="sv-compare-slider" id="compare-slider-' + idx + '" data-idx="' + idx + '">' +
          '<div class="sv-compare-layer sv-compare-before" id="compare-before-' + idx + '"></div>' +
          '<div class="sv-compare-layer sv-compare-after" id="compare-after-' + idx + '"></div>' +
          '<div class="sv-compare-handle" id="compare-handle-' + idx + '"></div>' +
        '</div>' +
        reviewHtml;

      container.appendChild(pairDiv);

      initCompareSlider(idx, pair);
    });
  }

  function findComparePairs() {
    var pairs = [];
    allArtworks.forEach(function (a) {
      if (a.parentArtworkId) {
        var parent = allArtworks.find(function (p) { return p.id === a.parentArtworkId; });
        if (parent) {
          pairs.push({ original: parent, revised: a });
        }
      }
    });
    return pairs;
  }

  function initCompareSlider(idx, pair) {
    var slider = document.getElementById("compare-slider-" + idx);
    var beforeLayer = document.getElementById("compare-before-" + idx);
    var afterLayer = document.getElementById("compare-after-" + idx);
    var handle = document.getElementById("compare-handle-" + idx);

    var beforeSrc = pair.original.canvasData || pair.original.thumbnail;
    var afterSrc = pair.revised.canvasData || pair.revised.thumbnail;

    if (beforeSrc) {
      beforeLayer.innerHTML = '<img src="' + beforeSrc + '" alt="Bản gốc v' + pair.original.version + '" style="width:100%;height:100%;object-fit:contain">';
    } else {
      beforeLayer.innerHTML = '<span>Bản gốc (chưa có ảnh)</span>';
    }

    if (afterSrc) {
      afterLayer.innerHTML = '<img src="' + afterSrc + '" alt="Bản sửa v' + pair.revised.version + '" style="width:100%;height:100%;object-fit:contain">';
    } else {
      afterLayer.innerHTML = '<span>Bản sửa (chưa có ảnh)</span>';
    }

    var isDragging = false;

    function updatePosition(clientX) {
      var rect = slider.getBoundingClientRect();
      var x = clientX - rect.left;
      var pct = Math.max(0, Math.min(100, (x / rect.width) * 100));
      afterLayer.style.clipPath = "inset(0 0 0 " + pct + "%)";
      handle.style.left = pct + "%";
    }

    handle.addEventListener("pointerdown", function (e) {
      isDragging = true;
      handle.setPointerCapture(e.pointerId);
      e.preventDefault();
    });

    handle.addEventListener("pointermove", function (e) {
      if (!isDragging) return;
      updatePosition(e.clientX);
    });

    handle.addEventListener("pointerup", function (e) {
      isDragging = false;
      handle.releasePointerCapture(e.pointerId);
    });

    slider.addEventListener("click", function (e) {
      updatePosition(e.clientX);
    });
  }

  /* ---------- Helpers ---------- */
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
})();
