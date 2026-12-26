/* ============================================================
   ArtCanvas — js/teacher-assignment.js
   Giao đề vẽ: quản lý đề vẽ trên JSON Server (db.json),
   Preview Rubric 3 tiêu chí và Ngân hàng đề theo cấp độ.
   ============================================================ */

"use strict";

(function () {
  var T = window.TeacherCommon;
  var allAssignments = [];
  var allArtworks = [];
  var allGenres = [];
  var allRubrics = [];
  var allTemplates = [];

  var BANK_ITEMS = [
    {
      id: "b1",
      tieuDe: "Tĩnh vật bình gốm & ánh sáng cửa sổ",
      genreName: "Bố cục",
      capDo: "beginner",
      yeuCau: "Dựng 2–3 vật thể cơ bản (bình, quả táo, sách) theo bố cục 1/3 với nguồn sáng nghiêng.",
      tieuChi: ["Bố cục giao điểm 1/3", "Phân vùng sáng – tối rõ", "Tỷ lệ khối cân đối"],
      thoiLuong: "2 giờ"
    },
    {
      id: "b2",
      tieuDe: "Phong cảnh hồ nước hòa sắc Monet",
      genreName: "Màu sắc",
      capDo: "intermediate",
      yeuCau: "Vẽ mặt nước phản chiếu bầu trời dùng bộ màu tương đồng lam lục, giữ màu chủ đạo ~60%.",
      tieuChi: ["Hòa sắc 60–30–10", "Độ chuyển sắc dịu nhẹ", "Nhấn hồng phấn đúng điểm"],
      thoiLuong: "3 giờ"
    },
    {
      id: "b3",
      tieuDe: "Phố cổ Hội An phối cảnh 1 điểm tụ",
      genreName: "Phối cảnh",
      capDo: "advanced",
      yeuCau: "Dựng dãy mái ngói và lòng đường thu hẹp dần về 1 điểm tụ trên đường chân trời 40%.",
      tieuChi: ["Đường chân trời ổn định", "Tia hội tụ chuẩn xác", "Đậm nhạt theo chiều sâu"],
      thoiLuong: "4 giờ"
    }
  ];

  var LEVEL_LABELS = { beginner: "Cơ bản", intermediate: "Trung bình", advanced: "Nâng cao" };

  function genreNameOf(genreId) {
    var g = allGenres.find(function (x) { return T.sameId(x.id, genreId); });
    return g ? g.ten : "Mỹ thuật";
  }

  function genreIdByName(name) {
    var g = allGenres.find(function (x) { return x.ten.toLowerCase() === String(name || "").toLowerCase(); });
    return g ? g.id : (allGenres[0] ? allGenres[0].id : 1);
  }

  function populateGenreSelects() {
    var active = allGenres.filter(function (g) { return g.status === "active"; });
    var opts = '<option value="">Tất cả học phần</option>' +
      active.map(function (g) { return '<option value="' + escapeHtml(g.id) + '">' + escapeHtml(g.ten) + "</option>"; }).join("");
    document.getElementById("filter-genre").innerHTML = opts;

    var formOpts = active.map(function (g) { return '<option value="' + escapeHtml(g.id) + '">' + escapeHtml(g.ten) + "</option>"; }).join("");
    document.getElementById("assign-genre").innerHTML = formOpts;
  }

  function bankItems() {
    return BANK_ITEMS.map(function (b) { return Object.assign({ source: "preset" }, b); }).concat(
      allTemplates.map(function (t) {
        return {
          id: t.id,
          tieuDe: t.tieuDe,
          genreName: t.genreName || genreNameOf(t.genreId),
          capDo: t.capDo || "intermediate",
          yeuCau: t.yeuCau,
          tieuChi: t.tieuChi || [],
          thoiLuong: t.thoiLuong || "—",
          source: "custom"
        };
      })
    );
  }

  function renderBank() {
    var level = document.getElementById("bank-level").value;
    var items = bankItems().filter(function (b) { return !level || b.capDo === level; });
    var grid = document.getElementById("bank-list");
    if (!items.length) {
      grid.innerHTML = '<p class="muted" style="grid-column:1/-1">Chưa có đề mẫu nào ở cấp độ này. Soạn đề rồi bấm "Lưu làm đề mẫu" để tích lũy ngân hàng.</p>';
      return;
    }
    grid.innerHTML = items.map(function (b) {
      return (
        '<article class="tv-bank-card" data-bank-id="' + escapeHtml(b.id) + '">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%">' +
            '<span class="badge badge-indigo">' + escapeHtml(b.genreName) + "</span>" +
            '<span class="badge badge-stone">' + escapeHtml(LEVEL_LABELS[b.capDo] || b.capDo) + "</span>" +
          "</div>" +
          '<p class="tv-bank-title">' + escapeHtml(b.tieuDe) + "</p>" +
          '<p class="muted small" style="margin:0">' + escapeHtml(b.yeuCau) + "</p>" +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:auto">' +
            '<button class="small-caps" type="button" data-use-bank="' + escapeHtml(b.id) + '" style="background:none;border:0;padding:0;cursor:pointer;color:var(--vermilion);font-size:12px">Dùng mẫu này · ' + escapeHtml(b.thoiLuong) + " →</button>" +
            (b.source === "custom" ? '<button class="btn btn-ghost btn-sm" type="button" data-del-template="' + escapeHtml(b.id) + '">Xóa mẫu</button>' : "") +
          "</div>" +
        "</article>"
      );
    }).join("");

    grid.querySelectorAll("[data-use-bank]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var item = bankItems().find(function (x) { return String(x.id) === btn.getAttribute("data-use-bank"); });
        if (item) openAssignModal(null, item);
      });
    });

    grid.querySelectorAll("[data-del-template]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-del-template");
        apiDelete("assignmentTemplates/" + encodeURIComponent(id)).then(function () {
          allTemplates = allTemplates.filter(function (t) { return String(t.id) !== String(id); });
          renderBank();
          showToast("Đã xóa đề mẫu.", "info");
        }).catch(function (err) {
          showToast("Lỗi xóa mẫu: " + err.message, "error");
        });
      });
    });
  }

  function populateRubricTemplates() {
    var sel = document.getElementById("assign-rubric-tpl");
    sel.innerHTML = '<option value="">— Tự nhập tiêu chí —</option>' +
      allRubrics.map(function (r) {
        return '<option value="' + escapeHtml(r.id) + '">' + escapeHtml(r.ten) + "</option>";
      }).join("");
  }

  function applyRubricTemplate() {
    var id = document.getElementById("assign-rubric-tpl").value;
    var rubric = allRubrics.find(function (r) { return T.sameId(r.id, id); });
    if (!rubric) return;
    document.getElementById("assign-criteria").value = rubric.tieuChi.map(function (tc) {
      return tc.ten + " (" + tc.trongSo + "%)";
    }).join("\n");
    updateRubricPreview();
  }

  function updateRubricPreview() {
    var lines = document.getElementById("assign-criteria").value
      .split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
    var box = document.getElementById("rubric-preview");
    var list = document.getElementById("rubric-list");
    if (!lines.length) {
      box.hidden = true;
      return;
    }
    box.hidden = false;

    var weights = lines.map(function (l) {
      var m = l.match(/\((\d+(?:\.\d+)?)\s*%\)\s*$/);
      return m ? parseFloat(m[1]) : null;
    });
    var weighted = weights.every(function (w) { return w != null; });
    var wTotal = weights.reduce(function (a, w) { return a + (w || 0); }, 0);
    var flat = (10 / lines.length).toFixed(1).replace(/\.0$/, "");

    list.innerHTML = lines.map(function (l, i) {
      var pts = weighted && wTotal ? ((weights[i] / wTotal) * 10).toFixed(1).replace(/\.0$/, "") : flat;
      return '<div class="tv-rubric-item"><span>' + (i + 1) + ". " + escapeHtml(l) + '</span><strong style="color:var(--indigo)">' + pts + " đ</strong></div>";
    }).join("");
  }

  function openAssignModal(existingId, bankPreset) {
    var form = document.getElementById("assignment-form");
    form.reset();
    document.getElementById("assign-id").value = "";

    var defaultDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    document.getElementById("assign-deadline").value = defaultDate;

    if (bankPreset) {
      document.getElementById("assign-modal-title").textContent = "Tạo đề từ ngân hàng mẫu";
      document.getElementById("assign-title").value = bankPreset.tieuDe;
      document.getElementById("assign-genre").value = String(genreIdByName(bankPreset.genreName));
      document.getElementById("assign-level").value = bankPreset.capDo;
      document.getElementById("assign-req").value = bankPreset.yeuCau;
      document.getElementById("assign-criteria").value = bankPreset.tieuChi.join("\n");
      document.getElementById("assign-status").value = "active";
    } else if (existingId) {
      var a = allAssignments.find(function (x) { return T.sameId(x.id, existingId); });
      if (!a) return;
      document.getElementById("assign-modal-title").textContent = "Chỉnh sửa đề vẽ";
      document.getElementById("assign-id").value = a.id;
      document.getElementById("assign-title").value = a.tieuDe || "";
      document.getElementById("assign-genre").value = String(a.genreId || "");
      document.getElementById("assign-level").value = a.capDo || "intermediate";
      document.getElementById("assign-deadline").value = a.hanNop ? String(a.hanNop).slice(0, 10) : defaultDate;
      document.getElementById("assign-req").value = a.yeuCau || "";
      document.getElementById("assign-criteria").value = Array.isArray(a.tieuChiCham)
        ? a.tieuChiCham.join("\n")
        : "Bố cục cân đối\nHòa sắc hợp lý\nPhối cảnh rõ chiều sâu";
      document.getElementById("assign-status").value = a.status || "active";
    } else {
      document.getElementById("assign-modal-title").textContent = "Tạo đề vẽ mới";
      document.getElementById("assign-criteria").value = "Bố cục có điểm nhấn\nMàu sắc hài hòa\nPhối cảnh đúng đường chân trời";
    }

    updateRubricPreview();
    openModal("assignment-modal");
  }

  function renderAssignments() {
    var search = (document.getElementById("assign-search").value || "").toLowerCase().trim();
    var genreId = document.getElementById("filter-genre").value;
    var status = document.getElementById("filter-status").value;

    var filtered = allAssignments.filter(function (a) {
      if (genreId && !T.sameId(a.genreId, genreId)) return false;
      if (status && a.status !== status) return false;
      if (search && !((a.tieuDe || "") + " " + (a.yeuCau || "")).toLowerCase().includes(search)) return false;
      return true;
    });

    var tbody = document.getElementById("assignments-tbody");
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="muted" style="text-align:center;padding:24px">Không tìm thấy đề vẽ nào.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(function (a) {
      var subs = allArtworks.filter(function (art) { return T.sameId(art.assignmentId, a.id); }).length;
      var expired = a.hanNop && new Date(a.hanNop) < new Date() && a.status === "active";
      var stBadge = T.getStatusBadge(expired ? "overdue" : a.status);
      var toggleLabel = a.status === "archived" ? "Mở lại" : "Đóng";

      return (
        "<tr>" +
          '<td><strong>' + escapeHtml(a.tieuDe) + '</strong><br><span class="muted small">' + escapeHtml((a.yeuCau || "").slice(0, 90)) + "</span></td>" +
          '<td><span class="badge badge-indigo">' + escapeHtml(genreNameOf(a.genreId)) + "</span></td>" +
          "<td>" + escapeHtml(T.formatDate(a.hanNop)) + "</td>" +
          '<td><span class="badge badge-stone">' + subs + " bài</span></td>" +
          "<td>" + stBadge + "</td>" +
          '<td><div class="action-group">' +
            '<button class="btn btn-outline btn-sm" type="button" data-edit-assign="' + escapeHtml(a.id) + '">Sửa</button>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-toggle-assign="' + escapeHtml(a.id) + '">' + toggleLabel + "</button>" +
            '<button class="btn btn-danger btn-sm" type="button" data-del-assign="' + escapeHtml(a.id) + '">Xóa</button>' +
          "</div></td>" +
        "</tr>"
      );
    }).join("");

    tbody.querySelectorAll("[data-edit-assign]").forEach(function (btn) {
      btn.addEventListener("click", function () { openAssignModal(btn.getAttribute("data-edit-assign")); });
    });

    tbody.querySelectorAll("[data-toggle-assign]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-toggle-assign");
        var a = allAssignments.find(function (x) { return T.sameId(x.id, id); });
        if (!a) return;
        var nextStatus = a.status === "archived" ? "active" : "archived";
        apiPatch("assignments/" + encodeURIComponent(id), { status: nextStatus }).then(function () {
          a.status = nextStatus;
          renderAssignments();
          showToast(nextStatus === "active" ? "Đã mở lại đề vẽ." : "Đã đóng đề vẽ.", "success");
        }).catch(function (err) {
          showToast("Lỗi cập nhật: " + err.message, "error");
        });
      });
    });

    tbody.querySelectorAll("[data-del-assign]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-del-assign");
        apiDelete("assignments/" + encodeURIComponent(id)).then(function () {
          allAssignments = allAssignments.filter(function (x) { return !T.sameId(x.id, id); });
          renderAssignments();
          showToast("Đã xóa đề vẽ.", "info");
        }).catch(function (err) {
          showToast("Lỗi xóa đề: " + err.message, "error");
        });
      });
    });
  }

  function initEvents() {
    document.getElementById("btn-new-assign").addEventListener("click", function () { openAssignModal(); });
    document.getElementById("bank-level").addEventListener("change", renderBank);
    document.getElementById("assign-search").addEventListener("input", renderAssignments);
    document.getElementById("filter-genre").addEventListener("change", renderAssignments);
    document.getElementById("filter-status").addEventListener("change", renderAssignments);
    document.getElementById("assign-criteria").addEventListener("input", updateRubricPreview);
    document.getElementById("assign-rubric-tpl").addEventListener("change", applyRubricTemplate);

    document.getElementById("btn-save-template").addEventListener("click", function () {
      var tieuDe = document.getElementById("assign-title").value.trim();
      var yeuCau = document.getElementById("assign-req").value.trim();
      if (!tieuDe || !yeuCau) {
        showToast("Cần nhập tên đề và yêu cầu trước khi lưu làm mẫu.", "warning");
        return;
      }
      var genreId = document.getElementById("assign-genre").value;
      apiPost("assignmentTemplates", {
        tieuDe: tieuDe,
        genreId: Number.isFinite(Number(genreId)) ? Number(genreId) : genreId,
        genreName: genreNameOf(genreId),
        capDo: document.getElementById("assign-level").value,
        yeuCau: yeuCau,
        tieuChi: document.getElementById("assign-criteria").value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean),
        thoiLuong: "Tự đặt",
        createdAt: new Date().toISOString()
      }).then(function (created) {
        allTemplates.push(created);
        renderBank();
        showToast("Đã lưu \"" + tieuDe + "\" vào ngân hàng đề mẫu.", "success");
      }).catch(function (err) {
        showToast("Lỗi lưu đề mẫu: " + err.message, "error");
      });
    });

    document.getElementById("assignment-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var id = document.getElementById("assign-id").value;
      var genreVal = document.getElementById("assign-genre").value;
      var dateVal = document.getElementById("assign-deadline").value;
      var payload = {
        tieuDe: document.getElementById("assign-title").value.trim(),
        genreId: Number.isFinite(Number(genreVal)) ? Number(genreVal) : genreVal,
        capDo: document.getElementById("assign-level").value,
        yeuCau: document.getElementById("assign-req").value.trim(),
        tieuChiCham: document.getElementById("assign-criteria").value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean),
        hanNop: dateVal ? new Date(dateVal + "T23:59:00").toISOString() : new Date().toISOString(),
        thangDiem: 10,
        status: document.getElementById("assign-status").value
      };

      if (!payload.tieuDe || !payload.yeuCau) {
        showToast("Vui lòng nhập tên và mô tả yêu cầu đề vẽ.", "warning");
        return;
      }

      if (id) {
        apiPatch("assignments/" + encodeURIComponent(id), payload).then(function (updated) {
          var idx = allAssignments.findIndex(function (x) { return T.sameId(x.id, id); });
          if (idx !== -1) allAssignments[idx] = updated;
          closeModal("assignment-modal");
          renderAssignments();
          showToast("Đã cập nhật đề vẽ!", "success");
        }).catch(function (err) {
          showToast("Lỗi lưu đề: " + err.message, "error");
        });
      } else {
        payload.teacherId = (getCurrentUser() && getCurrentUser().id) || 2;
        apiPost("assignments", payload).then(function (created) {
          allAssignments.push(created);
          closeModal("assignment-modal");
          renderAssignments();
          showToast("Đã tạo đề vẽ mới!", "success");
          if (dateVal) {
            apiPost("calendarEvents", {
              title: "Hạn nộp: " + payload.tieuDe,
              date: dateVal,
              type: "deadline",
              description: "Đề vẽ vừa giao — theo dõi tiến độ nộp bài trên Bảng điều khiển.",
              lop: "MT12A",
              createdAt: new Date().toISOString()
            }).then(function (ev) {
              showToast("Đã đồng bộ hạn nộp vào Lịch lớp học.", "info");
              return ev;
            }).catch(function () { return null; });
          }
        }).catch(function (err) {
          showToast("Lỗi tạo đề: " + err.message, "error");
        });
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initEvents();
    renderBank();
    Promise.all([
      T.loadDataset(),
      apiGet("assignmentTemplates").catch(function () { return []; }),
      apiGet("rubrics").catch(function () { return []; })
    ]).then(function (res) {
      var data = res[0];
      allAssignments = data.assignments;
      allArtworks = data.artworks;
      allGenres = data.genres;
      allTemplates = res[1] || [];
      allRubrics = res[2] || [];
      populateGenreSelects();
      populateRubricTemplates();
      renderBank();
      renderAssignments();

      var q = new URLSearchParams(window.location.search);
      if (q.get("fromLesson")) {
        openAssignModal();
        var lessonTitle = q.get("lessonTitle");
        if (lessonTitle) {
          document.getElementById("assign-title").value = "Thực hành: " + lessonTitle;
          document.getElementById("assign-req").value = "Áp dụng nội dung bài lý thuyết \"" + lessonTitle + "\" vào tác phẩm nộp trên xưởng vẽ.";
          updateRubricPreview();
        }
      }

      if (window.ArtAiAdvisor) {
        window.ArtAiAdvisor.mount({
          containerId: "teacher-ai-advisor",
          mode: "teacher",
          onSaved: function (saved) {
            if (saved && saved.id && saved.tieuDe && saved.yeuCau && !allAssignments.some(function (x) { return T.sameId(x.id, saved.id); })) {
              allAssignments.push(saved);
              renderAssignments();
            }
          }
        });
      }
    });
  });
})();
