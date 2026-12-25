"use strict";

(function () {
  var exhibitions = [], artworks = [], users = [];
  var grid = document.getElementById("exhibition-grid");
  var detailTitle = document.getElementById("exhibition-detail-title");
  var detailBody = document.getElementById("exhibition-detail-body");
  var currentExhibition = null;

  function sameId(a, b) { return a != null && b != null && String(a) === String(b); }

  function load() {
    Promise.all([
      apiGet("exhibitions").catch(function () { return []; }),
      apiGet("artworks").catch(function () { return []; }),
      apiGet("users").catch(function () { return []; })
    ]).then(function (res) {
      exhibitions = res[0] || [];
      artworks = res[1] || [];
      users = res[2] || [];
      renderGrid();
    });
  }

  function renderGrid() {
    if (!exhibitions.length) {
      grid.innerHTML = '<p class="muted" style="grid-column:1/-1;text-align:center;padding:30px">Chưa có triển lãm nào.</p>';
      return;
    }
    grid.innerHTML = exhibitions.map(function (ex) {
      var statusBadge = ex.trangThai === "published"
        ? '<span class="badge badge-moss">Đã xuất bản</span>'
        : '<span class="badge badge-amber">Nháp</span>';
      var count = (ex.artworkIds || []).length;
      return '<div class="tv-bank-card" data-ex-id="' + ex.id + '" style="cursor:pointer">' +
        '<div style="padding:14px 14px 0;display:flex;justify-content:space-between;align-items:center">' + statusBadge +
        '<span class="badge badge-indigo">' + count + ' tác phẩm</span></div>' +
        '<div style="padding:10px 14px 14px;flex:1;display:flex;flex-direction:column">' +
        '<h4 style="margin:6px 0 4px;font-size:14.5px">' + (ex.ten || "—") + '</h4>' +
        '<p style="font-size:12.5px;color:var(--stone);margin:0;flex:1;line-height:1.45">' + (ex.moTa || "").slice(0, 100) + '</p>' +
        '<p class="muted" style="font-size:11px;margin:8px 0 0">' + new Date(ex.createdAt).toLocaleDateString("vi-VN") + '</p>' +
        '</div></div>';
    }).join("");

    grid.querySelectorAll("[data-ex-id]").forEach(function (card) {
      card.addEventListener("click", function () {
        var ex = exhibitions.find(function (e) { return sameId(e.id, card.getAttribute("data-ex-id")); });
        if (ex) showDetail(ex);
      });
    });
  }

  function showDetail(ex) {
    currentExhibition = ex;
    detailTitle.textContent = ex.ten || "—";

    var exArtworks = artworks.filter(function (a) { return (ex.artworkIds || []).some(function (id) { return sameId(id, a.id); }); });
    var availableArtworks = artworks.filter(function (a) { return !(ex.artworkIds || []).some(function (id) { return sameId(id, a.id); }); });

    var html = '<p style="margin-bottom:14px">' + (ex.moTa || "") + '</p>';

    html += '<div style="display:flex;gap:10px;margin-bottom:14px">';
    html += '<button class="btn btn-primary btn-sm" id="btn-publish-ex">' + (ex.trangThai === "published" ? "Đã xuất bản" : "Xuất bản") + '</button>';
    html += '<button class="btn btn-outline btn-sm" id="btn-export-catalog">Xuất Catalog</button>';
    html += '</div>';

    html += '<h4 style="margin:12px 0 8px">Tác phẩm đang trưng bày (' + exArtworks.length + ')</h4>';
    if (exArtworks.length) {
      html += '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px">';
      exArtworks.forEach(function (a) {
        var student = users.find(function (u) { return sameId(u.id, a.studentId); });
        var src = window.TeacherCommon ? window.TeacherCommon.resolveArtworkSrc(a, []) : "";
        html += '<div style="border:1px solid var(--soft-border);border-radius:8px;overflow:hidden;background:var(--surface)">' +
          '<img src="' + src + '" alt="' + (a.tieuDe || "") + '" style="width:100%;aspect-ratio:4/3;object-fit:cover">' +
          '<div style="padding:8px"><p style="font-size:12px;margin:0;font-weight:600">' + (a.tieuDe || "—") + '</p>' +
          '<p class="muted" style="font-size:11px;margin:2px 0 0">' + (student ? student.hoTen : "—") + '</p>' +
          '<button class="btn btn-outline btn-sm" data-remove-artwork="' + a.id + '" style="margin-top:4px;font-size:11px;padding:2px 8px">Bỏ chọn</button></div></div>';
      });
      html += '</div>';
    } else {
      html += '<p class="muted">Chưa có tác phẩm nào.</p>';
    }

    html += '<h4 style="margin:16px 0 8px">Thêm tác phẩm</h4>';
    if (availableArtworks.length) {
      html += '<select class="form-control" id="add-artwork-select" style="width:auto;min-width:240px">';
      availableArtworks.forEach(function (a) {
        var student = users.find(function (u) { return sameId(u.id, a.studentId); });
        html += '<option value="' + a.id + '">' + (student ? student.hoTen : "—") + " — " + (a.tieuDe || "") + '</option>';
      });
      html += '</select> ';
      html += '<button class="btn btn-outline btn-sm" id="btn-add-artwork-to-ex">Thêm</button>';
    } else {
      html += '<p class="muted">Tất cả tác phẩm đã được chọn.</p>';
    }

    detailBody.innerHTML = html;

    var publishBtn = document.getElementById("btn-publish-ex");
    if (publishBtn) {
      publishBtn.addEventListener("click", function () {
        if (ex.trangThai === "published") return;
        apiPatch("exhibitions/" + ex.id, { trangThai: "published" }).then(function () {
          showToast("Đã xuất bản triển lãm.", "success");
          load();
        }).catch(function (e) { showToast(e.message, "error"); });
      });
    }

    var exportBtn = document.getElementById("btn-export-catalog");
    if (exportBtn) {
      exportBtn.addEventListener("click", function () {
        showToast("Đang chuẩn bị catalog PDF… (tính năng demo)", "info");
      });
    }

    var addBtn = document.getElementById("btn-add-artwork-to-ex");
    if (addBtn) {
      addBtn.addEventListener("click", function () {
        var sel = document.getElementById("add-artwork-select");
        if (!sel || !sel.value) return;
        var ids = (ex.artworkIds || []).concat([sel.value]);
        apiPatch("exhibitions/" + ex.id, { artworkIds: ids }).then(function () {
          showToast("Đã thêm tác phẩm.", "success");
          load();
        }).catch(function (e) { showToast(e.message, "error"); });
      });
    }

    detailBody.querySelectorAll("[data-remove-artwork]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var artId = btn.getAttribute("data-remove-artwork");
        var ids = (ex.artworkIds || []).filter(function (id) { return !sameId(id, artId); });
        apiPatch("exhibitions/" + ex.id, { artworkIds: ids }).then(function () {
          showToast("Đã bỏ chọn tác phẩm.", "success");
          load();
        }).catch(function (e) { showToast(e.message, "error"); });
      });
    });
  }

  document.getElementById("btn-create-exhibition").addEventListener("click", function () {
    openModal("create-exhibition-modal");
  });

  document.getElementById("create-exhibition-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var name = document.getElementById("ex-name").value.trim();
    var desc = document.getElementById("ex-desc").value.trim();
    if (!name) return;
    apiPost("exhibitions", { ten: name, moTa: desc, artworkIds: [], trangThai: "draft", createdAt: new Date().toISOString() })
      .then(function () {
        showToast("Đã tạo triển lãm: " + name, "success");
        closeModal("create-exhibition-modal");
        document.getElementById("create-exhibition-form").reset();
        load();
      }).catch(function (e) { showToast(e.message, "error"); });
  });

  load();
})();
