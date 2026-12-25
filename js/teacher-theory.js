/* ============================================================
   ArtCanvas — js/teacher-theory.js
   Quản lý Bài giảng lý thuyết (kết nối db.json /lessons),
   Bài tập tự luận (chế độ Giáo viên / Học sinh dùng thử)
   và Thư viện Tác phẩm Danh họa tham khảo.
   ============================================================ */

"use strict";

(function () {
  var T = window.TeacherCommon;
  var REF_KEY = "artcanvas_teacher_references";
  var PRAC_KEY = "artclass.theoryPractice";

  var allLessons = [];
  var allGenres = [];

  var DEFAULT_REFS = [
    { id: "r5", title: "Thiếu nữ bên hoa huệ", artist: "Tô Ngọc Vân (Việt Nam)", year: "1943", genre: "Màu sắc", imageUrl: "assets/themes/vn-to-ngoc-van-hoa-hue.jpg" },
    { id: "r6", title: "Hai thiếu nữ và em bé", artist: "Tô Ngọc Vân (Việt Nam)", year: "1944", genre: "Bố cục", imageUrl: "assets/themes/vn-to-ngoc-van-hai-thieu-nu.jpg" },
    { id: "r7", title: "Thuyền trên bến Sông Hồng", artist: "Đỗ Đức Thuận (Việt Nam)", year: "Khoảng 1935", genre: "Phối cảnh", imageUrl: "assets/themes/vn-do-duc-thuan-song-hong.jpg" },
    { id: "r8", title: "Đám cưới chuột", artist: "Tranh dân gian Đông Hồ (Việt Nam)", year: "Truyền thống", genre: "Bố cục", imageUrl: "assets/themes/vn-dong-ho-dam-cuoi-chuot.jpg" },
    { id: "r1", title: "Đêm đầy sao (The Starry Night)", artist: "Vincent van Gogh", year: "1889", genre: "Màu sắc", imageUrl: "assets/themes/van-gogh-starry-night.jpg" },
    { id: "r2", title: "Ao hoa súng (Nymphéas)", artist: "Claude Monet", year: "1905", genre: "Màu sắc", imageUrl: "assets/themes/monet-water-lilies.jpg" },
    { id: "r3", title: "Sóng lừng Kanagawa", artist: "Katsushika Hokusai", year: "1831", genre: "Bố cục", imageUrl: "assets/themes/hokusai-great-wave.jpg" },
    { id: "r4", title: "Thiếu nữ đeo khuyên tai ngọc trai", artist: "Johannes Vermeer", year: "1665", genre: "Bố cục", imageUrl: "assets/themes/vermeer-pearl-earring.jpg" }
  ];

  function genreNameOf(id) {
    var g = allGenres.find(function (x) { return T.sameId(x.id, id); });
    return g ? g.ten : "Mỹ thuật";
  }

  /* Bài seed dùng tomTat; bài giáo viên tạo mới dùng moTa. */
  function lessonSummary(l) {
    return l.moTa || l.tomTat || "";
  }

  function populateGenreSelects() {
    var active = allGenres.filter(function (g) { return g.status === "active"; });
    document.getElementById("filter-genre").innerHTML =
      '<option value="">Tất cả học phần</option>' +
      active.map(function (g) { return '<option value="' + escapeHtml(g.id) + '">' + escapeHtml(g.ten) + "</option>"; }).join("");
    /* Kèm cả học phần đã lưu trữ để bài cũ không bị mất genre khi sửa. */
    document.getElementById("lesson-genre").innerHTML =
      allGenres.map(function (g) {
        return '<option value="' + escapeHtml(g.id) + '">' + escapeHtml(g.ten) +
          (g.status === "active" ? "" : " · lưu trữ") + "</option>";
      }).join("");
  }

  /* ---------- Tabs ---------- */
  function initTabs() {
    document.querySelectorAll("[data-tv-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = btn.getAttribute("data-tv-tab");
        document.querySelectorAll("[data-tv-tab]").forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
          b.setAttribute("aria-selected", String(b === btn));
        });
        document.getElementById("panel-lessons").hidden = target !== "lessons";
        document.getElementById("panel-practice").hidden = target !== "practice";
        document.getElementById("panel-references").hidden = target !== "references";
      });
    });
  }

  /* ---------- Tab 1: Lessons (db.json) ---------- */
  function openLessonModal(id) {
    var form = document.getElementById("lesson-form");
    form.reset();
    document.getElementById("lesson-id").value = "";

    if (id) {
      var l = allLessons.find(function (x) { return T.sameId(x.id, id); });
      if (!l) return;
      document.getElementById("lesson-modal-title").textContent = "Chỉnh sửa bài giảng";
      document.getElementById("lesson-id").value = l.id;
      document.getElementById("lesson-title").value = l.tieuDe || "";
      document.getElementById("lesson-genre").value = String(l.genreId || "");
      document.getElementById("lesson-duration").value = l.thoiLuong || "20 phút";
      document.getElementById("lesson-content").value = lessonSummary(l);
      document.getElementById("lesson-goal").value = l.mucTieu || "";
      document.getElementById("lesson-status").value = l.status || "active";
      renderVideoRows(l.videos);
    } else {
      document.getElementById("lesson-modal-title").textContent = "Tạo bài giảng mới";
      document.getElementById("lesson-duration").value = "20 phút";
      renderVideoRows([]);
    }
    openModal("lesson-modal");
  }

  function renderLessons() {
    var s = (document.getElementById("lesson-search").value || "").toLowerCase().trim();
    var g = document.getElementById("filter-genre").value;
    var st = document.getElementById("filter-status").value;

    var filtered = allLessons.filter(function (l) {
      if (g && !T.sameId(l.genreId, g)) return false;
      if (st && l.status !== st) return false;
      if (s && !((l.tieuDe || "") + " " + lessonSummary(l)).toLowerCase().includes(s)) return false;
      return true;
    });

    var tbody = document.getElementById("lessons-tbody");
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="muted" style="text-align:center;padding:24px">Không có bài giảng nào.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(function (l) {
      var fcCount = Array.isArray(l.flashcards) ? l.flashcards.length : 0;
      var qCount = Array.isArray(l.quiz) ? l.quiz.length : 0;
      var vids = lessonVideos(l);
      var videoCell = vids.length
        ? '<a class="badge badge-vermilion" href="' + vids[0].url + '" target="_blank" rel="noopener noreferrer" title="' +
          escapeHtml(vids.map(function (x) { return x.tieuDe || x.videoId; }).join(" · ")) + '">▶ ' + vids.length + "</a>"
        : '<span class="muted small">chưa gắn</span>';
      var statusBadge = l.status === "active"
        ? '<span class="badge badge-moss">Đang dùng</span>'
        : '<span class="badge badge-stone">Lưu trữ</span>';
      return (
        "<tr>" +
          '<td><strong>' + escapeHtml(l.tieuDe) + '</strong><br><span class="muted small">' + escapeHtml(lessonSummary(l).slice(0, 85)) + "</span></td>" +
          '<td><span class="badge badge-indigo">' + escapeHtml(genreNameOf(l.genreId)) + "</span></td>" +
          "<td>" + escapeHtml(l.thoiLuong || "20 phút") + "</td>" +
          '<td class="small">' + fcCount + " thẻ · " + qCount + " câu</td>" +
          "<td>" + videoCell + "</td>" +
          "<td>" + statusBadge + "</td>" +
          '<td><div class="action-group">' +
            '<a class="btn btn-outline btn-sm" href="teacher-assignment.html?fromLesson=' + encodeURIComponent(l.id) + "&lessonTitle=" + encodeURIComponent(l.tieuDe || "") + '">Giao đề thực hành</a>' +
            '<button class="btn btn-outline btn-sm" type="button" data-edit-lesson="' + escapeHtml(l.id) + '">Sửa</button>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-toggle-lesson="' + escapeHtml(l.id) + '">' + (l.status === "archived" ? "Mở" : "Lưu trữ") + "</button>" +
            '<button class="btn btn-danger btn-sm" type="button" data-del-lesson="' + escapeHtml(l.id) + '">Xóa</button>' +
          "</div></td>" +
        "</tr>"
      );
    }).join("");

    tbody.querySelectorAll("[data-edit-lesson]").forEach(function (b) {
      b.addEventListener("click", function () { openLessonModal(b.getAttribute("data-edit-lesson")); });
    });

    tbody.querySelectorAll("[data-toggle-lesson]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-toggle-lesson");
        var l = allLessons.find(function (x) { return T.sameId(x.id, id); });
        if (!l) return;
        var nextStatus = l.status === "archived" ? "active" : "archived";
        apiPatch("lessons/" + encodeURIComponent(id), { status: nextStatus }).then(function () {
          l.status = nextStatus;
          renderLessons();
          showToast(nextStatus === "active" ? "Đã phát hành bài giảng." : "Đã lưu trữ bài giảng.", "success");
        }).catch(function (err) {
          showToast("Lỗi cập nhật: " + err.message, "error");
        });
      });
    });

    tbody.querySelectorAll("[data-del-lesson]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-del-lesson");
        apiDelete("lessons/" + encodeURIComponent(id)).then(function () {
          allLessons = allLessons.filter(function (x) { return !T.sameId(x.id, id); });
          renderLessons();
          showToast("Đã xóa bài giảng.", "info");
        }).catch(function (err) {
          showToast("Lỗi xóa bài: " + err.message, "error");
        });
      });
    });
  }

  function initLessonForm() {
    document.getElementById("btn-new-lesson").addEventListener("click", function () { openLessonModal(); });
    document.getElementById("lesson-search").addEventListener("input", renderLessons);
    document.getElementById("filter-genre").addEventListener("change", renderLessons);
    document.getElementById("filter-status").addEventListener("change", renderLessons);

    document.getElementById("lesson-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var id = document.getElementById("lesson-id").value;
      var gVal = document.getElementById("lesson-genre").value;
      if (!gVal && id) {
        var original = allLessons.find(function (x) { return T.sameId(x.id, id); });
        if (original) gVal = String(original.genreId || "");
      }
      var payload = {
        tieuDe: document.getElementById("lesson-title").value.trim(),
        genreId: Number.isFinite(Number(gVal)) ? Number(gVal) : gVal,
        thoiLuong: document.getElementById("lesson-duration").value.trim() || "20 phút",
        moTa: document.getElementById("lesson-content").value.trim(),
        mucTieu: document.getElementById("lesson-goal").value.trim() || "Nắm vững kiến thức cốt lõi và vận dụng vào bài vẽ.",
        status: document.getElementById("lesson-status").value
      };

      if (!payload.tieuDe || !payload.moTa) {
        showToast("Vui lòng nhập tiêu đề và mô tả nội dung.", "warning");
        return;
      }

      var picked = collectVideos();
      if (picked.invalid.length) {
        showToast("Link không hợp lệ (chỉ nhận YouTube): " + picked.invalid.join(" | "), "error", 6000);
        return;
      }
      payload.tomTat = payload.moTa.slice(0, 300);
      payload.videos = picked.videos;

      if (id) {
        apiPatch("lessons/" + encodeURIComponent(id), payload).then(function (updated) {
          var idx = allLessons.findIndex(function (x) { return T.sameId(x.id, id); });
          if (idx !== -1) allLessons[idx] = updated;
          closeModal("lesson-modal");
          renderLessons();
          showToast("Đã cập nhật bài giảng!", "success");
        }).catch(function (err) {
          showToast("Lỗi lưu: " + err.message, "error");
        });
      } else {
        payload.flashcards = [];
        payload.quiz = [];
        apiPost("lessons", payload).then(function (created) {
          allLessons.push(created);
          closeModal("lesson-modal");
          renderLessons();
          showToast("Đã tạo bài giảng mới!", "success");
        }).catch(function (err) {
          showToast("Lỗi tạo bài: " + err.message, "error");
        });
      }
    });
  }

  /* ---------- Video YouTube tham khảo ---------- */
  var YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
  var YT_HOSTS = ["youtu.be", "youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"];

  /* Danh sách kênh đã kiểm chứng ngày 25/12/2026 qua YouTube oEmbed. */
  var VERIFIED_VIDEOS = [
    { videoId: "sQyquPmATww", tieuDe: "The Rule of Thirds in Art", kenh: "Drawing & Painting - The Virtual Instructor", thoiLuong: "12:41", luotXem: "193K", ngonNgu: "EN", theoChuDe: "Bố cục" },
    { videoId: "VwUZ3PivD6I", tieuDe: "Composition in Art Explained", kenh: "Art with Flo", thoiLuong: "10:35", luotXem: "385K", ngonNgu: "EN", theoChuDe: "Bố cục" },
    { videoId: "mkzMbm1Rm5s", tieuDe: "The Ultimate Beginner's Guide to Art Composition", kenh: "Emily Olson Art", thoiLuong: "45:00", luotXem: "13K", ngonNgu: "EN", theoChuDe: "Bố cục" },
    { videoId: "2QTHs7QSR9o", tieuDe: "Color Theory for Beginners | FREE COURSE", kenh: "Envato Tuts+", thoiLuong: "24:45", luotXem: "479K", ngonNgu: "EN", theoChuDe: "Màu sắc" },
    { videoId: "0UC3SKBWAnI", tieuDe: "MASTER BASIC COLOR THEORY in under 10 min", kenh: "Marc Brunet", thoiLuong: "10:36", luotXem: "109K", ngonNgu: "EN", theoChuDe: "Màu sắc" },
    { videoId: "IF37AWkbcuk", tieuDe: "HỌC VẼ PHỐI CẢNH - Phần 1/3", kenh: "Bill Le", thoiLuong: "6:17", luotXem: "9K", ngonNgu: "VI", theoChuDe: "Phối cảnh" },
    { videoId: "FCsaWiqSEiI", tieuDe: "Linear Perspective Drawing Part 2 | One point Perspective", kenh: "Alphonso Dunn", thoiLuong: "14:08", luotXem: "90K", ngonNgu: "EN", theoChuDe: "Phối cảnh" },
    { videoId: "U4AeG1ec7sY", tieuDe: "Buổi 12: Hướng dẫn vẽ KHỐI CẦU", kenh: "VÕ TẤN THANH (Mỹ thuật CMC)", thoiLuong: "34:43", luotXem: "157K", ngonNgu: "VI", theoChuDe: "Hình họa cơ bản" },
    { videoId: "qUDaikhYc7I", tieuDe: "How to Shade with Only 5 Values", kenh: "Brent Eviston", thoiLuong: "20:21", luotXem: "39K", ngonNgu: "EN", theoChuDe: "Hình họa cơ bản" }
  ];

  function watchUrlOf(videoId) {
    return "https://www.youtube.com/watch?v=" + videoId;
  }

  function verifiedMeta(videoId) {
    return VERIFIED_VIDEOS.find(function (v) { return v.videoId === videoId; }) || null;
  }

  /* Trả về mã video 11 ký tự, hoặc "" nếu link không thuộc YouTube. */
  function parseYouTubeId(raw) {
    var s = String(raw || "").trim();
    if (!s) return "";
    if (YT_ID_RE.test(s)) return s;
    var host = "";
    try {
      host = new URL(s).hostname.toLowerCase().replace(/^www\./, "");
    } catch (_) {
      return "";
    }
    if (YT_HOSTS.indexOf(host) === -1) return "";
    var m = s.match(/(?:v=|youtu\.be\/|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : "";
  }

  function populateVideoSuggest() {
    var select = document.getElementById("video-suggest");
    if (!select) return;
    select.innerHTML = '<option value="">Chọn video đã kiểm chứng…</option>' +
      VERIFIED_VIDEOS.map(function (v) {
        return '<option value="' + v.videoId + '">[' + v.ngonNgu + " · " + v.thoiLuong + "] " +
          escapeHtml(v.tieuDe) + " — " + escapeHtml(v.kenh) + "</option>";
      }).join("");
  }

  function setVideoRowState(row, cls, text) {
    var state = row.querySelector(".tv-video-state");
    state.className = "tv-video-state" + (cls ? " " + cls : "");
    state.textContent = text;
  }

  function verifyVideoRow(row) {
    var id = parseYouTubeId(row.querySelector(".tv-video-url").value);
    delete row._videoMeta;
    if (!id) {
      setVideoRowState(row, "is-bad", "✕ Không phải liên kết YouTube hợp lệ.");
      return;
    }
    var preset = verifiedMeta(id);
    row._videoMeta = preset;
    setVideoRowState(row, preset ? "is-ok" : "", "Đang kiểm tra trên YouTube…");
    fetch("https://www.youtube.com/oembed?url=" + encodeURIComponent(watchUrlOf(id)) + "&format=json")
      .then(function (r) {
        if (!r.ok) throw new Error("http " + r.status);
        return r.json();
      })
      .then(function (d) {
        row._videoMeta = { videoId: id, tieuDe: d.title, kenh: d.author_name, ngonNgu: preset ? preset.ngonNgu : "", thoiLuong: preset ? preset.thoiLuong : "", luotXem: preset ? preset.luotXem : "" };
        setVideoRowState(row, "is-ok", "✓ " + d.title + " — " + d.author_name);
      })
      .catch(function () {
        if (preset) {
          setVideoRowState(row, "is-ok", "✓ " + preset.tieuDe + " — " + preset.kenh + " (danh mục kiểm chứng)");
        } else {
          setVideoRowState(row, "is-warn", "⚠ Định dạng YouTube hợp lệ nhưng chưa xác minh được tiêu đề (máy chưa có mạng?).");
        }
      });
  }

  function addVideoRow(video) {
    var box = document.getElementById("video-rows");
    var row = el(
      '<div class="tv-video-row">' +
        '<input class="form-control tv-video-url" type="text" placeholder="https://www.youtube.com/watch?v=…" autocomplete="off">' +
        '<input class="form-control tv-video-note" type="text" placeholder="Ghi chú: nên xem từ phút nào…" autocomplete="off">' +
        '<button class="btn btn-ghost btn-sm" type="button" data-del-video aria-label="Xóa video">×</button>' +
        '<p class="tv-video-state"></p>' +
      "</div>"
    );
    var v = video || {};
    row.querySelector(".tv-video-url").value = v.url || (v.videoId ? watchUrlOf(v.videoId) : "");
    row.querySelector(".tv-video-note").value = v.ghiChu || "";
    row._videoMeta = v.videoId ? verifiedMeta(v.videoId) : null;
    row.querySelector("[data-del-video]").addEventListener("click", function () {
      row.remove();
      if (!box.children.length) addVideoRow();
    });
    var urlInput = row.querySelector(".tv-video-url");
    urlInput.addEventListener("change", function () { verifyVideoRow(row); });
    urlInput.addEventListener("blur", function () {
      var id = parseYouTubeId(urlInput.value);
      if (id) urlInput.value = watchUrlOf(id);
    });
    box.appendChild(row);
    if (v.videoId) {
      setVideoRowState(row, row._videoMeta ? "is-ok" : "", row._videoMeta
        ? "✓ " + row._videoMeta.tieuDe + " — " + row._videoMeta.kenh
        : "Đang kiểm tra trên YouTube…");
      if (!row._videoMeta) verifyVideoRow(row);
    } else if (urlInput.value) {
      verifyVideoRow(row);
    }
    return row;
  }

  function renderVideoRows(videos) {
    var box = document.getElementById("video-rows");
    box.innerHTML = "";
    var list = Array.isArray(videos) ? videos.filter(function (v) { return v && v.videoId; }) : [];
    if (!list.length) {
      addVideoRow();
      return;
    }
    list.forEach(function (v) { addVideoRow(v); });
  }

  function collectVideos() {
    var videos = [];
    var invalid = [];
    document.querySelectorAll("#video-rows .tv-video-row").forEach(function (row) {
      var raw = (row.querySelector(".tv-video-url").value || "").trim();
      if (!raw) return;
      var id = parseYouTubeId(raw);
      if (!id) {
        invalid.push(raw.slice(0, 42));
        return;
      }
      var meta = row._videoMeta || verifiedMeta(id) || {};
      videos.push({
        videoId: id,
        url: watchUrlOf(id),
        tieuDe: meta.tieuDe || "",
        kenh: meta.kenh || "",
        thoiLuong: meta.thoiLuong || "",
        luotXem: meta.luotXem || "",
        ngonNgu: meta.ngonNgu || "",
        lyDo: meta.lyDo || (meta.kenh ? "Kênh nghệ thuật uy tín, đã xác minh qua YouTube oEmbed" : ""),
        ghiChu: (row.querySelector(".tv-video-note").value || "").trim()
      });
    });
    return { videos: videos, invalid: invalid };
  }

  function lessonVideos(lesson) {
    return (Array.isArray(lesson.videos) ? lesson.videos : []).filter(function (v) {
      return v && YT_ID_RE.test(String(v.videoId || ""));
    });
  }

  function initVideoTools() {
    populateVideoSuggest();
    document.getElementById("btn-add-video").addEventListener("click", function () {
      addVideoRow();
      document.querySelector("#video-rows .tv-video-row:last-child .tv-video-url").focus();
    });
    document.getElementById("video-suggest").addEventListener("change", function (e) {
      var id = e.target.value;
      if (!id) return;
      var preset = verifiedMeta(id);
      var rows = document.querySelectorAll("#video-rows .tv-video-row");
      var last = rows.length ? rows[rows.length - 1] : null;
      if (last && !last.querySelector(".tv-video-url").value.trim()) {
        last.querySelector(".tv-video-url").value = watchUrlOf(id);
        verifyVideoRow(last);
      } else {
        addVideoRow(preset);
      }
      e.target.value = "";
    });
  }

  /* ---------- Tab 2: Practice (Bài tập tự luận) ---------- */
  function loadPractice() {
    try {
      var raw = localStorage.getItem(PRAC_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    var seed = {
      assignments: [
        {
          id: "p1",
          title: "Phân tích Đêm đầy sao & Quy tắc tương phản nóng – lạnh",
          instructions: "Trả lời ngắn gọn từ 3–5 câu cho mỗi ý.",
          state: "published",
          questions: [
            { topic: "Lý thuyết màu", prompt: "Van Gogh đã dùng cặp màu bổ túc nào để vầng trăng nổi bật giữa bầu trời đêm?", points: 5 },
            { topic: "Bố cục thị giác", prompt: "Cây bách tối ở phía trái có tác dụng gì đối với điểm nhìn của người xem?", points: 5 }
          ]
        }
      ],
      submissions: []
    };
    try { localStorage.setItem(PRAC_KEY, JSON.stringify(seed)); } catch (_) {}
    return seed;
  }

  function savePractice(data) {
    try { localStorage.setItem(PRAC_KEY, JSON.stringify(data)); } catch (_) {}
  }

  function initPractice() {
    var mode = "teacher";
    var studentCode = "";
    var listEl = document.getElementById("practice-list");
    var toolbarEl = document.getElementById("practice-actions");

    function renderPractice() {
      var data = loadPractice();
      toolbarEl.innerHTML = "";
      listEl.innerHTML = "";

      if (mode === "teacher") {
        var addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "btn btn-primary btn-sm";
        addBtn.textContent = "+ Soạn bài tập tự luận";
        addBtn.addEventListener("click", function () { openPracticeCreateModal(); });
        toolbarEl.appendChild(addBtn);
      } else {
        var wrap = document.createElement("form");
        wrap.className = "action-group";
        wrap.innerHTML =
          '<input class="form-control" id="prac-student-code" placeholder="Nhập mã HS (VD: HS01)" value="' + escapeHtml(studentCode) + '" style="width:200px">' +
          '<button class="btn btn-indigo btn-sm" type="submit">Xem bài tập</button>';
        wrap.addEventListener("submit", function (e) {
          e.preventDefault();
          studentCode = (document.getElementById("prac-student-code").value || "").trim().toUpperCase();
          renderPractice();
        });
        toolbarEl.appendChild(wrap);
        if (!studentCode) {
          listEl.innerHTML = '<div class="state-empty"><p class="state-title">Chế độ xem thử Học sinh</p><p class="state-note">Nhập mã học sinh bất kỳ (VD: HS01) để thử làm bài và xem kết quả.</p></div>';
          return;
        }
      }

      var items = data.assignments.filter(function (a) { return mode === "teacher" || a.state !== "draft"; });
      if (!items.length) {
        listEl.innerHTML = '<div class="state-empty"><p class="state-title">Chưa có bài tập lý thuyết</p><p class="state-note">Tạo đề mới ở chế độ Giáo viên.</p></div>';
        return;
      }

      items.forEach(function (a) {
        var totalPts = a.questions.reduce(function (s, q) { return s + Number(q.points || 0); }, 0);
        var subs = data.submissions.filter(function (s) { return s.assignmentId === a.id; });
        var stateLabel = a.state === "draft" ? "Bản nháp" : (a.state === "published" ? "Đang nhận bài" : "Đã đóng");
        var badgeCls = a.state === "published" ? "badge-moss" : "badge-stone";

        var card = document.createElement("article");
        card.className = "tv-practice-item";
        card.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
            "<h3>" + escapeHtml(a.title) + "</h3>" +
            '<span class="badge ' + badgeCls + '">' + stateLabel + " · " + a.questions.length + " câu (" + totalPts + "đ)</span>" +
          "</div>" +
          (a.instructions ? '<p class="muted small" style="margin:0">' + escapeHtml(a.instructions) + "</p>" : "") +
          '<div class="action-group" data-prac-btns></div>';

        var btns = card.querySelector("[data-prac-btns]");
        if (mode === "teacher") {
          if (a.state === "draft") {
            var pubBtn = document.createElement("button");
            pubBtn.type = "button";
            pubBtn.className = "btn btn-primary btn-sm";
            pubBtn.textContent = "Giao bài";
            pubBtn.addEventListener("click", function () {
              a.state = "published";
              savePractice(data);
              renderPractice();
              showToast("Đã giao bài tập.", "success");
            });
            btns.appendChild(pubBtn);
          } else if (a.state === "published") {
            var closeBtn = document.createElement("button");
            closeBtn.type = "button";
            closeBtn.className = "btn btn-outline btn-sm";
            closeBtn.textContent = "Đóng nhận bài";
            closeBtn.addEventListener("click", function () {
              a.state = "closed";
              savePractice(data);
              renderPractice();
            });
            btns.appendChild(closeBtn);
          }
          var info = document.createElement("span");
          info.className = "muted small";
          info.textContent = subs.length + " bài nộp";
          btns.appendChild(info);
        } else {
          var sub = subs.find(function (s) { return s.code === studentCode; });
          if (sub) {
            var doneTag = document.createElement("span");
            doneTag.className = "badge badge-moss";
            doneTag.textContent = "Đã nộp bài (" + studentCode + ")";
            btns.appendChild(doneTag);
          } else if (a.state === "published") {
            var doBtn = document.createElement("button");
            doBtn.type = "button";
            doBtn.className = "btn btn-primary btn-sm";
            doBtn.textContent = "Làm bài ngay";
            doBtn.addEventListener("click", function () { openPracticeAnswerModal(a, studentCode); });
            btns.appendChild(doBtn);
          }
        }

        listEl.appendChild(card);
      });
    }

    function openPracticeCreateModal() {
      var body = document.getElementById("practice-modal-body");
      document.getElementById("practice-modal-title").textContent = "Soạn bài tập tự luận mới";
      body.innerHTML =
        '<form id="prac-create-form">' +
          '<div class="form-group"><label for="pc-title">Tên bài tập *</label><input class="form-control" id="pc-title" required placeholder="VD: Phân tích màu sắc trong tranh Ấn tượng"></div>' +
          '<div class="form-group"><label for="pc-inst">Hướng dẫn</label><input class="form-control" id="pc-inst" placeholder="Trả lời ngắn gọn 3–5 câu"></div>' +
          '<div class="form-group"><label for="pc-q1">Câu hỏi 1 *</label><textarea class="form-control" id="pc-q1" required placeholder="Nhập nội dung câu hỏi tự luận…"></textarea></div>' +
          '<div class="action-group" style="justify-content:flex-end"><button class="btn btn-outline btn-sm" type="button" data-modal-close>Hủy</button><button class="btn btn-primary btn-sm" type="submit">Lưu &amp; Giao bài</button></div>' +
        "</form>";
      openModal("practice-modal");
      document.getElementById("prac-create-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var data = loadPractice();
        data.assignments.unshift({
          id: "p-" + Date.now(),
          title: document.getElementById("pc-title").value.trim(),
          instructions: document.getElementById("pc-inst").value.trim(),
          state: "published",
          questions: [{ topic: "Lý thuyết mỹ thuật", prompt: document.getElementById("pc-q1").value.trim(), points: 10 }]
        });
        savePractice(data);
        closeModal("practice-modal");
        renderPractice();
        showToast("Đã tạo và giao bài tập!", "success");
      });
    }

    function openPracticeAnswerModal(assignment, code) {
      var body = document.getElementById("practice-modal-body");
      document.getElementById("practice-modal-title").textContent = assignment.title;
      body.innerHTML =
        '<form id="prac-ans-form">' +
          assignment.questions.map(function (q, idx) {
            return '<fieldset class="tv-practice-fieldset"><legend>Câu ' + (idx + 1) + " · " + q.points + "đ</legend><p style='margin:0 0 8px'>" + escapeHtml(q.prompt) + '</p><textarea class="form-control" data-ans-idx="' + idx + '" required placeholder="Nhập câu trả lời…"></textarea></fieldset>';
          }).join("") +
          '<div class="action-group" style="justify-content:flex-end"><button class="btn btn-outline btn-sm" type="button" data-modal-close>Hủy</button><button class="btn btn-primary btn-sm" type="submit">Nộp bài (' + escapeHtml(code) + ")</button></div>" +
        "</form>";
      openModal("practice-modal");
      document.getElementById("prac-ans-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var data = loadPractice();
        var ans = Array.from(body.querySelectorAll("[data-ans-idx]")).map(function (t) { return t.value.trim(); });
        data.submissions.push({ assignmentId: assignment.id, code: code, answers: ans, submittedAt: new Date().toISOString() });
        savePractice(data);
        closeModal("practice-modal");
        renderPractice();
        showToast("Đã nộp bài thử thành công!", "success");
      });
    }

    document.querySelectorAll("[data-prac-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        mode = btn.getAttribute("data-prac-mode");
        document.querySelectorAll("[data-prac-mode]").forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
        });
        renderPractice();
      });
    });

    renderPractice();
  }

  /* ---------- Tab 3: References (Thư viện Danh họa) ---------- */
  function loadRefs() {
    try {
      var raw = localStorage.getItem(REF_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          var seen = {};
          parsed.forEach(function (item) { if (item && item.id) seen[item.id] = true; });
          var missing = DEFAULT_REFS.filter(function (item) { return !seen[item.id]; });
          if (missing.length) {
            var merged = missing.concat(parsed);
            try { localStorage.setItem(REF_KEY, JSON.stringify(merged)); } catch (_) {}
            return merged;
          }
          return parsed;
        }
      }
    } catch (_) {}
    try { localStorage.setItem(REF_KEY, JSON.stringify(DEFAULT_REFS)); } catch (_) {}
    return DEFAULT_REFS.slice();
  }

  function renderRefs() {
    var grid = document.getElementById("ref-grid");
    var refs = loadRefs();
    grid.innerHTML = refs.map(function (r) {
      return (
        '<article class="tv-ref-card">' +
          '<img class="tv-ref-thumb" src="' + escapeHtml(T.safeUrl(r.imageUrl)) + '" alt="' + escapeHtml(r.title) + '" loading="lazy">' +
          '<div class="tv-ref-body">' +
            '<span class="badge badge-indigo" style="align-self:flex-start">' + escapeHtml(r.genre || "Mỹ thuật") + "</span>" +
            '<h3 style="font-size:16px;margin:4px 0 2px">' + escapeHtml(r.title) + "</h3>" +
            '<p class="muted small" style="margin:0">' + escapeHtml(r.artist) + " · " + escapeHtml(r.year) + "</p>" +
          "</div>" +
        "</article>"
      );
    }).join("");
  }

  function initRefForm() {
    document.getElementById("btn-add-ref").addEventListener("click", function () {
      document.getElementById("ref-form").reset();
      openModal("ref-modal");
    });
    document.getElementById("ref-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var title = document.getElementById("ref-title").value.trim();
      var artist = document.getElementById("ref-artist").value.trim();
      var year = document.getElementById("ref-year").value.trim();
      var url = document.getElementById("ref-url").value.trim();
      var genre = document.getElementById("ref-genre").value;
      if (!title || !artist || !url) return;
      var list = loadRefs();
      list.unshift({ id: "r-" + Date.now(), title: title, artist: artist, year: year || "—", genre: genre, imageUrl: url });
      try { localStorage.setItem(REF_KEY, JSON.stringify(list)); } catch (_) {}
      closeModal("ref-modal");
      renderRefs();
      showToast("Đã thêm tác phẩm tham khảo.", "success");
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initTabs();
    initVideoTools();
    initLessonForm();
    initPractice();
    initRefForm();
    renderRefs();
    T.loadDataset().then(function (data) {
      allLessons = data.lessons;
      allGenres = data.genres;
      populateGenreSelects();
      renderLessons();
    });
  });
})();
