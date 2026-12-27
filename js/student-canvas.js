/* ============================================================
   ArtCanvas — js/student-canvas.js
   Xưởng vẽ chi tiết: Bút/Tẩy/Hình khối/Đổ màu/Hút màu, tông giấy,
   3 lưới hướng dẫn, Preset nét bút, Bộ màu kinh điển, lưu nháp/hoàn thiện.
   ============================================================ */
"use strict";

(function () {
  var user = getCurrentUser();
  var studentId = user && user.role === "student" && user.id != null ? user.id : 4;
  var sameId = function (a, b) { return a != null && b != null && String(a) === String(b); };

  var canvas, ctx, previewCanvas, pctx, overlay, octx;
  var isDrawing = false;
  var startX = 0, startY = 0, lastX = 0, lastY = 0;

  var currentTool = "brush";
  var currentColor = "#1C1917";
  var paperColor = "#FFFFFF";
  var brushSize = 4;
  var brushOpacity = 0.9;
  var brushHardness = 0.8;
  var currentBrushType = "ink";

  var undoStack = [];
  var redoStack = [];
  var maxStack = 35;

  var showGridThird = false;
  var showGridDiag = false;
  var showPerspective = false;
  var vpXRatio = 0.5;
  var vpYRatio = 0.4;

  var allPresets = [];
  var allPalettes = [];
  var allAssignments = [];
  var selectedPresetId = null;
  var selectedPaletteId = null;
  var currentArtworkId = null;
  var perspStep = -1;
  var strokePoints = [];

  var recentColors = ["#1C1917", "#1E3A5F", "#C2410C", "#3F6212", "#F2C14E", "#E8B4B8"];

  var TOOL_LABELS = {
    brush: "Bút vẽ",
    eraser: "Tẩy",
    line: "Đường thẳng",
    rect: "Hình chữ nhật",
    circle: "Hình tròn",
    fill: "Đổ màu",
    eyedropper: "Hút màu"
  };

  document.addEventListener("DOMContentLoaded", function () {
    canvas = document.getElementById("draw-canvas");
    ctx = canvas.getContext("2d", { willReadFrequently: true });
    previewCanvas = document.getElementById("preview-overlay");
    pctx = previewCanvas.getContext("2d");
    overlay = document.getElementById("guide-overlay");
    octx = overlay.getContext("2d");

    fillPaperBackground(paperColor);
    initTools();
    initSliders();
    initPaperAndZoom();
    initGuideButtons();
    initPerspectiveDemo();
    initSaveButtons();
    initKeyboardShortcuts();
    initFullscreen();
    renderRecentColors();
    updateBrushSample();
    updateCanvasCursor();
    initColorMixer();
    loadServerData();

    var params = new URLSearchParams(window.location.search);
    var artworkId = params.get("artworkId");
    var advisorTitle = params.get("advisorTitle");
    if (artworkId) {
      currentArtworkId = artworkId;
      loadArtwork(artworkId);
    } else if (advisorTitle) {
      var titleInp = document.getElementById("artwork-title-input");
      if (titleInp) titleInp.value = advisorTitle;
      if (typeof showToast === "function") showToast('Đã nạp đề tài AI-3: "' + advisorTitle + '"', "info");
    }

    saveState();
  });

  function fillPaperBackground(color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  /* ---------- Tools & Pointer Drawing ---------- */
  function initTools() {
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);

    document.querySelectorAll("[data-tool]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setTool(btn.getAttribute("data-tool"));
      });
    });

    var colorPicker = document.getElementById("color-picker");
    colorPicker.addEventListener("input", function () {
      applyColor(colorPicker.value, false);
    });
    colorPicker.addEventListener("change", function () {
      applyColor(colorPicker.value, true);
    });
  }

  function setTool(tool) {
    if (!TOOL_LABELS[tool]) return;
    currentTool = tool;
    document.querySelectorAll("[data-tool]").forEach(function (btn) {
      var active = btn.getAttribute("data-tool") === tool;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    var statusTool = document.getElementById("status-tool");
    if (statusTool) statusTool.textContent = TOOL_LABELS[tool];
    updateCanvasCursor();
  }

  /* Con trỏ hình tròn nhỏ (thay dấu + crosshair vướng mắt) */
  function updateCanvasCursor() {
    if (!canvas) return;
    if (currentTool === "eyedropper") {
      canvas.style.cursor = "copy";
      return;
    }
    var displayScale = 1;
    var rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && canvas.width > 0) {
      displayScale = rect.width / canvas.width;
    }
    var d = Math.round(Math.max(8, Math.min(32, brushSize * displayScale)));
    var pad = 4;
    var box = d + pad * 2;
    var c = box / 2;
    var r = Math.max(3, d / 2);
    var outerStroke = currentTool === "eraser" ? "rgba(24,24,27,0.75)" : "rgba(24,24,27,0.55)";
    var fill = currentTool === "eraser" ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.08)";
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + box + '" height="' + box + '" viewBox="0 0 ' + box + ' ' + box + '">' +
      '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="' + fill + '" stroke="' + outerStroke + '" stroke-width="1.2"/>' +
      '<circle cx="' + c + '" cy="' + c + '" r="' + Math.max(1, r - 1) + '" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="0.9"/>' +
      '</svg>';
    var encoded = "data:image/svg+xml," + encodeURIComponent(svg);
    canvas.style.cursor = 'url("' + encoded + '") ' + Math.round(c) + " " + Math.round(c) + ", auto";
  }

  function applyColor(hex, pushRecent) {
    currentColor = hex.toUpperCase();
    document.getElementById("color-picker").value = currentColor;
    document.getElementById("color-hex-label").textContent = currentColor;
    updateBrushSample();
    if (pushRecent) {
      recentColors = [currentColor].concat(recentColors.filter(function (c) { return c.toUpperCase() !== currentColor; })).slice(0, 8);
      renderRecentColors();
    }
  }

  function renderRecentColors() {
    var box = document.getElementById("recent-colors");
    if (!box) return;
    box.innerHTML = "";
    recentColors.forEach(function (hex) {
      var dot = document.createElement("button");
      dot.type = "button";
      dot.className = "sv-color-dot" + (hex.toUpperCase() === currentColor.toUpperCase() ? " is-active" : "");
      dot.style.background = hex;
      dot.title = "Màu " + hex;
      dot.setAttribute("aria-label", "Chọn màu " + hex);
      dot.addEventListener("click", function () {
        applyColor(hex, false);
        renderRecentColors();
      });
      box.appendChild(dot);
    });
  }

  function updateBrushSample() {
    var dot = document.getElementById("brush-dot-sample");
    if (!dot) return;
    var size = Math.min(26, Math.max(2, brushSize));
    dot.style.width = size + "px";
    dot.style.height = size + "px";
    dot.style.background = currentTool === "eraser" ? "#FFFFFF" : currentColor;
    dot.style.border = currentTool === "eraser" ? "1px solid #1C1917" : "none";
    dot.style.opacity = String(currentTool === "eraser" ? 1 : brushOpacity);
  }

  function getCanvasPos(e) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(canvas.width, (e.clientX - rect.left) * (canvas.width / rect.width))),
      y: Math.max(0, Math.min(canvas.height, (e.clientY - rect.top) * (canvas.height / rect.height)))
    };
  }

  function onPointerDown(e) {
    e.preventDefault();
    var pos = getCanvasPos(e);
    updateCoords(pos);

    if (currentTool === "eyedropper") {
      pickColorAt(Math.floor(pos.x), Math.floor(pos.y));
      return;
    }

    if (currentTool === "fill") {
      floodFill(Math.floor(pos.x), Math.floor(pos.y), currentColor);
      saveState();
      return;
    }

    canvas.setPointerCapture(e.pointerId);
    isDrawing = true;
    startX = pos.x;
    startY = pos.y;
    lastX = pos.x;
    lastY = pos.y;

    if (currentTool === "brush" || currentTool === "eraser") {
      applyColor(currentColor, true);
      strokePoints = [{ x: pos.x, y: pos.y }];
      if (currentTool === "brush") {
        renderSmoothStroke(pctx, strokePoints, true);
      } else {
        drawDot(pos.x, pos.y);
      }
    }
  }

  function onPointerMove(e) {
    var pos = getCanvasPos(e);
    updateCoords(pos);
    if (!isDrawing) return;
    e.preventDefault();

    if (currentTool === "brush" || currentTool === "eraser") {
      var events = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [e];
      if (!events || events.length === 0) events = [e];
      for (var i = 0; i < events.length; i++) {
        var pt = getCanvasPos(events[i]);
        var prev = strokePoints[strokePoints.length - 1];
        if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 1.2) {
          strokePoints.push(pt);
          if (currentTool === "eraser") {
            drawLine(lastX, lastY, pt.x, pt.y);
          }
          lastX = pt.x;
          lastY = pt.y;
        }
      }
      if (currentTool === "brush") {
        renderSmoothStroke(pctx, strokePoints, true);
      }
    } else if (currentTool === "line" || currentTool === "rect" || currentTool === "circle") {
      pctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
      drawShape(pctx, currentTool, startX, startY, pos.x, pos.y);
    }
  }

  function onPointerUp(e) {
    if (!isDrawing) return;
    var pos = getCanvasPos(e);
    isDrawing = false;
    try { canvas.releasePointerCapture(e.pointerId); } catch (ignored) {}

    if (currentTool === "brush" && strokePoints.length > 0) {
      pctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
      renderSmoothStroke(ctx, strokePoints, false);
      strokePoints = [];
    } else if (currentTool === "eraser") {
      strokePoints = [];
    } else if (currentTool === "line" || currentTool === "rect" || currentTool === "circle") {
      pctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
      drawShape(ctx, currentTool, startX, startY, pos.x, pos.y);
      applyColor(currentColor, true);
    }
    saveState();
  }

  /* Vẽ đường cong Bézier bậc 2 mượt, độ mờ đồng đều (không bị gãy khúc hay đè màu) */
  function renderSmoothStroke(targetCtx, points, clearFirst) {
    if (!points || points.length === 0) return;
    if (clearFirst) {
      targetCtx.clearRect(0, 0, targetCtx.canvas.width, targetCtx.canvas.height);
    }
    targetCtx.save();
    targetCtx.lineCap = currentBrushType === "oil" ? "square" : "round";
    targetCtx.lineJoin = "round";
    targetCtx.strokeStyle = currentColor;
    targetCtx.fillStyle = currentColor;

    var alpha = brushOpacity;
    var size = Math.max(1, brushSize);
    if (currentBrushType === "pencil") {
      // Nét chì mềm mịn, đều và liền mạch (như bút chì thật)
      alpha = brushOpacity * 0.88;
      targetCtx.shadowBlur = Math.max(0.6, size * 0.25);
      targetCtx.shadowColor = currentColor;
    } else if (currentBrushType === "ink") {
      // Bút mực nét sắc, đều và đậm rõ
      alpha = Math.min(1, brushOpacity + 0.08);
      targetCtx.shadowBlur = 0;
    } else if (currentBrushType === "highlighter") {
      // Bút dạ quang bản rộng, trong suốt
      alpha = Math.min(0.4, brushOpacity);
      targetCtx.lineCap = "butt";
      targetCtx.shadowBlur = 0;
    } else if (currentBrushType === "pastel") {
      // Phấn tiên mềm, mép mịn như phấn
      alpha = Math.min(0.75, brushOpacity);
      targetCtx.shadowBlur = Math.max(2.5, size * 0.55);
      targetCtx.shadowColor = currentColor;
    } else if (currentBrushType === "airbrush") {
      // Cọ phun mịn, tỏa sương nhẹ
      alpha = Math.min(0.45, brushOpacity);
      targetCtx.shadowBlur = Math.max(6, size * 0.95);
      targetCtx.shadowColor = currentColor;
    } else if (currentBrushType === "calligraphy") {
      // Bút lông thư pháp nét mềm và tròn trịa
      alpha = Math.min(0.95, brushOpacity);
      targetCtx.shadowBlur = Math.max(0.8, size * 0.16);
      targetCtx.shadowColor = currentColor;
    } else if (currentBrushType === "watercolor") {
      alpha = Math.min(0.65, brushOpacity);
      targetCtx.shadowBlur = Math.max(2, size * (0.9 - brushHardness * 0.5));
      targetCtx.shadowColor = currentColor;
    } else if (brushHardness < 0.7) {
      targetCtx.shadowBlur = size * (0.7 - brushHardness) * 0.9;
      targetCtx.shadowColor = currentColor;
    }

    targetCtx.globalAlpha = alpha;
    targetCtx.lineWidth = size;

    if (points.length === 1) {
      targetCtx.beginPath();
      targetCtx.arc(points[0].x, points[0].y, size / 2, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
      return;
    }

    targetCtx.beginPath();
    targetCtx.moveTo(points[0].x, points[0].y);
    if (points.length === 2) {
      targetCtx.lineTo(points[1].x, points[1].y);
    } else {
      for (var i = 1; i < points.length - 1; i++) {
        var midX = (points[i].x + points[i + 1].x) / 2;
        var midY = (points[i].y + points[i + 1].y) / 2;
        targetCtx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
      }
      var last = points[points.length - 1];
      targetCtx.lineTo(last.x, last.y);
    }
    targetCtx.stroke();
    targetCtx.restore();
  }

  function updateCoords(pos) {
    var el = document.getElementById("status-coords");
    if (el) el.textContent = Math.round(pos.x) + ", " + Math.round(pos.y);
  }

  function drawDot(x, y) {
    ctx.save();
    if (currentTool === "eraser") {
      ctx.globalAlpha = 1;
      ctx.fillStyle = paperColor;
      ctx.beginPath();
      ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (currentBrushType === "pencil") {
      ctx.globalAlpha = brushOpacity * 0.85;
      ctx.fillStyle = currentColor;
      var grains = Math.max(3, Math.round(brushSize));
      for (var i = 0; i < grains; i++) {
        var angle = Math.random() * Math.PI * 2;
        var dist = Math.random() * (brushSize / 2);
        ctx.beginPath();
        ctx.arc(x + Math.cos(angle) * dist, y + Math.sin(angle) * dist, Math.max(0.7, brushSize * 0.22), 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.globalAlpha = brushOpacity;
      ctx.fillStyle = currentColor;
      var r = brushSize / 2;
      if (brushHardness >= 0.9) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        var gradient = ctx.createRadialGradient(x, y, r * brushHardness, x, y, r);
        gradient.addColorStop(0, currentColor);
        gradient.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawLine(x0, y0, x1, y1) {
    if (currentBrushType === "pencil" && currentTool === "brush") {
      var dist = Math.hypot(x1 - x0, y1 - y0);
      var steps = Math.max(1, Math.ceil(dist / 2));
      for (var i = 0; i <= steps; i++) {
        var t = i / steps;
        drawDot(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
      }
      return;
    }

    ctx.save();
    if (currentTool === "eraser") {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = paperColor;
    } else {
      ctx.globalAlpha = brushOpacity;
      ctx.strokeStyle = currentColor;
      if (brushHardness < 0.5) {
        ctx.shadowBlur = brushSize * (1 - brushHardness);
        ctx.shadowColor = currentColor;
      }
    }
    ctx.lineWidth = brushSize;
    ctx.lineCap = currentBrushType === "oil" ? "square" : "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.restore();
  }

  function drawShape(targetCtx, tool, x0, y0, x1, y1) {
    var fillShapes = document.getElementById("shape-fill-toggle").checked;
    targetCtx.save();
    targetCtx.globalAlpha = brushOpacity;
    targetCtx.strokeStyle = currentColor;
    targetCtx.fillStyle = currentColor;
    targetCtx.lineWidth = Math.max(1, brushSize);
    targetCtx.lineCap = "round";
    targetCtx.lineJoin = "round";

    if (tool === "line") {
      targetCtx.beginPath();
      targetCtx.moveTo(x0, y0);
      targetCtx.lineTo(x1, y1);
      targetCtx.stroke();
    } else if (tool === "rect") {
      var rx = Math.min(x0, x1);
      var ry = Math.min(y0, y1);
      var rw = Math.abs(x1 - x0);
      var rh = Math.abs(y1 - y0);
      if (fillShapes) targetCtx.fillRect(rx, ry, rw, rh);
      else targetCtx.strokeRect(rx, ry, rw, rh);
    } else if (tool === "circle") {
      var cx = (x0 + x1) / 2;
      var cy = (y0 + y1) / 2;
      var radX = Math.abs(x1 - x0) / 2;
      var radY = Math.abs(y1 - y0) / 2;
      targetCtx.beginPath();
      targetCtx.ellipse(cx, cy, Math.max(1, radX), Math.max(1, radY), 0, 0, Math.PI * 2);
      if (fillShapes) targetCtx.fill();
      else targetCtx.stroke();
    }
    targetCtx.restore();
  }

  function pickColorAt(px, py) {
    var x = Math.max(0, Math.min(canvas.width - 1, px));
    var y = Math.max(0, Math.min(canvas.height - 1, py));
    var data = ctx.getImageData(x, y, 1, 1).data;
    var hex = "#" + [data[0], data[1], data[2]].map(function (v) {
      return v.toString(16).padStart(2, "0");
    }).join("");
    applyColor(hex, true);
    setTool("brush");
    showToast("Đã hút màu " + hex.toUpperCase(), "info");
  }

  function hexToRgb(hex) {
    var clean = hex.replace("#", "");
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16)
    ];
  }

  function floodFill(startPx, startPy, fillHex) {
    var w = canvas.width;
    var h = canvas.height;
    var sx = Math.max(0, Math.min(w - 1, startPx));
    var sy = Math.max(0, Math.min(h - 1, startPy));
    var imgData = ctx.getImageData(0, 0, w, h);
    var data = imgData.data;
    var startIdx = (sy * w + sx) * 4;
    var tr = data[startIdx], tg = data[startIdx + 1], tb = data[startIdx + 2];
    var rgb = hexToRgb(fillHex);
    if (Math.abs(tr - rgb[0]) < 4 && Math.abs(tg - rgb[1]) < 4 && Math.abs(tb - rgb[2]) < 4) return;

    var tolerance = 28;
    var visited = new Uint8Array(w * h);
    var stack = [sx, sy];

    while (stack.length > 0) {
      var y = stack.pop();
      var x = stack.pop();
      var pos = y * w + x;
      if (visited[pos]) continue;
      var i = pos * 4;
      if (
        Math.abs(data[i] - tr) > tolerance ||
        Math.abs(data[i + 1] - tg) > tolerance ||
        Math.abs(data[i + 2] - tb) > tolerance
      ) continue;

      visited[pos] = 1;
      data[i] = rgb[0];
      data[i + 1] = rgb[1];
      data[i + 2] = rgb[2];
      data[i + 3] = Math.round(brushOpacity * 255);

      if (x > 0) stack.push(x - 1, y);
      if (x < w - 1) stack.push(x + 1, y);
      if (y > 0) stack.push(x, y - 1);
      if (y < h - 1) stack.push(x, y + 1);
    }

    ctx.putImageData(imgData, 0, 0);
    applyColor(fillHex, true);
  }

  /* ---------- Paper Tone & Zoom ---------- */
  function initPaperAndZoom() {
    document.querySelectorAll("[data-paper]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var nextPaper = btn.getAttribute("data-paper");
        document.querySelectorAll("[data-paper]").forEach(function (b) { b.classList.remove("is-active"); });
        btn.classList.add("is-active");
        paperColor = nextPaper;
        document.getElementById("canvas-frame").style.background = paperColor;
        if (undoStack.length <= 1) {
          fillPaperBackground(paperColor);
          undoStack = [canvas.toDataURL()];
        } else {
          showToast("Đã đổi màu giấy cho vùng tẩy và khi xóa mới.", "info");
        }
      });
    });

    var zoomSelect = document.getElementById("canvas-zoom-select");
    zoomSelect.addEventListener("change", function () {
      fitCanvasFrame();
    });
  }

  /* ---------- Fullscreen vùng vẽ ----------
     Chỉ đổi kích thước hiển thị (CSS) của khung, KHÔNG đổi canvas.width/height
     nên nét đã vẽ được giữ nguyên; getCanvasPos() quy đổi theo tỷ lệ
     canvas.width / rect.width nên tọa độ luôn đúng ở mọi kích cỡ. */
  var fsFallbackActive = false;
  var fsRequestPending = false;

  function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function isWorkspaceFullscreen() {
    var ws = document.getElementById("canvas-workspace");
    return fsFallbackActive || (ws !== null && getFullscreenElement() === ws);
  }

  function fitCanvasFrame() {
    var frame = document.getElementById("canvas-frame");
    var viewport = document.getElementById("canvas-viewport");
    if (!frame || !viewport) return;

    if (isWorkspaceFullscreen()) {
      var cs = window.getComputedStyle(viewport);
      var availW = viewport.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 4;
      var availH = viewport.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 4;
      var ratio = canvas.width / canvas.height;
      var w = Math.max(160, Math.min(availW, availH * ratio));
      frame.style.maxWidth = "none";
      frame.style.width = Math.floor(w) + "px";
      frame.style.height = "";
    } else {
      var zoomSelect = document.getElementById("canvas-zoom-select");
      var scale = zoomSelect ? Number(zoomSelect.value) || 1 : 1;
      if (scale <= 1) {
        frame.style.width = "min(100%, 720px)";
        frame.style.maxWidth = "720px";
      } else {
        frame.style.maxWidth = "none";
        frame.style.width = Math.round(720 * scale) + "px";
      }
      frame.style.height = "";
    }
  }

  function syncFullscreenUi() {
    fsRequestPending = false;
    var ws = document.getElementById("canvas-workspace");
    var btn = document.getElementById("btn-fullscreen-canvas");
    var active = isWorkspaceFullscreen();
    if (ws) ws.classList.toggle("is-fullscreen", active);
    document.body.classList.toggle("sv-fs-lock", active);
    if (btn) {
      btn.setAttribute("aria-pressed", String(active));
      btn.setAttribute("aria-label", active ? "Thu nhỏ vùng vẽ (phím Esc)" : "Phóng to vùng vẽ toàn màn hình");
      btn.title = active ? "Thu nhỏ (Esc)" : "Toàn màn hình";
      btn.querySelector(".sv-fs-label").textContent = active ? "Thu nhỏ (Esc)" : "Toàn màn hình";
      btn.querySelector(".sv-fs-icon").textContent = active ? "✕" : "⛶";
    }
    // Đợi layout ổn định rồi mới đo kích thước khung
    window.requestAnimationFrame(function () {
      fitCanvasFrame();
      drawOverlay();
      updateCanvasCursor();
    });
    window.setTimeout(function () {
      fitCanvasFrame();
      drawOverlay();
      updateCanvasCursor();
    }, 60);
  }

  function enterFullscreen() {
    var ws = document.getElementById("canvas-workspace");
    var request = ws.requestFullscreen || ws.webkitRequestFullscreen;
    fsRequestPending = true;
    var useFallback = function () {
      if (fsFallbackActive || getFullscreenElement() === ws) return;
      fsFallbackActive = true;
      syncFullscreenUi();
    };
    if (!request) {
      useFallback();
      return;
    }
    try {
      var result = request.call(ws);
      if (result && typeof result.catch === "function") {
        result.catch(useFallback);
      }
    } catch (err) {
      useFallback();
      return;
    }
    // Một số trình duyệt/webview bỏ qua yêu cầu mà không báo lỗi:
    // nếu sau 400ms vẫn chưa vào Fullscreen thì dùng class .is-fullscreen
    window.setTimeout(function () {
      if (fsRequestPending) useFallback();
      fsRequestPending = false;
    }, 400);
  }

  function exitFullscreen() {
    if (fsFallbackActive) {
      fsFallbackActive = false;
      syncFullscreenUi();
      return;
    }
    var exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (getFullscreenElement() && exit) {
      var result = exit.call(document);
      if (result && typeof result.catch === "function") result.catch(function () {});
    }
  }

  function initFullscreen() {
    var btn = document.getElementById("btn-fullscreen-canvas");
    if (!btn) return;
    btn.addEventListener("click", function () {
      if (isWorkspaceFullscreen()) exitFullscreen();
      else enterFullscreen();
    });
    document.addEventListener("fullscreenchange", syncFullscreenUi);
    document.addEventListener("webkitfullscreenchange", syncFullscreenUi);
    var onFsError = function () {
      if (!fsFallbackActive) {
        fsFallbackActive = true;
        syncFullscreenUi();
      }
    };
    document.addEventListener("fullscreenerror", onFsError);
    document.addEventListener("webkitfullscreenerror", onFsError);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && fsFallbackActive) exitFullscreen();
    });
    window.addEventListener("resize", function () {
      if (isWorkspaceFullscreen()) fitCanvasFrame();
    });
  }

  /* ---------- Undo / Redo & Sliders ---------- */
  function saveState() {
    undoStack.push(canvas.toDataURL());
    if (undoStack.length > maxStack) undoStack.shift();
    redoStack = [];
  }

  function undo() {
    if (undoStack.length <= 1) return;
    redoStack.push(undoStack.pop());
    restoreState(undoStack[undoStack.length - 1]);
  }

  function redo() {
    if (redoStack.length === 0) return;
    var state = redoStack.pop();
    undoStack.push(state);
    restoreState(state);
  }

  function initSliders() {
    var sizeSlider = document.getElementById("brush-size");
    var opacitySlider = document.getElementById("brush-opacity");
    var hardnessSlider = document.getElementById("brush-hardness");

    sizeSlider.addEventListener("input", function () {
      brushSize = Number(sizeSlider.value);
      document.getElementById("brush-size-val").textContent = brushSize + "px";
      updateBrushSample();
      updateCanvasCursor();
    });
    opacitySlider.addEventListener("input", function () {
      brushOpacity = Number(opacitySlider.value) / 100;
      document.getElementById("brush-opacity-val").textContent = opacitySlider.value + "%";
      updateBrushSample();
    });
    hardnessSlider.addEventListener("input", function () {
      brushHardness = Number(hardnessSlider.value) / 100;
      document.getElementById("brush-hardness-val").textContent = hardnessSlider.value + "%";
    });

    document.getElementById("btn-undo").addEventListener("click", undo);
    document.getElementById("btn-redo").addEventListener("click", redo);
    document.getElementById("btn-clear").addEventListener("click", function () {
      fillPaperBackground(paperColor);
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

  function initKeyboardShortcuts() {
    document.addEventListener("keydown", function (e) {
      var tag = e.target && e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }
      var map = { b: "brush", e: "eraser", l: "line", r: "rect", o: "circle", g: "fill", i: "eyedropper" };
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var tool = map[e.key.toLowerCase()];
      if (tool) setTool(tool);
    });
  }

  /* ---------- Guide Overlays ---------- */
  function initGuideButtons() {
    document.getElementById("btn-grid-third").addEventListener("click", function () {
      showGridThird = !showGridThird;
      this.classList.toggle("is-active", showGridThird);
      this.setAttribute("aria-pressed", String(showGridThird));
      drawOverlay();
    });
    document.getElementById("btn-grid-diag").addEventListener("click", function () {
      showGridDiag = !showGridDiag;
      this.classList.toggle("is-active", showGridDiag);
      this.setAttribute("aria-pressed", String(showGridDiag));
      drawOverlay();
    });
    document.getElementById("btn-perspective").addEventListener("click", function () {
      showPerspective = !showPerspective;
      this.classList.toggle("is-active", showPerspective);
      this.setAttribute("aria-pressed", String(showPerspective));
      document.getElementById("vp-controls").hidden = !showPerspective;
      drawOverlay();
    });

    var vpX = document.getElementById("vp-x-range");
    var vpY = document.getElementById("vp-y-range");
    vpX.addEventListener("input", function () {
      vpXRatio = Number(vpX.value) / 100;
      document.getElementById("vp-x-val").textContent = vpX.value + "%";
      drawOverlay();
    });
    vpY.addEventListener("input", function () {
      vpYRatio = Number(vpY.value) / 100;
      document.getElementById("vp-y-val").textContent = vpY.value + "%";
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
      octx.lineWidth = 1.25;
      octx.setLineDash([7, 5]);
      for (var i = 1; i <= 2; i++) {
        octx.beginPath();
        octx.moveTo((w * i) / 3, 0);
        octx.lineTo((w * i) / 3, h);
        octx.stroke();
        octx.beginPath();
        octx.moveTo(0, (h * i) / 3);
        octx.lineTo(w, (h * i) / 3);
        octx.stroke();
      }
      octx.setLineDash([]);
      octx.fillStyle = "rgba(194, 65, 12, 0.8)";
      for (var gi = 1; gi <= 2; gi++) {
        for (var gj = 1; gj <= 2; gj++) {
          octx.beginPath();
          octx.arc((w * gi) / 3, (h * gj) / 3, 4.5, 0, Math.PI * 2);
          octx.fill();
        }
      }
      octx.restore();
    }

    if (showGridDiag) {
      octx.save();
      octx.strokeStyle = "rgba(63, 98, 18, 0.45)";
      octx.lineWidth = 1.2;
      octx.setLineDash([5, 5]);
      octx.beginPath();
      octx.moveTo(0, 0); octx.lineTo(w, h);
      octx.moveTo(w, 0); octx.lineTo(0, h);
      octx.moveTo(w / 2, 0); octx.lineTo(w / 2, h);
      octx.moveTo(0, h / 2); octx.lineTo(w, h / 2);
      octx.stroke();
      octx.restore();
    }

    if (showPerspective) {
      octx.save();
      var horizonY = h * vpYRatio;
      var vpX = w * vpXRatio;

      octx.strokeStyle = "rgba(30, 58, 95, 0.65)";
      octx.lineWidth = 1.6;
      octx.setLineDash([8, 5]);
      octx.beginPath();
      octx.moveTo(0, horizonY);
      octx.lineTo(w, horizonY);
      octx.stroke();

      octx.strokeStyle = "rgba(30, 58, 95, 0.35)";
      octx.lineWidth = 1;
      octx.setLineDash([4, 4]);
      var anchors = [[0, 0], [w * 0.5, 0], [w, 0], [0, h], [w * 0.25, h], [w * 0.75, h], [w, h]];
      anchors.forEach(function (c) {
        octx.beginPath();
        octx.moveTo(c[0], c[1]);
        octx.lineTo(vpX, horizonY);
        octx.stroke();
      });

      octx.setLineDash([]);
      octx.fillStyle = "rgba(194, 65, 12, 0.9)";
      octx.beginPath();
      octx.arc(vpX, horizonY, 6, 0, Math.PI * 2);
      octx.fill();
      octx.restore();
    }
  }

  /* ---------- Perspective Simulation ---------- */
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
      drawOverlay();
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
    document.querySelectorAll(".sv-persp-step").forEach(function (el) {
      var s = Number(el.getAttribute("data-step"));
      el.classList.toggle("is-active", s <= perspStep);
    });
    document.getElementById("persp-prev").disabled = perspStep <= 0;
    document.getElementById("persp-next").disabled = perspStep >= 3;

    octx.clearRect(0, 0, overlay.width, overlay.height);
    var w = overlay.width;
    var h = overlay.height;
    var horizonY = h * 0.4;
    var vpX = w * 0.5;

    if (perspStep >= 0) {
      octx.save();
      octx.strokeStyle = "rgba(30, 58, 95, 0.7)";
      octx.lineWidth = 2;
      octx.beginPath();
      octx.moveTo(0, horizonY);
      octx.lineTo(w, horizonY);
      octx.stroke();
      octx.restore();
    }
    if (perspStep >= 1) {
      octx.save();
      octx.fillStyle = "rgba(194, 65, 12, 0.9)";
      octx.beginPath();
      octx.arc(vpX, horizonY, 7, 0, Math.PI * 2);
      octx.fill();
      octx.font = "bold 13px Inter, sans-serif";
      octx.fillText("Điểm tụ (VP)", vpX + 12, horizonY - 8);
      octx.restore();
    }
    if (perspStep >= 2) {
      octx.save();
      octx.strokeStyle = "rgba(30, 58, 95, 0.42)";
      octx.lineWidth = 1.2;
      octx.setLineDash([5, 4]);
      [[0, 0], [w, 0], [0, h], [w, h], [w * 0.28, h], [w * 0.72, h]].forEach(function (c) {
        octx.beginPath();
        octx.moveTo(c[0], c[1]);
        octx.lineTo(vpX, horizonY);
        octx.stroke();
      });
      octx.restore();
    }
    if (perspStep >= 3) {
      octx.save();
      octx.fillStyle = "rgba(30, 58, 95, 0.14)";
      octx.beginPath();
      octx.moveTo(w * 0.28, h);
      octx.lineTo(vpX - 24, horizonY);
      octx.lineTo(vpX + 24, horizonY);
      octx.lineTo(w * 0.72, h);
      octx.closePath();
      octx.fill();

      octx.strokeStyle = "rgba(194, 65, 12, 0.75)";
      octx.fillStyle = "rgba(251, 237, 228, 0.45)";
      octx.lineWidth = 1.8;
      octx.fillRect(w * 0.1, h * 0.26, w * 0.12, h * 0.46);
      octx.strokeRect(w * 0.1, h * 0.26, w * 0.12, h * 0.46);
      octx.beginPath();
      octx.moveTo(w * 0.22, h * 0.26);
      octx.lineTo(w * 0.31, h * 0.31);
      octx.lineTo(w * 0.31, h * 0.62);
      octx.lineTo(w * 0.22, h * 0.72);
      octx.closePath();
      octx.fill();
      octx.stroke();
      octx.restore();
    }
  }

  /* ---------- Server Data ---------- */
  var EXTRA_BRUSH_PRESETS = [
    {
      id: "builtin-ink",
      ten: "Bút mực kim",
      loai: "ink",
      moTa: "Nét mực đen đều, sắc và liền mạch cho đi viền ký họa.",
      params: { size: 2, opacity: 1, hardness: 1 }
    },
    {
      id: "builtin-charcoal",
      ten: "Than chì 6B",
      loai: "pastel",
      moTa: "Nét than dày, mềm và trầm để đánh bóng sắc độ.",
      params: { size: 10, opacity: 0.7, hardness: 0.35 }
    },
    {
      id: "builtin-calligraphy",
      ten: "Bút lông thư pháp",
      loai: "calligraphy",
      moTa: "Nét lông mượt mà, đậm đà cho chữ và đường cong nghệ thuật.",
      params: { size: 8, opacity: 0.95, hardness: 0.75 }
    },
    {
      id: "builtin-highlighter",
      ten: "Bút dạ quang",
      loai: "highlighter",
      moTa: "Bản rộng trong suốt, nhấn sáng và đánh dấu lớp màu.",
      params: { size: 18, opacity: 0.35, hardness: 0.9 }
    },
    {
      id: "builtin-pastel",
      ten: "Phấn tiên mềm",
      loai: "pastel",
      moTa: "Hạt phấn êm, dễ tán nhẹ để chuyển sắc bầu trời và nền.",
      params: { size: 16, opacity: 0.65, hardness: 0.2 }
    },
    {
      id: "builtin-airbrush",
      ten: "Cọ phun mịn",
      loai: "airbrush",
      moTa: "Tỏa sương rất mềm, thích hợp tạo ánh sáng và sương mù.",
      params: { size: 26, opacity: 0.3, hardness: 0.05 }
    }
  ];

  function mergeBrushPresets(serverPresets) {
    var base = Array.isArray(serverPresets) ? serverPresets.slice() : [];
    var seenNames = {};
    base.forEach(function (p) {
      if (p && p.ten) seenNames[p.ten.toLowerCase().trim()] = true;
    });
    EXTRA_BRUSH_PRESETS.forEach(function (bp) {
      if (!seenNames[bp.ten.toLowerCase().trim()]) {
        base.push(bp);
      }
    });
    return base;
  }

  function loadServerData() {
    Promise.all([
      apiGet("brushPresets", { status: "active" }).catch(function () { return []; }),
      apiGet("colorPalettes", { status: "active" }).catch(function () { return []; }),
      apiGet("assignments", { status: "active" }).catch(function () { return []; })
    ]).then(function (results) {
      allPresets = mergeBrushPresets(results[0]);
      allPalettes = results[1] || [];
      allAssignments = results[2] || [];
      renderPresets();
      renderPalettes();
      renderAssignmentSelect();
    });
  }

  /* ---------- Học pha màu & Vòng tròn màu sắc ---------- */
  var MIX_RECIPES = [
    { label: "Cam ấm", colors: [{ hex: "#E63946", parts: 5 }, { hex: "#FFD166", parts: 5 }] },
    { label: "Xanh lục lá", colors: [{ hex: "#1D4ED8", parts: 5 }, { hex: "#FACC15", parts: 5 }] },
    { label: "Tím hoa cà", colors: [{ hex: "#DC2626", parts: 5 }, { hex: "#2563EB", parts: 5 }] },
    { label: "Nâu đất", colors: [{ hex: "#DC2626", parts: 3 }, { hex: "#FACC15", parts: 4 }, { hex: "#1D4ED8", parts: 3 }] },
    { label: "Hồng phấn", colors: [{ hex: "#E11D48", parts: 3 }, { hex: "#FFFFFF", parts: 7 }] },
    { label: "Xanh chàm đậm", colors: [{ hex: "#2563EB", parts: 6 }, { hex: "#111827", parts: 4 }] },
    { label: "Xám trung tính", colors: [{ hex: "#EA580C", parts: 5 }, { hex: "#2563EB", parts: 5 }] }
  ];

  var mixSlots = [
    { hex: "#1D4ED8", parts: 5 },
    { hex: "#FACC15", parts: 5 }
  ];
  var activeMixSlot = 0;
  var wheelLightness = 50;
  var wheelHarmony = "none";
  var wheelDragging = false;
  var lastMixedHex = "#3B8249";

  function initColorMixer() {
    var wheel = document.getElementById("color-wheel-canvas");
    if (!wheel) return;

    var lightSlider = document.getElementById("wheel-lightness");
    var lightVal = document.getElementById("wheel-lightness-val");
    if (lightSlider) {
      lightSlider.addEventListener("input", function () {
        wheelLightness = Number(lightSlider.value) || 50;
        if (lightVal) lightVal.textContent = wheelLightness + "%";
        drawColorWheel();
      });
    }

    document.querySelectorAll("[data-harmony]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        wheelHarmony = btn.getAttribute("data-harmony") || "none";
        document.querySelectorAll("[data-harmony]").forEach(function (b) {
          var on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", String(on));
        });
        updateHarmonyNote();
        drawColorWheel();
      });
    });

    var pickFromWheel = function (e) {
      var rect = wheel.getBoundingClientRect();
      var cx = rect.width / 2;
      var cy = rect.height / 2;
      var x = e.clientX - rect.left - cx;
      var y = e.clientY - rect.top - cy;
      var radius = Math.min(cx, cy) - 6;
      var dist = Math.min(radius, Math.hypot(x, y));
      var angle = Math.atan2(y, x) * (180 / Math.PI);
      var hue = (angle + 360) % 360;
      var sat = (dist / radius) * 100;
      var hex = hslToHex(hue, sat, wheelLightness);
      if (!mixSlots[activeMixSlot]) activeMixSlot = 0;
      mixSlots[activeMixSlot].hex = hex;
      renderMixSlots();
      updateMixResult();
      drawColorWheel();
    };

    wheel.addEventListener("pointerdown", function (e) {
      wheelDragging = true;
      wheel.setPointerCapture(e.pointerId);
      pickFromWheel(e);
    });
    wheel.addEventListener("pointermove", function (e) {
      if (!wheelDragging) return;
      pickFromWheel(e);
    });
    wheel.addEventListener("pointerup", function (e) {
      wheelDragging = false;
      try { wheel.releasePointerCapture(e.pointerId); } catch (ignored) {}
    });
    wheel.addEventListener("pointercancel", function () {
      wheelDragging = false;
    });

    var addBtn = document.getElementById("btn-add-mix-slot");
    if (addBtn) {
      addBtn.addEventListener("click", function () {
        if (mixSlots.length >= 5) {
          showToast("Tối đa 5 màu trong một lần pha.", "info");
          return;
        }
        var paletteSample = ["#E63946", "#FFFFFF", "#2A9D8F", "#F4A261", "#6D28D9"];
        var nextHex = paletteSample[mixSlots.length % paletteSample.length];
        mixSlots.push({ hex: nextHex, parts: 3 });
        activeMixSlot = mixSlots.length - 1;
        renderMixSlots();
        updateMixResult();
        drawColorWheel();
      });
    }

    var useBtn = document.getElementById("btn-use-mixed-color");
    if (useBtn) {
      useBtn.addEventListener("click", function () {
        applyColor(lastMixedHex, true);
        setTool("brush");
        showToast("Đã chọn màu pha " + lastMixedHex + " để vẽ!", "success");
      });
    }

    renderMixRecipes();
    renderMixSlots();
    updateMixResult();
    updateHarmonyNote();
    drawColorWheel();
  }

  function updateHarmonyNote() {
    var el = document.getElementById("wheel-harmony-note");
    if (!el) return;
    var notes = {
      none: "Nhấp hoặc kéo trên vòng tròn để nạp màu vào ô đang chọn bên cạnh.",
      analogous: "Tương đồng: 3 màu nằm kề nhau (±30°) tạo cảm giác dịu mắt, hài hòa.",
      complementary: "Bổ túc: 2 màu đối diện (180°) tạo tương phản mạnh; trộn nhau ra xám/nâu.",
      triadic: "Tam giác: 3 màu cách đều 120° cho bố cục sinh động và cân bằng."
    };
    el.textContent = notes[wheelHarmony] || notes.none;
  }

  function renderMixRecipes() {
    var grid = document.getElementById("mix-recipe-grid");
    if (!grid) return;
    grid.innerHTML = "";
    MIX_RECIPES.forEach(function (recipe) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sv-recipe-btn";
      var dots = recipe.colors.map(function (c) {
        return '<span class="sv-recipe-dot" style="background:' + c.hex + '"></span>';
      }).join("");
      var mixed = mixPigmentColors(recipe.colors);
      btn.innerHTML = dots + '<span class="sv-recipe-arrow">→</span><span class="sv-recipe-dot is-result" style="background:' + mixed + '"></span><span>' + escapeHtml(recipe.label) + '</span>';
      btn.addEventListener("click", function () {
        mixSlots = recipe.colors.map(function (c) { return { hex: c.hex, parts: c.parts }; });
        activeMixSlot = 0;
        renderMixSlots();
        updateMixResult();
        drawColorWheel();
      });
      grid.appendChild(btn);
    });
  }

  function renderMixSlots() {
    var container = document.getElementById("mix-slots");
    if (!container) return;
    container.innerHTML = "";
    var totalParts = mixSlots.reduce(function (s, slot) { return s + (Number(slot.parts) || 0); }, 0) || 1;

    mixSlots.forEach(function (slot, idx) {
      var row = document.createElement("div");
      row.className = "sv-mix-slot" + (idx === activeMixSlot ? " is-active" : "");
      var pct = Math.round(((Number(slot.parts) || 0) / totalParts) * 100);

      var selectBtn = document.createElement("button");
      selectBtn.type = "button";
      selectBtn.className = "sv-mix-slot-num";
      selectBtn.textContent = String(idx + 1);
      selectBtn.title = "Chọn ô này để hút từ vòng tròn màu";
      selectBtn.addEventListener("click", function () {
        activeMixSlot = idx;
        renderMixSlots();
        drawColorWheel();
      });

      var picker = document.createElement("input");
      picker.type = "color";
      picker.value = slot.hex;
      picker.className = "sv-mix-slot-picker";
      picker.setAttribute("aria-label", "Chọn màu " + (idx + 1));
      picker.addEventListener("input", function () {
        slot.hex = picker.value.toUpperCase();
        activeMixSlot = idx;
        hexSpan.textContent = slot.hex;
        updateMixResult();
        drawColorWheel();
      });

      var hexSpan = document.createElement("span");
      hexSpan.className = "sv-mix-slot-hex";
      hexSpan.textContent = slot.hex.toUpperCase();

      var slider = document.createElement("input");
      slider.type = "range";
      slider.min = "1";
      slider.max = "10";
      slider.value = String(slot.parts);
      slider.className = "sv-mix-slot-range";
      slider.setAttribute("aria-label", "Tỷ lệ màu " + (idx + 1));
      slider.addEventListener("input", function () {
        slot.parts = Number(slider.value);
        updateMixResult();
        updateMixSlotPercentages();
      });

      var pctSpan = document.createElement("span");
      pctSpan.className = "sv-mix-slot-pct";
      pctSpan.textContent = pct + "%";

      row.appendChild(selectBtn);
      row.appendChild(picker);
      row.appendChild(hexSpan);
      row.appendChild(slider);
      row.appendChild(pctSpan);

      if (mixSlots.length > 2) {
        var rm = document.createElement("button");
        rm.type = "button";
        rm.className = "sv-mix-slot-rm";
        rm.textContent = "×";
        rm.setAttribute("aria-label", "Xóa màu " + (idx + 1));
        rm.addEventListener("click", function () {
          mixSlots.splice(idx, 1);
          if (activeMixSlot >= mixSlots.length) activeMixSlot = mixSlots.length - 1;
          renderMixSlots();
          updateMixResult();
          drawColorWheel();
        });
        row.appendChild(rm);
      }

      container.appendChild(row);
    });
  }

  function updateMixSlotPercentages() {
    var totalParts = mixSlots.reduce(function (s, slot) { return s + (Number(slot.parts) || 0); }, 0) || 1;
    var pctEls = document.querySelectorAll(".sv-mix-slot-pct");
    mixSlots.forEach(function (slot, i) {
      if (pctEls[i]) {
        pctEls[i].textContent = Math.round(((Number(slot.parts) || 0) / totalParts) * 100) + "%";
      }
    });
  }

  function toRgbObj(hex) {
    var v = hexToRgb(hex);
    if (Array.isArray(v)) return { r: v[0] || 0, g: v[1] || 0, b: v[2] || 0 };
    return { r: v.r || 0, g: v.g || 0, b: v.b || 0 };
  }

  function updateMixResult() {
    var hex = mixPigmentColors(mixSlots);
    lastMixedHex = hex;
    var rgb = toRgbObj(hex);

    var swatch = document.getElementById("mix-result-swatch");
    if (swatch) swatch.style.background = hex;
    var hexEl = document.getElementById("mix-result-hex");
    if (hexEl) hexEl.textContent = hex;
    var rgbEl = document.getElementById("mix-result-rgb");
    if (rgbEl) rgbEl.textContent = "RGB(" + rgb.r + ", " + rgb.g + ", " + rgb.b + ")";
    var nameEl = document.getElementById("mix-result-name");
    if (nameEl) nameEl.textContent = describeColorName(rgb);

    var bar = document.getElementById("mix-ratio-bar");
    if (bar) {
      var total = mixSlots.reduce(function (s, slot) { return s + (Number(slot.parts) || 0); }, 0) || 1;
      bar.innerHTML = mixSlots.map(function (slot) {
        var w = ((Number(slot.parts) || 0) / total) * 100;
        return '<span style="width:' + w.toFixed(2) + '%;background:' + slot.hex + '"></span>';
      }).join("");
    }
  }

  /* Trộn màu theo kiểu trừ sắc (subtractive/geometric mean) để Lam + Vàng -> Xanh lục tự nhiên */
  function mixPigmentColors(slots) {
    var total = 0;
    var sumR = 0, sumG = 0, sumB = 0;
    var logR = 0, logG = 0, logB = 0;
    slots.forEach(function (slot) {
      var w = Math.max(0, Number(slot.parts) || 0);
      if (w === 0) return;
      var rgb = toRgbObj(slot.hex);
      var r = Math.max(1, rgb.r) / 255;
      var g = Math.max(1, rgb.g) / 255;
      var b = Math.max(1, rgb.b) / 255;
      total += w;
      sumR += r * w;
      sumG += g * w;
      sumB += b * w;
      logR += Math.log(r) * w;
      logG += Math.log(g) * w;
      logB += Math.log(b) * w;
    });
    if (total === 0) return "#FFFFFF";

    var linR = sumR / total;
    var linG = sumG / total;
    var linB = sumB / total;
    var geoR = Math.exp(logR / total);
    var geoG = Math.exp(logG / total);
    var geoB = Math.exp(logB / total);

    // Kết hợp 55% trừ sắc (giống màu nước/sơn) + 45% tuyến tính để không bị quá tối
    var rr = Math.round(Math.max(0, Math.min(255, (geoR * 0.55 + linR * 0.45) * 255)));
    var gg = Math.round(Math.max(0, Math.min(255, (geoG * 0.55 + linG * 0.45) * 255)));
    var bb = Math.round(Math.max(0, Math.min(255, (geoB * 0.55 + linB * 0.45) * 255)));
    return "#" + [rr, gg, bb].map(function (v) { return v.toString(16).padStart(2, "0"); }).join("").toUpperCase();
  }

  function drawColorWheel() {
    var wheel = document.getElementById("color-wheel-canvas");
    if (!wheel) return;
    var wctx = wheel.getContext("2d");
    var w = wheel.width;
    var h = wheel.height;
    var cx = w / 2;
    var cy = h / 2;
    var r = Math.min(cx, cy) - 6;

    wctx.clearRect(0, 0, w, h);
    for (var angle = 0; angle < 360; angle += 1) {
      var start = ((angle - 0.6) * Math.PI) / 180;
      var end = ((angle + 1.2) * Math.PI) / 180;
      var grad = wctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, "hsl(" + angle + ", 0%, " + wheelLightness + "%)");
      grad.addColorStop(1, "hsl(" + angle + ", 100%, " + wheelLightness + "%)");
      wctx.beginPath();
      wctx.moveTo(cx, cy);
      wctx.arc(cx, cy, r, start, end);
      wctx.closePath();
      wctx.fillStyle = grad;
      wctx.fill();
    }

    wctx.strokeStyle = "rgba(24,24,27,0.14)";
    wctx.lineWidth = 1;
    wctx.beginPath();
    wctx.arc(cx, cy, r, 0, Math.PI * 2);
    wctx.stroke();

    var active = mixSlots[activeMixSlot] || mixSlots[0];
    if (!active) return;
    var hsl = hexToHsl(active.hex);
    var dist = (hsl.s / 100) * r;
    var rad = (hsl.h * Math.PI) / 180;
    var ax = cx + Math.cos(rad) * dist;
    var ay = cy + Math.sin(rad) * dist;

    var markers = [];
    if (wheelHarmony === "analogous") markers = [-30, 30];
    else if (wheelHarmony === "complementary") markers = [180];
    else if (wheelHarmony === "triadic") markers = [120, 240];

    markers.forEach(function (offset) {
      var mh = (hsl.h + offset + 360) % 360;
      var mrad = (mh * Math.PI) / 180;
      var mx = cx + Math.cos(mrad) * dist;
      var my = cy + Math.sin(mrad) * dist;
      wctx.save();
      wctx.strokeStyle = "rgba(255,255,255,0.85)";
      wctx.lineWidth = 1.5;
      wctx.setLineDash([4, 3]);
      wctx.beginPath();
      wctx.moveTo(ax, ay);
      wctx.lineTo(mx, my);
      wctx.stroke();
      wctx.setLineDash([]);
      wctx.beginPath();
      wctx.arc(mx, my, 6, 0, Math.PI * 2);
      wctx.fillStyle = hslToHex(mh, hsl.s, wheelLightness);
      wctx.fill();
      wctx.strokeStyle = "#FFFFFF";
      wctx.lineWidth = 2;
      wctx.stroke();
      wctx.restore();
    });

    // Điểm màu đang chọn
    wctx.save();
    wctx.beginPath();
    wctx.arc(ax, ay, 8, 0, Math.PI * 2);
    wctx.fillStyle = active.hex;
    wctx.fill();
    wctx.lineWidth = 2.5;
    wctx.strokeStyle = "#FFFFFF";
    wctx.stroke();
    wctx.lineWidth = 1;
    wctx.strokeStyle = "#18181B";
    wctx.stroke();
    wctx.restore();
  }

  function hslToHex(h, s, l) {
    s /= 100;
    l /= 100;
    var k = function (n) { return (n + h / 30) % 12; };
    var a = s * Math.min(l, 1 - l);
    var f = function (n) { return l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); };
    var r = Math.round(255 * f(0));
    var g = Math.round(255 * f(8));
    var b = Math.round(255 * f(4));
    return "#" + [r, g, b].map(function (v) { return v.toString(16).padStart(2, "0"); }).join("").toUpperCase();
  }

  function hexToHsl(hex) {
    var rgb = toRgbObj(hex);
    var r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      else if (max === g) h = ((b - r) / d + 2) * 60;
      else h = ((r - g) / d + 4) * 60;
    }
    return { h: h, s: s * 100, l: l * 100 };
  }

  function describeColorName(rgb) {
    var r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var l = (max + min) / 2;
    var d = max - min;
    var s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    if (l > 0.9) return "Trắng ngà";
    if (l < 0.14) return "Đen trầm";
    if (s < 0.14) return l > 0.6 ? "Xám sáng" : "Xám trung tính";
    var h = 0;
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
    if (h < 20 || h >= 345) return l > 0.65 ? "Hồng phấn" : "Đỏ";
    if (h < 45) return l < 0.42 ? "Nâu đất" : "Cam";
    if (h < 70) return l < 0.45 ? "Nâu vàng" : "Vàng";
    if (h < 165) return "Xanh lục";
    if (h < 200) return "Xanh ngọc";
    if (h < 255) return l < 0.35 ? "Xanh chàm" : "Xanh lam";
    if (h < 295) return "Tím";
    return "Hồng tím";
  }

  function renderAssignmentSelect() {
    var select = document.getElementById("canvas-assignment-select");
    if (!select) return;
    select.innerHTML = '<option value="">Vẽ tự do (không gắn đề)</option>';
    allAssignments.forEach(function (a) {
      var opt = document.createElement("option");
      opt.value = String(a.id);
      opt.textContent = a.tieuDe;
      select.appendChild(opt);
    });
  }

  function renderPresets() {
    var container = document.getElementById("preset-list");
    container.innerHTML = "";
    if (allPresets.length === 0) {
      container.innerHTML = '<span class="muted small">Chưa có preset.</span>';
      return;
    }

    allPresets.forEach(function (preset, idx) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sv-tool-btn" + (idx === 0 ? " is-active" : "");
      btn.textContent = preset.ten;
      btn.title = preset.moTa || preset.ten;
      btn.addEventListener("click", function () {
        applyPreset(preset);
        container.querySelectorAll(".sv-tool-btn").forEach(function (b) { b.classList.remove("is-active"); });
        btn.classList.add("is-active");
      });
      container.appendChild(btn);
    });
    applyPreset(allPresets[0]);
  }

  function applyPreset(preset) {
    selectedPresetId = preset.id;
    currentBrushType = preset.loai || "ink";
    if (!preset.params) return;
    var p = preset.params;
    if (p.size != null) {
      brushSize = p.size;
      document.getElementById("brush-size").value = brushSize;
      document.getElementById("brush-size-val").textContent = brushSize + "px";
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
    updateBrushSample();
    updateCanvasCursor();
  }

  function renderPalettes() {
    var container = document.getElementById("palette-list");
    container.innerHTML = "";
    if (allPalettes.length === 0) {
      container.innerHTML = '<div class="state-empty" style="grid-column:1/-1"><span class="state-icon" aria-hidden="true">◌</span><p class="state-title">Chưa có bộ màu</p><p class="state-note">Admin sẽ thêm bộ màu trong trang Cấu hình Danh mục.</p></div>';
      return;
    }

    allPalettes.forEach(function (palette) {
      var card = document.createElement("div");
      card.className = "palette palette-card sv-palette-card";
      var colors = Array.isArray(palette.colors) ? palette.colors : [];

      var swatchesHtml = '<div class="palette-swatches">' +
        colors.map(function (c) { return '<span style="background:' + escapeHtml(c) + '" title="' + escapeHtml(c) + '"></span>'; }).join("") +
      "</div>";

      var dotsHtml = '<div class="sv-color-strip">' +
        colors.map(function (c) {
          return '<button type="button" class="sv-color-dot" style="background:' + escapeHtml(c) + '" data-color="' + escapeHtml(c) + '" title="Chọn màu ' + escapeHtml(c) + '" aria-label="Chọn màu ' + escapeHtml(c) + '"></button>';
        }).join("") +
      "</div>";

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
          selectPaletteColor(dot.getAttribute("data-color"), palette.id, card, dot);
        });
      });

      container.appendChild(card);
    });
  }

  function selectPaletteColor(color, paletteId, paletteCard, clickedDot) {
    selectedPaletteId = paletteId;
    applyColor(color, true);
    if (currentTool === "eraser" || currentTool === "eyedropper") setTool("brush");
    document.querySelectorAll(".sv-palette-card").forEach(function (c) { c.classList.remove("is-selected"); });
    document.querySelectorAll("#palette-list .sv-color-dot").forEach(function (d) { d.classList.remove("is-active"); });
    if (paletteCard) paletteCard.classList.add("is-selected");
    if (clickedDot) clickedDot.classList.add("is-active");
  }

  /* ---------- Save / Load / Export ---------- */
  function initSaveButtons() {
    document.getElementById("btn-save-draft").addEventListener("click", function () {
      saveArtwork("draft");
    });
    document.getElementById("btn-save-final").addEventListener("click", function () {
      saveArtwork("submitted");
    });
    document.getElementById("btn-download-png").addEventListener("click", downloadPNG);
  }

  function encodeScaledCanvas(sourceCanvas, maxW, quality) {
    var srcW = sourceCanvas.width || 900;
    var srcH = sourceCanvas.height || 620;
    var scale = maxW < srcW ? maxW / srcW : 1;
    var w = Math.max(120, Math.round(srcW * scale));
    var h = Math.max(80, Math.round(srcH * scale));
    var off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    var octx = off.getContext("2d");
    octx.fillStyle = "#FFFFFF";
    octx.fillRect(0, 0, w, h);
    octx.drawImage(sourceCanvas, 0, 0, w, h);

    var jpg = off.toDataURL("image/jpeg", quality);
    var webp = "";
    try {
      var candidate = off.toDataURL("image/webp", quality);
      if (candidate.indexOf("data:image/webp") === 0) webp = candidate;
    } catch (e) {}

    return webp && webp.length < jpg.length ? webp : jpg;
  }

  function exportCompactArtwork(baseMeta) {
    var MAX_PAYLOAD_BYTES = 94000;
    var baseLen = baseMeta ? JSON.stringify(baseMeta).length : 600;
    var budget = Math.max(24000, MAX_PAYLOAD_BYTES - baseLen - 1200);

    var thumbnail = encodeScaledCanvas(canvas, 240, 0.56);
    if (thumbnail.length > 16000) {
      thumbnail = encodeScaledCanvas(canvas, 200, 0.42);
    }

    var canvasBudget = Math.max(16000, budget - thumbnail.length);
    var widths = [900, 760, 640, 520, 420, 340, 280];
    var qualities = [0.8, 0.66, 0.52, 0.4, 0.3];
    var canvasData = encodeScaledCanvas(canvas, widths[0], qualities[0]);

    outer:
    for (var wi = 0; wi < widths.length; wi += 1) {
      for (var qi = 0; qi < qualities.length; qi += 1) {
        canvasData = encodeScaledCanvas(canvas, widths[wi], qualities[qi]);
        if (canvasData.length <= canvasBudget) break outer;
      }
    }

    if (canvasData.length > canvasBudget) {
      canvasData = thumbnail;
    }

    return { canvasData: canvasData, thumbnail: thumbnail };
  }

  function saveArtwork(status) {
    var titleInput = document.getElementById("artwork-title-input");
    var tieuDe = titleInput.value.trim() || (status === "submitted" ? "Tác phẩm hoàn thiện" : "Bản nháp xưởng vẽ");
    var assignVal = document.getElementById("canvas-assignment-select").value;

    var payload = {
      studentId: Number.isFinite(Number(studentId)) ? Number(studentId) : studentId,
      assignmentId: assignVal ? (Number.isFinite(Number(assignVal)) ? Number(assignVal) : assignVal) : null,
      tieuDe: tieuDe,
      paletteId: selectedPaletteId ? (Number.isFinite(Number(selectedPaletteId)) ? Number(selectedPaletteId) : selectedPaletteId) : null,
      brushPresetId: selectedPresetId ? (Number.isFinite(Number(selectedPresetId)) ? Number(selectedPresetId) : selectedPresetId) : null,
      status: status,
      updatedAt: new Date().toISOString()
    };

    var exported = exportCompactArtwork(payload);
    payload.canvasData = exported.canvasData;
    payload.thumbnail = exported.thumbnail;

    var promise;
    if (currentArtworkId) {
      promise = apiPatch("artworks/" + encodeURIComponent(currentArtworkId), payload);
    } else {
      payload.version = 1;
      payload.parentArtworkId = null;
      payload.isFeatured = false;
      payload.diem = null;
      payload.createdAt = new Date().toISOString();
      promise = apiPost("artworks", payload);
    }

    promise.then(function (result) {
      if (result && result.id) currentArtworkId = result.id;
      showToast(status === "draft" ? 'Đã lưu bản nháp "' + tieuDe + '".' : 'Đã lưu hoàn thiện "' + tieuDe + '"!', "success");
    }).catch(function (err) {
      showToast("Lỗi lưu tác phẩm: " + err.message, "error");
    });
  }

  function loadArtwork(artworkId) {
    apiGet("artworks/" + encodeURIComponent(artworkId)).then(function (artwork) {
      if (!artwork) return;
      currentArtworkId = artwork.id;
      var titleInput = document.getElementById("artwork-title-input");
      if (titleInput && artwork.tieuDe) titleInput.value = artwork.tieuDe;
      var assignSelect = document.getElementById("canvas-assignment-select");
      if (assignSelect && artwork.assignmentId != null) assignSelect.value = String(artwork.assignmentId);

      var src = artwork.canvasData || artwork.thumbnail;
      if (!src) {
        showToast("Đã mở tác phẩm (chưa có dữ liệu ảnh).", "info");
        return;
      }
      var img = new Image();
      img.onload = function () {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        saveState();
        drawOverlay();
        showToast("Đã mở tranh: " + (artwork.tieuDe || ""), "info");
      };
      img.src = src;
    }).catch(function (err) {
      showToast("Lỗi tải tranh: " + err.message, "error");
    });
  }

  function downloadPNG() {
    var title = (document.getElementById("artwork-title-input").value.trim() || "artcanvas").replace(/[^\w\u00C0-\u024F-]+/g, "-");
    var link = document.createElement("a");
    link.download = title + "-" + Date.now() + ".png";
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("Đã tải ảnh PNG (tách sạch lưới hướng dẫn).", "success");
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
