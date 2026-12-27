/* ============================================================
   ArtCanvas — js/teacher-grading.js
   Chấm điểm & Nhận xét bài nộp trực tiếp vào db.json (reviews & artworks):
   hỗ trợ lọc, vẽ chú thích trên ảnh nộp và bố trí tranh học sinh vào phòng
   tranh 3D (artworks[].exhibit: tường, thứ tự, chú thích bảng tên, tâm điểm).
   ============================================================ */

"use strict";

(function () {
  var T = window.TeacherCommon;
  var WALLS = [
    { id: "back", label: "Tường giữa", cap: 3 },
    { id: "left", label: "Tường trái", cap: 2 },
    { id: "right", label: "Tường phải", cap: 2 }
  ];
  var allArtworks = [];
  var allReviews = [];
  var allAssignments = [];
  var allUsers = [];
  var allPalettes = [];
  var allRubrics = [];
  var allDiscussions = [];
  var currentArtwork = null;

  var KEY_ALIASES = {
    bocuc: "boCuc",
    mausac: "mauSac",
    phoicanh: "phoiCanh",
    kythuat: "kyThuat",
    sangtao: "sangTao",
    hoanthien: "hoanThien"
  };

  var DEFAULT_RUBRIC = {
    id: "",
    ten: "Rubric cơ bản (Bố cục · Màu sắc · Phối cảnh)",
    tieuChi: [
      { ten: "Bố cục", key: "boCuc", trongSo: 1 },
      { ten: "Màu sắc", key: "mauSac", trongSo: 1 },
      { ten: "Phối cảnh", key: "phoiCanh", trongSo: 1 }
    ]
  };

  function slugKey(name) {
    var slug = String(name || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z]/g, "");
    return KEY_ALIASES[slug] || slug || "tieuchi";
  }

  function activeRubric() {
    var sel = document.getElementById("grading-rubric");
    var found = allRubrics.find(function (r) { return T.sameId(r.id, sel.value); });
    return found || DEFAULT_RUBRIC;
  }

  function populateRubrics() {
    var sel = document.getElementById("grading-rubric");
    sel.innerHTML = [DEFAULT_RUBRIC].concat(allRubrics).map(function (r) {
      return '<option value="' + escapeHtml(r.id) + '">' + escapeHtml(r.ten) + "</option>";
    }).join("");
  }

  function renderCriteria(review, artwork) {
    var rubric = activeRubric();
    var box = document.getElementById("rubric-criteria");
    var fallback = artwork && artwork.diem != null ? artwork.diem : 8;

    box.innerHTML = rubric.tieuChi.map(function (tc) {
      var key = tc.key || slugKey(tc.ten);
      var weight = Number(tc.trongSo) || 1;
      var val = review && review.tieuChi && review.tieuChi[key] != null ? review.tieuChi[key] : fallback;
      var hint = weight > 1 ? weight + "% trọng số" : "trọng số bằng nhau";
      return (
        '<div class="tv-rubric-row">' +
          '<div><p class="tv-rubric-name">' + escapeHtml(tc.ten) + "</p>" +
          '<p class="tv-rubric-weight">' + escapeHtml(hint) + (tc.moTa ? " · " + escapeHtml(tc.moTa) : "") + "</p></div>" +
          '<input class="form-control tv-rubric-score" type="number" min="0" max="10" step="0.5" required ' +
            'data-key="' + escapeHtml(key) + '" data-weight="' + escapeHtml(weight) + '" value="' + escapeHtml(val) + '" ' +
            'aria-label="' + escapeHtml(tc.ten) + '">' +
        "</div>"
      );
    }).join("");

    box.querySelectorAll(".tv-rubric-score").forEach(function (input) {
      input.addEventListener("input", updateLiveTotal);
    });
    updateLiveTotal();
  }

  function discussionFor(artwork) {
    return allDiscussions.find(function (d) {
      return T.sameId(d.artworkId, artwork.id) || (artwork.studentId != null && T.sameId(d.studentId, artwork.studentId) && !d.artworkId);
    });
  }

  function renderThread() {
    var box = document.getElementById("grading-thread");
    if (!currentArtwork) { box.innerHTML = ""; return; }
    var d = discussionFor(currentArtwork);
    var msgs = d && Array.isArray(d.messages) ? d.messages : [];

    if (!msgs.length) {
      box.innerHTML = '<p class="muted small" style="margin:0">Chưa có trao đổi nào cho bài này. Gửi tin nhắn đầu tiên cho học sinh.</p>';
      return;
    }

    box.innerHTML = msgs.slice(-12).map(function (m) {
      var isTeacher = m.senderRole === "teacher";
      return (
        '<div class="tv-thread-msg' + (isTeacher ? " is-teacher" : "") + '">' +
          escapeHtml(m.noiDung || "") +
          '<span class="tv-thread-meta">' + (isTeacher ? "Giáo viên" : "Học sinh") + " · " + escapeHtml(T.formatDate(m.createdAt)) + "</span>" +
        "</div>"
      );
    }).join("");
    box.scrollTop = box.scrollHeight;
  }

  function sendThreadMessage() {
    if (!currentArtwork) return;
    var input = document.getElementById("thread-input");
    var text = (input.value || "").trim();
    if (!text) return;

    var teacherId = (getCurrentUser() && getCurrentUser().id) || 2;
    var msg = {
      id: "m" + Date.now(),
      senderId: teacherId,
      senderRole: "teacher",
      noiDung: text,
      createdAt: new Date().toISOString()
    };

    var d = discussionFor(currentArtwork);
    var req;
    if (d) {
      var messages = (d.messages || []).concat([msg]);
      req = apiPatch("discussions/" + encodeURIComponent(d.id), { messages: messages, updatedAt: new Date().toISOString() })
        .then(function () { d.messages = messages; });
    } else {
      req = apiPost("discussions", {
        artworkId: currentArtwork.id,
        studentId: currentArtwork.studentId,
        teacherId: teacherId,
        messages: [msg],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }).then(function (created) { allDiscussions.push(created); });
    }

    req.then(function () {
      input.value = "";
      renderThread();
      showToast("Đã gửi tin nhắn cho học sinh.", "success");
    }).catch(function (err) {
      showToast("Lỗi gửi tin nhắn: " + err.message, "error");
    });
  }
  var exhibitModels = {};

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

  function collectScores() {
    return Array.prototype.map.call(document.querySelectorAll("#rubric-criteria .tv-rubric-score"), function (input) {
      return {
        key: input.getAttribute("data-key"),
        weight: Number(input.getAttribute("data-weight")) || 1,
        value: parseFloat(input.value)
      };
    });
  }

  function updateLiveTotal() {
    var el = document.getElementById("live-total-score");
    var rows = collectScores().filter(function (r) { return Number.isFinite(r.value); });
    if (!rows.length) {
      el.textContent = "— / 10";
      return null;
    }
    var wsum = rows.reduce(function (acc, r) { return acc + r.weight; }, 0) || rows.length;
    var total = rows.reduce(function (acc, r) { return acc + r.value * r.weight; }, 0) / wsum;
    var rounded = Math.round(total * 10) / 10;
    el.textContent = rounded + " / 10";
    return rounded;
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

    document.getElementById("grading-rubric").value = review && review.rubricId != null ? String(review.rubricId) : "";
    renderCriteria(review, artwork);
    document.getElementById("grading-comment").value = review ? (review.nhanXet || "") : "";
    document.getElementById("is-featured-check").checked = modelOf(artwork).active;
    annotations = review && Array.isArray(review.annotations) ? review.annotations.slice() : [];
    currentArtwork = artwork;
    renderThread();

    openModal("grading-modal");
    setTimeout(resizeAnnotationCanvas, 80);
  }

  /* ---------- Treo tranh vào Phòng tranh 3D (nghệ sĩ: artworks[].exhibit) ---------- */

  function exhibitOf(artwork) {
    var ex = artwork.exhibit || {};
    return {
      active: ex.active === true || artwork.isFeatured === true,
      wall: WALLS.some(function (w) { return w.id === ex.wall; }) ? ex.wall : "back",
      order: Number.isFinite(Number(ex.order)) && Number(ex.order) > 0 ? Number(ex.order) : 1,
      note: typeof ex.note === "string" ? ex.note : "",
      spotlight: ex.spotlight === true
    };
  }

  function modelOf(artwork) {
    var key = String(artwork.id);
    if (!exhibitModels[key]) exhibitModels[key] = exhibitOf(artwork);
    return exhibitModels[key];
  }

  function hungList() {
    return allArtworks.filter(function (a) {
      return a.status !== "archived" && modelOf(a).active;
    });
  }

  function usedOn(wallId, except) {
    return hungList().filter(function (a) {
      return a !== except && modelOf(a).wall === wallId;
    }).length;
  }

  /* Vừa bật treo: đưa tranh vào tường còn chỗ và xếp số thứ tự kế tiếp. */
  function autoPlace(artwork) {
    var m = modelOf(artwork);
    var target = WALLS.find(function (w) { return w.id === m.wall && usedOn(w.id, artwork) < w.cap; }) ||
      WALLS.find(function (w) { return usedOn(w.id, artwork) < w.cap; });
    if (!target) return;
    m.wall = target.id;
    m.order = usedOn(target.id, artwork) + 1;
  }

  function exhibitPayload(artwork) {
    var m = modelOf(artwork);
    return {
      isFeatured: m.active,
      exhibit: {
        active: m.active,
        wall: m.wall,
        order: m.order,
        note: m.note.trim(),
        spotlight: m.active ? m.spotlight : false,
        updatedAt: new Date().toISOString()
      }
    };
  }

  var saveTimers = {};
  var pendingSave = {};

  function flushExhibit(artwork, message) {
    var key = String(artwork.id);
    var body = exhibitPayload(artwork);
    window.clearTimeout(saveTimers[key]);
    delete pendingSave[key];
    return apiPatch("artworks/" + encodeURIComponent(artwork.id), body).then(function (saved) {
      artwork.isFeatured = saved.isFeatured;
      artwork.exhibit = saved.exhibit;
      if (message) showToast(message, "success");
    }).catch(function (err) {
      showToast("Chưa lưu được bố trí tranh: " + err.message, "error");
    });
  }

  /* Giáo viên sửa liên tiếp (đặc biệt là chú thích): gom 250ms rồi ghi một lần. */
  function saveExhibit(artwork, message) {
    var key = String(artwork.id);
    pendingSave[key] = artwork;
    window.clearTimeout(saveTimers[key]);
    saveTimers[key] = window.setTimeout(function () {
      flushExhibit(artwork, message);
    }, 250);
  }

  window.addEventListener("beforeunload", function () {
    Object.keys(pendingSave).forEach(function (key) { flushExhibit(pendingSave[key], null); });
  });

  function renderPlan() {
    var host = document.getElementById("room-map");
    if (!host) return;
    var hung = hungList();
    host.innerHTML = WALLS.map(function (w) {
      var items = hung.filter(function (a) { return modelOf(a).wall === w.id; })
        .sort(function (x, y) { return modelOf(x).order - modelOf(y).order; });
      var list = items.length
        ? items.map(function (a) {
            var m = modelOf(a);
            return '<li class="te-slot' + (m.spotlight ? " is-spot" : "") + '">' +
              "<b>" + escapeHtml(m.order) + "</b>" +
              "<span>" + escapeHtml(T.studentNameOf(a, allUsers)) + " — " + escapeHtml(a.tieuDe) + "</span>" +
              "</li>";
          }).join("")
        : '<li class="te-slot is-empty"><b>·</b><span>Chưa có tranh — phòng sẽ treo kiệt tác danh họa</span></li>';
      return '<div class="te-wallplan te-wallplan--' + w.id + '">' +
        '<div class="te-wallhead"><span>' + w.label + "</span><em>" + items.length + "/" + w.cap + "</em></div>" +
        '<ol class="te-slots">' + list + "</ol>" +
        "</div>";
    }).join("") + '<div class="te-door">Lối vào · Khách tham quan</div>';

    var warn = document.getElementById("exhibit-warn");
    var over = WALLS.map(function (w) {
      return { label: w.label, extra: Math.max(0, hung.filter(function (a) { return modelOf(a).wall === w.id; }).length - w.cap) };
    }).filter(function (x) { return x.extra > 0; });
    if (over.length) {
      warn.hidden = false;
      warn.textContent = "Vượt sức chứa: " + over.map(function (x) {
        return x.label + " thừa " + x.extra + " tranh";
      }).join(", ") + " — những tranh vượt sẽ không hiển thị trong phòng 3D.";
    } else {
      warn.hidden = true;
    }
  }

  function bindExhibitCell(tbody) {
    function edit(artwork, evt, apply, message) {
      evt.stopPropagation();
      apply(artwork);
      renderArtworks();
      saveExhibit(artwork, message);
    }
    tbody.querySelectorAll("[data-hang-id]").forEach(function (chk) {
      chk.addEventListener("click", function (evt) { evt.stopPropagation(); });
      chk.addEventListener("change", function (evt) {
        var artwork = findArtwork(chk.getAttribute("data-hang-id"));
        if (!artwork) return;
        edit(artwork, evt, function (a) {
          modelOf(a).active = chk.checked;
          if (chk.checked) autoPlace(a);
        }, chk.checked
          ? "Đã treo «" + artwork.tieuDe + "» vào " + wallLabel(modelOf(artwork).wall) + "."
          : "Đã gỡ «" + artwork.tieuDe + "» khỏi phòng tranh.");
      });
    });
    tbody.querySelectorAll("[data-wall-id]").forEach(function (sel) {
      sel.addEventListener("click", function (evt) { evt.stopPropagation(); });
      sel.addEventListener("change", function (evt) {
        var artwork = findArtwork(sel.getAttribute("data-wall-id"));
        if (!artwork) return;
        edit(artwork, evt, function (a) {
          var m = modelOf(a);
          m.wall = sel.value;
          m.order = usedOn(m.wall, a) + 1;
        }, "Đã chuyển «" + artwork.tieuDe + "» sang " + wallLabel(sel.value) + ".");
      });
    });
    tbody.querySelectorAll("[data-order-id]").forEach(function (inp) {
      inp.addEventListener("click", function (evt) { evt.stopPropagation(); });
      inp.addEventListener("change", function (evt) {
        var artwork = findArtwork(inp.getAttribute("data-order-id"));
        if (!artwork) return;
        edit(artwork, evt, function (a) {
          modelOf(a).order = Math.min(9, Math.max(1, Math.round(Number(inp.value) || 1)));
        }, null);
      });
    });
    tbody.querySelectorAll("[data-note-id]").forEach(function (inp) {
      inp.addEventListener("click", function (evt) { evt.stopPropagation(); });
      inp.addEventListener("change", function (evt) {
        var artwork = findArtwork(inp.getAttribute("data-note-id"));
        if (!artwork) return;
        evt.stopPropagation();
        modelOf(artwork).note = inp.value;
        saveExhibit(artwork, null);
      });
    });
    tbody.querySelectorAll("[data-spot-id]").forEach(function (radio) {
      radio.addEventListener("click", function (evt) { evt.stopPropagation(); });
      radio.addEventListener("change", function (evt) {
        var artwork = findArtwork(radio.getAttribute("data-spot-id"));
        if (!artwork) return;
        edit(artwork, evt, function (a) {
          hungList().forEach(function (other) { modelOf(other).spotlight = other === a; });
          modelOf(a).spotlight = true;
        }, "Tác phẩm tâm điểm: «" + artwork.tieuDe + "».");
      });
    });
  }

  function wallLabel(id) {
    var w = WALLS.find(function (x) { return x.id === id; });
    return w ? w.label : WALLS[0].label;
  }

  function findArtwork(id) {
    return allArtworks.find(function (a) { return T.sameId(a.id, id); });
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
      tbody.innerHTML = '<tr><td colspan="8" class="muted" style="text-align:center;padding:24px">Không có tác phẩm nào phù hợp bộ lọc.</td></tr>';
      renderPlan();
      return;
    }

    tbody.innerHTML = filtered.map(function (a) {
      var review = allReviews.find(function (r) { return T.sameId(r.artworkId, a.id); });
      var score = a.diem != null ? a.diem : T.computeReviewAvg(review);
      var scoreHtml = score != null ? "<strong>" + escapeHtml(score) + "/10</strong>" : '<span class="muted">—</span>';
      var imgSrc = T.resolveArtworkSrc(a, allPalettes);
      var m = modelOf(a);
      var off = m.active ? "" : " disabled";

      return (
        "<tr>" +
          '<td><img class="tv-thumb-mini" src="' + escapeHtml(imgSrc) + '" alt="' + escapeHtml(a.tieuDe) + '"></td>' +
          '<td><strong>' + escapeHtml(T.studentNameOf(a, allUsers)) + '</strong><br><span class="muted small">' + escapeHtml(a.tieuDe) + " (v" + escapeHtml(a.version || 1) + ")</span></td>" +
          "<td>" + escapeHtml(T.assignmentTitleOf(a, allAssignments)) + "</td>" +
          "<td>" + scoreHtml + "</td>" +
          '<td class="tg-exhibit">' +
            '<label class="te-switch"><input type="checkbox" data-hang-id="' + escapeHtml(a.id) + '"' + (m.active ? " checked" : "") + ">" +
              "<span>" + (m.active ? "Đang treo" : "Chọn treo") + "</span></label>" +
            '<span class="tg-place">' +
              '<select class="form-control" data-wall-id="' + escapeHtml(a.id) + '"' + off + ">" +
                WALLS.map(function (w) {
                  return '<option value="' + w.id + '"' + (w.id === m.wall ? " selected" : "") + ">" + w.label + "</option>";
                }).join("") + "</select>" +
              '<input class="form-control" type="number" min="1" max="9" step="1" value="' + escapeHtml(m.order) +
                '" data-order-id="' + escapeHtml(a.id) + '"' + off + ' aria-label="Thứ tự trên tường">' +
            "</span>" +
          "</td>" +
          '<td class="tg-plaque">' +
            '<input class="form-control te-note" type="text" maxlength="90" placeholder="Chú thích bảng tên…" value="' +
              escapeHtml(m.note) + '" data-note-id="' + escapeHtml(a.id) + '"' + off + ">" +
            '<label class="tg-spot"><input type="radio" name="tg-spotlight" data-spot-id="' + escapeHtml(a.id) + '"' +
              (m.spotlight ? " checked" : "") + off + "> Tâm điểm</label>" +
          "</td>" +
          "<td>" + T.getStatusBadge(a.status) + "</td>" +
          '<td><button class="btn btn-primary btn-sm" type="button" data-grade-id="' + escapeHtml(a.id) + '">' + (review || a.diem != null ? "Sửa điểm" : "Chấm điểm") + "</button></td>" +
        "</tr>"
      );
    }).join("");

    tbody.querySelectorAll("[data-grade-id]").forEach(function (btn) {
      btn.addEventListener("click", function () { openGradingModal(btn.getAttribute("data-grade-id")); });
    });

    bindExhibitCell(tbody);
    renderPlan();
  }

  function initEvents() {
    document.getElementById("search-student").addEventListener("input", renderArtworks);
    document.getElementById("filter-status").addEventListener("change", renderArtworks);
    document.getElementById("filter-assignment").addEventListener("change", renderArtworks);

    document.getElementById("grading-rubric").addEventListener("change", function () {
      var artworkId = document.getElementById("grading-artwork-id").value;
      var artwork = allArtworks.find(function (a) { return T.sameId(a.id, artworkId); });
      var review = allReviews.find(function (r) { return artwork && T.sameId(r.artworkId, artwork.id); });
      renderCriteria(review, artwork);
    });

    document.getElementById("thread-send").addEventListener("click", sendThreadMessage);
    document.getElementById("thread-input").addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        sendThreadMessage();
      }
    });

    document.getElementById("grading-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var artworkId = document.getElementById("grading-artwork-id").value;
      var rows = collectScores();
      if (rows.some(function (r) { return Number.isNaN(r.value) || r.value < 0 || r.value > 10; })) {
        showToast("Điểm mỗi tiêu chí phải từ 0 đến 10.", "warning");
        return;
      }

      var rubric = activeRubric();
      var diemTong = updateLiveTotal();
      var tieuChi = {};
      rows.forEach(function (r) { tieuChi[r.key] = r.value; });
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
        tieuChi: tieuChi,
        rubricId: rubric.id || null,
        rubricTen: rubric.ten,
        diemTong: diemTong,
        nhanXet: nhanXet,
        annotations: annotations,
        createdAt: new Date().toISOString()
      };

      var saveRevPromise = existingReview
        ? apiPatch("reviews/" + encodeURIComponent(existingReview.id), reviewPayload)
        : apiPost("reviews", reviewPayload);

      var graded = allArtworks.find(function (x) { return T.sameId(x.id, artworkId); });
      var model = graded ? modelOf(graded) : null;
      if (model && model.active !== isFeatured) {
        model.active = isFeatured;
        if (isFeatured) autoPlace(graded);
        else model.spotlight = false;
      }
      var exhibit = model ? exhibitPayload(graded) : null;
      if (exhibit) {
        window.clearTimeout(saveTimers[String(graded.id)]);
        delete pendingSave[String(graded.id)];
      }
      var artworkPatch = {
        status: "graded",
        diem: diemTong,
        isFeatured: exhibit ? exhibit.isFeatured : isFeatured,
        updatedAt: new Date().toISOString()
      };
      if (exhibit) artworkPatch.exhibit = exhibit.exhibit;

      Promise.all([
        saveRevPromise,
        apiPatch("artworks/" + encodeURIComponent(artworkId), artworkPatch)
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
          a.isFeatured = artworkPatch.isFeatured;
          if (exhibit) a.exhibit = exhibit.exhibit;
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
      allRubrics = data.rubrics || [];
      allDiscussions = data.discussions || [];
      exhibitModels = {};
      populateFilters();
      populateRubrics();
      renderArtworks();

      var qId = new URLSearchParams(window.location.search).get("artworkId");
      if (qId) openGradingModal(qId);
    });
  });
})();
