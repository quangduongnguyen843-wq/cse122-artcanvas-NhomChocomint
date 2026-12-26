/* ============================================================
   ArtCanvas — js/student-dashboard.js
   Góc học tập: KPI, Flashcard 3D, Quiz có giải thích, Bài giảng chi tiết + SVG.
   ============================================================ */
"use strict";

(function () {
  var user = getCurrentUser();
  var studentId = user && user.role === "student" && user.id != null ? user.id : 4;
  var sameId = function (a, b) { return a != null && b != null && String(a) === String(b); };

  var allLessons = [];
  var allGenres = [];
  var allAssignments = [];
  var allArtworks = [];

  var flashcardData = [];
  var flashcardIndex = 0;

  var quizData = [];
  var quizIndex = 0;
  var quizAnswered = false;
  var quizCorrectCount = 0;
  var quizAttempted = 0;
  var activeModalLessonId = null;

  document.addEventListener("DOMContentLoaded", function () {
    renderGreeting();
    loadAll();
    if (window.ArtAiAdvisor) {
      window.ArtAiAdvisor.mount({ containerId: "student-ai-advisor", mode: "student" });
    }
  });

  function renderGreeting() {
    var heading = document.getElementById("dashboard-greeting");
    if (user && user.role === "student" && user.hoTen) {
      heading.textContent = "Chào " + user.hoTen + " — Góc học tập";
    }
  }

  function loadAll() {
    Promise.all([
      apiGet("lessons", { status: "active" }).catch(function () { return []; }),
      apiGet("genres", { status: "active" }).catch(function () { return []; }),
      apiGet("assignments", { status: "active" }).catch(function () { return []; }),
      apiGet("artworks").catch(function () { return []; })
    ]).then(function (results) {
      allLessons = results[0] || [];
      allGenres = results[1] || [];
      allAssignments = results[2] || [];
      allArtworks = (results[3] || []).filter(function (a) { return sameId(a.studentId, studentId); });

      renderKPIs();
      initFlashcards();
      initQuiz();
      renderLessonList();
      renderAssignmentList();
      bindLessonModalActions();
    });
  }

  /* ---------- KPIs ---------- */
  function renderKPIs() {
    var gradedArtworks = allArtworks.filter(function (a) { return a.diem != null; });
    var avg = gradedArtworks.length
      ? (gradedArtworks.reduce(function (s, a) { return s + Number(a.diem); }, 0) / gradedArtworks.length).toFixed(1)
      : "—";

    var totalCards = allLessons.reduce(function (s, l) { return s + (l.flashcards ? l.flashcards.length : 0); }, 0);
    var totalQuiz = allLessons.reduce(function (s, l) { return s + (l.quiz ? l.quiz.length : 0); }, 0);

    setText("kpi-lessons", allLessons.length);
    setText("kpi-lessons-sub", totalCards + " flashcard · " + totalQuiz + " câu hỏi");
    setText("kpi-avg", avg);
    setText("kpi-avg-sub", gradedArtworks.length + " tác phẩm đã chấm");
    setText("kpi-artworks", allArtworks.length);
    setText("kpi-artworks-sub", allArtworks.filter(function (a) { return a.status === "draft"; }).length + " bản nháp");
    setText("kpi-assignments", allAssignments.length);
    setText("kpi-assignments-sub", allAssignments.filter(function (a) { return new Date(a.hanNop) > new Date(); }).length + " còn hạn nộp");
  }

  /* ---------- Flashcard ---------- */
  function initFlashcards() {
    var select = document.getElementById("flashcard-lesson-select");
    select.innerHTML = "";
    var lessonsWithCards = allLessons.filter(function (l) {
      return Array.isArray(l.flashcards) && l.flashcards.length > 0;
    });

    if (lessonsWithCards.length === 0) {
      setText("flashcard-front-text", "Chưa có thẻ ghi nhớ nào.");
      setText("flashcard-counter", "0 / 0");
      return;
    }

    lessonsWithCards.forEach(function (lesson) {
      var opt = document.createElement("option");
      opt.value = String(lesson.id);
      opt.textContent = lesson.tieuDe + " (" + lesson.flashcards.length + " thẻ)";
      select.appendChild(opt);
    });

    select.addEventListener("change", function () {
      loadFlashcardsForLesson(select.value);
    });

    loadFlashcardsForLesson(lessonsWithCards[0].id);

    var card = document.getElementById("sv-flashcard");
    var toggleFlip = function () { card.classList.toggle("is-flipped"); };
    card.addEventListener("click", toggleFlip);
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleFlip();
      }
    });
    document.getElementById("flashcard-flip").addEventListener("click", toggleFlip);

    document.getElementById("flashcard-prev").addEventListener("click", function () {
      if (flashcardData.length === 0) return;
      flashcardIndex = (flashcardIndex - 1 + flashcardData.length) % flashcardData.length;
      showCurrentFlashcard();
    });
    document.getElementById("flashcard-next").addEventListener("click", function () {
      if (flashcardData.length === 0) return;
      flashcardIndex = (flashcardIndex + 1) % flashcardData.length;
      showCurrentFlashcard();
    });
  }

  function loadFlashcardsForLesson(lessonId) {
    var lesson = allLessons.find(function (l) { return sameId(l.id, lessonId); });
    var card = document.getElementById("sv-flashcard");
    card.classList.remove("is-flipped");

    if (!lesson || !Array.isArray(lesson.flashcards) || lesson.flashcards.length === 0) {
      flashcardData = [];
      setText("flashcard-front-text", "Bài học này chưa có thẻ.");
      setText("flashcard-back-text", "—");
      setText("flashcard-counter", "0 / 0");
      return;
    }

    var genre = allGenres.find(function (g) { return sameId(g.id, lesson.genreId); });
    setText("flashcard-front-label", genre ? "Câu hỏi · " + genre.ten : "Câu hỏi");
    flashcardData = lesson.flashcards;
    flashcardIndex = 0;
    showCurrentFlashcard();
  }

  function showCurrentFlashcard() {
    var card = document.getElementById("sv-flashcard");
    card.classList.remove("is-flipped");
    if (flashcardData.length === 0) return;
    var fc = flashcardData[flashcardIndex];
    setText("flashcard-front-text", fc.matTruoc);
    setText("flashcard-back-text", fc.matSau);
    setText("flashcard-counter", (flashcardIndex + 1) + " / " + flashcardData.length);
  }

  /* ---------- Quiz ---------- */
  function initQuiz() {
    var select = document.getElementById("quiz-lesson-select");
    select.innerHTML = "";
    var lessonsWithQuiz = allLessons.filter(function (l) {
      return Array.isArray(l.quiz) && l.quiz.length > 0;
    });

    if (lessonsWithQuiz.length === 0) {
      setText("quiz-question", "Chưa có câu hỏi trắc nghiệm.");
      document.getElementById("quiz-options").innerHTML = "";
      return;
    }

    lessonsWithQuiz.forEach(function (lesson) {
      var opt = document.createElement("option");
      opt.value = String(lesson.id);
      opt.textContent = lesson.tieuDe + " (" + lesson.quiz.length + " câu)";
      select.appendChild(opt);
    });

    select.addEventListener("change", function () {
      loadQuizForLesson(select.value);
    });

    loadQuizForLesson(lessonsWithQuiz[0].id);

    document.getElementById("quiz-reset").addEventListener("click", function () {
      renderQuizQuestion();
    });
    document.getElementById("quiz-next").addEventListener("click", function () {
      quizIndex = (quizIndex + 1) % quizData.length;
      renderQuizQuestion();
    });
  }

  function loadQuizForLesson(lessonId) {
    var lesson = allLessons.find(function (l) { return sameId(l.id, lessonId); });
    quizCorrectCount = 0;
    quizAttempted = 0;
    updateQuizScoreBadge();

    if (!lesson || !Array.isArray(lesson.quiz) || lesson.quiz.length === 0) {
      quizData = [];
      setText("quiz-progress", "0 câu");
      setText("quiz-question", "Bài học này chưa có câu hỏi.");
      document.getElementById("quiz-options").innerHTML = "";
      document.getElementById("quiz-explain").hidden = true;
      return;
    }
    quizData = lesson.quiz;
    quizIndex = 0;
    renderQuizQuestion();
  }

  function updateQuizScoreBadge() {
    setText("quiz-score-badge", "Đúng: " + quizCorrectCount + " / " + quizAttempted);
  }

  function renderQuizQuestion() {
    quizAnswered = false;
    var feedback = document.getElementById("quiz-feedback");
    var explain = document.getElementById("quiz-explain");
    feedback.hidden = true;
    explain.hidden = true;
    explain.textContent = "";
    document.getElementById("quiz-reset").hidden = true;
    document.getElementById("quiz-next").hidden = true;

    if (quizData.length === 0) return;
    var q = quizData[quizIndex];
    setText("quiz-progress", "Câu " + (quizIndex + 1) + " / " + quizData.length);
    setText("quiz-question", q.cauHoi);

    var container = document.getElementById("quiz-options");
    container.innerHTML = "";
    var keys = ["A", "B", "C", "D", "E", "F"];

    q.luaChon.forEach(function (choice, i) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-option";
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", "false");
      btn.innerHTML = '<span class="option-key">' + keys[i] + "</span><span>" + escapeHtmlLocal(choice) + "</span>";
      btn.addEventListener("click", function () {
        handleQuizAnswer(i, q, btn, container);
      });
      container.appendChild(btn);
    });
  }

  function handleQuizAnswer(chosen, q, btn, container) {
    if (quizAnswered) return;
    quizAnswered = true;
    quizAttempted += 1;

    var buttons = container.querySelectorAll(".quiz-option");
    buttons.forEach(function (b, i) {
      b.disabled = true;
      if (i === q.dapAnDung) b.classList.add("is-correct");
    });

    var isCorrect = chosen === q.dapAnDung;
    if (isCorrect) quizCorrectCount += 1;
    updateQuizScoreBadge();

    btn.classList.add("is-selected");
    btn.setAttribute("aria-checked", "true");
    if (!isCorrect) btn.classList.add("is-wrong");

    var feedback = document.getElementById("quiz-feedback");
    feedback.hidden = false;
    feedback.textContent = isCorrect
      ? "Chính xác! Bạn nắm rất vững phần này."
      : "Chưa đúng. Đáp án đúng là ô được tô xanh.";
    feedback.className = "quiz-feedback " + (isCorrect ? "is-ok" : "is-no");

    if (q.giaiThich) {
      var explain = document.getElementById("quiz-explain");
      explain.hidden = false;
      explain.innerHTML = "<strong>Giải thích:</strong> " + escapeHtmlLocal(q.giaiThich);
    }

    showToast(isCorrect ? "Trả lời đúng!" : "Xem phần giải thích bên dưới nhé.", isCorrect ? "success" : "warning");

    document.getElementById("quiz-reset").hidden = false;
    document.getElementById("quiz-next").hidden = quizData.length <= 1;
  }

  /* ---------- Lesson list & Detailed Reader Modal ---------- */
  function renderLessonList() {
    var genreFilter = document.getElementById("lesson-genre-filter");
    genreFilter.innerHTML = '<option value="">Tất cả học phần</option>';
    allGenres.forEach(function (g) {
      var opt = document.createElement("option");
      opt.value = String(g.id);
      opt.textContent = g.ten;
      genreFilter.appendChild(opt);
    });

    genreFilter.addEventListener("change", function () {
      renderLessons(genreFilter.value);
    });

    renderLessons("");
  }

  function renderLessons(genreId) {
    var container = document.getElementById("lesson-list");
    container.innerHTML = "";
    var filtered = genreId
      ? allLessons.filter(function (l) { return sameId(l.genreId, genreId); })
      : allLessons;

    if (filtered.length === 0) {
      container.innerHTML = '<div class="state-empty" style="grid-column:1/-1"><span class="state-icon" aria-hidden="true">◌</span><p class="state-title">Không có bài học</p><p class="state-note">Học phần này chưa có bài giảng được phát hành.</p></div>';
      return;
    }

    filtered.forEach(function (lesson) {
      var genre = allGenres.find(function (g) { return sameId(g.id, lesson.genreId); });
      var card = document.createElement("article");
      card.className = "sv-lesson-card";

      var badgeHtml = genre
        ? '<span class="badge badge-indigo">' + escapeHtmlLocal(genre.ten) + "</span>"
        : '<span class="badge badge-stone">Mỹ thuật</span>';
      var duration = lesson.thoiLuong ? '<span class="muted small">' + escapeHtmlLocal(lesson.thoiLuong) + "</span>" : "";
      var cardCount = (lesson.flashcards ? lesson.flashcards.length : 0) + " flashcard";
      var quizCount = (lesson.quiz ? lesson.quiz.length : 0) + " câu hỏi";
      var videoCount = lessonVideos(lesson).length;
      var hasVi = lessonVideos(lesson).some(function (v) { return v.ngonNgu === "VI"; });

      card.innerHTML =
        "<div>" +
          '<div class="sv-lesson-top">' + badgeHtml + duration + "</div>" +
          '<h3 class="sv-lesson-title">' + escapeHtmlLocal(lesson.tieuDe) + "</h3>" +
          '<p class="sv-lesson-desc">' + escapeHtmlLocal(lesson.tomTat) + "</p>" +
          '<div class="sv-lesson-meta">' +
            '<span class="badge badge-stone">' + cardCount + "</span>" +
            '<span class="badge badge-stone">' + quizCount + "</span>" +
            (videoCount ? '<span class="badge badge-vermilion">▶ ' + videoCount + " video" + (hasVi ? " · có VI" : "") + "</span>" : "") +
          "</div>" +
        "</div>" +
        '<div class="sv-lesson-foot">' +
          '<span class="small-caps">Cập nhật: ' + escapeHtmlLocal(formatDate(lesson.updatedAt)) + "</span>" +
          '<button class="btn btn-primary btn-sm" type="button" data-open-lesson="' + escapeHtmlLocal(lesson.id) + '">Học bài chi tiết →</button>' +
        "</div>";

      container.appendChild(card);
    });

    container.querySelectorAll("[data-open-lesson]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openLessonModal(btn.getAttribute("data-open-lesson"));
      });
    });
  }

  /* ---------- Video YouTube tham khảo (chỉ phát từ mã video đã kiểm chứng) ---------- */
  var YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

  function lessonVideos(lesson) {
    return (Array.isArray(lesson.videos) ? lesson.videos : []).filter(function (v) {
      return v && YT_ID_RE.test(String(v.videoId || ""));
    });
  }

  function videoSectionHtml(lesson) {
    var vids = lessonVideos(lesson);
    if (!vids.length) return "";
    return '<div class="sv-lesson-section"><h4>Video tham khảo (' + vids.length + ')</h4><div class="sv-video-grid">' +
      vids.map(function (v) {
        var bits = [];
        if (v.kenh) bits.push(escapeHtmlLocal(v.kenh));
        if (v.thoiLuong) bits.push(escapeHtmlLocal(v.thoiLuong));
        if (v.ngonNgu) bits.push(escapeHtmlLocal(v.ngonNgu === "VI" ? "Tiếng Việt" : "Tiếng Anh"));
        if (v.luotXem) bits.push(escapeHtmlLocal(v.luotXem) + " lượt xem");
        return '<article class="sv-video-card">' +
            '<button class="sv-video-thumb" type="button" data-video-id="' + v.videoId + '"' +
              ' aria-label="Phát video: ' + escapeHtmlLocal(v.tieuDe || v.videoId) + '">' +
              '<img class="sv-video-poster" src="https://i.ytimg.com/vi/' + v.videoId + '/hqdefault.jpg" alt="" loading="lazy">' +
              '<span class="sv-video-play" aria-hidden="true">▶</span>' +
              (v.thoiLuong ? '<span class="sv-video-dur">' + escapeHtmlLocal(v.thoiLuong) + "</span>" : "") +
            "</button>" +
            '<div class="sv-video-meta">' +
              '<p class="sv-video-title">' + escapeHtmlLocal(v.tieuDe || "Video YouTube") + "</p>" +
              '<p class="sv-video-chan">' + bits.join(" · ") + "</p>" +
              (v.lyDo ? '<p class="sv-video-why">' + escapeHtmlLocal(v.lyDo) + "</p>" : "") +
              (v.ghiChu ? '<p class="sv-video-note">' + escapeHtmlLocal(v.ghiChu) + "</p>" : "") +
              '<a class="sv-video-out" href="https://www.youtube.com/watch?v=' + v.videoId + '" target="_blank" rel="noopener noreferrer">Mở trên YouTube ↗</a>' +
            "</div>" +
          "</article>";
      }).join("") + "</div></div>";
  }

  function bindVideoPlayers(scope) {
    scope.querySelectorAll(".sv-video-thumb").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-video-id");
        if (!YT_ID_RE.test(String(id || ""))) return;
        var frame = document.createElement("div");
        frame.className = "sv-video-frame";
        frame.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + id +
          '?autoplay=1&rel=0&modestbranding=1" title="Video tham khảo YouTube" loading="lazy" allowfullscreen' +
          ' allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe>';
        btn.replaceWith(frame);
      });
    });
  }

  function buildLessonSvg(type) {
    if (type === "rule-of-thirds") {
      return {
        svg:
          '<svg viewBox="0 0 360 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Minh họa lưới một phần ba và 4 điểm mạnh">' +
            '<rect x="10" y="10" width="340" height="180" fill="#FFFFFF" stroke="#292524" stroke-width="2"/>' +
            '<rect x="10" y="130" width="340" height="60" fill="#EDF3E2"/>' +
            '<line x1="123" y1="10" x2="123" y2="190" stroke="#C2410C" stroke-width="1.5" stroke-dasharray="5 4"/>' +
            '<line x1="237" y1="10" x2="237" y2="190" stroke="#C2410C" stroke-width="1.5" stroke-dasharray="5 4"/>' +
            '<line x1="10" y1="70" x2="350" y2="70" stroke="#C2410C" stroke-width="1.5" stroke-dasharray="5 4"/>' +
            '<line x1="10" y1="130" x2="350" y2="130" stroke="#1E3A5F" stroke-width="2"/>' +
            '<ellipse cx="237" cy="118" rx="22" ry="30" fill="#1E3A5F" opacity="0.88"/>' +
            '<rect x="228" y="84" width="18" height="10" rx="2" fill="#C2410C"/>' +
            '<circle cx="123" cy="70" r="5" fill="#C2410C"/><circle cx="237" cy="70" r="6" fill="#C2410C"/>' +
            '<circle cx="123" cy="130" r="5" fill="#C2410C"/><circle cx="237" cy="130" r="5" fill="#C2410C"/>' +
            '<text x="18" y="124" font-size="11" fill="#1E3A5F" font-family="Inter, sans-serif">Đường chân trời (1/3 dưới)</text>' +
            '<text x="246" y="74" font-size="11" fill="#C2410C" font-family="Inter, sans-serif">Điểm mạnh</text>' +
            '<text x="24" y="96" font-size="11" fill="#57534E" font-family="Inter, sans-serif">Khoảng thở bên trái</text>' +
          "</svg>",
        caption: "Sơ đồ 1: Chủ thể đặt tại giao điểm phải (237, 130) kết hợp đường chân trời ở vạch 1/3 dưới."
      };
    }
    if (type === "color-wheel") {
      return {
        svg:
          '<svg viewBox="0 0 360 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Minh họa vòng thuần sắc và tỷ lệ 60-30-10">' +
            '<circle cx="95" cy="100" r="68" fill="#FAF8F5" stroke="#292524" stroke-width="1.5"/>' +
            '<circle cx="95" cy="48" r="14" fill="#F2C14E"/><circle cx="140" cy="74" r="14" fill="#6B8F71"/>' +
            '<circle cx="140" cy="126" r="14" fill="#3F6212"/><circle cx="95" cy="152" r="14" fill="#1E3A5F"/>' +
            '<circle cx="50" cy="126" r="14" fill="#5C6E91"/><circle cx="50" cy="74" r="14" fill="#C2410C"/>' +
            '<path d="M95 152 A52 52 0 0 1 50 126" fill="none" stroke="#1E3A5F" stroke-width="3"/>' +
            '<line x1="95" y1="152" x2="95" y2="48" stroke="#C2410C" stroke-width="1.5" stroke-dasharray="4 3"/>' +
            '<text x="192" y="42" font-size="12" font-weight="700" fill="#1C1917" font-family="Inter, sans-serif">Quy tắc tỷ lệ 60 – 30 – 10</text>' +
            '<rect x="192" y="56" width="150" height="28" fill="#A3C1AD" stroke="#292524"/>' +
            '<text x="198" y="75" font-size="11" font-weight="700" fill="#1C1917" font-family="Inter, sans-serif">60% Chủ đạo (dịu mắt)</text>' +
            '<rect x="192" y="94" width="95" height="28" fill="#1E3A5F" stroke="#292524"/>' +
            '<text x="198" y="113" font-size="11" font-weight="700" fill="#FFFFFF" font-family="Inter, sans-serif">30% Phụ</text>' +
            '<rect x="192" y="132" width="44" height="28" fill="#C2410C" stroke="#292524"/>' +
            '<text x="244" y="151" font-size="11" font-weight="700" fill="#C2410C" font-family="Inter, sans-serif">10% Điểm nhấn</text>' +
          "</svg>",
        caption: "Sơ đồ 2: Các màu liền kề tạo hòa sắc tương đồng; cặp đối diện tạo tương phản bổ túc ở phần 10% điểm nhấn."
      };
    }
    if (type === "one-point-perspective") {
      return {
        svg:
          '<svg viewBox="0 0 360 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Minh họa phối cảnh một điểm tụ">' +
            '<rect x="10" y="10" width="340" height="180" fill="#FFFFFF" stroke="#292524" stroke-width="2"/>' +
            '<line x1="10" y1="78" x2="350" y2="78" stroke="#1E3A5F" stroke-width="1.8" stroke-dasharray="6 4"/>' +
            '<line x1="70" y1="190" x2="180" y2="78" stroke="#1E3A5F" stroke-width="1.6"/>' +
            '<line x1="290" y1="190" x2="180" y2="78" stroke="#1E3A5F" stroke-width="1.6"/>' +
            '<line x1="10" y1="20" x2="180" y2="78" stroke="#A8A29E" stroke-width="1.2" stroke-dasharray="4 3"/>' +
            '<line x1="350" y1="20" x2="180" y2="78" stroke="#A8A29E" stroke-width="1.2" stroke-dasharray="4 3"/>' +
            '<polygon points="105,155 135,124 135,70 105,60" fill="#FBEDE4" stroke="#C2410C" stroke-width="1.5"/>' +
            '<rect x="70" y="60" width="35" height="95" fill="#FFFFFF" stroke="#292524" stroke-width="1.5"/>' +
            '<circle cx="180" cy="78" r="6" fill="#C2410C"/>' +
            '<text x="190" y="72" font-size="11" font-weight="700" fill="#C2410C" font-family="Inter, sans-serif">Điểm tụ (VP)</text>' +
            '<text x="18" y="93" font-size="11" fill="#1E3A5F" font-family="Inter, sans-serif">Đường chân trời</text>' +
          "</svg>",
        caption: "Sơ đồ 3: Mặt chính diện giữ thẳng đứng; mọi cạnh chiều sâu chạy hội tụ về 1 điểm trên đường chân trời."
      };
    }
    if (type === "basic-forms") {
      return {
        svg:
          '<svg viewBox="0 0 360 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Minh họa khối hộp, khối trụ, khối cầu và năm bậc sắc độ">' +
            "<defs>" +
              '<linearGradient id="af-cyl" x1="0" y1="0" x2="1" y2="0">' +
                '<stop offset="0" stop-color="#D6D3D1"/><stop offset="0.32" stop-color="#FAF8F5"/>' +
                '<stop offset="0.72" stop-color="#78716C"/><stop offset="1" stop-color="#A8A29E"/>' +
              "</linearGradient>" +
              '<radialGradient id="af-sphere" cx="0.34" cy="0.3" r="0.86">' +
                '<stop offset="0" stop-color="#FDFDFC"/><stop offset="0.42" stop-color="#D6D3D1"/>' +
                '<stop offset="0.74" stop-color="#57534E"/><stop offset="1" stop-color="#A8A29E"/>' +
              "</radialGradient>" +
            "</defs>" +
            '<rect x="10" y="10" width="340" height="180" fill="#FFFFFF" stroke="#292524" stroke-width="2"/>' +
            '<line x1="10" y1="163" x2="350" y2="163" stroke="#A8A29E" stroke-width="1.2" stroke-dasharray="5 4"/>' +
            '<polygon points="40,163 88,163 102,171 54,171" fill="#292524" opacity="0.14"/>' +
            '<polygon points="40,113 88,113 88,161 40,161" fill="#FAF8F5" stroke="#292524" stroke-width="1.5"/>' +
            '<polygon points="40,113 60,95 108,95 88,113" fill="#E7E5E4" stroke="#292524" stroke-width="1.5"/>' +
            '<polygon points="88,113 108,95 108,143 88,161" fill="#A8A29E" stroke="#292524" stroke-width="1.5"/>' +
            '<line x1="40" y1="161" x2="60" y2="143" stroke="#A8A29E" stroke-width="1" stroke-dasharray="4 3"/>' +
            '<line x1="60" y1="143" x2="108" y2="143" stroke="#A8A29E" stroke-width="1" stroke-dasharray="4 3"/>' +
            '<line x1="60" y1="143" x2="60" y2="95" stroke="#A8A29E" stroke-width="1" stroke-dasharray="4 3"/>' +
            '<line x1="168" y1="76" x2="168" y2="158" stroke="#C2410C" stroke-width="1.2" stroke-dasharray="5 4"/>' +
            '<path d="M146 100 L146 158 A22 7 0 0 0 190 158 L190 100" fill="url(#af-cyl)" stroke="#292524" stroke-width="1.5"/>' +
            '<ellipse cx="168" cy="100" rx="22" ry="7" fill="#FDFDFC" stroke="#292524" stroke-width="1.5"/>' +
            '<ellipse cx="182" cy="164" rx="30" ry="6" fill="#292524" opacity="0.16"/>' +
            '<circle cx="272" cy="128" r="34" fill="url(#af-sphere)" stroke="#292524" stroke-width="1.5"/>' +
            '<rect x="238" y="172" width="13" height="9" fill="#FDFDFC" stroke="#78716C" stroke-width="0.8"/>' +
            '<rect x="251" y="172" width="13" height="9" fill="#D6D3D1" stroke="#78716C" stroke-width="0.8"/>' +
            '<rect x="264" y="172" width="13" height="9" fill="#A8A29E" stroke="#78716C" stroke-width="0.8"/>' +
            '<rect x="277" y="172" width="13" height="9" fill="#57534E" stroke="#78716C" stroke-width="0.8"/>' +
            '<rect x="290" y="172" width="13" height="9" fill="#292524" stroke="#78716C" stroke-width="0.8"/>' +
            '<text x="30" y="186" font-size="10" fill="#1E3A5F" font-family="Inter, sans-serif">Khối hộp: 3 mặt 3 độ đậm</text>' +
            '<text x="140" y="92" font-size="10" fill="#C2410C" font-family="Inter, sans-serif">Trục</text>' +
            '<text x="236" y="169" font-size="10" fill="#57534E" font-family="Inter, sans-serif">5 bậc sắc độ</text>' +
          "</svg>",
        caption: "Ba khối cơ bản đều dựng từ trục đứng trước, soi hình sau. Sắc độ đi theo năm bậc: sáng cao – trung gian – bóng tối – phản quang, cộng bóng đổ rời khỏi vật thể."
      };
    }
    return {
      svg:
        '<svg viewBox="0 0 360 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Minh họa đường dẫn mắt và cân bằng bất đối xứng">' +
          '<rect x="10" y="10" width="340" height="180" fill="#FFFFFF" stroke="#292524" stroke-width="2"/>' +
          '<path d="M40 185 Q 150 155, 195 118 T 255 88" fill="none" stroke="#1E3A5F" stroke-width="4"/>' +
          '<circle cx="72" cy="115" r="34" fill="#EDF3E2" stroke="#3F6212" stroke-width="1.5"/>' +
          '<circle cx="258" cy="84" r="15" fill="#C2410C"/>' +
          '<circle cx="232" cy="100" r="10" fill="#E8B4B8" stroke="#292524"/>' +
          '<text x="42" y="120" font-size="11" fill="#3F6212" font-family="Inter, sans-serif">Mảng lớn nhạt</text>' +
          '<text x="218" y="58" font-size="11" font-weight="700" fill="#C2410C" font-family="Inter, sans-serif">Điểm nhỏ đậm</text>' +
          '<text x="105" y="172" font-size="11" fill="#1E3A5F" font-family="Inter, sans-serif">Đường dẫn mắt</text>' +
        "</svg>",
      caption: "Sơ đồ 4: Đường cong dẫn ánh nhìn về cụm chủ thể lớn–vừa–nhỏ chồng lấn, cân bằng với mảng lớn bên trái."
    };
  }

  function openLessonModal(lessonId) {
    var lesson = allLessons.find(function (l) { return sameId(l.id, lessonId); });
    if (!lesson) return;
    activeModalLessonId = lesson.id;

    var genre = allGenres.find(function (g) { return sameId(g.id, lesson.genreId); });
    setText("lesson-modal-genre", (genre ? genre.ten : "Bài giảng") + (lesson.thoiLuong ? " · " + lesson.thoiLuong : ""));
    setText("lesson-modal-title", lesson.tieuDe);

    var diagram = buildLessonSvg(lesson.diagramType);
    /* Giáo viên soạn mục tiêu bằng ô text nên giá trị có thể là chuỗi. */
    var objectives = Array.isArray(lesson.mucTieu)
      ? lesson.mucTieu
      : String(lesson.mucTieu || "").split(/\s*[;\n•·]+\s*/).filter(Boolean);
    var objectivesHtml = objectives.length
      ? '<div class="sv-lesson-section"><h4>Mục tiêu bài học</h4><ul class="sv-bullet-list">' +
          objectives.map(function (m) { return "<li>" + escapeHtmlLocal(m) + "</li>"; }).join("") +
        "</ul></div>"
      : "";

    var detailHtml = "";
    if (Array.isArray(lesson.noiDungChiTiet) && lesson.noiDungChiTiet.length) {
      detailHtml = '<div class="sv-lesson-section"><h4>Nội dung kiến thức chi tiết</h4>' +
        lesson.noiDungChiTiet.map(function (sec) {
          return '<div class="sv-lesson-block"><h5>' + escapeHtmlLocal(sec.tieuMuc) + "</h5><p>" + escapeHtmlLocal(sec.doan) + "</p></div>";
        }).join("") + "</div>";
    } else {
      detailHtml = '<div class="sv-lesson-section"><h4>Nội dung kiến thức</h4><p>' + escapeHtmlLocal(lesson.noiDung) + "</p></div>";
    }

    var practiceHtml = Array.isArray(lesson.cacBuocThucHanh) && lesson.cacBuocThucHanh.length
      ? '<div class="sv-practice-box"><h4 style="margin-top:0">Các bước thực hành trên Canvas</h4><ol class="sv-bullet-list">' +
          lesson.cacBuocThucHanh.map(function (b) { return "<li>" + escapeHtmlLocal(b) + "</li>"; }).join("") +
        "</ol></div>"
      : "";

    var pitfallHtml = Array.isArray(lesson.loiThuongGap) && lesson.loiThuongGap.length
      ? '<div class="sv-pitfall-box"><h4 style="margin-top:0;color:var(--vermilion)">Lỗi thường gặp &amp; cách sửa</h4><ul class="sv-bullet-list">' +
          lesson.loiThuongGap.map(function (e) { return "<li>" + escapeHtmlLocal(e) + "</li>"; }).join("") +
        "</ul></div>"
      : "";

    var body = document.getElementById("lesson-modal-body");
    body.innerHTML =
      '<div class="sv-lesson-diagram">' + diagram.svg + '<p class="sv-lesson-diagram-cap">' + escapeHtmlLocal(diagram.caption) + "</p></div>" +
      objectivesHtml +
      detailHtml +
      videoSectionHtml(lesson) +
      '<div class="grid-2">' + practiceHtml + pitfallHtml + "</div>";
    bindVideoPlayers(body);

    var hasCards = Array.isArray(lesson.flashcards) && lesson.flashcards.length > 0;
    var hasQuiz = Array.isArray(lesson.quiz) && lesson.quiz.length > 0;
    document.getElementById("lesson-goto-flashcard").hidden = !hasCards;
    document.getElementById("lesson-goto-quiz").hidden = !hasQuiz;

    openModal("lesson-modal");
  }

  function bindLessonModalActions() {
    document.getElementById("lesson-goto-flashcard").addEventListener("click", function () {
      if (!activeModalLessonId) return;
      var select = document.getElementById("flashcard-lesson-select");
      select.value = String(activeModalLessonId);
      loadFlashcardsForLesson(activeModalLessonId);
      closeModal("lesson-modal");
      document.getElementById("sv-flashcard").scrollIntoView({ behavior: "smooth", block: "center" });
    });

    document.getElementById("lesson-goto-quiz").addEventListener("click", function () {
      if (!activeModalLessonId) return;
      var select = document.getElementById("quiz-lesson-select");
      select.value = String(activeModalLessonId);
      loadQuizForLesson(activeModalLessonId);
      closeModal("lesson-modal");
      document.getElementById("sv-quiz").scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  /* ---------- Assignment list ---------- */
  function renderAssignmentList() {
    var container = document.getElementById("assignment-list");
    container.innerHTML = "";

    if (allAssignments.length === 0) {
      container.innerHTML = '<div class="state-empty" style="grid-column:1/-1"><span class="state-icon" aria-hidden="true">◌</span><p class="state-title">Chưa có đề vẽ</p><p class="state-note">Khi giáo viên ra bài mới, đề sẽ xuất hiện ở đây.</p></div>';
      return;
    }

    var now = new Date();
    var sorted = allAssignments.slice().sort(function (a, b) {
      return new Date(a.hanNop) - new Date(b.hanNop);
    });

    sorted.forEach(function (assignment) {
      var deadline = new Date(assignment.hanNop);
      var diff = deadline - now;
      var isExpired = diff <= 0;
      var isUrgent = !isExpired && diff < 3 * 24 * 60 * 60 * 1000;

      var genre = allGenres.find(function (g) { return sameId(g.id, assignment.genreId); });

      var card = document.createElement("div");
      card.className = "sv-assignment-card" + (isUrgent ? " sv-urgent" : "");

      var countdownClass = "sv-countdown";
      if (isExpired) countdownClass += " sv-expired";
      else if (isUrgent) countdownClass += " sv-urgent";

      var countdownText = isExpired ? "Đã quá hạn" : formatCountdown(diff);
      var genreBadge = genre
        ? '<span class="badge badge-indigo">' + escapeHtmlLocal(genre.ten) + "</span>"
        : "";

      card.innerHTML =
        "<div>" +
          '<div class="sv-assignment-head">' +
            '<p class="sv-assignment-title">' + escapeHtmlLocal(assignment.tieuDe) + "</p>" +
            '<span class="' + countdownClass + '" aria-label="Thời gian còn lại">' + countdownText + "</span>" +
          "</div>" +
          '<p class="sv-assignment-req">' + escapeHtmlLocal(assignment.yeuCau) + "</p>" +
        "</div>" +
        '<div class="sv-lesson-foot">' +
          '<div class="sv-lesson-meta" style="margin:0">' +
            genreBadge +
            '<span class="badge badge-stone">Hạn: ' + escapeHtmlLocal(formatDate(assignment.hanNop)) + "</span>" +
            '<span class="badge badge-vermilion">Thang ' + assignment.thangDiem + "đ</span>" +
          "</div>" +
          '<a class="btn btn-outline btn-sm" href="student-canvas.html">Vẽ bài →</a>' +
        "</div>";

      container.appendChild(card);
    });
  }

  /* ---------- Helpers ---------- */
  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function escapeHtmlLocal(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDate(iso) {
    if (!iso) return "—";
    try {
      var d = new Date(iso);
      return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
    } catch (e) {
      return "—";
    }
  }

  function formatCountdown(ms) {
    var days = Math.floor(ms / (1000 * 60 * 60 * 24));
    var hours = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    if (days > 0) return days + " ngày " + hours + " giờ";
    var minutes = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60));
    if (hours > 0) return hours + " giờ " + minutes + " phút";
    return minutes + " phút";
  }
})();
