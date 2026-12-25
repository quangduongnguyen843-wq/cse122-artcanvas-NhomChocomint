"use strict";

(function () {
  var assignments = [], genres = [];
  var bankGrid = document.getElementById("bank-grid");
  var filterGenre = document.getElementById("filter-genre");
  var filterDifficulty = document.getElementById("filter-difficulty");
  var tplGenreSelect = document.getElementById("tpl-genre");

  var DIFFICULTY_LABELS = { easy: "Dễ", medium: "Trung bình", hard: "Khó" };
  var DIFFICULTY_COLORS = { easy: "badge-moss", medium: "badge-amber", hard: "badge-vermilion" };

  var TEMPLATES = [
    { id: "t1", tieuDe: "Tĩnh vật 3 quả — Bố cục tam giác", genreId: "1", difficulty: "easy", yeuCau: "Sắp xếp 3 quả (táo, cam, chanh) theo bố cục tam giác đều. Đặt quả lớn nhất tại điểm mạnh 1/3.", goiY: "Dùng lưới 1/3, phác nhẹ bằng chì 2B trước khi tô màu." },
    { id: "t2", tieuDe: "Chân dung tự họa — Tỷ lệ khuôn mặt", genreId: "1", difficulty: "medium", yeuCau: "Vẽ chân dung tự họa theo tỷ lệ chuẩn: mắt ở giữa khuôn mặt, mũi ở 1/3 dưới, miệng ở 3/4.", goiY: "Dùng gương nhỏ, bắt đầu bằng hình oval tổng thể." },
    { id: "t3", tieuDe: "Phong cảnh biển — Hòa sắc lam", genreId: "2", difficulty: "medium", yeuCau: "Vẽ phong cảnh biển với bộ màu lam chủ đạo. Áp dụng quy tắc 60-30-10.", goiY: "Màu lam nhạt 60% cho bầu trời và biển, lam đậm 30% cho sóng, trắng 10% cho bọt biển." },
    { id: "t4", tieuDe: "Phố cổ — Phối cảnh 2 điểm tụ", genreId: "3", difficulty: "hard", yeuCau: "Vẽ góc phố với 2 điểm tụ. Thể hiện rõ 3 lớp không gian và phối cảnh khí quyển.", goiY: "Xác định 2 điểm tụ trên đường chân trời trước, dựng khung nhà bằng đường hội tụ." },
    { id: "t5", tieuDe: "Hoa cúc — Nghiên cứu hình họa", genreId: "4", difficulty: "easy", yeuCau: "Vẽ chi tiết một bông hoa cúc, tập trung vào hình dáng cánh hoa và sắc độ.", goiY: "Phác hình tổng thể trước, sau đó đi chi tiết từng cánh hoa." },
    { id: "t6", tieuDe: "Bản sao Van Gogh — Đêm đầy sao", genreId: "2", difficulty: "hard", yeuCau: "Sao chép bức Đêm đầy sao của Van Gogh, tập trung vào kỹ thuật nét cọ xoáy và tương phản màu.", goiY: "Dùng cọ bản phẳng, vẽ nét ngắn và xoáy theo hướng chuyển động của bầu trời." }
  ];

  function sameId(a, b) { return a != null && b != null && String(a) === String(b); }

  function load() {
    Promise.all([
      apiGet("assignments").catch(function () { return []; }),
      apiGet("genres").catch(function () { return []; })
    ]).then(function (res) {
      assignments = res[0] || [];
      genres = res[1] || [];
      populateFilters();
      render();
    });
  }

  function populateFilters() {
    genres.forEach(function (g) {
      var opt = document.createElement("option");
      opt.value = g.id; opt.textContent = g.ten;
      filterGenre.appendChild(opt);
      var opt2 = opt.cloneNode(true);
      tplGenreSelect.appendChild(opt2);
    });
  }

  function getAllItems() {
    var all = assignments.map(function (a) {
      return { id: a.id, tieuDe: a.tieuDe, genreId: a.genreId, yeuCau: a.yeuCau, difficulty: a.difficulty || "medium", goiY: a.goiY || "", source: "assignment" };
    });
    TEMPLATES.forEach(function (t) {
      all.push({ id: t.id, tieuDe: t.tieuDe, genreId: t.genreId, yeuCau: t.yeuCau, difficulty: t.difficulty, goiY: t.goiY || "", source: "template" });
    });
    return all;
  }

  function render() {
    var genre = filterGenre.value;
    var diff = filterDifficulty.value;
    var items = getAllItems().filter(function (item) {
      if (genre && !sameId(item.genreId, genre)) return false;
      if (diff && item.difficulty !== diff) return false;
      return true;
    });

    if (!items.length) {
      bankGrid.innerHTML = '<p class="muted" style="grid-column:1/-1;text-align:center;padding:30px">Không có đề vẽ phù hợp.</p>';
      return;
    }

    bankGrid.innerHTML = items.map(function (item) {
      var genreObj = genres.find(function (g) { return sameId(g.id, item.genreId); });
      var diffLabel = DIFFICULTY_LABELS[item.difficulty] || "—";
      var diffCls = DIFFICULTY_COLORS[item.difficulty] || "badge-stone";
      return '<div class="tv-bank-card">' +
        '<div style="padding:14px 14px 0"><span class="badge ' + diffCls + '">' + diffLabel + '</span> <span class="badge badge-indigo">' + (genreObj ? genreObj.ten : "—") + '</span></div>' +
        '<div style="padding:10px 14px 14px;flex:1;display:flex;flex-direction:column">' +
        '<h4 style="margin:6px 0 4px;font-size:14.5px">' + (item.tieuDe || "—") + '</h4>' +
        '<p style="font-size:12.5px;color:var(--stone);margin:0 0 8px;flex:1;line-height:1.45">' + (item.yeuCau || "").slice(0, 120) + (item.yeuCau && item.yeuCau.length > 120 ? "…" : "") + '</p>' +
        (item.goiY ? '<p style="font-size:11.5px;color:var(--moss);margin:0 0 10px"><strong>Gợi ý:</strong> ' + item.goiY.slice(0, 80) + '</p>' : '') +
        '<div style="display:flex;gap:6px">' +
        (item.source === "template" ? '<button class="btn btn-primary btn-sm" data-use-template="' + item.id + '">Sử dụng đề này</button>' : '<a class="btn btn-outline btn-sm" href="teacher-assignment.html">Xem đề gốc</a>') +
        '</div></div></div>';
    }).join("");

    bankGrid.querySelectorAll("[data-use-template]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var tpl = TEMPLATES.find(function (t) { return t.id === btn.getAttribute("data-use-template"); });
        if (tpl) {
          apiPost("assignments", {
            tieuDe: tpl.tieuDe, yeuCau: tpl.yeuCau, genreId: Number(tpl.genreId),
            lop: "MT12A", hanNop: "2027-01-15T23:59:00.000Z", thangDiem: 10,
            status: "draft", difficulty: tpl.difficulty, goiY: tpl.goiY,
            createdAt: new Date().toISOString()
          }).then(function () {
            showToast("Đã tạo đề vẽ từ mẫu: " + tpl.tieuDe, "success");
            load();
          }).catch(function (e) { showToast(e.message, "error"); });
        }
      });
    });
  }

  filterGenre.addEventListener("change", render);
  filterDifficulty.addEventListener("change", render);

  document.getElementById("btn-add-template").addEventListener("click", function () {
    openModal("template-modal");
  });

  document.getElementById("template-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var title = document.getElementById("tpl-title").value.trim();
    var genreId = document.getElementById("tpl-genre").value;
    var desc = document.getElementById("tpl-desc").value.trim();
    var diff = document.getElementById("tpl-difficulty").value;
    var suggest = document.getElementById("tpl-suggest").value.trim();
    if (!title || !genreId || !desc) return;

    TEMPLATES.push({
      id: "t" + Date.now(), tieuDe: title, genreId: genreId, difficulty: diff,
      yeuCau: desc, goiY: suggest
    });
    closeModal("template-modal");
    document.getElementById("template-form").reset();
    showToast("Đã thêm đề mẫu: " + title, "success");
    render();
  });

  load();
})();
