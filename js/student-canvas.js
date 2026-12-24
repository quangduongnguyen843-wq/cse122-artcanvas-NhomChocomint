/* ============================================================
   ArtCanvas — student-canvas.js
   Xưởng vẽ: Pointer Events, presets, palettes, guides, save/load.
   ============================================================ */
"use strict";

(function () {
  var user = getCurrentUser();
  var studentId = user && user.id ? Number(user.id) : null;

  var canvas, ctx, overlay, octx;
  var isDrawing = false;
  var lastX = 0, lastY = 0;
  var currentTool = "brush";
  var currentColor = "#1C1917";
  var brushSize = 4;
  var brushOpacity = 0.9;
  var brushHardness = 0.8;

  var undoStack = [];
  var redoStack = [];
  var maxStack = 40;

  var showGridThird = false;
  var showPerspective = false;

  var allPresets = [];
  var allPalettes = [];
  var currentArtworkId = null;

  var perspStep = -1;

  document.addEventListener("DOMContentLoaded", function () {
    canvas = document.getElementById("draw-canvas");
    ctx = canvas.getContext("2d");
    overlay = document.getElementById("guide-overlay");
    octx = overlay.getContext("2d");

    resizeCanvas();
    initTools();
    initSliders();
    initGuideButtons();
    initPerspectiveDemo();
    initSaveButtons();
    loadServerData();

    var params = new URLSearchParams(window.location.search);
    var artworkId = params.get("artworkId");
    if (artworkId) {
      currentArtworkId = artworkId;
      loadArtwork(artworkId);
    }

    saveState();
  });

  window.addEventListener("resize", function () {
    resizeCanvas();
    drawOverlay();
  });

  function resizeCanvas() {
    var frame = document.getElementById("canvas-frame");
    var w = frame.clientWidth;
    var h = Math.round(w * 2 / 3);
    canvas.width = w;
    canvas.height = h;
    overlay.width = w;
    overlay.height = h;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawOverlay();
  }

  /* ---------- Drawing ---------- */
  function initTools() {
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointerleave", onPointerUp);

    document.getElementById("tool-brush").addEventListener("click", function () {
      setTool("brush");
    });
    document.getElementById("tool-eraser").addEventListener("click", function () {
      setTool("eraser");
    });

    var colorPicker = document.getElementById("color-picker");
    colorPicker.addEventListener("input", function () {
      currentColor = colorPicker.value;
      document.getElementById("color-hex-label").textContent = currentColor.toUpperCase();
    });
  }

  function setTool(tool) {
    currentTool = tool;
    document.getElementById("tool-brush").classList.toggle("is-active", tool === "brush");
    document.getElementById("tool-eraser").classList.toggle("is-active", tool === "eraser");
    document.getElementById("tool-brush").setAttribute("aria-pressed", tool === "brush");
    document.getElementById("tool-eraser").setAttribute("aria-pressed", tool === "eraser");
  }

  function getCanvasPos(e) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height)
    };
  }

  function onPointerDown(e) {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    isDrawing = true;
    var pos = getCanvasPos(e);
    lastX = pos.x;
    lastY = pos.y;
    drawDot(pos.x, pos.y);
  }

  function onPointerMove(e) {
    if (!isDrawing) return;
    e.preventDefault();
    var pos = getCanvasPos(e);
    drawLine(lastX, lastY, pos.x, pos.y);
    lastX = pos.x;
    lastY = pos.y;
  }

  function onPointerUp(e) {
    if (!isDrawing) return;
    isDrawing = false;
    canvas.releasePointerCapture(e.pointerId);
    saveState();
  }

  function drawDot(x, y) {
    ctx.save();
    if (currentTool === "eraser") {
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = brushOpacity;
      ctx.fillStyle = currentColor;
      ctx.beginPath();
      var r = brushSize / 2;
      var inner = r * brushHardness;
      if (brushHardness >= 0.95) {
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        var gradient = ctx.createRadialGradient(x, y, inner, x, y, r);
        gradient.addColorStop(0, currentColor);
        gradient.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = gradient;
        ctx.globalAlpha = brushOpacity;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawLine(x0, y0, x1, y1) {
    ctx.save();
    if (currentTool === "eraser") {
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = brushSize;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = brushOpacity;
      ctx.strokeStyle = currentColor;
      ctx.lineWidth = brushSize;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (brushHardness < 0.5) {
        ctx.shadowBlur = brushSize * (1 - brushHardness);
        ctx.shadowColor = currentColor;
      }
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- Undo / Redo ---------- */
  function saveState() {
    undoStack.push(canvas.toDataURL());
    if (undoStack.length > maxStack) undoStack.shift();
    redoStack = [];
  }

  function initSliders() {
    var sizeSlider = document.getElementById("brush-size");
    var opacitySlider = document.getElementById("brush-opacity");
    var hardnessSlider = document.getElementById("brush-hardness");

    sizeSlider.addEventListener("input", function () {
      brushSize = Number(sizeSlider.value);
      document.getElementById("brush-size-val").textContent = brushSize;
    });
    opacitySlider.addEventListener("input", function () {
      brushOpacity = Number(opacitySlider.value) / 100;
      document.getElementById("brush-opacity-val").textContent = opacitySlider.value + "%";
    });
    hardnessSlider.addEventListener("input", function () {
      brushHardness = Number(hardnessSlider.value) / 100;
      document.getElementById("brush-hardness-val").textContent = hardnessSlider.value + "%";
    });

    document.getElementById("btn-undo").addEventListener("click", function () {
      if (undoStack.length <= 1) return;
      redoStack.push(undoStack.pop());
      restoreState(undoStack[undoStack.length - 1]);
    });
    document.getElementById("btn-redo").addEventListener("click", function () {
      if (redoStack.length === 0) return;
      var state = redoStack.pop();
      undoStack.push(state);
      restoreState(state);
    });
    document.getElementById("btn-clear").addEventListener("click", function () {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      saveState();
      drawOverlay();
    });
  }

  function restoreState(dataUrl) {
    var img = new Image();
    img.onload = function () {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      drawOverlay();
    };
    img.src = dataUrl;
  }

  /* ---------- Guide overlay ---------- */
  function initGuideButtons() {
    document.getElementById("btn-grid-third").addEventListener("click", function () {
      showGridThird = !showGridThird;
      this.classList.toggle("is-active", showGridThird);
      this.setAttribute("aria-pressed", showGridThird);
      drawOverlay();
    });
    document.getElementById("btn-perspective").addEventListener("click", function () {
      showPerspective = !showPerspective;
      this.classList.toggle("is-active", showPerspective);
      this.setAttribute("aria-pressed", showPerspective);
      drawOverlay();
    });
  }

  function drawOverlay() {
    octx.clearRect(0, 0, overlay.width, overlay.height);
    var w = overlay.width;
    var h = overlay.height;

    if (showGridThird) {
      octx.save();
      octx.strokeStyle = "rgba(194, 65, 12, 0.55)";
      octx.lineWidth = 1;
      octx.setLineDash([6, 4]);
      for (var i = 1; i <= 2; i++) {
        octx.beginPath();
        octx.moveTo(w * i / 3, 0);
        octx.lineTo(w * i / 3, h);
        octx.stroke();
        octx.beginPath();
        octx.moveTo(0, h * i / 3);
        octx.lineTo(w, h * i / 3);
        octx.stroke();
      }
      octx.setLineDash([]);
      octx.fillStyle = "rgba(194, 65, 12, 0.7)";
      for (var gi = 1; gi <= 2; gi++) {
        for (var gj = 1; gj <= 2; gj++) {
          octx.beginPath();
          octx.arc(w * gi / 3, h * gj / 3, 4, 0, Math.PI * 2);
          octx.fill();
        }
      }
      octx.restore();
    }

    if (showPerspective) {
      octx.save();
      var horizonY = h * 0.4;
      var vpX = w * 0.5;

      octx.strokeStyle = "rgba(30, 58, 95, 0.5)";
      octx.lineWidth = 1.5;
      octx.setLineDash([8, 5]);
      octx.beginPath();
      octx.moveTo(0, horizonY);
      octx.lineTo(w, horizonY);
      octx.stroke();

      octx.setLineDash([]);
      octx.fillStyle = "rgba(194, 65, 12, 0.8)";
      octx.beginPath();
      octx.arc(vpX, horizonY, 6, 0, Math.PI * 2);
      octx.fill();

      octx.strokeStyle = "rgba(30, 58, 95, 0.3)";
      octx.lineWidth = 1;
      octx.setLineDash([4, 4]);
      var corners = [[0, 0], [w, 0], [0, h], [w, h]];
      corners.forEach(function (c) {
        octx.beginPath();
        octx.moveTo(c[0], c[1]);
        octx.lineTo(vpX, horizonY);
        octx.stroke();
      });
      octx.restore();
    }
  }

  /* ---------- Perspective demo ---------- */
  function initPerspectiveDemo() {
    var demo = document.getElementById("perspective-demo");
    document.getElementById("btn-perspective-demo").addEventListener("click", function () {
      demo.hidden = false;
      perspStep = 0;
      updatePerspectiveStep();
    });
    document.getElementById("persp-close").addEventListener("click", function () {
      demo.hidden = true;
      perspStep = -1;
      updatePerspectiveStep();
    });
    document.getElementById("persp-next").addEventListener("click", function () {
      if (perspStep < 3) perspStep++;
      updatePerspectiveStep();
    });
    document.getElementById("persp-prev").addEventListener("click", function () {
      if (perspStep > 0) perspStep--;
      updatePerspectiveStep();
    });
  }

  function updatePerspectiveStep() {
    var steps = document.querySelectorAll(".sv-persp-step");
    steps.forEach(function (el) {
      var s = Number(el.getAttribute("data-step"));
      el.classList.toggle("is-active", s <= perspStep);
    });

    octx.clearRect(0, 0, overlay.width, overlay.height);
    var w = overlay.width;
    var h = overlay.height;
    var horizonY = h * 0.4;
    var vpX = w * 0.5;

    if (perspStep >= 0) {
      octx.save();
      octx.strokeStyle = "rgba(30, 58, 95, 0.6)";
      octx.lineWidth = 2;
      octx.beginPath();
      octx.moveTo(0, horizonY);
      octx.lineTo(w, horizonY);
      octx.stroke();
      octx.restore();
    }

    if (perspStep >= 1) {
      octx.save();
      octx.fillStyle = "rgba(194, 65, 12, 0.85)";
      octx.beginPath();
      octx.arc(vpX, horizonY, 7, 0, Math.PI * 2);
      octx.fill();
      octx.fillStyle = "rgba(194, 65, 12, 0.9)";
      octx.font = "12px Inter, sans-serif";
      octx.fillText("Điểm tụ", vpX + 12, horizonY - 8);
      octx.restore();
    }

    if (perspStep >= 2) {
      octx.save();
      octx.strokeStyle = "rgba(30, 58, 95, 0.4)";
      octx.lineWidth = 1;
      octx.setLineDash([5, 4]);
      var corners = [[0, 0], [w, 0], [0, h], [w, h]];
      corners.forEach(function (c) {
        octx.beginPath();
        octx.moveTo(c[0], c[1]);
        octx.lineTo(vpX, horizonY);
        octx.stroke();
      });
      octx.restore();
    }

    if (perspStep >= 3) {
      octx.save();
      octx.fillStyle = "rgba(30, 58, 95, 0.15)";
      octx.beginPath();
      octx.moveTo(w * 0.3, h);
      octx.lineTo(vpX - 20, horizonY + 10);
      octx.lineTo(vpX + 20, horizonY + 10);
      octx.lineTo(w * 0.7, h);
      octx.closePath();
      octx.fill();

      octx.fillStyle = "rgba(30, 58, 95, 0.1)";
      octx.beginPath();
      octx.moveTo(w * 0.15, h);
      octx.lineTo(vpX - 50, horizonY + 30);
      octx.lineTo(vpX - 30, horizonY + 30);
      octx.lineTo(w * 0.35, h);
      octx.closePath();
      octx.fill();

      octx.fillStyle = "rgba(63, 98, 18, 0.12)";
      octx.fillRect(w * 0.1, horizonY + 20, w * 0.15, h * 0.15);
      octx.restore();
    }
  }

  /* ---------- Server data ---------- */
  function loadServerData() {
    Promise.all([
      apiGet("brushPresets", { status: "active" }).catch(function () { return []; }),
      apiGet("colorPalettes", { status: "active" }).catch(function () { return []; })
    ]).then(function (results) {
      allPresets = results[0] || [];
      allPalettes = results[1] || [];
      renderPresets();
      renderPalettes();
    });
  }

  function renderPresets() {
    var container = document.getElementById("preset-list");
    container.innerHTML = "";

    if (allPresets.length === 0) {
      container.innerHTML = '<span class="muted small">Chưa có preset.</span>';
      return;
    }

    allPresets.forEach(function (preset) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sv-tool-btn";
      btn.textContent = preset.ten;
      btn.setAttribute("aria-label", "Preset: " + preset.ten);
      btn.addEventListener("click", function () {
        applyPreset(preset);
        container.querySelectorAll(".sv-tool-btn").forEach(function (b) { b.classList.remove("is-active"); });
        btn.classList.add("is-active");
      });
      container.appendChild(btn);
    });
  }

  function applyPreset(preset) {
    if (!preset.params) return;
    var p = preset.params;
    if (p.size != null) {
      brushSize = p.size;
      document.getElementById("brush-size").value = brushSize;
      document.getElementById("brush-size-val").textContent = brushSize;
    }
    if (p.opacity != null) {
      brushOpacity = p.opacity;
      document.getElementById("brush-opacity").value = Math.round(brushOpacity * 100);
      document.getElementById("brush-opacity-val").textContent = Math.round(brushOpacity * 100) + "%";
    }
    if (p.hardness != null) {
      brushHardness = p.hardness;
      document.getElementById("brush-hardness").value = Math.round(brushHardness * 100);
      document.getElementById("brush-hardness-val").textContent = Math.round(brushHardness * 100) + "%";
    }
  }

  function renderPalettes() {
    var container = document.getElementById("palette-list");
    container.innerHTML = "";

    if (allPalettes.length === 0) {
      container.innerHTML = '<div class="state-empty"><span class="state-icon" aria-hidden="true">◌</span><p class="state-title">Chưa có bộ màu</p><p class="state-note">Admin sẽ thêm bộ màu trong trang Cấu hình Danh mục.</p></div>';
      return;
    }

    allPalettes.forEach(function (palette) {
      var card = document.createElement("div");
      card.className = "palette palette-card sv-palette-card";

      var swatchesHtml = '<div class="palette-swatches">';
      palette.colors.forEach(function (color) {
        swatchesHtml += '<span style="background:' + color + '" title="' + color + '"></span>';
      });
      swatchesHtml += '</div>';

      var dotsHtml = '<div class="sv-color-strip">';
      palette.colors.forEach(function (color) {
        dotsHtml += '<span class="sv-color-dot" style="background:' + color + '" data-color="' + color + '" title="' + color + '" tabindex="0" role="button" aria-label="Chọn màu ' + color + '"></span>';
      });
      dotsHtml += '</div>';

      card.innerHTML =
        swatchesHtml +
        '<div class="palette-meta">' +
          '<p class="palette-name">' + escapeHtml(palette.ten) + "</p>" +
          '<p class="muted small" style="margin:2px 0 0">' + escapeHtml(palette.nguonGoc || "") + "</p>" +
          dotsHtml +
        "</div>";

      card.querySelectorAll(".sv-color-dot").forEach(function (dot) {
        dot.addEventListener("click", function (e) {
          e.stopPropagation();
          selectColor(dot.getAttribute("data-color"), card);
        });
        dot.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            selectColor(dot.getAttribute("data-color"), card);
          }
        });
      });

      container.appendChild(card);
    });
  }

  function selectColor(color, paletteCard) {
    currentColor = color;
    document.getElementById("color-picker").value = color;
    document.getElementById("color-hex-label").textContent = color.toUpperCase();

    document.querySelectorAll(".sv-palette-card").forEach(function (c) { c.classList.remove("is-selected"); });
    document.querySelectorAll(".sv-color-dot").forEach(function (d) { d.classList.remove("is-active"); });
    if (paletteCard) paletteCard.classList.add("is-selected");
    var activeDot = document.querySelector('.sv-color-dot[data-color="' + color + '"]');
    if (activeDot) activeDot.classList.add("is-active");
  }

  /* ---------- Save / Load ---------- */
  function initSaveButtons() {
    document.getElementById("btn-save-draft").addEventListener("click", function () {
      saveArtwork("draft");
    });
    document.getElementById("btn-save-final").addEventListener("click", function () {
      saveArtwork("submitted");
    });
    document.getElementById("btn-download-png").addEventListener("click", function () {
      downloadPNG();
    });
  }

  function saveArtwork(status) {
    if (!studentId) {
      showToast("Vui lòng đăng nhập để lưu tác phẩm.", "error");
      return;
    }

    var canvasData = canvas.toDataURL("image/png");
    var payload = {
      studentId: studentId,
      tieuDe: status === "submitted" ? "Tác phẩm hoàn thiện" : "Bản nháp",
      canvasData: canvasData,
      status: status,
      updatedAt: new Date().toISOString()
    };

    var promise;
    if (currentArtworkId) {
      promise = apiPatch("artworks/" + currentArtworkId, payload);
    } else {
      payload.version = 1;
      payload.parentArtworkId = null;
      payload.createdAt = new Date().toISOString();
      promise = apiPost("artworks", payload);
    }

    promise.then(function (result) {
      if (result && result.id) currentArtworkId = result.id;
      showToast(status === "draft" ? "Đã lưu bản nháp." : "Đã lưu và nộp tác phẩm!", "success");
    }).catch(function (err) {
      showToast("Lỗi lưu tác phẩm: " + err.message, "error");
    });
  }

  function loadArtwork(artworkId) {
    apiGet("artworks/" + artworkId).then(function (artwork) {
      if (!artwork || !artwork.canvasData) {
        showToast("Không tìm thấy dữ liệu tranh.", "warning");
        return;
      }
      currentArtworkId = artwork.id;
      var img = new Image();
      img.onload = function () {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        saveState();
        drawOverlay();
        showToast("Đã tải tranh: " + (artwork.tieuDe || ""), "info");
      };
      img.src = artwork.canvasData;
    }).catch(function (err) {
      showToast("Lỗi tải tranh: " + err.message, "error");
    });
  }

  function downloadPNG() {
    var link = document.createElement("a");
    link.download = "artcanvas-" + Date.now() + ".png";
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("Đã tải ảnh PNG (không dính lưới).", "success");
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
})();
