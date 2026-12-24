/* ============================================================
   ArtCanvas — student-dashboard.js
   Góc học tập: KPI, Flashcard 3D, Quiz, Bài giảng, Đề vẽ.
   ============================================================ */
"use strict";

(function () {
  var user = getCurrentUser();
  var studentId = user && user.id ? Number(user.id) : null;

  var allLessons = [];
  var allGenres = [];
  var allAssignments = [];
  var allArtworks = [];

  var flashcardData = [];
  var flashcardIndex = 0;

  var quizData = [];
  var quizIndex = 0;
  var quizAnswered = false;

  document.addEventListener("DOMContentLoaded", function () {
    renderGreeting();
    loadAll();
  });

  function renderGreeting() {
    var heading = document.getElementById("dashboard-greeting");
    if (user && user.hoTen) {
      heading.textContent = "Chào " + user.hoTen + " — Góc học tập";
    }
  }

  function loadAll() {
    Promise.all([
      apiGet("lessons", { status: "active" }).catch(function () { return []; }),
      apiGet("genres", { status: "active" }).catch(function () { return []; }),
      apiGet("assignments", { status: "active" }).catch(function () { return []; }),
      studentId ? apiGet("artworks", { studentId: studentId }).catch(function () { return []; }) : Promise.resolve([])
    ]).then(function (results) {
      allLessons = results[0] || [];
      allGenres = results[1] || [];
      allAssignments = results[2] || [];
      allArtworks = results[3] || [];

      renderKPIs();
      initFlashcards();
      initQuiz();
      renderLessonList();
      renderAssignmentList();
    });
  }

  /* ---------- KPIs ---------- */
  function renderKPIs() {
    var gradedArtworks = allArtworks.filter(function (a) { return a.diem != null; });
    var avg = gradedArtworks.length
      ? (gradedArtworks.reduce(function (s, a) { return s + Number(a.diem); }, 0) / gradedArtworks.length).toFixed(1)
      : "—";

    setText("kpi-lessons", allLessons.length);
    setText("kpi-lessons-sub", allGenres.length + " học phần");
    setText("kpi-avg", avg);
    setText("kpi-avg-sub", gradedArtworks.length + " tác phẩm đã chấm");
    setText("kpi-artworks", allArtworks.length);
    setText("kpi-artworks-sub", allArtworks.filter(function (a) { return a.status === "draft"; }).length + " bản nháp");
    setText("kpi-assignments", allAssignments.length);
    setText("kpi-assignments-sub", allAssignments.filter(function (a) { return new Date(a.hanNop) > new Date(); }).length + " còn hạn");
  }

  /* ---------- Flashcard ---------- */
  function initFlashcards() {
    var select = document.getElementById("flashcard-lesson-select");
    select.innerHTML = "";
    var lessonsWithCards = allLessons.filter(function (l) {
      return l.flashcards && l.flashcards.length > 0;
    });

    if (lessonsWithCards.length === 0) {
      setText("flashcard-front-text", "Chưa có thẻ ghi nhớ nào.");
      setText("flashcard-counter", "0 / 0");
      return;
    }

    lessonsWithCards.forEach(function (lesson) {
      var opt = document.createElement("option");
      opt.value = lesson.id;
      opt.textContent = lesson.tieuDe;
      select.appendChild(opt);
    });

    select.addEventListener("change", function () {
      loadFlashcardsForLesson(Number(select.value));
    });

    loadFlashcardsForLesson(lessonsWithCards[0].id);

    var card = document.getElementById("sv-flashcard");
    card.addEventListener("click", function () {
      card.classList.toggle("is-flipped");
    });
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        card.classList.toggle("is-flipped");
      }
    });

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
    var lesson = allLessons.find(function (l) { return l.id === lessonId; });
    if (!lesson || !lesson.flashcards) {
      flashcardData = [];
      setText("flashcard-front-text", "Bài học này chưa có thẻ.");
      setText("flashcard-counter", "0 / 0");
      return;
    }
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
      return l.quiz && l.quiz.length > 0;
    });

    if (lessonsWithQuiz.length === 0) {
      setText("quiz-question", "Chưa có câu hỏi trắc nghiệm.");
      document.getElementById("quiz-options").innerHTML = "";
      return;
    }

    lessonsWithQuiz.forEach(function (lesson) {
      var opt = document.createElement("option");
      opt.value = lesson.id;
      opt.textContent = lesson.tieuDe;
      select.appendChild(opt);
    });

    select.addEventListener("change", function () {
      loadQuizForLesson(Number(select.value));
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
    var lesson = allLessons.find(function (l) { return l.id === lessonId; });
    if (!lesson || !lesson.quiz) {
      quizData = [];
      setText("quiz-question", "Bài học này chưa có câu hỏi.");
      document.getElementById("quiz-options").innerHTML = "";
      return;
    }
    quizData = lesson.quiz;
    quizIndex = 0;
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    quizAnswered = false;
    var feedback = document.getElementById("quiz-feedback");
    feedback.hidden = true;
    document.getElementById("quiz-reset").hidden = true;
    document.getElementById("quiz-next").hidden = true;

    if (quizData.length === 0) return;
    var q = quizData[quizIndex];
    setText("quiz-question", "Câu " + (quizIndex + 1) + ": " + q.cauHoi);

    var container = document.getElementById("quiz-options");
    container.innerHTML = "";
    var keys = ["A", "B", "C", "D", "E", "F"];

    q.luaChon.forEach(function (choice, i) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-option";
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", "false");
      btn.innerHTML = '<span class="option-key">' + keys[i] + "</span>" + escapeHtmlLocal(choice);
      btn.addEventListener("click", function () {
        handleQuizAnswer(i, q.dapAnDung, btn, container);
      });
      container.appendChild(btn);
    });

    setText("quiz-feedback", "");
  }

  function handleQuizAnswer(chosen, correct, btn, container) {
    if (quizAnswered) return;
    quizAnswered = true;

    var buttons = container.querySelectorAll(".quiz-option");
    buttons.forEach(function (b, i) {
      b.disabled = true;
      if (i === correct) b.classList.add("is-correct");
    });

    var isCorrect = chosen === correct;
    btn.classList.add("is-selected");
    if (!isCorrect) btn.classList.add("is-wrong");

    var feedback = document.getElementById("quiz-feedback");
    feedback.hidden = false;
    feedback.textContent = isCorrect
      ? "Chính xác! Bạn đã trả lời đúng."
      : "Chưa đúng. Đáp án đúng là ô được tô xanh.";
    feedback.className = "quiz-feedback " + (isCorrect ? "is-ok" : "is-no");

    showToast(isCorrect ? "Trả lời đúng!" : "Sai rồi, xem đáp án đúng nhé.", isCorrect ? "success" : "warning");

    document.getElementById("quiz-reset").hidden = false;
    document.getElementById("quiz-next").hidden = quizData.length <= 1;
  }

  /* ---------- Lesson list ---------- */
  function renderLessonList() {
    var genreFilter = document.getElementById("lesson-genre-filter");
    genreFilter.innerHTML = '<option value="">Tất cả</option>';
    allGenres.forEach(function (g) {
      var opt = document.createElement("option");
      opt.value = g.id;
      opt.textContent = g.ten;
      genreFilter.appendChild(opt);
    });

    genreFilter.addEventListener("change", function () {
      renderLessons(Number(genreFilter.value) || 0);
    });

    renderLessons(0);
  }

  function renderLessons(genreId) {
    var container = document.getElementById("lesson-list");
    container.innerHTML = "";
    var filtered = genreId
      ? allLessons.filter(function (l) { return Number(l.genreId) === genreId; })
      : allLessons;

    if (filtered.length === 0) {
      container.innerHTML = '<div class="state-empty"><span class="state-icon" aria-hidden="true">◌</span><p class="state-title">Không có bài học</p><p class="state-note">Học phần này chưa có bài giảng được phát hành.</p></div>';
      return;
    }

    filtered.forEach(function (lesson) {
      var genre = allGenres.find(function (g) { return g.id === lesson.genreId; });
      var card = document.createElement("div");
      card.className = "sv-lesson-card";

      var badgeHtml = genre
        ? '<span class="badge badge-indigo">' + escapeHtmlLocal(genre.ten) + "</span>"
        : "";
      var cardCount = (lesson.flashcards ? lesson.flashcards.length : 0) + " thẻ";
      var quizCount = (lesson.quiz ? lesson.quiz.length : 0) + " câu hỏi";

      card.innerHTML =
        '<div>' +
          '<p class="sv-lesson-title">' + escapeHtmlLocal(lesson.tieuDe) + "</p>" +
          '<p class="sv-lesson-desc">' + escapeHtmlLocal(lesson.tomTat) + "</p>" +
          '<div class="sv-lesson-meta">' +
            badgeHtml +
            '<span class="badge badge-stone">' + cardCount + "</span>" +
            '<span class="badge badge-stone">' + quizCount + "</span>" +
          "</div>" +
        "</div>" +
        '<div><span class="small-caps">' + escapeHtmlLocal(formatDate(lesson.updatedAt)) + "</span></div>";

      container.appendChild(card);
    });
  }

  /* ---------- Assignment list ---------- */
  function renderAssignmentList() {
    var container = document.getElementById("assignment-list");
    container.innerHTML = "";

    if (allAssignments.length === 0) {
      container.innerHTML = '<div class="state-empty"><span class="state-icon" aria-hidden="true">◌</span><p class="state-title">Chưa có đề vẽ</p><p class="state-note">Khi giáo viên ra bài mới, đề sẽ xuất hiện ở đây.</p></div>';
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

      var genre = allGenres.find(function (g) { return g.id === assignment.genreId; });

      var card = document.createElement("div");
      card.className = "sv-assignment-card" + (isUrgent ? " sv-urgent" : "");

      var countdownClass = "sv-countdown";
      if (isExpired) countdownClass += " sv-expired";
      else if (isUrgent) countdownClass += " sv-urgent";

      var countdownText = isExpired
        ? "Đã quá hạn"
        : formatCountdown(diff);

      var genreBadge = genre
        ? '<span class="badge badge-indigo">' + escapeHtmlLocal(genre.ten) + "</span>"
        : "";

      card.innerHTML =
        '<div class="sv-assignment-head">' +
          '<p class="sv-assignment-title">' + escapeHtmlLocal(assignment.tieuDe) + "</p>" +
          '<span class="' + countdownClass + '" aria-label="Thời gian còn lại">' + countdownText + "</span>" +
        "</div>" +
        '<p class="sv-assignment-req">' + escapeHtmlLocal(assignment.yeuCau) + "</p>" +
        '<div class="sv-lesson-meta">' +
          genreBadge +
          '<span class="badge badge-stone">Hạn: ' + escapeHtmlLocal(formatDate(assignment.hanNop)) + "</span>" +
          '<span class="badge badge-vermilion">Thang điểm: ' + assignment.thangDiem + "</span>" +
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
