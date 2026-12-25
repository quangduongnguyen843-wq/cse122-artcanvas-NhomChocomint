/* ============================================================
   ArtCanvas — js/student-ai-chat.js
   Trang riêng (mục 05): Trò chuyện & hỏi bài cùng Cô Lucy - Giáo viên AI.
   ============================================================ */
"use strict";

(function () {
  var LUCY_CHAT_KEY = "artcanvas.lucyChat.v1";
  var lucyChatHistory = [];
  var allAssignments = [];
  var latestGradedArtwork = null;
  var user = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  var studentId = user && user.role === "student" && user.id != null ? user.id : 4;
  var sameId = function (a, b) { return a != null && b != null && String(a) === String(b); };

  document.addEventListener("DOMContentLoaded", function () {
    loadContextData();
    initLucyChat();
  });

  function loadContextData() {
    if (typeof apiGet !== "function") return;
    Promise.all([
      apiGet("assignments", { status: "active" }).catch(function () { return []; }),
      apiGet("artworks").catch(function () { return []; })
    ]).then(function (results) {
      allAssignments = results[0] || [];
      var mine = (results[1] || []).filter(function (a) {
        return sameId(a.studentId, studentId) && a.diem != null;
      }).sort(function (a, b) {
        return new Date(b.updatedAt) - new Date(a.updatedAt);
      });
      latestGradedArtwork = mine[0] || null;
    });
  }

  function initLucyChat() {
    var form = document.getElementById("lucy-chat-form");
    var input = document.getElementById("lucy-chat-input");
    var clearBtn = document.getElementById("lucy-chat-clear");
    if (!form || !input) return;

    try {
      var saved = localStorage.getItem(LUCY_CHAT_KEY);
      if (saved) {
        var parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          lucyChatHistory = parsed;
        }
      }
    } catch (ignored) {}

    if (lucyChatHistory.length === 0) {
      lucyChatHistory.push({
        role: "lucy",
        text: "Chào em! Cô là Lucy — giáo viên AI môn Mỹ thuật. Em có thể hỏi cô về cách pha màu, quy tắc bố cục 1/3, phối cảnh, đề vẽ đang mở hoặc cách cải thiện điểm bài làm nhé!"
      });
    }

    renderLucyMessages();

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = input.value.trim();
      if (!text) return;
      input.value = "";
      sendLucyQuestion(text);
    });

    document.querySelectorAll("[data-lucy-q]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        sendLucyQuestion(chip.getAttribute("data-lucy-q") || chip.textContent);
      });
    });

    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        lucyChatHistory = [{
          role: "lucy",
          text: "Cô đã làm mới cuộc trò chuyện rồi. Em cần cô hỗ trợ gì tiếp theo nào?"
        }];
        saveLucyChat();
        renderLucyMessages();
      });
    }
  }

  function sendLucyQuestion(text) {
    lucyChatHistory.push({ role: "student", text: text });
    renderLucyMessages();
    saveLucyChat();

    var box = document.getElementById("lucy-chat-messages");
    var typing = document.createElement("div");
    typing.className = "sv-chat-msg is-lucy is-typing";
    typing.innerHTML =
      '<img class="sv-chat-msg-avatar" src="assets/student/teacher-lucy.png" alt="Cô Lucy">' +
      '<div class="sv-chat-bubble">Cô Lucy đang suy nghĩ…</div>';
    if (box) {
      box.appendChild(typing);
      box.scrollTop = box.scrollHeight;
    }

    window.setTimeout(function () {
      var reply = generateLucyReply(text);
      lucyChatHistory.push({ role: "lucy", text: reply });
      if (lucyChatHistory.length > 50) lucyChatHistory = lucyChatHistory.slice(-50);
      saveLucyChat();
      renderLucyMessages();
    }, 320);
  }

  function saveLucyChat() {
    try {
      localStorage.setItem(LUCY_CHAT_KEY, JSON.stringify(lucyChatHistory));
    } catch (ignored) {}
  }

  function renderLucyMessages() {
    var box = document.getElementById("lucy-chat-messages");
    if (!box) return;
    box.innerHTML = "";
    lucyChatHistory.forEach(function (msg) {
      var row = document.createElement("div");
      row.className = "sv-chat-msg " + (msg.role === "student" ? "is-student" : "is-lucy");
      var avatarHtml = msg.role === "lucy"
        ? '<img class="sv-chat-msg-avatar" src="assets/student/teacher-lucy.png" alt="Cô Lucy">'
        : "";
      var safeText = escapeHtml(msg.text).replace(/\n/g, "<br>");
      row.innerHTML = avatarHtml + '<div class="sv-chat-bubble">' + safeText + "</div>";
      box.appendChild(row);
    });
    box.scrollTop = box.scrollHeight;
  }

  function generateLucyReply(rawQuestion) {
    var q = rawQuestion.toLowerCase();

    if (/(xin chào|chào cô|hello|hi\b|hey\b)/.test(q)) {
      return "Chào em! Hôm nay em đang vẽ bài nào? Cứ hỏi cô về phối màu, bố cục, cách dùng bút hay góp ý cho bức tranh nhé.";
    }

    if (/(cảm ơn|cam on|thank)/.test(q)) {
      return "Không có gì đâu em! Chúc em vẽ thật vui và sáng tạo. Khi nào xong bản mới nhớ gửi Cô Lucy xem lại nhé.";
    }

    if (/(phối cảnh|phoi canh|điểm tụ|diem tu|chiều sâu|3d)/.test(q)) {
      return (
        "Với phối cảnh 1 điểm tụ: (1) kẻ đường chân trời ngang tầm mắt, (2) chấm 1 điểm tụ trên đường đó, (3) kéo các đường song song như mép đường, hàng cây hội tụ về điểm tụ. Nhớ nguyên tắc: vật càng xa càng nhỏ, nhạt màu và ít chi tiết hơn."
      );
    }

    if (/(điểm số|chấm điểm|tăng điểm|tang diem|cải thiện|cai thien|nhận xét|bài của em|chấm)/.test(q)) {
      if (latestGradedArtwork) {
        return (
          "Bài chấm gần nhất của em là \"" + latestGradedArtwork.tieuDe + "\" đạt " + latestGradedArtwork.diem + "/10.\n" +
          "Để tăng điểm nhanh hơn, em nên: (1) tăng tương phản sáng tối & thêm 1 màu nhấn, (2) căn chủ thể gần giao điểm lưới 1/3, và (3) thêm nét nhấn mảnh ở tiền cảnh.\n" +
          "Em có thể sang mục \"Nộp bài & Chấm điểm\" để Cô Lucy chấm chi tiết từng tiêu chí nhé!"
        );
      }
      return "Em hãy vào mục \"Nộp bài & Chấm điểm\", chọn tác phẩm rồi nhấn \"Chấm điểm cùng Cô Lucy\". Sau khi có điểm, cô sẽ chỉ rõ phần nào nên sửa để tăng điểm nhanh nhất!";
    }

    if (/(60-30-10|60 30 10|hài hòa|phối màu|phoi mau)/.test(q)) {
      return (
        "Quy tắc phối màu 60-30-10 rất dễ áp dụng:\n" +
        "• 60%: màu chủ đạo (thường là nền trời, mặt nước, phông nền).\n" +
        "• 30%: màu phụ trợ (tương đồng với màu chủ đạo để chuyển sắc mượt).\n" +
        "• 10%: màu nhấn (đối diện trên vòng tròn màu để hút mắt vào chủ thể)."
      );
    }

    if (/(pha màu|mix màu|trộn màu|tron mau|màu cam|xanh lục|màu tím|nâu|hồng phấn)/.test(q)) {
      return (
        "Công thức pha màu cơ bản em có thể thử ngay ở mục \"Học pha màu & Vòng tròn màu sắc\" bên trang Xưởng vẽ Canvas:\n" +
        "• Đỏ + Vàng = Cam ấm\n" +
        "• Lam + Vàng = Xanh lục lá\n" +
        "• Đỏ + Lam = Tím\n" +
        "• Thêm Trắng để làm màu sáng dịu (tint), thêm Đen hoặc màu bổ túc để giảm chói tự nhiên."
      );
    }

    if (/(1\/3|một phần ba|bố cục|bo cuc|đường chân trời)/.test(q)) {
      return (
        "Quy tắc một phần ba (3×3): em bật nút Lưới 1/3 trong Xưởng vẽ Canvas rồi đặt chủ thể chính gần 1 trong 4 giao điểm, đường chân trời nằm ở vạch 1/3 trên hoặc dưới. Bức tranh sẽ tự nhiên và có chiều sâu hơn nhiều so với đặt chính giữa."
      );
    }

    if (/(bút|cọ|màu nước|chì|sơn dầu|phấn tiên|nét)/.test(q)) {
      return (
        "Mẹo chọn bút trong Xưởng vẽ Canvas:\n" +
        "• Dựng hình phác thảo: Chì 2B ký họa hoặc Bút mực kim.\n" +
        "• Chuyển nền dịu: Màu nước loang mềm, Phấn tiên mềm hoặc Cọ phun mịn.\n" +
        "• Đánh bóng đậm: Than chì 6B.\n" +
        "• Nhấn chi tiết sắc: Bút lông thư pháp hoặc Cọ sơn dầu bản phẳng."
      );
    }

    if (/(đề vẽ|bài tập|hạn nộp|deadline|khi nào)/.test(q)) {
      if (allAssignments.length === 0) {
        return "Hiện tại chưa có đề vẽ nào đang mở (hoặc JSON Server chưa bật). Em có thể luyện vẽ tự do trong Xưởng vẽ Canvas và hỏi cô góp ý nhé!";
      }
      var lines = allAssignments.map(function (a) {
        return "• " + a.tieuDe + " (hạn: " + formatDate(a.hanNop) + ")";
      });
      return "Các đề vẽ đang mở hiện nay:\n" + lines.join("\n") + "\nEm nhớ lưu bản hoàn thiện rồi chọn đề tương ứng ở trang Nộp bài & Chấm điểm nhé!";
    }

    return (
      "Câu hỏi hay lắm! Em có thể hỏi cô cụ thể hơn về:\n" +
      "• Cách pha/phối màu (ví dụ: quy tắc 60-30-10, pha màu cam/xanh lục)\n" +
      "• Bố cục 1/3 và phối cảnh 1 điểm tụ\n" +
      "• Cách chọn bút vẽ trong Xưởng vẽ\n" +
      "• Đề vẽ đang mở hoặc cách tăng điểm bài vẽ."
    );
  }

  function formatDate(iso) {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
    } catch (e) {
      return "—";
    }
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
})();
