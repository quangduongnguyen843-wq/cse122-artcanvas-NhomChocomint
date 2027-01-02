"use strict";

(function () {
  var artworks = [], users = [], assignments = [], annotations = [];
  var selectArtwork = document.getElementById("select-annotate-artwork");
  var canvas = document.getElementById("annotate-canvas");
  var ctx = canvas.getContext("2d");
  var overlay = document.getElementById("annotate-overlay");
  var currentTool = "circle";
  var currentColor = "#C2410C";
  var shapes = [];
  var isDrawing = false;
  var startPoint = null;
  var currentArtworkId = null;

  function sameId(a, b) { return a != null && b != null && String(a) === String(b); }

  function load() {
    Promise.all([
      apiGet("artworks").catch(function () { return []; }),
      apiGet("users").catch(function () { return []; }),
      apiGet("assignments").catch(function () { return []; }),
      apiGet("annotations").catch(function () { return []; })
    ]).then(function (res) {
      artworks = (res[0] || []).filter(function (a) { return a.status !== "archived"; });
      users = res[1] || [];
      assignments = res[2] || [];
      annotations = res[3] || [];
      populateSelect();
    });
  }

  function populateSelect() {
    artworks.forEach(function (a) {
      var student = users.find(function (u) { return sameId(u.id, a.studentId); });
      var opt = document.createElement("option");
      opt.value = a.id;
      opt.textContent = (student ? student.hoTen : "HS#" + a.studentId) + " — " + (a.tieuDe || "");
      selectArtwork.appendChild(opt);
    });
  }

  function loadArtworkImage(artwork) {
    var src = window.TeacherCommon ? window.TeacherCommon.resolveArtworkSrc(artwork, []) : "";
    var img = new Image();
    img.onload = function () {
      canvas.width = img.width || 640;
      canvas.height = img.height || 480;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      redrawShapes();
    };
    img.onerror = function () {
      canvas.width = 640; canvas.height = 480;
      ctx.fillStyle = "#F5EFE0";
      ctx.fillRect(0, 0, 640, 480);
      ctx.fillStyle = "#999";
      ctx.font = "16px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Không tải được ảnh", 320, 240);
    };
    img.src = src;
  }

  function redrawShapes() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var img = new Image();
    var src = window.TeacherCommon ? window.TeacherCommon.resolveArtworkSrc(artworks.find(function (a) { return sameId(a.id, currentArtworkId); }) || {}, []) : "";
    img.onload = function () {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      shapes.forEach(function (s) { drawShape(s); });
    };
    img.src = src;
  }

  function drawShape(s) {
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
    ctx.lineWidth = 2.5;
    ctx.font = "13px Inter, sans-serif";
    if (s.type === "circle") {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.stroke();
      if (s.label) { ctx.fillStyle = s.color; ctx.fillText(s.label, s.x + s.r + 6, s.y + 4); }
    } else if (s.type === "arrow") {
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
      var angle = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
      ctx.beginPath();
      ctx.moveTo(s.x2, s.y2);
      ctx.lineTo(s.x2 - 10 * Math.cos(angle - 0.4), s.y2 - 10 * Math.sin(angle - 0.4));
      ctx.lineTo(s.x2 - 10 * Math.cos(angle + 0.4), s.y2 - 10 * Math.sin(angle + 0.4));
      ctx.closePath();
      ctx.fill();
      if (s.label) { ctx.fillText(s.label, s.x2 + 8, s.y2 - 8); }
    } else if (s.type === "text") {
      ctx.fillStyle = s.color;
      ctx.fillText(s.text || "", s.x, s.y);
    }
  }

  function getPos(e) {
    var rect = canvas.getBoundingClientRect();
    var scaleX = canvas.width / rect.width;
    var scaleY = canvas.height / rect.height;
    var clientX = e.touches ? e.touches[0].clientX : e.clientX;
    var clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
  }

  function onDown(e) {
    e.preventDefault();
    isDrawing = true;
    startPoint = getPos(e);
  }

  var noteBar = document.createElement("div");
  noteBar.className = "form-group";
  noteBar.style.cssText = "display:flex;gap:8px;align-items:center;margin:8px 0 0;";
  noteBar.innerHTML =
    '<input type="text" id="annotate-note-input" class="form-control" placeholder="Nội dung ghi chú tùy chọn cho vòng tròn / mũi tên / chữ" style="flex:1;min-width:0">';
  if (canvas.parentElement) canvas.parentElement.appendChild(noteBar);
  var noteInput = noteBar.querySelector("#annotate-note-input");

  function onUp(e) {
    if (!isDrawing || !startPoint) return;
    isDrawing = false;
    var endPoint = getPos(e.changedTouches ? e : e);
    var noteText = noteInput ? noteInput.value.trim() : "";

    if (currentTool === "circle") {
      var dx = endPoint.x - startPoint.x, dy = endPoint.y - startPoint.y;
      var r = Math.sqrt(dx * dx + dy * dy);
      shapes.push({ type: "circle", x: startPoint.x, y: startPoint.y, r: r, color: currentColor, label: noteText });
      if (noteInput) noteInput.value = "";
    } else if (currentTool === "arrow") {
      shapes.push({ type: "arrow", x1: startPoint.x, y1: startPoint.y, x2: endPoint.x, y2: endPoint.y, color: currentColor, label: noteText });
      if (noteInput) noteInput.value = "";
    } else if (currentTool === "text") {
      if (!noteText) {
        if (typeof showToast === "function") showToast("Nhập nội dung ghi chú ở ô bên dưới trước khi đặt chữ.", "warning");
        if (noteInput) noteInput.focus();
      } else {
        shapes.push({ type: "text", x: startPoint.x, y: startPoint.y, text: noteText, color: currentColor });
        if (noteInput) noteInput.value = "";
      }
    }
    redrawShapes();
    document.getElementById("btn-save-annotation").disabled = shapes.length === 0;
  }

  canvas.addEventListener("mousedown", onDown);
  canvas.addEventListener("mouseup", onUp);
  canvas.addEventListener("touchstart", onDown, { passive: false });
  canvas.addEventListener("touchend", onUp);

  document.querySelectorAll("[data-tool]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      currentTool = btn.getAttribute("data-tool");
      document.querySelectorAll("[data-tool]").forEach(function (b) { b.classList.remove("btn-primary"); b.classList.add("btn-outline"); });
      btn.classList.remove("btn-outline");
      btn.classList.add("btn-primary");
    });
  });

  document.getElementById("annotate-color").addEventListener("input", function (e) {
    currentColor = e.target.value;
  });

  document.getElementById("btn-clear-annotations").addEventListener("click", function () {
    shapes = [];
    redrawShapes();
    document.getElementById("btn-save-annotation").disabled = true;
  });

  selectArtwork.addEventListener("change", function () {
    currentArtworkId = selectArtwork.value;
    var artwork = artworks.find(function (a) { return sameId(a.id, currentArtworkId); });
    if (artwork) loadArtworkImage(artwork);
    shapes = [];
    var existing = annotations.filter(function (an) { return sameId(an.artworkId, currentArtworkId); });
    var listEl = document.getElementById("prev-annotations-list");
    if (existing.length) {
      listEl.innerHTML = '<h4 style="margin:0 0 8px;font-size:13px">Nhận xét trước đó</h4>' +
        existing.map(function (an) {
          return '<div style="padding:8px 10px;background:var(--paper);border:1px solid var(--soft-border);border-radius:8px;margin-bottom:6px;font-size:12.5px">' +
            '<p style="margin:0">' + (an.nhanXet || "—") + '</p>' +
            '<p class="muted" style="margin:4px 0 0;font-size:11px">' + new Date(an.createdAt).toLocaleDateString("vi-VN") + '</p></div>';
        }).join("");
    } else {
      listEl.innerHTML = "";
    }
  });

  document.getElementById("btn-save-annotation").addEventListener("click", function () {
    if (!currentArtworkId) return;
    var comment = document.getElementById("annotate-comment").value.trim();
    apiPost("annotations", {
      artworkId: currentArtworkId, teacherId: 2, type: "drawing",
      data: { shapes: shapes }, nhanXet: comment,
      createdAt: new Date().toISOString()
    }).then(function () {
      showToast("Đã lưu nhận xét hình ảnh.", "success");
      shapes = [];
      document.getElementById("annotate-comment").value = "";
      document.getElementById("btn-save-annotation").disabled = true;
      load();
    }).catch(function (e) { showToast(e.message, "error"); });
  });

  document.getElementById("tool-circle").classList.add("btn-primary");
  document.getElementById("tool-circle").classList.remove("btn-outline");
  load();
})();
