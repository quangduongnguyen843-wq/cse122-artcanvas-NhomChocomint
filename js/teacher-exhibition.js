/* ============================================================
   ArtCanvas — js/teacher-exhibition.js
   Giáo viên tuyển chọn & bố trí tác phẩm của học sinh trong phòng tranh:
   bật/tắt trưng bày (isFeatured), xếp tường, thứ tự, chú thích bảng tên
   và chọn tác phẩm tâm điểm. Dữ liệu lưu thẳng vào artworks trong db.json.
   ============================================================ */

"use strict";

(function () {
  var T = window.TeacherCommon;
  var WALLS = [
    { id: "back", label: "Tường giữa", cap: 3 },
    { id: "left", label: "Tường trái", cap: 2 },
    { id: "right", label: "Tường phải", cap: 2 }
  ];
  var OK_STATUS = ["submitted", "graded", "revised"];

  var allArtworks = [];
  var allUsers = [];
  var allAssignments = [];
  var allPalettes = [];
  var rows = [];
  var flushTimer = 0;

  function wallLabel(id) {
    var w = WALLS.find(function (x) { return x.id === id; });
    return w ? w.label : "Tường giữa";
  }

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

  function payloadOf(model) {
    return {
      isFeatured: model.active,
      exhibit: {
        active: model.active,
        wall: model.wall,
        order: model.order,
        note: model.note.trim(),
        spotlight: model.active ? model.spotlight : false,
        updatedAt: new Date().toISOString()
      }
    };
  }

  function buildRows() {
    rows = allArtworks
      .filter(function (a) {
        return a.status !== "archived" && (OK_STATUS.indexOf(a.status) !== -1 || (a.exhibit && a.exhibit.active));
      })
      .map(function (a) {
        return { artwork: a, model: exhibitOf(a), saving: false };
      })
      .sort(function (x, y) {
        if (x.model.active !== y.model.active) return x.model.active ? -1 : 1;
        if (x.model.active && x.model.wall === y.model.wall) return x.model.order - y.model.order;
        return T.studentNameOf(x.artwork, allUsers).localeCompare(T.studentNameOf(y.artwork, allUsers), "vi");
      });
  }

  function exhibited() {
    return rows.filter(function (r) { return r.model.active; });
  }

  function overCap() {
    return WALLS.map(function (w) {
      var used = exhibited().filter(function (r) { return r.model.wall === w.id; }).length;
      return { wall: w, used: used, extra: Math.max(0, used - w.cap) };
    }).filter(function (x) { return x.extra > 0; });
  }

  function renderPlan() {
    var host = document.getElementById("room-map");
    var picked = exhibited().slice().sort(function (a, b) { return a.model.order - b.model.order; });
    host.innerHTML = WALLS.map(function (w) {
      var items = picked.filter(function (r) { return r.model.wall === w.id; });
      var list = items.length
        ? items.map(function (r) {
            return '<li class="te-slot' + (r.model.spotlight ? " is-spot" : "") + '">' +
              '<b>' + escapeHtml(r.model.order) + "</b>" +
              '<span>' + escapeHtml(T.studentNameOf(r.artwork, allUsers)) + " — " + escapeHtml(r.artwork.tieuDe) + "</span>" +
              "</li>";
          }).join("")
        : '<li class="te-slot is-empty"><b>·</b><span>Chưa có tranh — phòng sẽ treo kiệt tác danh họa</span></li>';
      return '<div class="te-wallplan te-wallplan--' + w.id + '">' +
        '<div class="te-wallhead"><span>' + w.label + '</span><em>' + items.length + "/" + w.cap + "</em></div>" +
        '<ol class="te-slots">' + list + "</ol>" +
        "</div>";
    }).join("") + '<div class="te-door">Lối vào · Khách tham quan</div>';

    var warn = document.getElementById("exhibit-warn");
    var over = overCap();
    if (over.length) {
      warn.hidden = false;
      warn.textContent = "Vượt sức chứa: " + over.map(function (x) {
        return x.wall.label + " thừa " + x.extra + " tranh";
      }).join(", ") + " — những tranh vượt sẽ không hiển thị trong phòng 3D.";
    } else {
      warn.hidden = true;
    }
  }

  function renderRows() {
    var tbody = document.getElementById("exhibit-tbody");
    var search = (document.getElementById("exhibit-search").value || "").toLowerCase().trim();
    var mode = document.getElementById("exhibit-filter").value;
    var assignmentId = document.getElementById("exhibit-assignment").value;

    var visible = rows.filter(function (r) {
      var a = r.artwork;
      if (search) {
        var hay = (T.studentNameOf(a, allUsers) + " " + (a.tieuDe || "") + " " + T.assignmentTitleOf(a, allAssignments)).toLowerCase();
        if (hay.indexOf(search) === -1) return false;
      }
      if (mode === "exhibited" && !r.model.active) return false;
      if (mode === "available" && (r.model.active || OK_STATUS.indexOf(a.status) === -1)) return false;
      if (assignmentId && !T.sameId(a.assignmentId, assignmentId)) return false;
      return true;
    });

    if (!visible.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="muted" style="text-align:center;padding:24px">Không có tác phẩm nào phù hợp bộ lọc.</td></tr>';
      renderPlan();
      return;
    }

    tbody.innerHTML = visible.map(function (r) {
      var a = r.artwork;
      var m = r.model;
      var img = T.resolveArtworkSrc(a, allPalettes);
      var disabled = m.active ? "" : " disabled";
      return '<tr data-row="' + escapeHtml(a.id) + '">' +
        '<td><img class="tv-thumb-mini" src="' + escapeHtml(img) + '" alt="' + escapeHtml(a.tieuDe) + '"></td>' +
        "<td><strong>" + escapeHtml(T.studentNameOf(a, allUsers)) + "</strong>" +
          '<span class="muted small te-sub">' + escapeHtml(a.tieuDe) + " · " + escapeHtml(T.assignmentTitleOf(a, allAssignments)) +
          " · " + T.getStatusBadge(a.status) + "</span></td>" +
        '<td><select class="form-control te-wall" data-field="wall"' + disabled + ">" +
          WALLS.map(function (w) {
            return '<option value="' + w.id + '"' + (w.id === m.wall ? " selected" : "") + ">" + w.label + "</option>";
          }).join("") + "</select></td>" +
        '<td><input class="form-control te-order" data-field="order" type="number" min="1" max="9" step="1" value="' + escapeHtml(m.order) + '"' + disabled + "></td>" +
        '<td><input class="form-control te-note" data-field="note" type="text" maxlength="90" placeholder="VD: Phối cảnh gần – xa rõ, mảng sáng tập trung." value="' + escapeHtml(m.note) + '"' + disabled + "></td>" +
        '<td><input class="te-spot" data-field="spotlight" type="radio" name="te-spotlight"' + (m.spotlight ? " checked" : "") + disabled + ' aria-label="Đặt làm tác phẩm tâm điểm"></td>' +
        '<td><label class="te-switch"><input class="te-active" data-field="active" type="checkbox"' + (m.active ? " checked" : "") + ">" +
          "<span>" + (m.active ? "Đang treo" : "Chọn treo") + "</span></label></td>" +
        "</tr>";
    }).join("");

    tbody.querySelectorAll("[data-row]").forEach(function (tr) {
      var row = rows.find(function (r) { return T.sameId(r.artwork.id, tr.getAttribute("data-row")); });
      if (!row) return;
      tr.querySelectorAll("[data-field]").forEach(function (input) {
        input.addEventListener("change", function () {
          applyField(row, tr, input.getAttribute("data-field"), input);
        });
        if (input.type === "text") {
          input.addEventListener("blur", scheduleFlush);
        }
      });
    });
    renderPlan();
  }

  function usedOn(wallId, exceptRow) {
    return exhibited().filter(function (r) {
      return r !== exceptRow && r.model.wall === wallId;
    }).length;
  }

  /* Vừa bật trưng bày: đưa tranh vào tường còn chỗ và xếp số thứ tự kế tiếp. */
  function autoPlace(row) {
    var m = row.model;
    var target = WALLS.find(function (w) { return w.id === m.wall && usedOn(w.id, row) < w.cap; }) ||
      WALLS.find(function (w) { return usedOn(w.id, row) < w.cap; });
    if (!target) return;
    m.wall = target.id;
    m.order = usedOn(target.id, row) + 1;
  }

  function applyField(row, tr, field, input) {
    var m = row.model;
    if (field === "active") {
      m.active = input.checked;
      if (m.active) autoPlace(row);
    } else if (field === "wall") {
      m.wall = input.value;
      m.order = usedOn(m.wall, row) + 1;
    } else if (field === "order") {
      m.order = Math.min(9, Math.max(1, Math.round(Number(input.value) || 1)));
      input.value = m.order;
    } else if (field === "note") {
      m.note = input.value;
    } else if (field === "spotlight") {
      m.spotlight = true;
      rows.forEach(function (other) {
        if (other !== row && other.model.spotlight) {
          other.model.spotlight = false;
          queue(other);
        }
      });
    }
    queue(row);
    renderRows();
    saveRows();
  }

  var pending = [];
  function queue(row) {
    if (pending.indexOf(row) === -1) pending.push(row);
  }

  function scheduleFlush() {
    window.clearTimeout(flushTimer);
    flushTimer = window.setTimeout(saveRows, 700);
  }

  function saveRows() {
    window.clearTimeout(flushTimer);
    if (!pending.length) return Promise.resolve();
    var batch = pending.splice(0, pending.length);
    return Promise.all(batch.map(function (row) {
      var body = payloadOf(row.model);
      row.saving = true;
      return apiPatch("artworks/" + encodeURIComponent(row.artwork.id), body).then(function (saved) {
        row.artwork.isFeatured = saved.isFeatured;
        row.artwork.exhibit = saved.exhibit;
        showToast("Đã lưu bố trí: " + row.artwork.tieuDe + (body.isFeatured ? " → " + wallLabel(body.exhibit.wall) : " · gỡ khỏi phòng tranh"), "success");
      }).catch(function (err) {
        showToast("Chưa lưu được «" + row.artwork.tieuDe + "»: " + err.message, "error");
      }).then(function () {
        row.saving = false;
      });
    }));
  }

  function populateAssignments() {
    var sel = document.getElementById("exhibit-assignment");
    sel.innerHTML = '<option value="">Tất cả đề vẽ</option>' +
      allAssignments.map(function (a) {
        return '<option value="' + escapeHtml(a.id) + '">' + escapeHtml(a.tieuDe) + "</option>";
      }).join("");
  }

  function initEvents() {
    document.getElementById("exhibit-search").addEventListener("input", renderRows);
    document.getElementById("exhibit-filter").addEventListener("change", renderRows);
    document.getElementById("exhibit-assignment").addEventListener("change", renderRows);
    document.getElementById("exhibit-save-all").addEventListener("click", function () {
      rows.forEach(function (r) { queue(r); });
      saveRows();
    });
    window.addEventListener("beforeunload", function () { saveRows(); });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initEvents();
    T.loadDataset().then(function (data) {
      allArtworks = data.artworks;
      allUsers = data.users;
      allAssignments = data.assignments;
      allPalettes = data.palettes;
      buildRows();
      populateAssignments();
      renderRows();
    }).catch(function (err) {
      showToast("Không tải được dữ liệu trưng bày: " + err.message, "error");
    });
  });
})();
