/* ============================================================
   ArtCanvas — js/student-gallery.js
   Phòng tranh: lưới khung tranh, đèn rọi bảo tàng, lightbox zoom + kéo soi nét,
   modal nhận xét, so sánh Trước/Sau sửa.
   ============================================================ */
"use strict";

(function () {
  var user = getCurrentUser();
  var studentId = user && user.role === "student" && user.id != null ? user.id : 4;
  var sameId = function (a, b) { return a != null && b != null && String(a) === String(b); };

  var SAMPLE_IMAGES = {
    "Bình gốm bên cửa sổ": "assets/visitor/ceramic.png",
    "Bình gốm bên cửa sổ (bản sửa theo nhận xét)": "assets/visitor/ceramic.png",
    "Ao súng buổi sớm": "assets/visitor/pond.png",
    "Mặt nước mùa thu": "assets/visitor/pond.png"
  };

  var allArtworks = [];
  var allStudentArtworks = [];
  var allReviews = [];
  var allAssignments = [];
  var allPalettes = [];
  var spotlightRoom = false;

  // Lightbox Zoom & Pan state
  var lbZoom = 1;
  var lbPanX = 0;
  var lbPanY = 0;
  var lbDragging = false;
  var lbStartX = 0;
  var lbStartY = 0;

  document.addEventListener("DOMContentLoaded", function () {
    loadGallery();
    initFilters();
    initLightboxControls();
  });

  function loadGallery() {
    Promise.all([
      apiGet("artworks").catch(function () { return []; }),
      apiGet("reviews").catch(function () { return []; }),
      apiGet("assignments").catch(function () { return []; }),
      apiGet("colorPalettes").catch(function () { return []; })
    ]).then(function (results) {
      allStudentArtworks = (results[0] || []).filter(function (a) {
        return sameId(a.studentId, studentId);
      });
      allArtworks = allStudentArtworks.filter(function (a) {
        return a.status !== "archived";
      });
      allReviews = results[1] || [];
      allAssignments = results[2] || [];
      allPalettes = results[3] || [];
      renderGallery();
      renderCompareSection();
    });
  }

  function makeFallbackSvg(artwork) {
    var palette = allPalettes.find(function (p) { return sameId(p.id, artwork.paletteId); });
    var colors = (palette && Array.isArray(palette.colors) && palette.colors.length >= 4)
      ? palette.colors
      : ["#14213D", "#1E3A5F", "#2E5EAA", "#F2C14E", "#E8D8A0"];
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">' +
        '<rect width="640" height="480" fill="' + colors[0] + '"/>' +
        '<rect y="250" width="640" height="230" fill="' + colors[1] + '"/>' +
        '<circle cx="470" cy="120" r="54" fill="' + (colors[3] || "#F2C14E") + '" opacity="0.9"/>' +
        '<path d="M0 320 Q 160 270 320 315 T 640 300 L 640 480 L 0 480 Z" fill="' + (colors[2] || "#2E5EAA") + '" opacity="0.85"/>' +
        '<path d="M0 385 Q 210 340 420 380 T 640 365 L 640 480 L 0 480 Z" fill="' + (colors[4] || "#E8D8A0") + '" opacity="0.4"/>' +
      "</svg>";
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }

  function resolveArtworkSrc(artwork) {
    return artwork.canvasData || artwork.thumbnail || SAMPLE_IMAGES[artwork.tieuDe] || makeFallbackSvg(artwork);
  }

  /* ---------- Filters & Spotlight Mode ---------- */
  function initFilters() {
    document.getElementById("gallery-search").addEventListener("input", renderGallery);
    document.getElementById("gallery-status-filter").addEventListener("change", renderGallery);
    document.getElementById("gallery-sort").addEventListener("change", renderGallery);

    var spotBtn = document.getElementById("btn-toggle-spotlight");
    var stage = document.getElementById("gallery-stage");
    spotBtn.addEventListener("click", function () {
      spotlightRoom = !spotlightRoom;
      stage.classList.toggle("is-spotlight-room", spotlightRoom);
      spotBtn.classList.toggle("is-active", spotlightRoom);
      spotBtn.setAttribute("aria-pressed", String(spotlightRoom));
      spotBtn.textContent = spotlightRoom ? "✦ Đèn rọi bảo tàng: Bật" : "✦ Đèn rọi bảo tàng: Tắt";
    });
  }

  /* ---------- Gallery Grid ---------- */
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
      var assignment = allAssignments.find(function (a) { return sameId(a.id, artwork.assignmentId); });
      var assignmentName = assignment ? assignment.tieuDe : "Sáng tác tự do";
      var palette = allPalettes.find(function (p) { return sameId(p.id, artwork.paletteId); });
      var paletteName = palette ? palette.ten : "Tự phối";
      var imgSrc = resolveArtworkSrc(artwork);

      var isV1Study = artwork.version === 1 && !artwork.canvasData && allStudentArtworks.some(function (other) {
        return sameId(other.parentArtworkId, artwork.id);
      });

      var actionsHtml = '<div class="sv-artwork-actions">';
      actionsHtml += '<div class="sv-artwork-actions-primary">';
      actionsHtml += '<button class="btn btn-primary btn-sm" type="button" data-zoom-id="' + escapeHtml(artwork.id) + '">Chiêm ngưỡng</button>';
      if (artwork.status === "draft" || artwork.status === "revised") {
        actionsHtml += '<a class="btn btn-outline btn-sm" href="student-canvas.html?artworkId=' + encodeURIComponent(artwork.id) + '">Sửa vẽ</a>';
      }
      actionsHtml += "</div>";
      actionsHtml += '<div class="sv-artwork-actions-sub">';
      actionsHtml += '<button class="btn btn-ghost btn-sm" type="button" data-review-id="' + escapeHtml(artwork.id) + '">Nhận xét</button>';
      actionsHtml += '<button class="btn btn-ghost btn-sm" type="button" data-share-id="' + escapeHtml(artwork.id) + '">Chia sẻ</button>';
      actionsHtml += '<button class="btn btn-ghost btn-sm" type="button" data-archive-id="' + escapeHtml(artwork.id) + '">Lưu trữ</button>';
      actionsHtml += "</div></div>";

      card.innerHTML =
        '<div class="sv-artwork-thumb" data-zoom-id="' + escapeHtml(artwork.id) + '" role="button" tabindex="0" aria-label="Phóng to và chiếu đèn tác phẩm ' + escapeHtml(artwork.tieuDe) + '">' +
          '<div class="sv-artwork-frame-inner' + (isV1Study ? ' is-v1-study' : '') + '">' +
            '<img src="' + escapeHtml(imgSrc) + '" alt="' + escapeHtml(artwork.tieuDe) + '" loading="lazy">' +
            (isV1Study ? '<span class="sv-study-tag">Bản phác v1</span>' : '') +
          "</div>" +
          '<span class="sv-zoom-pill">🔍 Phóng to &amp; Đèn rọi</span>' +
        "</div>" +
        '<div class="sv-artwork-body">' +
          '<p class="sv-artwork-title">' + escapeHtml(artwork.tieuDe) + "</p>" +
          '<div class="sv-artwork-meta">' +
            statusBadge +
            '<span class="badge badge-stone">v' + escapeHtml(artwork.version || 1) + "</span>" +
            '<span class="badge badge-stone">' + escapeHtml(scoreText) + "</span>" +
          "</div>" +
          '<p class="muted small" style="margin:2px 0"><strong>Đề:</strong> ' + escapeHtml(assignmentName) + "</p>" +
          '<p class="muted small" style="margin:2px 0"><strong>Bộ màu:</strong> ' + escapeHtml(paletteName) + "</p>" +
          '<p class="muted small" style="margin:2px 0 10px">Cập nhật: ' + escapeHtml(formatDate(artwork.updatedAt)) + "</p>" +
          actionsHtml +
        "</div>";

      card.addEventListener("mousemove", function (e) {
        var rect = card.getBoundingClientRect();
        card.style.setProperty("--spot-x", (((e.clientX - rect.left) / rect.width) * 100).toFixed(1) + "%");
        card.style.setProperty("--spot-y", (((e.clientY - rect.top) / rect.height) * 100).toFixed(1) + "%");
      });

      container.appendChild(card);
    });

    container.querySelectorAll("[data-zoom-id]").forEach(function (el) {
      el.addEventListener("click", function () {
        openLightbox(el.getAttribute("data-zoom-id"));
      });
      if (el.getAttribute("role") === "button") {
        el.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openLightbox(el.getAttribute("data-zoom-id"));
          }
        });
      }
    });

    container.querySelectorAll("[data-review-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        showReviewModal(btn.getAttribute("data-review-id"));
      });
    });

    container.querySelectorAll("[data-share-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-share-id");
        var url = window.location.origin + "/student-canvas.html?artworkId=" + encodeURIComponent(id);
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
        apiPatch("artworks/" + encodeURIComponent(id), { status: "archived" }).then(function () {
          showToast("Đã lưu trữ tác phẩm.", "success");
          allArtworks = allArtworks.filter(function (a) { return !sameId(a.id, id); });
          renderGallery();
          renderCompareSection();
        }).catch(function (err) {
          showToast("Lỗi: " + err.message, "error");
        });
      });
    });
  }

  /* ---------- Lightbox Zoom & Spotlight ---------- */
  function applyLightboxTransform() {
    var frame = document.getElementById("lightbox-frame");
    var val = document.getElementById("lb-zoom-val");
    if (frame) {
      frame.style.transform = "translate(" + lbPanX + "px, " + lbPanY + "px) scale(" + lbZoom + ")";
    }
    if (val) val.textContent = Math.round(lbZoom * 100) + "%";
    document.querySelectorAll("#lightbox-modal [data-zoom]").forEach(function (btn) {
      btn.classList.toggle("is-active", Math.abs(Number(btn.getAttribute("data-zoom")) - lbZoom) < 0.05);
    });
  }

  function setLightboxZoom(nextZoom) {
    lbZoom = Math.max(0.8, Math.min(3.5, nextZoom));
    if (lbZoom <= 1) {
      lbPanX = 0;
      lbPanY = 0;
    }
    applyLightboxTransform();
  }

  function initLightboxControls() {
    var wrap = document.getElementById("lightbox-canvas-wrap");
    var stage = document.getElementById("lightbox-stage");

    document.getElementById("lb-zoom-in").addEventListener("click", function () {
      setLightboxZoom(lbZoom + 0.35);
    });
    document.getElementById("lb-zoom-out").addEventListener("click", function () {
      setLightboxZoom(lbZoom - 0.35);
    });
    document.querySelectorAll("#lightbox-modal [data-zoom]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setLightboxZoom(Number(btn.getAttribute("data-zoom")));
      });
    });

    document.querySelectorAll("#lightbox-modal [data-light-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var mode = btn.getAttribute("data-light-mode");
        stage.setAttribute("data-light", mode);
        document.querySelectorAll("#lightbox-modal [data-light-mode]").forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
        });
      });
    });

    wrap.addEventListener("wheel", function (e) {
      e.preventDefault();
      setLightboxZoom(lbZoom + (e.deltaY < 0 ? 0.2 : -0.2));
    }, { passive: false });

    wrap.addEventListener("pointerdown", function (e) {
      lbDragging = true;
      lbStartX = e.clientX - lbPanX;
      lbStartY = e.clientY - lbPanY;
      wrap.classList.add("is-dragging");
      wrap.setPointerCapture(e.pointerId);
    });

    wrap.addEventListener("pointermove", function (e) {
      var rect = wrap.getBoundingClientRect();
      wrap.style.setProperty("--lb-x", (((e.clientX - rect.left) / rect.width) * 100).toFixed(1) + "%");
      wrap.style.setProperty("--lb-y", (((e.clientY - rect.top) / rect.height) * 100).toFixed(1) + "%");
      if (!lbDragging || lbZoom <= 1) return;
      lbPanX = e.clientX - lbStartX;
      lbPanY = e.clientY - lbStartY;
      applyLightboxTransform();
    });

    var endDrag = function () {
      lbDragging = false;
      wrap.classList.remove("is-dragging");
    };
    wrap.addEventListener("pointerup", endDrag);
    wrap.addEventListener("pointercancel", endDrag);
  }

  function openLightbox(artworkId) {
    var artwork = allArtworks.find(function (a) { return sameId(a.id, artworkId); });
    if (!artwork) return;

    var review = allReviews.find(function (r) { return sameId(r.artworkId, artwork.id); });
    var assignment = allAssignments.find(function (a) { return sameId(a.id, artwork.assignmentId); });
    var palette = allPalettes.find(function (p) { return sameId(p.id, artwork.paletteId); });

    document.getElementById("lightbox-title").textContent = artwork.tieuDe;
    document.getElementById("lightbox-badge").textContent = "Phiên bản v" + (artwork.version || 1);

    var img = document.getElementById("lightbox-img");
    img.src = resolveArtworkSrc(artwork);
    img.alt = artwork.tieuDe;

    lbZoom = 1;
    lbPanX = 0;
    lbPanY = 0;
    applyLightboxTransform();

    var swatchesHtml = "";
    if (palette && Array.isArray(palette.colors)) {
      swatchesHtml = '<div><p class="small-caps" style="color:#BEB4A7;margin-bottom:6px">Bộ màu: ' + escapeHtml(palette.ten) + "</p>" +
        '<div class="sv-color-strip">' +
          palette.colors.map(function (c) {
            return '<span class="sv-color-dot" style="background:' + escapeHtml(c) + ';cursor:default" title="' + escapeHtml(c) + '"></span>';
          }).join("") +
        "</div></div>";
    }

    var displayScore = artwork.diem != null ? artwork.diem : (review ? review.diemTong : null);
    var scoreHtml = displayScore != null
      ? '<p style="font-family:var(--font-display);font-size:28px;font-weight:900;margin:0;color:#FAF6F0">' + escapeHtml(displayScore) + '/10</p>'
      : '<p class="muted" style="margin:0">Chưa chấm điểm</p>';

    var criteriaHtml = "";
    if (review && review.tieuChi) {
      var labels = { boCuc: "Bố cục", mauSac: "Màu sắc", phoiCanh: "Phối cảnh" };
      criteriaHtml = '<div class="action-group">' +
        Object.keys(review.tieuChi).map(function (k) {
          return '<span class="badge badge-indigo">' + (labels[k] || k) + ": " + escapeHtml(review.tieuChi[k]) + "/10</span>";
        }).join("") + "</div>";
    }

    var reviewHtml = review && review.nhanXet
      ? '<div class="sv-lightbox-quote"><p style="margin:0">"' + escapeHtml(review.nhanXet) + '"</p></div>'
      : '<p class="muted">Chưa có nhận xét của giáo viên.</p>';

    document.getElementById("lightbox-info").innerHTML =
      '<div>' + getStatusBadge(artwork.status) + ' <span class="muted small" style="margin-left:6px">' + escapeHtml(formatDate(artwork.updatedAt)) + "</span></div>" +
      '<div><p class="small-caps" style="color:#BEB4A7;margin-bottom:2px">Đề vẽ</p><p style="margin:0">' + escapeHtml(assignment ? assignment.tieuDe : "Sáng tác tự do") + "</p></div>" +
      swatchesHtml +
      '<div><p class="small-caps" style="color:#BEB4A7;margin-bottom:4px">Đánh giá</p>' + scoreHtml + criteriaHtml + "</div>" +
      '<div><p class="small-caps" style="color:#BEB4A7;margin-bottom:6px">Nhận xét giám tuyển</p>' + reviewHtml + "</div>" +
      '<p class="muted small" style="margin-top:auto">Mẹo: Lăn chuột trên tranh để phóng to/thu nhỏ, kéo ảnh để soi nét bút và đổi góc đèn rọi bên dưới.</p>';

    openModal("lightbox-modal");
  }

  /* ---------- Review Modal ---------- */
  function showReviewModal(artworkId) {
    var artwork = allArtworks.find(function (a) { return sameId(a.id, artworkId); });
    var review = allReviews.find(function (r) { return sameId(r.artworkId, artworkId); });

    var title = document.getElementById("review-modal-title");
    var body = document.getElementById("review-modal-body");
    title.textContent = artwork ? artwork.tieuDe : "Đánh giá tác phẩm";

    if (!review) {
      body.innerHTML = '<div class="state-empty"><span class="state-icon" aria-hidden="true">◌</span><p class="state-title">Chưa có nhận xét</p><p class="state-note">Giáo viên chưa chấm tác phẩm này.</p></div>';
    } else {
      var criteriaHtml = "";
      if (review.tieuChi) {
        var labels = { boCuc: "Bố cục", mauSac: "Màu sắc", phoiCanh: "Phối cảnh" };
        criteriaHtml = '<div style="display:flex;gap:10px;flex-wrap:wrap;margin:12px 0">' +
          Object.keys(review.tieuChi).map(function (key) {
            return '<span class="badge badge-indigo">' + (labels[key] || key) + ": " + escapeHtml(review.tieuChi[key]) + "/10</span>";
          }).join("") +
        "</div>";
      }

      var displayScore = artwork && artwork.diem != null ? artwork.diem : review.diemTong;
      var scoreHtml = displayScore != null
        ? '<p class="sv-kpi-value" style="font-size:28px;margin:4px 0">' + escapeHtml(displayScore) + "/10</p>"
        : '<p class="muted" style="margin:4px 0">Chưa có điểm tổng</p>';

      body.innerHTML =
        scoreHtml +
        criteriaHtml +
        '<div class="sv-compare-review" style="margin-top:14px">' +
          '<p style="margin:0">' + escapeHtml(review.nhanXet) + "</p>" +
          "<cite>— Giáo viên ArtCanvas</cite>" +
        "</div>";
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
      var review = allReviews.find(function (r) { return sameId(r.artworkId, pair.revised.id); }) ||
        allReviews.find(function (r) { return sameId(r.artworkId, pair.original.id); });
      var pairDiv = document.createElement("div");
      pairDiv.className = "sv-compare-pair";

      var reviewHtml = review
        ? '<div class="sv-compare-review"><p style="margin:0">' + escapeHtml(review.nhanXet) + "</p><cite>— Nhận xét giáo viên</cite></div>"
        : "";

      pairDiv.innerHTML =
        '<p class="sv-compare-title">Tác phẩm: ' + escapeHtml(pair.original.tieuDe) + " (v" + escapeHtml(pair.original.version || 1) + " → v" + escapeHtml(pair.revised.version || 2) + ")</p>" +
        '<div class="sv-compare-slider" id="compare-slider-' + idx + '">' +
          '<div class="sv-compare-layer sv-compare-before" id="compare-before-' + idx + '"></div>' +
          '<div class="sv-compare-layer sv-compare-after" id="compare-after-' + idx + '"></div>' +
          '<span class="sv-compare-tag left">Trước (v' + escapeHtml(pair.original.version || 1) + ")</span>" +
          '<span class="sv-compare-tag right">Sau sửa (v' + escapeHtml(pair.revised.version || 2) + ")</span>" +
          '<div class="sv-compare-handle" id="compare-handle-' + idx + '" role="slider" aria-label="Thanh trượt so sánh trước sau" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" tabindex="0"></div>' +
        "</div>" +
        reviewHtml;

      container.appendChild(pairDiv);
      initCompareSlider(idx, pair);
    });
  }

  function findComparePairs() {
    var pairs = [];
    allArtworks.forEach(function (a) {
      if (a.parentArtworkId != null) {
        var parent = allStudentArtworks.find(function (p) { return sameId(p.id, a.parentArtworkId); });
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

    var beforeSrc = resolveArtworkSrc(pair.original);
    var afterSrc = resolveArtworkSrc(pair.revised);
    var sameDemoAsset = beforeSrc === afterSrc;
    var beforeFilter = sameDemoAsset
      ? "filter:grayscale(0.9) sepia(0.28) contrast(1.14) brightness(0.9)"
      : "";
    var afterFilter = sameDemoAsset
      ? "filter:contrast(1.06) saturate(1.14)"
      : "";

    beforeLayer.innerHTML = '<img src="' + escapeHtml(beforeSrc) + '" alt="Bản gốc v' + escapeHtml(pair.original.version || 1) + '" style="' + beforeFilter + '">';
    afterLayer.innerHTML = '<img src="' + escapeHtml(afterSrc) + '" alt="Bản sửa v' + escapeHtml(pair.revised.version || 2) + '" style="' + afterFilter + '">';

    var isDragging = false;

    function updatePosition(clientX) {
      var rect = slider.getBoundingClientRect();
      var x = clientX - rect.left;
      var pct = Math.max(0, Math.min(100, (x / rect.width) * 100));
      afterLayer.style.clipPath = "inset(0 0 0 " + pct + "%)";
      handle.style.left = pct + "%";
      handle.setAttribute("aria-valuenow", String(Math.round(pct)));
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
      try { handle.releasePointerCapture(e.pointerId); } catch (ignored) {}
    });
    slider.addEventListener("click", function (e) {
      updatePosition(e.clientX);
    });
  }

  /* ---------- Helpers ---------- */
  function getStatusBadge(status) {
    var map = {
      draft: { cls: "badge-stone", label: "Nháp" },
      submitted: { cls: "badge-indigo", label: "Đã nộp" },
      graded: { cls: "badge-moss", label: "Đã chấm" },
      revised: { cls: "badge-vermilion", label: "Sửa lại" },
      archived: { cls: "badge-stone", label: "Lưu trữ" }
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
})();
