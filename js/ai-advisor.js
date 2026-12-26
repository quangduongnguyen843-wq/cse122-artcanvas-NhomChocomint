/* ============================================================
   ArtCanvas — js/ai-advisor.js
   AI-3: Cố vấn Gợi ý Đề tài (Assignment Advisor) cho Giáo viên & Học sinh.
   Chu trình 7 bước đầy đủ:
   Input -> Validation -> Processing -> Result -> Explanation -> Accept/Edit/Reject -> Save
   Kết hợp Rule Engine trên dữ liệu db.json + tùy chọn API LLM (Gemini).
   ============================================================ */

"use strict";

(function () {
  var STEPS = [
    { key: "input", num: 1, label: "Input", sub: "Nhập mục tiêu" },
    { key: "validation", num: 2, label: "Validation", sub: "Kiểm tra" },
    { key: "processing", num: 3, label: "Processing", sub: "Phân tích" },
    { key: "result", num: 4, label: "Result", sub: "3 gợi ý" },
    { key: "explanation", num: 5, label: "Explanation", sub: "Lý giải" },
    { key: "decision", num: 6, label: "Accept/Edit/Reject", sub: "Quyết định" },
    { key: "save", num: 7, label: "Save", sub: "Lưu db.json" }
  ];

  var LEVEL_LABELS = {
    beginner: "Cơ bản",
    intermediate: "Trung bình",
    advanced: "Nâng cao"
  };

  var THEME_LABELS = {
    all: "Tổng hợp đa chủ đề",
    vietnam: "Việt Nam & Dân gian",
    "still-life": "Tĩnh vật & Hình khối",
    landscape: "Phong cảnh & Phối cảnh",
    portrait: "Con người & Ánh sáng"
  };

  var TOPIC_CATALOG = [
    {
      id: "adv-bc-1",
      genreKey: "Bố cục",
      level: "beginner",
      theme: "still-life",
      tieuDe: "Tĩnh vật ấm chén gốm Bát Tràng trên lưới 1/3",
      yeuCau: "Bật lưới 1/3 trên Canvas, đặt ấm trà tại giao điểm phải-dưới và chén nhỏ làm điểm đối trọng bên trái, giữ 30% khoảng thở.",
      tieuChi: ["Đặt chủ thể đúng giao điểm 1/3 (40%)", "Cân đối trọng lượng trái – phải (30%)", "Giữ khoảng thở thoáng quanh vật (30%)"],
      paletteHint: "Gốm Chu Đậu — Xanh lam trắng",
      brushHint: "Chì 2B ký họa",
      keywords: "bố cục tĩnh vật gốm 1/3 điểm nhấn cân đối cơ bản"
    },
    {
      id: "adv-bc-2",
      genreKey: "Bố cục",
      level: "intermediate",
      theme: "vietnam",
      tieuDe: "Kể chuyện hai tầng theo nhịp Đông Hồ",
      yeuCau: "Chia khung tranh thành hai dải kể chuyện trên – dưới ngăn bởi đường sóng mềm, tạo nhịp chuyển động đồng nhất từ trái sang phải.",
      tieuChi: ["Đường dẫn mắt nhịp nhàng (40%)", "Phân lớp nhân vật rõ rệt (30%)", "Điểm nhấn sắc đỏ son tập trung (30%)"],
      paletteHint: "Dân gian Đông Hồ — Giấy điệp",
      brushHint: "Bút mực kim nét mảnh",
      keywords: "đông hồ kể chuyện nhịp điệu bố cục truyền thống việt nam"
    },
    {
      id: "adv-bc-3",
      genreKey: "Bố cục",
      level: "intermediate",
      theme: "landscape",
      tieuDe: "Con đường làng & cây bách dẫn mắt bất đối xứng",
      yeuCau: "Đặt tán cây lớn theo vạch 1/3 trái ở tiền cảnh, dùng lối mòn uốn nhẹ dẫn ánh nhìn tới mái nhà xa ở 1/3 phải.",
      tieuChi: ["Cây tiền cảnh neo trục 1/3 (35%)", "Đường dẫn không đâm ra góc mép (35%)", "Cân bằng bất đối xứng tự nhiên (30%)"],
      paletteHint: "Van Gogh — Đêm đầy sao",
      brushHint: "Cọ sơn dầu bản phẳng",
      keywords: "bố cục đường dẫn mắt bất đối xứng phong cảnh cây bách"
    },
    {
      id: "adv-bc-4",
      genreKey: "Bố cục",
      level: "advanced",
      theme: "vietnam",
      tieuDe: "Bến thuyền Sông Hồng: Nhịp cột buồm & đoàn gánh hàng",
      yeuCau: "Kết hợp dãy cột buồm thẳng đứng ở hai phần ba trên với nhịp người gánh hàng chéo góc ở tiền cảnh như tranh Đỗ Đức Thuận.",
      tieuChi: ["Đối trọng trục dọc và dải ngang (40%)", "Nhịp điệu lặp có biến tấu (30%)", "Phân tách 3 lớp không gian rõ (30%)"],
      paletteHint: "Đỗ Đức Thuận — Phù sa Sông Hồng",
      brushHint: "Bút lông thư pháp",
      keywords: "sông hồng đỗ đức thuận nhịp điệu bố cục nâng cao thuyền"
    },
    {
      id: "adv-ms-1",
      genreKey: "Màu sắc",
      level: "beginner",
      theme: "still-life",
      tieuDe: "Bình hoa hướng dương hòa sắc đơn sắc vàng ấm",
      yeuCau: "Dùng các sắc độ từ vàng chanh đến nâu đất để tạo chiều sâu cho bình hoa, điểm xuyết 10% lá xanh ngọc làm dịu mắt.",
      tieuChi: ["Phân tầng sáng – tối cùng gam vàng (40%)", "Giữ tỷ lệ màu nhấn <= 10% (30%)", "Chuyển sắc mượt không chói gắt (30%)"],
      paletteHint: "Van Gogh — Hoa hướng dương",
      brushHint: "Cọ sơn dầu bản phẳng",
      keywords: "màu sắc đơn sắc hoa hướng dương vàng ấm cơ bản"
    },
    {
      id: "adv-ms-2",
      genreKey: "Màu sắc",
      level: "intermediate",
      theme: "portrait",
      tieuDe: "Áo dài trắng bên bình gốm lam & hoa huệ",
      yeuCau: "Tái hiện ánh sáng dịu trên tà áo trắng ngà bằng xám xanh chuyển nhẹ, đối lập bình gốm lam cô-ban và lá huệ lục ngọc.",
      tieuChi: ["Chuyển độ trắng – xám thanh thoát (40%)", "Điểm xuyết sắc lam gốm đúng chỗ (30%)", "Giữ độ trong và dịu của nền (30%)"],
      paletteHint: "Tô Ngọc Vân — Hoa huệ & Gốm lam",
      brushHint: "Màu nước loang mềm",
      keywords: "tô ngọc vân áo dài hoa huệ màu sắc chuyển độ mềm"
    },
    {
      id: "adv-ms-3",
      genreKey: "Màu sắc",
      level: "intermediate",
      theme: "landscape",
      tieuDe: "Mặt hồ bình minh theo quy tắc 60–30–10",
      yeuCau: "Dùng 60% nền lam xám sương sớm, 30% chuyển sắc tím nhạt – lục rêu và chỉ 10% vệt cam son mặt trời phản chiếu xuống nước.",
      tieuChi: ["Tuân thủ tỷ lệ 60–30–10 rõ ràng (40%)", "Chuyển sương lam êm mượt (30%)", "Vệt cam son tạo điểm nhấn sáng (30%)"],
      paletteHint: "Monet — Ấn tượng Bình minh",
      brushHint: "Màu nước loang mềm",
      keywords: "60-30-10 monet bình minh hòa sắc bổ túc màu sắc"
    },
    {
      id: "adv-ms-4",
      genreKey: "Màu sắc",
      level: "advanced",
      theme: "vietnam",
      tieuDe: "Sân vườn nắng trưa & áo dài vàng hổ phách",
      yeuCau: "Phối hợp gam ấm vàng nghệ – nâu gỗ – đỏ son với mảng lá phù dung lục thẫm tạo không khí trưa hè êm ả.",
      tieuChi: ["Cân bằng nóng – lạnh có chủ đích (40%)", "Sắc độ da và vải lụa tự nhiên (30%)", "Ánh sáng xuyên tán cây hài hòa (30%)"],
      paletteHint: "Tô Ngọc Vân — Hai thiếu nữ",
      brushHint: "Cọ sơn dầu bản phẳng",
      keywords: "tô ngọc vân hai thiếu nữ nóng lạnh nâng cao màu sắc"
    },
    {
      id: "adv-pc-1",
      genreKey: "Phối cảnh",
      level: "beginner",
      theme: "landscape",
      tieuDe: "Hàng cây & dãy gạch lát 1 điểm tụ chính tâm",
      yeuCau: "Bật lưới phối cảnh trong Canvas, đặt đường chân trời ở 45% chiều cao và kéo các đường mép đường hội tụ chuẩn về 1 điểm tụ.",
      tieuChi: ["Điểm tụ nằm đúng đường chân trời (40%)", "Các tia hội tụ thẳng, không gãy (30%)", "Càng ra xa càng nhỏ và nhạt dần (30%)"],
      paletteHint: "Sơn mài truyền thống",
      brushHint: "Chì 2B ký họa",
      keywords: "phối cảnh 1 điểm tụ đường chân trời hàng cây cơ bản"
    },
    {
      id: "adv-pc-2",
      genreKey: "Phối cảnh",
      level: "intermediate",
      theme: "vietnam",
      tieuDe: "Phố cổ mái ngói rêu phong 1 điểm tụ lệch",
      yeuCau: "Đặt điểm tụ hơi lệch sang trái (x = 38%), dựng hai dãy nhà cổ mái ngói, lồng đèn nhỏ dần về sâu và thêm người đi bộ tiền cảnh.",
      tieuChi: ["Giữ thẳng trục đứng cột nhà (35%)", "Mái ngói dốc đúng tia hội tụ (35%)", "Rõ 3 lớp tiền – trung – hậu cảnh (30%)"],
      paletteHint: "Gốm Chu Đậu — Xanh lam trắng",
      brushHint: "Bút mực kim nét mảnh",
      keywords: "phố cổ hội an phối cảnh lệch đường chân trời trung bình"
    },
    {
      id: "adv-pc-3",
      genreKey: "Phối cảnh",
      level: "advanced",
      theme: "landscape",
      tieuDe: "Khung cửa sổ nhìn ra phố mưa (2 điểm tụ)",
      yeuCau: "Dựng góc tường nội thất gần tiền cảnh cùng khung cửa sổ nghiêng góc và dãy mái phố ngoài xa thu nhỏ bằng phối cảnh khí quyển.",
      tieuChi: ["Khớp 2 điểm tụ trên 1 đường chân trời (40%)", "Chênh lệch độ nét gần – xa rõ rệt (30%)", "Ánh sáng hắt từ cửa vào nội thất (30%)"],
      paletteHint: "Vermeer — Chiaroscuro & Lapis",
      brushHint: "Cọ sơn dầu bản phẳng",
      keywords: "2 điểm tụ nội thất cửa sổ phối cảnh khí quyển nâng cao"
    },
    {
      id: "adv-hh-1",
      genreKey: "Hình họa cơ bản",
      level: "beginner",
      theme: "still-life",
      tieuDe: "Bộ 3 khối hộp – trụ – cầu với 5 bậc sắc độ",
      yeuCau: "Kẻ khung bao và trục đứng nhẹ cho khối hộp, khối trụ, khối cầu đặt cạnh nhau; tô đủ 5 bậc sáng cao – trung gian – tối – phản quang – bóng đổ.",
      tieuChi: ["Dựng đúng trục đứng và tỷ lệ khối (40%)", "Thể hiện đủ 5 bậc sắc độ rõ ràng (35%)", "Bóng đổ nhạt dần khi rời chân khối (25%)"],
      paletteHint: "Than chì & Giấy dó gốc",
      brushHint: "Chì 2B ký họa",
      keywords: "hình họa khối hộp trụ cầu 5 bậc sắc độ cơ bản"
    },
    {
      id: "adv-hh-2",
      genreKey: "Hình họa cơ bản",
      level: "intermediate",
      theme: "still-life",
      tieuDe: "Tĩnh vật lọ hoa men ngọc & quả lê đặt trên bàn",
      yeuCau: "Dựng trục đối xứng lọ hoa với hai miệng ellip chuẩn phối cảnh mắt nhìn, kết hợp quả lê cạnh chân lọ tạo độ chuyển khối mịn.",
      tieuChi: ["Ellip miệng và đáy cân đối qua trục (40%)", "Khối tròn quả lê chuyển sáng mượt (30%)", "Đậm nhạt thống nhất từ 1 nguồn sáng (30%)"],
      paletteHint: "Gốm Chu Đậu — Xanh lam trắng",
      brushHint: "Chì 2B ký họa",
      keywords: "ellip lọ hoa trục đối xứng tĩnh vật hình họa trung bình"
    },
    {
      id: "adv-hh-3",
      genreKey: "Hình họa cơ bản",
      level: "advanced",
      theme: "portrait",
      tieuDe: "Nghiên cứu ánh sáng Chiaroscuro qua chân dung nghiêng",
      yeuCau: "Sử dụng nguồn sáng cửa sổ chiếu từ bên trái để tách rõ mảng sáng gương mặt khỏi nền tối sâu thẳm theo lối Vermeer.",
      tieuChi: ["Tương phản sáng tối tách nền ấn tượng (40%)", "Cấu trúc đầu cổ cân đối góc nghiêng (35%)", "Điểm nhấn ánh sáng phụ trên mắt/khuyên (25%)"],
      paletteHint: "Vermeer — Chiaroscuro & Lapis",
      brushHint: "Cọ sơn dầu bản phẳng",
      keywords: "chân dung ánh sáng chiaroscuro hình họa nâng cao"
    }
  ];

  var CRITERIA_LABELS = {
    boCuc: "Bố cục",
    mauSac: "Màu sắc",
    phoiCanh: "Phối cảnh"
  };

  function esc(val) {
    return String(val == null ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sameId(a, b) {
    return a != null && b != null && String(a) === String(b);
  }

  function todayIso() {
    return new Date().toISOString().slice(0, 10);
  }

  function plusDaysIso(days) {
    return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  }

  function formatShortDate(iso) {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
    } catch (_) {
      return String(iso);
    }
  }

  function avg(nums) {
    if (!nums.length) return null;
    var s = nums.reduce(function (a, b) { return a + b; }, 0);
    return Math.round((s / nums.length) * 10) / 10;
  }

  function computeContextStats(data, mode, userId) {
    var artworks = data.artworks || [];
    var reviews = data.reviews || [];
    var relevantArtworks = mode === "student"
      ? artworks.filter(function (a) { return sameId(a.studentId, userId); })
      : artworks;
    var artIds = {};
    relevantArtworks.forEach(function (a) { artIds[String(a.id)] = true; });

    var relevantReviews = reviews.filter(function (r) {
      return mode === "student" ? artIds[String(r.artworkId)] : true;
    });

    var sums = { boCuc: [], mauSac: [], phoiCanh: [] };
    relevantReviews.forEach(function (r) {
      if (!r || !r.tieuChi) return;
      ["boCuc", "mauSac", "phoiCanh"].forEach(function (k) {
        var n = Number(r.tieuChi[k]);
        if (Number.isFinite(n)) sums[k].push(n);
      });
    });

    var averages = {
      boCuc: avg(sums.boCuc),
      mauSac: avg(sums.mauSac),
      phoiCanh: avg(sums.phoiCanh)
    };

    var weakestKey = "phoiCanh";
    var lowestVal = 11;
    Object.keys(averages).forEach(function (k) {
      if (averages[k] != null && averages[k] < lowestVal) {
        lowestVal = averages[k];
        weakestKey = k;
      }
    });

    var existingTitles = (data.assignments || [])
      .filter(function (a) { return a && a.status === "active"; })
      .map(function (a) { return String(a.tieuDe || "").toLowerCase(); });

    return {
      scopeLabel: mode === "student" ? "Hồ sơ bài làm cá nhân" : "Tổng hợp điểm lớp học",
      gradedCount: relevantReviews.length,
      artworkCount: relevantArtworks.length,
      averages: averages,
      weakestKey: weakestKey,
      weakestLabel: lowestVal <= 10 ? CRITERIA_LABELS[weakestKey] : "Hình họa cơ bản",
      weakestVal: lowestVal <= 10 ? lowestVal : null,
      existingTitles: existingTitles
    };
  }

  function validateInput(input, mode) {
    var errors = [];
    if (!input.goal || input.goal.length < 10) {
      errors.push("Mục tiêu rèn luyện cần tối thiểu 10 ký tự để AI xác định trọng tâm kỹ năng.");
    }
    if (!LEVEL_LABELS[input.level]) {
      errors.push("Vui lòng chọn trình độ hợp lệ (Cơ bản / Trung bình / Nâng cao).");
    }
    if (mode === "teacher") {
      if (!input.deadline) {
        errors.push("Cần chọn ngày hạn nộp dự kiến cho đề vẽ.");
      } else if (input.deadline < todayIso()) {
        errors.push("Ngày hạn nộp không được nằm trong quá khứ.");
      }
    }
    if (input.useLlm && !input.apiKey) {
      errors.push("Bạn đã bật chế độ Gemini API nên cần nhập API Key (hoặc bỏ chọn để dùng Rule Engine).");
    }
    return { ok: errors.length === 0, errors: errors };
  }

  function rankRuleTopics(input, data, stats) {
    var genres = data.genres || [];
    var palettes = data.palettes || [];
    var brushes = data.brushes || [];
    var goalLower = String(input.goal || "").toLowerCase();
    var targetGenreObj = input.genreId !== "auto"
      ? genres.find(function (g) { return sameId(g.id, input.genreId); })
      : genres.find(function (g) { return g.ten.toLowerCase() === stats.weakestLabel.toLowerCase(); });

    var preferredGenreName = targetGenreObj ? targetGenreObj.ten : stats.weakestLabel;

    var scored = TOPIC_CATALOG.map(function (topic) {
      var score = 58;
      var reasons = [];

      if (topic.genreKey.toLowerCase() === preferredGenreName.toLowerCase()) {
        score += 20;
        reasons.push(input.genreId === "auto"
          ? "Trùng học phần ưu tiên bồi dưỡng (" + preferredGenreName + (stats.weakestVal != null ? ", TB hiện tại " + stats.weakestVal + "/10" : "") + ")."
          : "Khớp trực tiếp học phần \"" + preferredGenreName + "\" đã chọn.");
      }

      if (topic.level === input.level) {
        score += 14;
        reasons.push("Độ khó đạt chuẩn trình độ \"" + LEVEL_LABELS[input.level] + "\".");
      } else if (
        (topic.level === "intermediate" && input.level !== "intermediate") ||
        (input.level === "intermediate")
      ) {
        score += 5;
      }

      if (input.theme !== "all") {
        if (topic.theme === input.theme) {
          score += 11;
          reasons.push("Đúng chủ đề yêu thích: " + THEME_LABELS[input.theme] + ".");
        } else {
          score -= 4;
        }
      }

      var tokens = goalLower.split(/[\s,.;:!?/]+/).filter(function (w) { return w.length >= 3; });
      var hits = 0;
      tokens.forEach(function (tok) {
        if ((topic.keywords + " " + topic.tieuDe + " " + topic.yeuCau).toLowerCase().indexOf(tok) !== -1) {
          hits += 1;
        }
      });
      if (hits > 0) {
        score += Math.min(10, hits * 3);
        reasons.push("Khớp từ khóa mục tiêu bạn nhập.");
      }

      var isDup = stats.existingTitles.some(function (t) {
        return t.indexOf(topic.tieuDe.slice(0, 14).toLowerCase()) !== -1;
      });
      if (isDup) {
        score -= 22;
        reasons.push("Đã có đề gần giống đang mở nên bị giảm ưu tiên.");
      } else {
        reasons.push("Chưa trùng với đề vẽ đang mở hiện hành.");
      }

      var matchedGenre = genres.find(function (g) { return g.ten.toLowerCase() === topic.genreKey.toLowerCase(); });
      var matchedPalette = palettes.find(function (p) {
        return p.ten && topic.paletteHint.toLowerCase().indexOf(p.ten.split("—")[0].trim().toLowerCase()) !== -1;
      }) || palettes[0];
      var matchedBrush = brushes.find(function (b) {
        return b.ten && topic.brushHint.toLowerCase().indexOf(b.ten.slice(0, 6).toLowerCase()) !== -1;
      }) || brushes[0];

      var finalMatch = Math.max(55, Math.min(98, score));
      return {
        id: topic.id,
        tieuDe: topic.tieuDe,
        genreId: matchedGenre ? matchedGenre.id : (genres[0] ? genres[0].id : 1),
        genreName: topic.genreKey,
        level: topic.level,
        levelLabel: LEVEL_LABELS[topic.level],
        themeLabel: THEME_LABELS[topic.theme] || "Mỹ thuật",
        matchScore: finalMatch,
        yeuCau: topic.yeuCau,
        tieuChi: topic.tieuChi.slice(),
        paletteName: matchedPalette ? matchedPalette.ten : topic.paletteHint,
        brushName: matchedBrush ? matchedBrush.ten : topic.brushHint,
        explanation: {
          engine: "Rule Engine + Phân tích dữ liệu lớp/cá nhân",
          reasons: reasons,
          statsLine: stats.gradedCount
            ? ("Phân tích " + stats.gradedCount + " phiếu chấm: Bố cục " + (stats.averages.boCuc != null ? stats.averages.boCuc : "—") +
               " · Màu sắc " + (stats.averages.mauSac != null ? stats.averages.mauSac : "—") +
               " · Phối cảnh " + (stats.averages.phoiCanh != null ? stats.averages.phoiCanh : "—") + ".")
            : "Chưa có nhiều phiếu chấm lịch sử nên AI dùng chuẩn khung năng lực 4 học phần.",
          pedagogyTip: "Nên kết hợp bộ màu \"" + (matchedPalette ? matchedPalette.ten : topic.paletteHint) +
            "\" cùng nét \"" + (matchedBrush ? matchedBrush.ten : topic.brushHint) + "\" để đạt rõ mục tiêu: " + input.goal + "."
        }
      };
    });

    scored.sort(function (a, b) { return b.matchScore - a.matchScore; });
    return scored.slice(0, 3);
  }

  function tryGeminiEnhance(apiKey, input, stats, fallbackTopics, data) {
    var genres = data.genres || [];
    var prompt =
      "Bạn là AI-3 (Assignment Advisor) cho ứng dụng học Mỹ thuật ArtCanvas.\n" +
      "Dữ liệu hiện tại: " + stats.scopeLabel + ", " + (stats.gradedCount || 0) + " bài đã chấm, điểm yếu ưu tiên: " + stats.weakestLabel + ".\n" +
      "Đầu vào người dùng: trình độ=" + LEVEL_LABELS[input.level] + ", chủ đề=" + THEME_LABELS[input.theme] + ", mục tiêu=\"" + input.goal + "\".\n" +
      "Hãy trả về ĐÚNG JSON thuần (không markdown) theo dạng: " +
      "{\"topics\":[{\"tieuDe\":\"...\",\"genreName\":\"Bố cục|Màu sắc|Phối cảnh|Hình họa cơ bản\",\"yeuCau\":\"...\",\"tieuChi\":[\"...\",\"...\",\"...\"],\"reason\":\"...\"}]} gồm 3 đề tài tiếng Việt sát mục tiêu.";

    return fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(apiKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.7 }
      })
    }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (json) {
      var raw = json && json.candidates && json.candidates[0] && json.candidates[0].content &&
        json.candidates[0].content.parts && json.candidates[0].content.parts[0] && json.candidates[0].content.parts[0].text;
      if (!raw) throw new Error("Empty LLM response");
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.topics) || !parsed.topics.length) throw new Error("Invalid schema");

      return parsed.topics.slice(0, 3).map(function (item, idx) {
        var base = fallbackTopics[idx] || fallbackTopics[0];
        var matchedGenre = genres.find(function (g) {
          return g.ten.toLowerCase() === String(item.genreName || "").toLowerCase();
        });
        return Object.assign({}, base, {
          id: "llm-" + Date.now() + "-" + idx,
          tieuDe: String(item.tieuDe || base.tieuDe),
          genreId: matchedGenre ? matchedGenre.id : base.genreId,
          genreName: item.genreName || base.genreName,
          matchScore: 97 - idx * 4,
          yeuCau: String(item.yeuCau || base.yeuCau),
          tieuChi: Array.isArray(item.tieuChi) && item.tieuChi.length ? item.tieuChi.map(String) : base.tieuChi,
          explanation: {
            engine: "Gemini LLM + Kiểm chứng dữ liệu db.json",
            reasons: [String(item.reason || "Đề xuất cá nhân hóa bởi Gemini LLM theo trình độ và mục tiêu đã nhập.")].concat(base.explanation.reasons.slice(0, 1)),
            statsLine: base.explanation.statsLine,
            pedagogyTip: base.explanation.pedagogyTip
          }
        });
      });
    });
  }

  function mount(options) {
    var root = document.getElementById(options && options.containerId);
    if (!root) return null;

    var mode = options.mode === "teacher" ? "teacher" : "student";
    var user = typeof getCurrentUser === "function" ? getCurrentUser() : null;
    var userId = user && user.id != null ? user.id : (mode === "teacher" ? 2 : 4);

    var state = {
      step: "input",
      validationErrors: [],
      data: { genres: [], assignments: [], artworks: [], reviews: [], palettes: [], brushes: [], studentGoals: [], aiAdvisorLogs: [] },
      stats: null,
      lastInput: null,
      candidates: [],
      selectedIndex: 0,
      decision: null, // "accepted" | "edited" | "rejected"
      rejectReason: "",
      savedRecord: null,
      usedFallbackNotice: ""
    };

    var QUICK_GOALS = mode === "teacher"
      ? [
          "Khắc phục điểm yếu phối cảnh và tạo chiều sâu 3 lớp cho lớp MT12A",
          "Luyện hòa sắc 60–30–10 lấy cảm hứng từ danh họa cho bài thực hành tuần này",
          "Rèn bố cục quy tắc 1/3 và cân bằng tĩnh vật ánh sáng nghiêng"
        ]
      : [
          "Luyện dựng khối cơ bản và phân 5 bậc sắc độ không bị bẹt hình",
          "Thực hành phối cảnh 1 điểm tụ phố cổ Việt Nam rõ chiều sâu",
          "Học cách phối màu dịu mắt theo tranh Tô Ngọc Vân và Monet"
        ];

    function setStep(stepKey) {
      state.step = stepKey;
      renderStepper();
    }

    function renderSkeleton() {
      var titleText = mode === "teacher"
        ? "AI-3 · Cố vấn Gợi ý Đề vẽ theo dữ liệu lớp"
        : "AI-3 · Gợi ý Đề tài tự luyện theo trình độ";
      var subText = mode === "teacher"
        ? "Phân tích điểm yếu của lớp từ bảng reviews & assignments để gợi ý đề vẽ phù hợp — đầy đủ chu trình 7 bước."
        : "AI phân tích bài đã làm, trình độ và sở thích để gợi ý đề tài luyện tập phù hợp — đầy đủ chu trình 7 bước.";

      root.innerHTML =
        '<div class="ai3-head">' +
          '<div>' +
            '<p class="kicker" style="margin-bottom:4px">Mô hình AI-3 · Assignment Advisor</p>' +
            '<h2 style="margin:0;font-size:21px">' + esc(titleText) + "</h2>" +
            '<p class="muted small" style="margin:4px 0 0">' + esc(subText) + "</p>" +
          "</div>" +
          '<span class="badge badge-indigo">Chu trình 7 bước</span>' +
        "</div>" +
        '<ol class="ai3-stepper" id="' + esc(root.id) + '-stepper" aria-label="Tiến trình trải nghiệm AI 7 bước"></ol>' +
        '<div class="ai3-stats-strip" id="' + esc(root.id) + '-stats">Đang đồng bộ dữ liệu phân tích…</div>' +
        '<form class="ai3-form" id="' + esc(root.id) + '-form" novalidate>' +
          '<div class="ai3-input-grid">' +
            '<div class="form-group" style="margin:0">' +
              '<label for="' + esc(root.id) + '-genre">1. Học phần mục tiêu</label>' +
              '<select class="form-control" id="' + esc(root.id) + '-genre"><option value="auto">Tự động chọn theo điểm yếu</option></select>' +
            "</div>" +
            '<div class="form-group" style="margin:0">' +
              '<label for="' + esc(root.id) + '-level">Trình độ</label>' +
              '<select class="form-control" id="' + esc(root.id) + '-level">' +
                '<option value="beginner">Cơ bản</option>' +
                '<option value="intermediate" selected>Trung bình</option>' +
                '<option value="advanced">Nâng cao</option>' +
              "</select>" +
            "</div>" +
            '<div class="form-group" style="margin:0">' +
              '<label for="' + esc(root.id) + '-theme">Chủ đề / Cảm hứng</label>' +
              '<select class="form-control" id="' + esc(root.id) + '-theme">' +
                '<option value="all">Tổng hợp đa chủ đề</option>' +
                '<option value="vietnam">Việt Nam &amp; Dân gian</option>' +
                '<option value="still-life">Tĩnh vật &amp; Hình khối</option>' +
                '<option value="landscape">Phong cảnh &amp; Phối cảnh</option>' +
                '<option value="portrait">Con người &amp; Ánh sáng</option>' +
              "</select>" +
            "</div>" +
            (mode === "teacher"
              ? '<div class="form-group" style="margin:0"><label for="' + esc(root.id) + '-deadline">Hạn nộp dự kiến</label><input class="form-control" type="date" id="' + esc(root.id) + '-deadline" value="' + plusDaysIso(7) + '"></div>'
              : "") +
          "</div>" +
          '<div class="form-group" style="margin:12px 0 6px">' +
            '<label for="' + esc(root.id) + '-goal">Mục tiêu học tập cụ thể (tối thiểu 10 ký tự) *</label>' +
            '<textarea class="form-control" id="' + esc(root.id) + '-goal" rows="2" placeholder="VD: Luyện bố cục 1/3 hoặc khắc phục điểm yếu phối cảnh…"></textarea>' +
          "</div>" +
          '<div class="ai3-quick-chips" aria-label="Gợi ý nhập nhanh">' +
            QUICK_GOALS.map(function (q) {
              return '<button type="button" class="ai3-chip" data-quick-goal="' + esc(q) + '">' + esc(q) + "</button>";
            }).join("") +
          "</div>" +
          '<div class="ai3-llm-toggle">' +
            '<label class="ai3-check"><input type="checkbox" id="' + esc(root.id) + '-use-llm"> <span>Kết nối API LLM ngoài tùy chọn (Gemini Flash — mặc định dùng Rule Engine trên db.json)</span></label>' +
            '<div class="ai3-llm-key" id="' + esc(root.id) + '-llm-box" hidden>' +
              '<input class="form-control" type="password" id="' + esc(root.id) + '-api-key" placeholder="Dán Gemini API Key nếu muốn dùng LLM ngoài (tùy chọn)…">' +
            "</div>" +
          "</div>" +
          '<div class="ai3-form-actions">' +
            '<button type="submit" class="btn btn-primary btn-sm" id="' + esc(root.id) + '-run-btn">1–3. Kiểm tra &amp; Chạy AI Gợi ý →</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="' + esc(root.id) + '-reset-btn">Đặt lại</button>' +
          "</div>" +
        "</form>" +
        '<div class="ai3-stage-area" id="' + esc(root.id) + '-stage"></div>' +
        '<div class="ai3-saved-area" id="' + esc(root.id) + '-saved"></div>';
    }

    function el(suffix) {
      return document.getElementById(root.id + "-" + suffix);
    }

    function renderStepper() {
      var list = el("stepper");
      if (!list) return;
      var activeIdx = STEPS.findIndex(function (s) { return s.key === state.step; });
      list.innerHTML = STEPS.map(function (s, idx) {
        var cls = "ai3-step";
        if (state.step === "validation_error" && s.key === "validation") {
          cls += " is-error";
        } else if (state.step === "save" && s.key === "save") {
          cls += " is-done";
        } else if (activeIdx > idx) {
          cls += " is-done";
        } else if (activeIdx === idx) {
          cls += " is-current";
        }
        return (
          '<li class="' + cls + '">' +
            '<span class="ai3-step-num">' + s.num + "</span>" +
            '<span class="ai3-step-meta"><strong>' + esc(s.label) + "</strong><small>" + esc(s.sub) + "</small></span>" +
          "</li>"
        );
      }).join("");
    }

    function renderStatsStrip() {
      var box = el("stats");
      if (!box || !state.stats) return;
      var s = state.stats;
      box.innerHTML =
        '<span class="badge badge-stone">' + esc(s.scopeLabel) + "</span>" +
        '<span>Bố cục: <strong>' + (s.averages.boCuc != null ? s.averages.boCuc + "đ" : "—") + "</strong></span>" +
        '<span>Màu sắc: <strong>' + (s.averages.mauSac != null ? s.averages.mauSac + "đ" : "—") + "</strong></span>" +
        '<span>Phối cảnh: <strong>' + (s.averages.phoiCanh != null ? s.averages.phoiCanh + "đ" : "—") + "</strong></span>" +
        '<span class="badge badge-amber">Ưu tiên rèn: ' + esc(s.weakestLabel) + "</span>";
    }

    function populateGenreOptions() {
      var sel = el("genre");
      if (!sel) return;
      var prev = sel.value || "auto";
      var active = (state.data.genres || []).filter(function (g) { return g.status === "active"; });
      sel.innerHTML = '<option value="auto">Tự động chọn theo điểm yếu (' + esc(state.stats ? state.stats.weakestLabel : "Hệ thống") + ")</option>" +
        active.map(function (g) {
          return '<option value="' + esc(g.id) + '">' + esc(g.ten) + "</option>";
        }).join("");
      sel.value = prev;
    }

    function renderStageArea() {
      var box = el("stage");
      if (!box) return;

      if (state.step === "input") {
        box.innerHTML = "";
        return;
      }

      if (state.step === "validation_error") {
        box.innerHTML =
          '<div class="ai3-validation-box is-error" role="alert">' +
            '<p class="ai3-box-title">Bước 2 (Validation) — Đầu vào chưa hợp lệ</p>' +
            "<ul>" + state.validationErrors.map(function (err) { return "<li>" + esc(err) + "</li>"; }).join("") + "</ul>" +
          "</div>";
        return;
      }

      if (state.step === "processing") {
        box.innerHTML =
          '<div class="ai3-processing-box" role="status" aria-live="polite">' +
            '<span class="spinner" aria-hidden="true"></span>' +
            '<div><strong>Bước 2: Validation hợp lệ ✓ → Bước 3: Processing…</strong>' +
            '<p class="muted small" style="margin:3px 0 0">Đang phân tích điểm lịch sử, lọc đề trùng và chấm điểm 14 mẫu đề tài…</p></div>' +
          "</div>";
        return;
      }

      var selected = state.candidates[state.selectedIndex];
      if (!selected) return;

      var validationBanner =
        '<div class="ai3-validation-ok">Bước 2 (Validation): Đầu vào hợp lệ ✓ · Đã xử lý bởi <strong>' +
        esc(selected.explanation.engine) + "</strong>" +
        (state.usedFallbackNotice ? " · " + esc(state.usedFallbackNotice) : "") +
        "</div>";

      var candidatesHtml =
        '<div class="ai3-section-label">Bước 4 (Result) — Chọn 1 trong 3 đề tài AI đề xuất</div>' +
        '<div class="ai3-candidates-grid">' +
          state.candidates.map(function (c, i) {
            var active = i === state.selectedIndex;
            return (
              '<button type="button" class="ai3-candidate-card' + (active ? " is-selected" : "") + '" data-ai3-pick="' + i + '">' +
                '<div class="ai3-cand-top">' +
                  '<span class="badge ' + (i === 0 ? "badge-moss" : "badge-indigo") + '">' + (i === 0 ? "Khuyên dùng #1" : "Phương án #" + (i + 1)) + "</span>" +
                  '<strong class="ai3-match">' + c.matchScore + "% khớp</strong>" +
                "</div>" +
                '<p class="ai3-cand-title">' + esc(c.tieuDe) + "</p>" +
                '<p class="ai3-cand-meta">' + esc(c.genreName) + " · " + esc(c.levelLabel) + "</p>" +
                '<p class="ai3-cand-req">' + esc(c.yeuCau) + "</p>" +
              "</button>"
            );
          }).join("") +
        "</div>";

      var exp = selected.explanation;
      var explainHtml =
        '<div class="ai3-explain-box">' +
          '<div class="ai3-section-label" style="margin-bottom:8px">Bước 5 (Explanation) — Vì sao AI gợi ý "' + esc(selected.tieuDe) + '"?</div>' +
          '<p class="ai3-explain-stats">' + esc(exp.statsLine) + "</p>" +
          '<ul class="ai3-explain-list">' +
            exp.reasons.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") +
          "</ul>" +
          '<div class="ai3-explain-tags">' +
            '<span class="badge badge-indigo">Bộ màu gợi ý: ' + esc(selected.paletteName) + "</span>" +
            '<span class="badge badge-stone">Bút gợi ý: ' + esc(selected.brushName) + "</span>" +
          "</div>" +
          '<p class="muted small" style="margin:8px 0 0">' + esc(exp.pedagogyTip) + "</p>" +
        "</div>";

      var decisionHtml = renderDecisionPanel(selected);
      box.innerHTML = validationBanner + candidatesHtml + explainHtml + decisionHtml;

      box.querySelectorAll("[data-ai3-pick]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          state.selectedIndex = Number(btn.getAttribute("data-ai3-pick")) || 0;
          state.decision = null;
          setStep("explanation");
          renderStageArea();
        });
      });

      bindDecisionEvents(box, selected);
    }

    function renderDecisionPanel(selected) {
      if (state.step === "save" && state.savedRecord) {
        var extraLink = mode === "student"
          ? '<a class="btn btn-primary btn-sm" href="student-canvas.html?advisorTitle=' + encodeURIComponent(state.savedRecord.tieuDe) + '">Thực hành ngay trên Canvas →</a>'
          : '<span class="badge badge-moss">Đã đồng bộ bảng assignments &amp; Lịch nộp bài</span>';
        return (
          '<div class="ai3-save-done" role="status">' +
            '<p class="ai3-box-title" style="color:var(--moss)">Bước 7 (Save) — Đã lưu thành công vào db.json ✓</p>' +
            '<p style="margin:4px 0 10px">Đề tài <strong>"' + esc(state.savedRecord.tieuDe) + '"</strong> (quyết định: <strong>' + esc(state.savedRecord._decisionLabel || state.decision) + "</strong>) đã được lưu vào hệ thống và ghi nhật ký AI.</p>" +
            '<div class="action-group">' +
              extraLink +
              '<button type="button" class="btn btn-outline btn-sm" data-ai3-new-cycle>Tạo gợi ý mới</button>' +
            "</div>" +
          "</div>"
        );
      }

      var actionBtns =
        '<div class="ai3-decision-bar">' +
          '<button type="button" class="btn btn-moss btn-sm' + (state.decision === "accepted" ? " is-chosen" : "") + '" data-ai3-decide="accepted">✓ Chấp nhận (Accept)</button>' +
          '<button type="button" class="btn btn-indigo btn-sm' + (state.decision === "edited" ? " is-chosen" : "") + '" data-ai3-decide="edited">✎ Chỉnh sửa (Edit)</button>' +
          '<button type="button" class="btn btn-outline btn-sm' + (state.decision === "rejected" ? " is-chosen" : "") + '" data-ai3-decide="rejected">✕ Từ chối (Reject)</button>' +
        "</div>";

      var body = "";
      if (state.decision === "accepted") {
        body =
          '<div class="ai3-confirm-box">' +
            '<p style="margin:0 0 8px">Bạn đã <strong>Chấp nhận</strong> đề xuất <strong>"' + esc(selected.tieuDe) + '"</strong>. Bấm nút bên dưới để hoàn tất bước 7 (Save):</p>' +
            '<p class="small muted" style="margin:0 0 10px">Tiêu chí: ' + esc(selected.tieuChi.join(" · ")) + "</p>" +
            '<button type="button" class="btn btn-primary btn-sm" id="' + esc(root.id) + '-save-btn">7. Lưu vào hệ thống (Save) ✓</button>' +
          "</div>";
      } else if (state.decision === "edited") {
        body =
          '<div class="ai3-edit-box">' +
            '<p class="small-caps" style="margin:0 0 8px;color:var(--indigo)">Chỉnh sửa nội dung AI trước khi lưu</p>' +
            '<div class="form-group"><label for="' + esc(root.id) + '-edit-title">Tên đề tài *</label>' +
              '<input class="form-control" id="' + esc(root.id) + '-edit-title" value="' + esc(selected.tieuDe) + '"></div>' +
            '<div class="form-group"><label for="' + esc(root.id) + '-edit-req">Yêu cầu chi tiết *</label>' +
              '<textarea class="form-control" id="' + esc(root.id) + '-edit-req" rows="2">' + esc(selected.yeuCau) + "</textarea></div>" +
            '<div class="form-group"><label for="' + esc(root.id) + '-edit-criteria">Tiêu chí (mỗi dòng 1 tiêu chí)</label>' +
              '<textarea class="form-control" id="' + esc(root.id) + '-edit-criteria" rows="3">' + esc(selected.tieuChi.join("\n")) + "</textarea></div>" +
            (mode === "teacher"
              ? '<div class="form-group"><label for="' + esc(root.id) + '-edit-deadline">Hạn nộp</label><input class="form-control" type="date" id="' + esc(root.id) + '-edit-deadline" value="' + esc(state.lastInput.deadline) + '"></div>'
              : "") +
            '<button type="button" class="btn btn-primary btn-sm" id="' + esc(root.id) + '-save-btn">7. Lưu bản đã chỉnh sửa (Save) ✓</button>' +
          "</div>";
      } else if (state.decision === "rejected") {
        body =
          '<div class="ai3-reject-box">' +
            '<p class="small-caps" style="margin:0 0 8px;color:var(--vermilion)">Lý do từ chối đề xuất này</p>' +
            '<div class="ai3-quick-chips" style="margin-bottom:8px">' +
              ["Chưa hợp trình độ", "Trùng nội dung đã học", "Muốn chủ đề khác"].map(function (r) {
                return '<button type="button" class="ai3-chip" data-reject-chip="' + esc(r) + '">' + esc(r) + "</button>";
              }).join("") +
            "</div>" +
            '<div class="form-group"><input class="form-control" id="' + esc(root.id) + '-reject-reason" value="' + esc(state.rejectReason) + '" placeholder="Nhập lý do từ chối (tùy chọn)…"></div>' +
            '<button type="button" class="btn btn-danger btn-sm" id="' + esc(root.id) + '-confirm-reject">7. Xác nhận Từ chối &amp; Lưu phản hồi</button>' +
          "</div>";
      }

      return (
        '<div class="ai3-decision-wrap">' +
          '<div class="ai3-section-label">Bước 6 (Accept / Edit / Reject) &amp; Bước 7 (Save)</div>' +
          actionBtns +
          body +
        "</div>"
      );
    }

    function bindDecisionEvents(box, selected) {
      box.querySelectorAll("[data-ai3-decide]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          state.decision = btn.getAttribute("data-ai3-decide");
          setStep("decision");
          renderStageArea();
        });
      });

      box.querySelectorAll("[data-reject-chip]").forEach(function (chip) {
        chip.addEventListener("click", function () {
          state.rejectReason = chip.getAttribute("data-reject-chip");
          var inp = el("reject-reason");
          if (inp) inp.value = state.rejectReason;
        });
      });

      var newCycle = box.querySelector("[data-ai3-new-cycle]");
      if (newCycle) {
        newCycle.addEventListener("click", function () {
          state.decision = null;
          state.savedRecord = null;
          setStep("input");
          renderStageArea();
        });
      }

      var saveBtn = el("save-btn");
      if (saveBtn) {
        saveBtn.addEventListener("click", function () {
          persistAcceptOrEdit(selected, saveBtn);
        });
      }

      var rejectBtn = el("confirm-reject");
      if (rejectBtn) {
        rejectBtn.addEventListener("click", function () {
          persistReject(selected, rejectBtn);
        });
      }
    }

    function persistAcceptOrEdit(selected, btn) {
      var isEdited = state.decision === "edited";
      var finalTitle = isEdited ? (el("edit-title").value || "").trim() : selected.tieuDe;
      var finalReq = isEdited ? (el("edit-req").value || "").trim() : selected.yeuCau;
      var finalCriteria = isEdited
        ? (el("edit-criteria").value || "").split("\n").map(function (s) { return s.trim(); }).filter(Boolean)
        : selected.tieuChi.slice();
      var finalDeadline = (mode === "teacher" && isEdited && el("edit-deadline"))
        ? el("edit-deadline").value
        : (state.lastInput && state.lastInput.deadline) || plusDaysIso(7);

      if (!finalTitle || !finalReq) {
        if (typeof showToast === "function") showToast("Tên đề và yêu cầu không được để trống.", "warning");
        return;
      }

      btn.disabled = true;
      btn.textContent = "Đang lưu…";

      var targetPromise;
      if (mode === "teacher") {
        targetPromise = apiPost("assignments", {
          tieuDe: finalTitle,
          genreId: Number.isFinite(Number(selected.genreId)) ? Number(selected.genreId) : selected.genreId,
          teacherId: Number.isFinite(Number(userId)) ? Number(userId) : userId,
          capDo: selected.level,
          yeuCau: finalReq,
          tieuChiCham: finalCriteria.length ? finalCriteria : selected.tieuChi,
          lop: "MT12A",
          hanNop: new Date(finalDeadline + "T23:59:00").toISOString(),
          thangDiem: 10,
          status: "active",
          aiSuggested: true,
          createdAt: new Date().toISOString()
        }).then(function (createdAssign) {
          apiPost("calendarEvents", {
            title: "Hạn nộp: " + finalTitle,
            date: finalDeadline,
            type: "deadline",
            assignmentId: createdAssign && createdAssign.id ? String(createdAssign.id) : "",
            description: "Đề vẽ từ AI-3 Cố vấn đề tài.",
            lop: "MT12A",
            createdAt: new Date().toISOString()
          }).catch(function () { return null; });
          return createdAssign;
        });
      } else {
        targetPromise = apiPost("studentGoals", {
          studentId: Number.isFinite(Number(userId)) ? Number(userId) : userId,
          tieuDe: finalTitle,
          genreId: Number.isFinite(Number(selected.genreId)) ? Number(selected.genreId) : selected.genreId,
          genreName: selected.genreName,
          capDo: selected.level,
          yeuCau: finalReq,
          tieuChi: finalCriteria.length ? finalCriteria : selected.tieuChi,
          paletteName: selected.paletteName,
          aiDecision: state.decision,
          createdAt: new Date().toISOString()
        });
      }

      targetPromise.then(function (saved) {
        return apiPost("aiAdvisorLogs", {
          mode: mode,
          userId: userId,
          input: state.lastInput,
          recommendedTitle: selected.tieuDe,
          finalTitle: finalTitle,
          decision: state.decision,
          reason: isEdited ? "Giáo viên/HS tinh chỉnh nội dung trước khi lưu" : "Chấp nhận nguyên bản đề xuất AI",
          savedTargetId: saved && saved.id ? saved.id : null,
          createdAt: new Date().toISOString()
        }).catch(function () { return null; }).then(function (logItem) {
          if (logItem) state.data.aiAdvisorLogs.unshift(logItem);
          if (mode === "teacher" && saved) state.data.assignments.push(saved);
          if (mode === "student" && saved) state.data.studentGoals.unshift(saved);
          saved._decisionLabel = isEdited ? "Edit & Save" : "Accept & Save";
          state.savedRecord = saved;
          setStep("save");
          renderStageArea();
          renderSavedSection();
          if (typeof options.onSaved === "function") options.onSaved(saved, state);
          if (typeof showToast === "function") showToast("Đã hoàn tất 7 bước và lưu \"" + finalTitle + "\"!", "success");
        });
      }).catch(function (err) {
        btn.disabled = false;
        btn.textContent = "7. Lưu vào hệ thống ✓";
        if (typeof showToast === "function") showToast("Lỗi lưu dữ liệu: " + err.message, "error");
      });
    }

    function persistReject(selected, btn) {
      var reasonEl = el("reject-reason");
      var reason = (reasonEl ? reasonEl.value : state.rejectReason).trim() || "Không phù hợp nhu cầu hiện tại";
      btn.disabled = true;
      apiPost("aiAdvisorLogs", {
        mode: mode,
        userId: userId,
        input: state.lastInput,
        recommendedTitle: selected.tieuDe,
        finalTitle: null,
        decision: "rejected",
        reason: reason,
        savedTargetId: null,
        createdAt: new Date().toISOString()
      }).then(function (logItem) {
        if (logItem) state.data.aiAdvisorLogs.unshift(logItem);
        setStep("save");
        state.savedRecord = { tieuDe: selected.tieuDe, _decisionLabel: "Reject (" + reason + ")" };
        renderStageArea();
        renderSavedSection();
        if (typeof showToast === "function") showToast("Đã lưu phản hồi từ chối để AI học rút kinh nghiệm.", "info");
      }).catch(function (err) {
        btn.disabled = false;
        if (typeof showToast === "function") showToast("Lỗi ghi log từ chối: " + err.message, "error");
      });
    }

    function renderSavedSection() {
      var box = el("saved");
      if (!box) return;
      var logs = (state.data.aiAdvisorLogs || []).filter(function (l) {
        return l && l.mode === mode;
      }).slice(0, 4);
      var goals = mode === "student"
        ? (state.data.studentGoals || []).filter(function (g) { return sameId(g.studentId, userId); }).slice(0, 3)
        : [];

      if (!logs.length && !goals.length) {
        box.innerHTML = "";
        return;
      }

      var goalsHtml = goals.length
        ? '<div class="ai3-saved-list"><p class="small-caps" style="margin:0 0 8px">Đề tài tự luyện đã lưu từ AI-3</p>' +
            goals.map(function (g) {
              return '<div class="ai3-saved-row"><div><strong>' + esc(g.tieuDe) + '</strong><p class="small muted" style="margin:2px 0 0">' +
                esc(g.genreName || "Mỹ thuật") + " · " + esc(LEVEL_LABELS[g.capDo] || "") + " · Bộ màu: " + esc(g.paletteName || "Tự chọn") + "</p></div>" +
                '<a class="btn btn-outline btn-sm" href="student-canvas.html?advisorTitle=' + encodeURIComponent(g.tieuDe) + '">Vẽ bài →</a></div>';
            }).join("") +
          "</div>"
        : "";

      var logsHtml = logs.length
        ? '<div class="ai3-saved-list"><p class="small-caps" style="margin:0 0 8px">Nhật ký quyết định AI-3 gần đây</p>' +
            logs.map(function (l) {
              var bCls = l.decision === "accepted" ? "badge-moss" : (l.decision === "edited" ? "badge-indigo" : "badge-vermilion");
              var bText = l.decision === "accepted" ? "Accept" : (l.decision === "edited" ? "Edit" : "Reject");
              return '<div class="ai3-saved-row"><div><strong>' + esc(l.finalTitle || l.recommendedTitle) + '</strong><p class="small muted" style="margin:2px 0 0">' +
                esc(l.reason || "") + " · " + esc(formatShortDate(l.createdAt)) + "</p></div>" +
                '<span class="badge ' + bCls + '">' + bText + "</span></div>";
            }).join("") +
          "</div>"
        : "";

      box.innerHTML = goalsHtml + logsHtml;
    }

    function bindEvents() {
      var form = el("form");
      var useLlm = el("use-llm");
      var llmBox = el("llm-box");

      if (useLlm && llmBox) {
        useLlm.addEventListener("change", function () {
          llmBox.hidden = !useLlm.checked;
        });
      }

      root.querySelectorAll("[data-quick-goal]").forEach(function (chip) {
        chip.addEventListener("click", function () {
          var goalInp = el("goal");
          if (goalInp) goalInp.value = chip.getAttribute("data-quick-goal");
        });
      });

      var resetBtn = el("reset-btn");
      if (resetBtn) {
        resetBtn.addEventListener("click", function () {
          if (form) form.reset();
          if (llmBox) llmBox.hidden = true;
          state.candidates = [];
          state.decision = null;
          state.savedRecord = null;
          setStep("input");
          renderStageArea();
        });
      }

      if (form) {
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var input = {
            genreId: (el("genre") && el("genre").value) || "auto",
            level: (el("level") && el("level").value) || "intermediate",
            theme: (el("theme") && el("theme").value) || "all",
            goal: (el("goal") && el("goal").value || "").trim(),
            deadline: (el("deadline") && el("deadline").value) || plusDaysIso(7),
            useLlm: !!(useLlm && useLlm.checked),
            apiKey: (el("api-key") && el("api-key").value || "").trim()
          };

          var v = validateInput(input, mode);
          if (!v.ok) {
            state.validationErrors = v.errors;
            setStep("validation_error");
            renderStageArea();
            return;
          }

          state.validationErrors = [];
          state.lastInput = input;
          state.decision = null;
          state.savedRecord = null;
          state.usedFallbackNotice = "";
          setStep("processing");
          renderStageArea();

          var ruleTop3 = rankRuleTopics(input, state.data, state.stats);
          var finish = function (topics, fallbackMsg) {
            state.candidates = topics;
            state.selectedIndex = 0;
            state.usedFallbackNotice = fallbackMsg || "";
            setStep("explanation");
            renderStageArea();
          };

          if (input.useLlm) {
            tryGeminiEnhance(input.apiKey, input, state.stats, ruleTop3, state.data)
              .then(function (llmTop3) { finish(llmTop3, ""); })
              .catch(function (err) {
                finish(ruleTop3, "LLM fallback về Rule Engine (" + err.message + ")");
              });
          } else {
            window.setTimeout(function () {
              finish(ruleTop3, "");
            }, 420);
          }
        });
      }
    }

    function refreshData() {
      return Promise.all([
        apiGet("genres").catch(function () { return []; }),
        apiGet("assignments").catch(function () { return []; }),
        apiGet("artworks").catch(function () { return []; }),
        apiGet("reviews").catch(function () { return []; }),
        apiGet("colorPalettes").catch(function () { return []; }),
        apiGet("brushPresets").catch(function () { return []; }),
        apiGet("studentGoals").catch(function () { return []; }),
        apiGet("aiAdvisorLogs").catch(function () { return []; })
      ]).then(function (res) {
        state.data = {
          genres: res[0] || [],
          assignments: res[1] || [],
          artworks: res[2] || [],
          reviews: res[3] || [],
          palettes: res[4] || [],
          brushes: res[5] || [],
          studentGoals: res[6] || [],
          aiAdvisorLogs: (res[7] || []).slice().reverse()
        };
        state.stats = computeContextStats(state.data, mode, userId);
        renderStatsStrip();
        populateGenreOptions();
        renderSavedSection();
      });
    }

    renderSkeleton();
    setStep("input");
    bindEvents();
    refreshData();

    return { refresh: refreshData };
  }

  window.ArtAiAdvisor = { mount: mount };
})();
