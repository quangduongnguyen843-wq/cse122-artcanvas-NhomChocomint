/* ============================================================
   ArtCanvas — js/themes.js
   Bộ sưu tập Chủ đề Danh họa Kinh điển:
   Tô Ngọc Vân, Đỗ Đức Thuận, Tranh dân gian Đông Hồ, Van Gogh,
   Claude Monet, Hokusai, Vermeer, Klimt và Bản Tạp chí Giấy dó gốc.
   Lưu lựa chọn vào localStorage ("artcanvas_theme") để đồng bộ
   trên toàn bộ các trang Khách / Học sinh / Quản trị viên.
   ============================================================ */

"use strict";

(function () {
  var STORAGE_KEY = "artcanvas_theme";
  var DEFAULT_THEME_ID = "van-gogh-starry-night";

  (function promoteToMusicShell() {
    try {
      if (window.top !== window.self) return;
      if (document.body && document.body.getAttribute("data-shell") === "1") return;
      var proto = window.location.protocol;
      if (proto !== "http:" && proto !== "https:") return;
      var params = new URLSearchParams(window.location.search || "");
      if (params.get("noshell") === "1") return;
      var role = document.body ? document.body.getAttribute("data-role") : "";
      if (role !== "visitor" && role !== "student" && role !== "teacher") return;
      var parts = (window.location.pathname || "").split("/");
      var file = parts[parts.length - 1] || "";
      if (!file || /^index\.html$/i.test(file)) return;
      var target = file + (window.location.search || "") + (window.location.hash || "");
      window.location.replace("index.html?page=" + encodeURIComponent(target));
    } catch (_) {}
  })();

  var CATALOG = [
    {
      id: "van-gogh-starry-night",
      origin: "intl",
      originLabel: "Thế giới",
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
      id: "vn-to-ngoc-van-hoa-hue",
      origin: "vn",
      originLabel: "Việt Nam",
      shortLabel: "Thiếu nữ bên hoa huệ",
      artist: "Tô Ngọc Vân",
      title: "Thiếu nữ bên hoa huệ",
      year: "1943",
      movement: "Mỹ thuật Đông Dương · Bảo vật Quốc gia",
      mood: "Áo dài trắng ngà, lục ngọc & gốm lam cổ",
      image: "assets/themes/vn-to-ngoc-van-hoa-hue.jpg",
      focalPoint: "50% 20%",
      colors: ["#203133", "#224B7A", "#3B664C", "#C89B6E", "#FAF7EE"],
      studyNote: "Kiệt tác sơn dầu kinh điển của hội họa Việt Nam hiện đại: vẻ đẹp dịu dàng của tà áo dài trắng ôm đường cong thanh thoát bên bình hoa huệ tây.",
      compositionNote: "Đường cong khép kín từ mái tóc, bàn tay nghiêng đầu xuống nếp áo dài và bình gốm lam tạo nhịp điệu êm ái, dẫn ánh nhìn dừng lại nơi chùm hoa huệ trắng.",
      paletteNote: "Chuyển độ trắng ngà – xám xanh tinh tế trên áo dài lụa kết hợp sắc lam men gốm Bát Tràng và mảng xanh lục dịu của lá huệ."
    },
    {
      id: "vn-to-ngoc-van-hai-thieu-nu",
      origin: "vn",
      originLabel: "Việt Nam",
      shortLabel: "Hai thiếu nữ và em bé",
      artist: "Tô Ngọc Vân",
      title: "Hai thiếu nữ và em bé",
      year: "1944",
      movement: "Mỹ thuật Đông Dương · Bảo vật Quốc gia",
      mood: "Vàng hổ phách lụa, đỏ son & rèm trúc phù dung",
      image: "assets/themes/vn-to-ngoc-van-hai-thieu-nu.jpg",
      focalPoint: "50% 18%",
      colors: ["#3E2A17", "#C68B2C", "#B2432D", "#2E5B44", "#F6EAD1"],
      studyNote: "Cảnh sinh hoạt hiền hòa dưới hiên nhà Việt: sự đối thoại giữa ánh nắng xuyên qua nhành phù dung và nhịp điệu ba nhân vật trên phản gỗ.",
      compositionNote: "Tam giác bố cục ba người (chị áo vàng – cô gái áo trắng – em bé áo đỏ góc dưới phải) tạo thế cân bằng động tự nhiên, mở chiều sâu ra giàn phù dung ngoài hiên.",
      paletteNote: "Hòa sắc ấm nồng giữa vàng nghệ áo dài, gỗ mật ong và chấm son đỏ áo em bé, được làm dịu bởi màu lá lục thẫm và hoa phù dung hồng phấn."
    },
    {
      id: "vn-do-duc-thuan-song-hong",
      origin: "vn",
      originLabel: "Việt Nam",
      shortLabel: "Thuyền bến Sông Hồng",
      artist: "Đỗ Đức Thuận",
      title: "Thuyền trên bến Sông Hồng",
      year: "Khoảng 1935",
      movement: "Mỹ thuật Đông Dương · Đời sống Bắc Bộ",
      mood: "Phù sa nâu ấm, lụa cổ & cột buồm đứng",
      image: "assets/themes/vn-do-duc-thuan-song-hong.jpg",
      focalPoint: "50% 34%",
      colors: ["#2C2016", "#A34D22", "#C79E59", "#4B632E", "#F5EBD6"],
      studyNote: "Bức họa ghi lại nhịp sống tấp nập nơi bến sông Hồng xưa với rừng cột buồm vươn thẳng và đoàn người gánh hàng men theo triền đê.",
      compositionNote: "Hệ thống cột buồm thẳng đứng ở hai phần ba trên kết hợp đường chéo cầu gỗ và dải người gánh nước tiền cảnh tạo trục dọc – ngang cực kỳ chặt chẽ.",
      paletteNote: "Gam nâu đất phù sa, vàng rơm và mực đen sắc sảo tái hiện chất liệu bột màu trên nền giấy xưa đầy hoài niệm."
    },
    {
      id: "vn-dong-ho-dam-cuoi-chuot",
      origin: "vn",
      originLabel: "Việt Nam",
      shortLabel: "Đông Hồ · Đám cưới chuột",
      artist: "Tranh dân gian Đông Hồ",
      title: "Đám cưới chuột (Nghênh hôn)",
      year: "Truyền thống Bắc Ninh",
      movement: "Khắc gỗ dân gian · Giấy điệp",
      mood: "Giấy điệp lấp lánh, son đỏ, chàm & vàng hoa hòe",
      image: "assets/themes/vn-dong-ho-dam-cuoi-chuot.jpg",
      focalPoint: "50% 48%",
      colors: ["#211C18", "#AA3024", "#D9A128", "#2B5942", "#F7F0DE"],
      studyNote: "Bức tranh châm biếm hóm hỉnh nổi tiếng bậc nhất dòng tranh Đông Hồ — kể chuyện bằng hai tầng hàng lối đối xứng theo lối ước lệ dân gian.",
      compositionNote: "Hai dải băng ngang trên – dưới ngăn cách bằng đường nét lượn sóng: hàng trên là đoàn chuột dâng chim cá cho mèo béo, hàng dưới rộn ràng kiệu hoa rước dâu.",
      paletteNote: "Bốn sắc màu thiên nhiên thuần Việt: trắng điệp vỏ sò, vàng hoa hòe, đỏ son sỏi và đen than lá tre với đường viền khắc gỗ dứt khoát."
    },
    {
      id: "van-gogh-sunflowers",
      origin: "intl",
      originLabel: "Thế giới",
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
      origin: "intl",
      originLabel: "Thế giới",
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
      origin: "intl",
      originLabel: "Thế giới",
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
      origin: "intl",
      originLabel: "Thế giới",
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
      origin: "intl",
      originLabel: "Thế giới",
      focalPoint: "50% 22%",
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
      origin: "intl",
      originLabel: "Thế giới",
      focalPoint: "50% 20%",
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
      origin: "studio",
      originLabel: "Bản gốc",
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

  function renderRibbonDotsHtml(colors) {
    return colors.map(function (c) {
      return '<button type="button" class="theme-dot" data-copy-hex="' + esc(c) + '" style="background:' + esc(c) + '" title="Sao chép mã màu ' + esc(c) + '" aria-label="Sao chép mã màu ' + esc(c) + '"></button>';
    }).join("");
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
        rDots.innerHTML = renderRibbonDotsHtml(theme.colors);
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
    if (persist) {
      safeSaveStored(theme.id);
      try {
        if (window.parent && window.parent !== window && window.parent.ArtThemes) {
          window.parent.ArtThemes.applyTheme(theme.id, false);
        }
      } catch (_) {}
    }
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

    var vnCount = CATALOG.filter(function (t) { return t.origin === "vn"; }).length;
    var intlCount = CATALOG.filter(function (t) { return t.origin === "intl"; }).length;

    var cardsHtml = CATALOG.map(function (t) {
      var dots = t.colors.map(function (c) {
        return '<span class="theme-dot" style="background:' + esc(c) + '" title="' + esc(c) + '"></span>';
      }).join("");
      var originCls = t.origin === "vn" ? "badge-vermilion" : (t.origin === "studio" ? "badge-indigo" : "badge-stone");
      var focal = t.focalPoint ? ' style="object-position:' + esc(t.focalPoint) + '"' : "";
      return (
        '<button type="button" class="theme-choice-card" data-theme-choice="' + esc(t.id) + '" data-theme-origin="' + esc(t.origin || "intl") + '" aria-pressed="false">' +
          '<div class="theme-choice-thumb">' +
            '<img src="' + esc(t.image) + '" alt="' + esc(t.title) + '"' + focal + ' loading="lazy">' +
            '<span class="badge ' + originCls + ' theme-choice-origin">' + esc(t.originLabel || "Thế giới") + '</span>' +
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
            '<h2 id="art-theme-modal-title" style="margin:0;font-size:24px">Chọn chủ đề tranh Việt Nam &amp; Thế giới</h2>' +
          "</div>" +
          '<button class="modal-close" type="button" data-modal-close aria-label="Đóng bảng chọn chủ đề">×</button>' +
        "</div>" +
        '<div class="modal-body">' +
          '<p class="muted" style="margin-top:0">Chọn một kiệt tác Việt Nam hoặc danh họa thế giới để đổi toàn bộ sắc nền, bảng màu điều hướng và không khí triển lãm trên mọi trang ArtCanvas.</p>' +
          '<div class="theme-filter-bar" role="group" aria-label="Lọc chủ đề tranh theo khu vực">' +
            '<button type="button" class="theme-filter-pill is-active" data-modal-origin="all">Tất cả <span class="theme-filter-count">' + CATALOG.length + "</span></button>" +
            '<button type="button" class="theme-filter-pill" data-modal-origin="vn">Việt Nam <span class="theme-filter-count">' + vnCount + "</span></button>" +
            '<button type="button" class="theme-filter-pill" data-modal-origin="intl">Thế giới <span class="theme-filter-count">' + intlCount + "</span></button>" +
          "</div>" +
          '<div class="theme-modal-grid">' + cardsHtml + "</div>" +
        "</div>" +
      "</div>";

    overlay.addEventListener("click", function (event) {
      var filterBtn = event.target.closest("[data-modal-origin]");
      if (filterBtn) {
        var filterOrigin = filterBtn.getAttribute("data-modal-origin");
        overlay.querySelectorAll("[data-modal-origin]").forEach(function (b) {
          b.classList.toggle("is-active", b === filterBtn);
        });
        overlay.querySelectorAll("[data-theme-origin]").forEach(function (card) {
          card.hidden = filterOrigin !== "all" && card.getAttribute("data-theme-origin") !== filterOrigin;
        });
        return;
      }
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
    var dots = renderRibbonDotsHtml(t.colors);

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

  function mountAmbientFx() {
    if (document.getElementById("theme-ambient-fx")) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    var layer = document.createElement("div");
    layer.id = "theme-ambient-fx";
    layer.setAttribute("aria-hidden", "true");
    var html = "";
    for (var i = 0; i < 14; i += 1) {
      var left = ((i * 7.3 + 4) % 94).toFixed(1);
      var size = (4 + (i % 4) * 2.5).toFixed(1);
      var dur = (13 + (i % 5) * 3.5).toFixed(1);
      var delay = (-1 * (i * 1.9)).toFixed(1);
      var drift = ((i % 2 === 0 ? 1 : -1) * (14 + (i % 3) * 10)).toFixed(0);
      html += '<span class="theme-mote" style="left:' + left + '%;width:' + size + 'px;height:' + size + 'px;animation-duration:' + dur + 's;animation-delay:' + delay + 's;--mote-drift:' + drift + 'px"></span>';
    }
    layer.innerHTML = html;
    document.body.prepend(layer);
  }

  function bindMotionInteractions() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    var rafPending = false;
    var lastX = 0.5;
    var lastY = 0.35;
    var rootStyle = document.documentElement.style;

    window.addEventListener("pointermove", function (e) {
      lastX = Math.max(0, Math.min(1, e.clientX / (window.innerWidth || 1)));
      lastY = Math.max(0, Math.min(1, e.clientY / (window.innerHeight || 1)));

      var card = e.target && e.target.closest
        ? e.target.closest(".card, .sv-kpi, .sv-lesson-card, .sv-assignment-card, .theme-choice-card, .theme-atelier-ribbon, .sv-palette-card, .tv-bank-card, .tv-ref-card, .tv-portfolio-card")
        : null;
      if (card) {
        var r = card.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          card.style.setProperty("--card-mx", (((e.clientX - r.left) / r.width) * 100).toFixed(1) + "%");
          card.style.setProperty("--card-my", (((e.clientY - r.top) / r.height) * 100).toFixed(1) + "%");
        }
      }

      var cover = e.target && e.target.closest ? e.target.closest(".cover-art") : null;
      if (cover) {
        var cr = cover.getBoundingClientRect();
        if (cr.width > 0 && cr.height > 0) {
          var nx = ((e.clientX - cr.left) / cr.width) - 0.5;
          var ny = ((e.clientY - cr.top) / cr.height) - 0.5;
          cover.style.setProperty("--tilt-y", (nx * 5.5).toFixed(2) + "deg");
          cover.style.setProperty("--tilt-x", (-ny * 5.5).toFixed(2) + "deg");
          cover.style.setProperty("--sheen-x", (((e.clientX - cr.left) / cr.width) * 100).toFixed(1) + "%");
        }
      }

      if (!rafPending) {
        rafPending = true;
        window.requestAnimationFrame(function () {
          rafPending = false;
          rootStyle.setProperty("--cursor-x", (lastX * 100).toFixed(1) + "%");
          rootStyle.setProperty("--cursor-y", (lastY * 100).toFixed(1) + "%");
          rootStyle.setProperty("--bg-px", ((lastX - 0.5) * -18).toFixed(1) + "px");
          rootStyle.setProperty("--bg-py", ((lastY - 0.5) * -14).toFixed(1) + "px");
        });
      }
    }, { passive: true });

    document.addEventListener("pointerout", function (e) {
      var cover = e.target && e.target.closest ? e.target.closest(".cover-art") : null;
      if (cover && (!e.relatedTarget || !cover.contains(e.relatedTarget))) {
        cover.style.setProperty("--tilt-x", "0deg");
        cover.style.setProperty("--tilt-y", "0deg");
      }
    });
  }

  function copyHexFallback(hex, notify) {
    try {
      var ta = document.createElement("textarea");
      ta.value = hex;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    } catch (_) {
      /* ignore */
    }
    notify();
  }

  function getSharedMusicController() {
    try {
      if (window.parent && window.parent !== window && window.parent.ArtMusic) {
        return window.parent.ArtMusic;
      }
    } catch (_) {}
    return window.ArtMusic || null;
  }

  function triggerGalleryEntryMusic() {
    var m = getSharedMusicController();
    if (m && typeof m.autoStartForGallery === "function") {
      m.autoStartForGallery({ fromEntryClick: true });
      return;
    }
    try {
      if (window.top) window.top.__ARTCANVAS_PENDING_GALLERY_MUSIC = true;
    } catch (_) {}
    window.__ARTCANVAS_PENDING_GALLERY_MUSIC = true;
  }

  function bindGlobalTriggers() {
    document.addEventListener("click", function (event) {
      var galleryLink = event.target.closest('a[href*="visitor-gallery-3d.html"]');
      if (galleryLink) {
        triggerGalleryEntryMusic();
      }
      var hexBtn = event.target.closest("[data-copy-hex]");
      if (hexBtn) {
        event.stopPropagation();
        var hex = hexBtn.getAttribute("data-copy-hex");
        if (hex) {
          var notify = function () {
            if (typeof window.showToast === "function") {
              window.showToast("Đã sao chép mã màu " + hex, "success");
            }
          };
          if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(hex).then(notify).catch(function () {
              copyHexFallback(hex, notify);
            });
          } else {
            copyHexFallback(hex, notify);
          }
        }
        return;
      }
      if (event.target.closest("[data-theme-pill]") || event.target.closest("[data-open-theme-picker]")) {
        openThemePicker();
      }
    });

    // Nếu trình duyệt chặn autoplay trước khi chạm, thao tác đầu tiên trong iframe sẽ mở khóa nhạc nền ngay
    var forwardGesture = function () {
      var m = getSharedMusicController();
      if (m && typeof m.notifyUserGesture === "function") {
        m.notifyUserGesture();
      }
    };
    document.addEventListener("pointerdown", forwardGesture, { passive: true });
    document.addEventListener("keydown", forwardGesture, { passive: true });

    window.addEventListener("storage", function (event) {
      if (event.key === STORAGE_KEY && event.newValue) {
        applyTheme(event.newValue, false);
      }
    });
  }

  // Apply synchronously right away to avoid flash
  applyTheme(safeGetStored() || DEFAULT_THEME_ID, false);

  function ensureMusicPlayerLoaded() {
    var isShellHost = Boolean(document.body && document.body.getAttribute("data-shell") === "1");
    if (!isShellHost && window.top !== window.self) {
      try {
        if (window.parent && window.parent.ArtMusic) {
          window.ArtMusic = window.parent.ArtMusic;
        }
      } catch (_) {}
      return;
    }
    if (!isShellHost) {
      var role = document.body ? (document.body.getAttribute("data-role") || "") : "";
      if (role !== "visitor" && role !== "student" && role !== "teacher") return;
    }
    if (window.ArtMusic) return;
    if (document.querySelector('script[src$="js/music.js"], script[src*="js/music.js?"]')) return;
    var s = document.createElement("script");
    s.src = "js/music.js?v=4";
    s.defer = true;
    document.head.appendChild(s);
  }

  document.addEventListener("DOMContentLoaded", function () {
    var isShellHost = Boolean(document.body && document.body.getAttribute("data-shell") === "1");
    if (!isShellHost) {
      mountAmbientFx();
      ensureThemeModal();
      renderAtelierRibbon();
      syncThemeWidgets(getCurrentTheme());
      bindGlobalTriggers();
      bindMotionInteractions();
    } else {
      bindGlobalTriggers();
    }
    ensureMusicPlayerLoaded();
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
