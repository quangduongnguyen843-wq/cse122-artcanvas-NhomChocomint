/* ============================================================
   ArtCanvas — js/teacher-common.js
   Hàm dùng chung cho 5 trang Giáo viên:
   Chuẩn hóa dữ liệu JSON Server (db.json), so khớp ID chuỗi/số,
   hiển thị ảnh tác phẩm, badge trạng thái và tiện ích DOM.
   ============================================================ */

"use strict";

window.TeacherCommon = (function () {
  var SAMPLE_IMAGES = {
    "Bình gốm bên cửa sổ": "assets/visitor/ceramic.png",
    "Bình gốm bên cửa sổ (bản sửa theo nhận xét)": "assets/visitor/ceramic.png",
    "Ao súng buổi sớm": "assets/visitor/pond.png",
    "Mặt nước mùa thu": "assets/themes/monet-water-lilies.jpg"
  };

  function sameId(a, b) {
    return a != null && b != null && String(a) === String(b);
  }

  function safeUrl(url) {
    var u = String(url || "").trim();
    if (/^(https?:\/\/|data:image\/(png|jpe?g|webp|gif|svg\+xml)|assets\/)/i.test(u)) {
      return u;
    }
    return "";
  }

  function makeFallbackSvg(artwork, palettes) {
    var palette = (palettes || []).find(function (p) { return sameId(p.id, artwork && artwork.paletteId); });
    var colors = (palette && Array.isArray(palette.colors) && palette.colors.length)
      ? palette.colors
      : ["#14213D", "#1E3A5F", "#2E5EAA", "#F2C14E", "#E8D8A0"];
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">' +
        '<rect width="640" height="480" fill="' + colors[0] + '"/>' +
        '<rect y="250" width="640" height="230" fill="' + (colors[1] || colors[0]) + '"/>' +
        '<circle cx="470" cy="120" r="54" fill="' + (colors[3] || "#F2C14E") + '" opacity="0.9"/>' +
        '<path d="M0 320 Q 160 270 320 315 T 640 300 L 640 480 L 0 480 Z" fill="' + (colors[2] || "#2E5EAA") + '" opacity="0.85"/>' +
      "</svg>";
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }

  function resolveArtworkSrc(artwork, palettes) {
    if (!artwork) return "";
    return safeUrl(artwork.canvasData) || safeUrl(artwork.thumbnail) || SAMPLE_IMAGES[artwork.tieuDe] || makeFallbackSvg(artwork, palettes);
  }

  function formatDate(iso) {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
    } catch (_) {
      return String(iso);
    }
  }

  function daysSince(iso) {
    if (!iso) return 0;
    var ts = Date.parse(iso);
    if (!ts) return 0;
    return Math.max(0, Math.floor((Date.now() - ts) / 86400000));
  }

  function getStatusBadge(status) {
    var map = {
      draft: { cls: "badge-stone", label: "Nháp" },
      pending: { cls: "badge-amber", label: "Chờ chấm" },
      submitted: { cls: "badge-amber", label: "Chờ chấm" },
      revised: { cls: "badge-vermilion", label: "Cần chấm lại" },
      graded: { cls: "badge-moss", label: "Đã chấm" },
      archived: { cls: "badge-stone", label: "Đã đóng" },
      active: { cls: "badge-indigo", label: "Đang mở" },
      overdue: { cls: "badge-danger", label: "Quá hạn" }
    };
    var info = map[status] || { cls: "badge-stone", label: status || "?" };
    return '<span class="badge ' + info.cls + '">' + info.label + "</span>";
  }

  function loadDataset() {
    return Promise.all([
      apiGet("assignments").catch(function () { return []; }),
      apiGet("artworks").catch(function () { return []; }),
      apiGet("reviews").catch(function () { return []; }),
      apiGet("users").catch(function () { return []; }),
      apiGet("genres").catch(function () { return []; }),
      apiGet("lessons").catch(function () { return []; }),
      apiGet("colorPalettes").catch(function () { return []; }),
      apiGet("rubrics").catch(function () { return []; }),
      apiGet("calendarEvents").catch(function () { return []; }),
      apiGet("exhibitions").catch(function () { return []; }),
      apiGet("discussions").catch(function () { return []; }),
      apiGet("parentReports").catch(function () { return []; })
    ]).then(function (res) {
      return {
        assignments: res[0] || [],
        artworks: res[1] || [],
        reviews: res[2] || [],
        users: res[3] || [],
        genres: res[4] || [],
        lessons: res[5] || [],
        palettes: res[6] || [],
        rubrics: res[7] || [],
        calendarEvents: res[8] || [],
        exhibitions: res[9] || [],
        discussions: res[10] || [],
        parentReports: res[11] || []
      };
    });
  }

  function computeReviewAvg(review) {
    if (!review) return null;
    if (review.diemTong != null) return Number(review.diemTong);
    if (review.tieuChi) {
      var vals = Object.keys(review.tieuChi)
        .map(function (k) { return Number(review.tieuChi[k]); })
        .filter(function (n) { return Number.isFinite(n); });
      if (vals.length) {
        return Math.round((vals.reduce(function (a, b) { return a + b; }, 0) / vals.length) * 10) / 10;
      }
    }
    return null;
  }

  function studentNameOf(artwork, users) {
    var u = (users || []).find(function (x) { return sameId(x.id, artwork.studentId); });
    return (u && u.hoTen) || artwork.studentName || "Học sinh #" + artwork.studentId;
  }

  function assignmentTitleOf(artwork, assignments) {
    var a = (assignments || []).find(function (x) { return sameId(x.id, artwork.assignmentId); });
    return (a && (a.tieuDe || a.name)) || artwork.assignmentName || "Sáng tác tự do";
  }

  var EVENT_TYPES = {
    deadline: { label: "Hạn nộp", cls: "badge-vermilion", color: "var(--vermilion)" },
    grading: { label: "Chấm bài", cls: "badge-indigo", color: "var(--indigo)" },
    lesson: { label: "Bài giảng", cls: "badge-moss", color: "var(--moss)" },
    exhibition: { label: "Triển lãm", cls: "badge-amber", color: "var(--amber)" },
    other: { label: "Khác", cls: "badge-stone", color: "var(--stone)" }
  };

  function eventType(type) {
    return EVENT_TYPES[type] || EVENT_TYPES.other;
  }

  function upcomingEvents(events, limit) {
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    return (events || [])
      .filter(function (e) { return e.date && new Date(e.date) >= today; })
      .sort(function (a, b) { return new Date(a.date) - new Date(b.date); })
      .slice(0, limit || 6);
  }

  return {
    sameId: sameId,
    safeUrl: safeUrl,
    resolveArtworkSrc: resolveArtworkSrc,
    formatDate: formatDate,
    daysSince: daysSince,
    getStatusBadge: getStatusBadge,
    loadDataset: loadDataset,
    computeReviewAvg: computeReviewAvg,
    studentNameOf: studentNameOf,
    assignmentTitleOf: assignmentTitleOf,
    eventType: eventType,
    upcomingEvents: upcomingEvents
  };
})();
