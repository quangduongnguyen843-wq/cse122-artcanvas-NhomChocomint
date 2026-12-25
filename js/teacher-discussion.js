"use strict";

(function () {
  var discussions = [], artworks = [], users = [];
  var listEl = document.getElementById("discussion-list");
  var chatTitle = document.getElementById("chat-title");
  var chatMessages = document.getElementById("chat-messages");
  var chatInputWrap = document.getElementById("chat-input-wrap");
  var chatInput = document.getElementById("chat-input");
  var btnSend = document.getElementById("btn-send-message");
  var currentDiscussion = null;

  function sameId(a, b) { return a != null && b != null && String(a) === String(b); }

  function load() {
    Promise.all([
      apiGet("discussions").catch(function () { return []; }),
      apiGet("artworks").catch(function () { return []; }),
      apiGet("users").catch(function () { return []; })
    ]).then(function (res) {
      discussions = res[0] || [];
      artworks = res[1] || [];
      users = res[2] || [];
      renderList();
    });
  }

  function renderList() {
    if (!discussions.length) {
      listEl.innerHTML = '<p class="muted" style="text-align:center;padding:20px">Chưa có cuộc thảo luận nào.</p>';
      return;
    }

    listEl.innerHTML = discussions.map(function (d) {
      var artwork = artworks.find(function (a) { return sameId(a.id, d.artworkId); });
      var student = users.find(function (u) { return sameId(u.id, d.studentId); });
      var lastMsg = d.messages && d.messages.length ? d.messages[d.messages.length - 1] : null;
      var isActive = currentDiscussion && sameId(currentDiscussion.id, d.id);
      return '<div class="tv-announcement-item' + (isActive ? " is-deadline" : "") + '" data-discussion-id="' + d.id + '" style="cursor:pointer">' +
        '<div class="tv-announcement-head">' +
        '<h3 class="tv-announcement-title" style="font-size:13.5px">' + (student ? student.hoTen : "HS#" + d.studentId) + '</h3>' +
        '<span class="badge badge-indigo" style="font-size:10px">' + (d.messages || []).length + ' tin</span>' +
        '</div>' +
        '<p class="tv-announcement-body" style="font-size:12px">' + (artwork ? artwork.tieuDe : "—") + '</p>' +
        (lastMsg ? '<p class="tv-announcement-meta" style="font-size:11px">' + lastMsg.noiDung.slice(0, 60) + (lastMsg.noiDung.length > 60 ? "…" : "") + '</p>' : '') +
        '</div>';
    }).join("");

    listEl.querySelectorAll("[data-discussion-id]").forEach(function (item) {
      item.addEventListener("click", function () {
        var d = discussions.find(function (x) { return sameId(x.id, item.getAttribute("data-discussion-id")); });
        if (d) openChat(d);
      });
    });
  }

  function openChat(discussion) {
    currentDiscussion = discussion;
    var artwork = artworks.find(function (a) { return sameId(a.id, discussion.artworkId); });
    var student = users.find(function (u) { return sameId(u.id, discussion.studentId); });
    chatTitle.textContent = (student ? student.hoTen : "—") + " — " + (artwork ? artwork.tieuDe : "");
    chatInputWrap.style.display = "block";

    var html = '';
    (discussion.messages || []).forEach(function (msg) {
      var isTeacher = msg.senderRole === "teacher";
      var sender = users.find(function (u) { return sameId(u.id, msg.senderId); });
      html += '<div style="display:flex;' + (isTeacher ? "justify-content:flex-end" : "justify-content:flex-start") + ';margin-bottom:10px">' +
        '<div style="max-width:80%;padding:10px 14px;border-radius:12px;' +
        (isTeacher ? "background:var(--indigo);color:#fff;border-bottom-right-radius:4px" : "background:var(--surface);border:1px solid var(--soft-border);border-bottom-left-radius:4px") + '">' +
        '<p style="margin:0;font-size:13px;line-height:1.5">' + (msg.noiDung || "") + '</p>' +
        '<p style="margin:4px 0 0;font-size:10px;' + (isTeacher ? "color:rgba(255,255,255,0.7)" : "color:var(--stone)") + '">' +
        (sender ? sender.hoTen : (isTeacher ? "Giáo viên" : "Học sinh")) + ' · ' + new Date(msg.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) + '</p></div></div>';
    });

    chatMessages.innerHTML = html;
    chatMessages.scrollTop = chatMessages.scrollHeight;
    renderList();
  }

  btnSend.addEventListener("click", sendMessage);
  chatInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  });

  function sendMessage() {
    if (!currentDiscussion) return;
    var text = chatInput.value.trim();
    if (!text) return;

    var newMsg = {
      id: "m" + Date.now(), senderId: "2", senderRole: "teacher",
      noiDung: text, createdAt: new Date().toISOString()
    };

    var updatedMessages = (currentDiscussion.messages || []).concat([newMsg]);
    apiPatch("discussions/" + currentDiscussion.id, { messages: updatedMessages, updatedAt: new Date().toISOString() })
      .then(function () {
        chatInput.value = "";
        currentDiscussion.messages = updatedMessages;
        openChat(currentDiscussion);
        showToast("Đã gửi phản hồi.", "success");
      }).catch(function (e) { showToast(e.message, "error"); });
  }

  load();
})();
