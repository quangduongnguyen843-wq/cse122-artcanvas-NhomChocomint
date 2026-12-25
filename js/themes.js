/* ============================================================
   ArtCanvas — js/themes.js
   Bộ sưu tập Chủ đề Danh họa Kinh điển:
   Van Gogh (Đêm đầy sao, Hoa hướng dương), Claude Monet
   (Ấn tượng Bình minh, Ao hoa súng), Hokusai, Vermeer, Klimt
   và Bản Tạp chí Giấy dó gốc.
   Lưu lựa chọn vào localStorage ("artcanvas_theme") để đồng bộ
   trên toàn bộ các trang Khách / Học sinh / Quản trị viên.
   ============================================================ */

"use strict";

(function () {
  var STORAGE_KEY = "artcanvas_theme";
  var DEFAULT_THEME_ID = "van-gogh-starry-night";

  var CATALOG = [
    {
      id: "van-gogh-starry-night",
      shortLabel: "Van Gogh · Đêm đầy sao",
      artist: "Vincent van Gogh",
      title: "Đêm đầy sao (The Starry Night)",
      year: "1889",
      movement: "Hậu Ấn tượng",
      mood: "Lam cô-ban xoáy & vàng trăng hổ phách",
      image: "assets/themes/van-gogh-starry-night.jpg",
      colors: ["#132347", "#2B5B9E", "#D99B26", "#225444", "#F7F2E3"],
      studyNote: "Những vòng xoáy lam cô-ban dào dạt đối chọi trực diện với vầng trăng vàng hổ phách, tạo nhịp điệu chuyển động liên tục quanh ngọn cây bách tiền cảnh.",
      compositionNote: "Cây bách tối sẫm dựng dọc theo đường 1/3 trái làm điểm neo vững chắc, dẫn ánh nhìn lướt qua cụm xoáy thiên hà tới vầng trăng khuyết ở góc 1/3 phải.",
      paletteNote: "Tương phản nóng – lạnh mạnh mẽ giữa lam ultramarine sâu thẳm và vàng crôm ấm sáng, kết hợp nét cọ impasto dày tạo cảm giác ánh sao đang rung động."
    },
    {
      id: "van-gogh-sunflowers",
      shortLabel: "Van Gogh · Hoa hướng dương",
      artist: "Vincent van Gogh",
      title: "Hoa hướng dương (Sunflowers)",
      year: "1888",
      movement: "Hậu Ấn tượng",
      mood: "Vàng crôm rực rỡ & nâu đất Arles",
      image: "assets/themes/van-gogh-sunflowers.jpg",
      colors: ["#5E4518", "#C68B0A", "#F4C430", "#3F6A58", "#FCF7E1"],
      studyNote: "Bản hòa tấu đơn sắc vàng rực — chứng minh chỉ với các sắc độ vàng, cam đất và một đường viền xanh lục vẫn tạo được chiều sâu giàu cảm xúc.",
      compositionNote: "Bố cục trung tâm vững chãi trong khung dọc: bình gốm men hai tông nâu-vàng giữ trọng lượng dưới, mười lăm đóa hoa bung tỏa bất đối xứng ở nửa trên.",
      paletteNote: "Phổ vàng crôm trải dài từ chanh non tới hổ phách sậm, cân bằng bằng viền lá xanh ngọc nhạt và chữ ký xanh lam đặc trưng của Van Gogh."
    },
    {
      id: "monet-sunrise",
      shortLabel: "Monet · Ấn tượng Bình minh",
      artist: "Claude Monet",
      title: "Ấn tượng, Mặt trời mọc (Impression, Sunrise)",
      year: "1872",
      movement: "Ấn tượng",
      mood: "Sương lam cảng Le Havre & nắng cam rực",
      image: "assets/themes/monet-sunrise.jpg",
      colors: ["#364E63", "#647E91", "#D45534", "#D8C9BC", "#F2F4F5"],
      studyNote: "Kiệt tác khai sinh trường phái Ấn tượng: đĩa mặt trời đỏ cam có cùng quang độ với sương xanh xung quanh nên như đang nhấp nhô trên mặt biển sớm.",
      compositionNote: "Đường chân trời chia khoảng 1/3 trên, chuỗi bóng thuyền và cột buồm lùi dần vào sương mù tạo chiều sâu không gian bằng phối cảnh khí quyển.",
      paletteNote: "Hòa sắc bổ túc tinh tế: nền xám lam dịu lạnh chiếm hơn 80% diện tích làm bệ phóng cho vệt cam son phản chiếu thẳng xuống mặt nước."
    },
    {
      id: "monet-water-lilies",
      shortLabel: "Monet · Ao hoa súng",
      artist: "Claude Monet",
      title: "Ao hoa súng (Nymphéas)",
      year: "1905",
      movement: "Ấn tượng",
      mood: "Lục ngọc Giverny & hồng phấn sương mai",
      image: "assets/themes/monet-water-lilies.jpg",
      colors: ["#2C4B47", "#4F775A", "#9F4458", "#B9BFC9", "#F1F5F2"],
      studyNote: "Không còn đường chân trời cố định: mặt nước trở thành tấm gương phản chiếu bầu trời tím nhạt cùng những cụm lá súng trôi bồng bềnh.",
      compositionNote: "Bố cục toàn phần (all-over composition) phân lớp ngang nhịp nhàng từ tiền cảnh xuống hậu cảnh bằng độ lớn – nhỏ của từng cụm lá súng.",
      paletteNote: "Hòa sắc tương đồng dịu mát giữa lục rêu, lam xám và oải hương, điểm xuyết những chấm hoa hồng phấn và trắng kem nhẹ bẫng."
    },
    {
      id: "hokusai-great-wave",
      shortLabel: "Hokusai · Sóng lừng Kanagawa",
      artist: "Katsushika Hokusai",
      title: "Sóng lừng ngoài khơi Kanagawa",
      year: "1831",
      movement: "Ukiyo-e (Khắc gỗ Nhật)",
      mood: "Chàm Phổ sắc nét & giấy cổ Edo",
      image: "assets/themes/hokusai-great-wave.jpg",
      colors: ["#153B64", "#2E6091", "#B53D26", "#D9C9AE", "#F6EFE2"],
      studyNote: "Đường cong xoáy hình móc vuốt khổng lồ ôm lấy ngọn Phú Sĩ nhỏ xíu ở xa — bài học mẫu mực về tương phản quy mô và đường dẫn mắt cong.",
      compositionNote: "Ngọn sóng lớn tạo vòng cung bao trùm bên trái, đối trọng với chóp núi Phú Sĩ tĩnh tại ở giao điểm 1/3 dưới phải.",
      paletteNote: "Sắc chàm Phổ (Prussian Blue) đậm đà kết hợp nền giấy ngà vàng ấm và những điểm nhấn đất nung ấm trên ba chiếc thuyền đánh cá."
    },
    {
      id: "vermeer-pearl-earring",
      shortLabel: "Vermeer · Thiếu nữ Ngọc trai",
      artist: "Johannes Vermeer",
      title: "Thiếu nữ đeo khuyên tai ngọc trai",
      year: "1665",
      movement: "Hoàng kim Hà Lan",
      mood: "Ánh sáng Chiaroscuro, Lapis & Vàng son",
      image: "assets/themes/vermeer-pearl-earring.jpg",
      colors: ["#1B1917", "#1C447A", "#B67B1B", "#C8896D", "#F7F3EA"],
      studyNote: "Ánh sáng từ cửa sổ trái rọi lên gương mặt nổi bật tuyệt đối giữa nền tối thẳm, chỉ hai vệt trắng sắc nét đủ gợi chất liệu viên ngọc trai lấp lánh.",
      compositionNote: "Dáng ngoái đầu chéo trục kết hợp đường cong khăn xếp tạo chuyển động vừa thoáng qua vừa đầy giao cảm ánh nhìn với người xem.",
      paletteNote: "Bộ ba kinh điển Lapis Lazuli quý giá ở dải khăn, vàng hoàng thổ ở áo khoác và sắc trắng ngọc trai trên nền nâu đen tương phản sâu."
    },
    {
      id: "klimt-the-kiss",
      shortLabel: "Klimt · Nụ hôn dát vàng",
      artist: "Gustav Klimt",
      title: "Nụ hôn (The Kiss)",
      year: "1907–1908",
      movement: "Ly khai Viên (Art Nouveau)",
      mood: "Vàng lá Byzantine & đồng thau cổ",
      image: "assets/themes/klimt-the-kiss.jpg",
      colors: ["#2C2318", "#C69214", "#E5B93B", "#466838", "#F9F4E8"],
      studyNote: "Sự kết hợp mê hoặc giữa mảng trang trí hình học phẳng (khối chữ nhật – vòng xoáy) và giải phẫu tạo hình mềm mại của đôi nhân vật.",
      compositionNote: "Khối vòm vàng nổi bật giữa thảm hoa dốc đứng, phân chia rõ hai mảng trang trí: hình khối vuông nam tính và vòng tròn mềm mại nữ tính.",
      paletteNote: "Ánh kim vàng lá lấp lánh hòa quyện cùng nền đồng thau cổ và thảm hoa lục – tím – cam rực rỡ sắc xuân."
    },
    {
      id: "atelier-classic",
      shortLabel: "Tạp chí Giấy dó (Gốc)",
      artist: "ArtCanvas Studio",
      title: "Nhật ký Giấy dó & Đỏ son",
      year: "2026",
      movement: "Tối giản Biên tập",
      mood: "Giấy ngà · Đỏ son · Chàm · Xanh rêu",
      image: "assets/visitor/ceramic.png",
      colors: ["#FAF8F5", "#C2410C", "#1E3A5F", "#3F6212", "#1C1917"],
      studyNote: "Giao diện ấn phẩm giấy ngà cổ điển ban đầu của ArtCanvas, ưu tiên độ thoáng cao và cảm giác sổ ký họa mỹ thuật truyền thống.",
      compositionNote: "Khung viền passe-partout mảnh cùng nhịp khoảng trắng rộng giúp tác phẩm vẽ tay nổi bật rõ ràng.",
      paletteNote: "Bốn sắc mực cổ điển: giấy ngà ấm, son đỏ điểm nhấn, xanh chàm chỉ dẫn và lục rêu đánh dấu."
    }
  ];

  function safeGetStored() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (_) {
      return null;
    }
  }

  function safeSaveStored(id) {
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch (_) {
      /* ignore storage restriction */
    }
  }

  function esc(val) {
    return String(val == null ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getTheme(id) {
    for (var i = 0; i < CATALOG.length; i += 1) {
      if (CATALOG[i].id === id) return CATALOG[i];
    }
    return CATALOG[0];
  }

  function getCurrentThemeId() {
    var attr = document.documentElement.getAttribute("data-art-theme");
    if (attr) return getTheme(attr).id;
    return getTheme(safeGetStored() || DEFAULT_THEME_ID).id;
  }

  function getCurrentTheme() {
    return getTheme(getCurrentThemeId());
  }

  function syncThemeWidgets(theme) {
    document.querySelectorAll("[data-theme-pill]").forEach(function (btn) {
      var img = btn.querySelector("[data-theme-pill-img]");
      var label = btn.querySelector("[data-theme-pill-label]");
      if (img) {
        img.src = theme.image;
        img.alt = theme.title;
      }
      if (label) {
        label.textContent = theme.shortLabel;
      }
    });

    var ribbon = document.getElementById("theme-atelier-ribbon");
    if (ribbon) {
      var rImg = ribbon.querySelector("[data-ribbon-img]");
      var rTitle = ribbon.querySelector("[data-ribbon-title]");
      var rMeta = ribbon.querySelector("[data-ribbon-meta]");
      var rDots = ribbon.querySelector("[data-ribbon-dots]");
      if (rImg) {
        rImg.src = theme.image;
        rImg.alt = theme.title;
      }
      if (rTitle) rTitle.textContent = theme.title;
      if (rMeta) rMeta.textContent = theme.artist + " (" + theme.year + ") · " + theme.movement;
      if (rDots) {
        rDots.innerHTML = theme.colors.map(function (c) {
          return '<span class="theme-dot" style="background:' + esc(c) + '" title="' + esc(c) + '"></span>';
        }).join("");
      }
    }

    document.querySelectorAll("[data-theme-choice]").forEach(function (card) {
      var isCurrent = card.getAttribute("data-theme-choice") === theme.id;
      card.classList.toggle("is-active", isCurrent);
      card.setAttribute("aria-pressed", isCurrent ? "true" : "false");
      var badge = card.querySelector("[data-theme-active-badge]");
      if (badge) badge.hidden = !isCurrent;
    });
  }

  function applyTheme(id, persist) {
    var theme = getTheme(id || DEFAULT_THEME_ID);
    document.documentElement.setAttribute("data-art-theme", theme.id);
    if (persist) safeSaveStored(theme.id);
    syncThemeWidgets(theme);
    try {
      document.dispatchEvent(new CustomEvent("artcanvas:themechange", { detail: theme }));
    } catch (_) {
      /* fallback */
    }
    return theme;
  }

  function ensureThemeModal() {
    var existing = document.getElementById("art-theme-modal");
    if (existing) return existing;

    var overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.id = "art-theme-modal";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "art-theme-modal-title");

    var cardsHtml = CATALOG.map(function (t) {
      var dots = t.colors.map(function (c) {
        return '<span class="theme-dot" style="background:' + esc(c) + '" title="' + esc(c) + '"></span>';
      }).join("");
      return (
        '<button type="button" class="theme-choice-card" data-theme-choice="' + esc(t.id) + '" aria-pressed="false">' +
          '<div class="theme-choice-thumb">' +
            '<img src="' + esc(t.image) + '" alt="' + esc(t.title) + '" loading="lazy">' +
            '<span class="badge badge-moss theme-choice-active" data-theme-active-badge hidden>Đang áp dụng</span>' +
          '</div>' +
          '<div class="theme-choice-body">' +
            '<p class="theme-choice-kicker">' + esc(t.artist) + " · " + esc(t.year) + "</p>" +
            '<h3 class="theme-choice-title">' + esc(t.title) + "</h3>" +
            '<p class="theme-choice-mood">' + esc(t.mood) + "</p>" +
            '<div class="theme-dot-row">' + dots + "</div>" +
          "</div>" +
        "</button>"
      );
    }).join("");

    overlay.innerHTML =
      '<div class="modal theme-modal">' +
        '<div class="modal-head">' +
          '<div>' +
            '<p class="kicker" style="margin-bottom:4px">Không gian Danh họa</p>' +
            '<h2 id="art-theme-modal-title" style="margin:0;font-size:24px">Chọn chủ đề tranh nổi tiếng</h2>' +
          "</div>" +
          '<button class="modal-close" type="button" data-modal-close aria-label="Đóng bảng chọn chủ đề">×</button>' +
        "</div>" +
        '<div class="modal-body">' +
          '<p class="muted" style="margin-top:0">Chọn một kiệt tác hội họa để đổi toàn bộ sắc nền, bảng màu điều hướng và không khí triển lãm trên mọi trang ArtCanvas.</p>' +
          '<div class="theme-modal-grid">' + cardsHtml + "</div>" +
        "</div>" +
      "</div>";

    overlay.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-theme-choice]");
      if (!btn) return;
      var chosen = applyTheme(btn.getAttribute("data-theme-choice"), true);
      if (typeof window.showToast === "function") {
        window.showToast('Đã đổi chủ đề: ' + chosen.shortLabel, "success");
      }
      overlay.classList.remove("is-open");
    });

    document.body.appendChild(overlay);
    syncThemeWidgets(getCurrentTheme());
    return overlay;
  }

  function openThemePicker() {
    var modal = ensureThemeModal();
    syncThemeWidgets(getCurrentTheme());
    modal.classList.add("is-open");
  }

  function pillButtonHtml(compact) {
    var t = getCurrentTheme();
    return (
      '<button type="button" class="theme-pill-btn' + (compact ? " is-compact" : "") + '" data-theme-pill title="Đổi chủ đề tranh nổi tiếng">' +
        '<img class="theme-pill-img" data-theme-pill-img src="' + esc(t.image) + '" alt="' + esc(t.title) + '">' +
        '<span class="theme-pill-text">' +
          '<span class="theme-pill-kicker">Chủ đề tranh</span>' +
          '<span class="theme-pill-label" data-theme-pill-label>' + esc(t.shortLabel) + "</span>" +
        "</span>" +
        '<span class="theme-pill-chevron" aria-hidden="true">▾</span>' +
      "</button>"
    );
  }

  function renderAtelierRibbon() {
    var role = document.body && document.body.dataset.role;
    if (!role || role === "visitor") return;
    var pageHead = document.querySelector("#app-main .page-head");
    if (!pageHead || document.getElementById("theme-atelier-ribbon")) return;

    if (!pageHead.querySelector(".page-head-copy")) {
      var copy = document.createElement("div");
      copy.className = "page-head-copy";
      while (pageHead.firstChild) {
        copy.appendChild(pageHead.firstChild);
      }
      pageHead.appendChild(copy);
    }
    pageHead.classList.add("has-theme-ribbon");

    var t = getCurrentTheme();
    var dots = t.colors.map(function (c) {
      return '<span class="theme-dot" style="background:' + esc(c) + '" title="' + esc(c) + '"></span>';
    }).join("");

    var ribbon = document.createElement("aside");
    ribbon.id = "theme-atelier-ribbon";
    ribbon.className = "theme-atelier-ribbon";
    ribbon.setAttribute("aria-label", "Chủ đề danh họa đang áp dụng");
    ribbon.innerHTML =
      '<img class="theme-ribbon-thumb" data-ribbon-img src="' + esc(t.image) + '" alt="' + esc(t.title) + '">' +
      '<div class="theme-ribbon-info">' +
        '<p class="theme-ribbon-meta" data-ribbon-meta>' + esc(t.artist) + " (" + esc(t.year) + ") · " + esc(t.movement) + "</p>" +
        '<p class="theme-ribbon-title" data-ribbon-title>' + esc(t.title) + "</p>" +
        '<div class="theme-dot-row theme-ribbon-dots" data-ribbon-dots>' + dots + "</div>" +
      "</div>" +
      '<button type="button" class="btn btn-outline btn-sm" data-open-theme-picker>Đổi kiệt tác</button>';

    pageHead.appendChild(ribbon);
  }

  function bindGlobalTriggers() {
    document.addEventListener("click", function (event) {
      if (event.target.closest("[data-theme-pill]") || event.target.closest("[data-open-theme-picker]")) {
        openThemePicker();
      }
    });
    window.addEventListener("storage", function (event) {
      if (event.key === STORAGE_KEY && event.newValue) {
        applyTheme(event.newValue, false);
      }
    });
  }

  // Apply synchronously right away to avoid flash
  applyTheme(safeGetStored() || DEFAULT_THEME_ID, false);

  document.addEventListener("DOMContentLoaded", function () {
    ensureThemeModal();
    renderAtelierRibbon();
    syncThemeWidgets(getCurrentTheme());
    bindGlobalTriggers();
  });

  window.ArtThemes = {
    CATALOG: CATALOG,
    DEFAULT_THEME_ID: DEFAULT_THEME_ID,
    getTheme: getTheme,
    getCurrentThemeId: getCurrentThemeId,
    getCurrentTheme: getCurrentTheme,
    applyTheme: applyTheme,
    openThemePicker: openThemePicker,
    pillButtonHtml: pillButtonHtml,
    syncThemeWidgets: syncThemeWidgets
  };
})();
