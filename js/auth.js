/* ============================================================
   ArtCanvas — js/auth.js
   Đăng nhập & Tự đăng ký tài khoản Học sinh / Giáo viên
   lưu trực tiếp vào db.json (/users) trên máy chủ.
   ============================================================ */

"use strict";

(function () {
  var ROLE_HOME = {
    student: "student-dashboard.html",
    teacher: "teacher-dashboard.html",
    admin: "admin-dashboard.html"
  };

  function showNotice(message, isDanger) {
    var box = document.getElementById("auth-notice");
    if (!box) return;
    box.textContent = message;
    box.classList.toggle("is-danger", Boolean(isDanger));
    box.hidden = false;
  }

  function showFormError(id, msg) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    el.hidden = !msg;
  }

  function switchTab(name) {
    var isLogin = name === "login";
    document.getElementById("tab-login-btn").classList.toggle("is-active", isLogin);
    document.getElementById("tab-login-btn").setAttribute("aria-selected", String(isLogin));
    document.getElementById("tab-reg-btn").classList.toggle("is-active", !isLogin);
    document.getElementById("tab-reg-btn").setAttribute("aria-selected", String(!isLogin));
    document.getElementById("login-form").hidden = !isLogin;
    document.getElementById("register-form").hidden = isLogin;
    showFormError("login-error", "");
    showFormError("reg-error", "");
  }

  function updateRegisterMeta() {
    var roleEl = document.querySelector('input[name="regRole"]:checked');
    var role = roleEl ? roleEl.value : "student";
    var label = document.getElementById("reg-meta-label");
    var input = document.getElementById("reg-meta");
    if (role === "teacher") {
      label.textContent = "Chuyên môn giảng dạy *";
      input.placeholder = "VD: Bố cục & Màu nước";
    } else {
      label.textContent = "Lớp học *";
      input.placeholder = "VD: MT12A";
    }
  }

  function sha256HexFallback(str) {
    function rotr(n, x) { return (x >>> n) | (x << (32 - n)); }
    var K = [
      1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,
      3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,
      3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,
      2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,
      666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,
      2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,
      430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,
      1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298
    ];
    var H = [1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225];
    var bytes = unescape(encodeURIComponent(str));
    var l = bytes.length * 8;
    var words = [];
    for (var i = 0; i < bytes.length; i += 1) words[i >> 2] |= bytes.charCodeAt(i) << (24 - (i % 4) * 8);
    words[l >> 5] |= 0x80 << (24 - (l % 32));
    words[((l + 64 >> 9) << 4) + 15] = l;
    for (var i2 = 0; i2 < words.length; i2 += 16) {
      var W = new Array(64);
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (var t = 0; t < 64; t += 1) {
        if (t < 16) W[t] = words[i2 + t] | 0;
        else {
          var s0 = rotr(7, W[t - 15]) ^ rotr(18, W[t - 15]) ^ (W[t - 15] >>> 3);
          var s1 = rotr(17, W[t - 2]) ^ rotr(19, W[t - 2]) ^ (W[t - 2] >>> 10);
          W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
        }
        var T1 = (h + (rotr(6, e) ^ rotr(11, e) ^ rotr(25, e)) + ((e & f) ^ ((~e) & g)) + K[t] + W[t]) | 0;
        var T2 = ((rotr(2, a) ^ rotr(13, a) ^ rotr(22, a)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + T1) | 0; d = c; c = b; b = a; a = (T1 + T2) | 0;
      }
      H[0]=(H[0]+a)|0; H[1]=(H[1]+b)|0; H[2]=(H[2]+c)|0; H[3]=(H[3]+d)|0;
      H[4]=(H[4]+e)|0; H[5]=(H[5]+f)|0; H[6]=(H[6]+g)|0; H[7]=(H[7]+h)|0;
    }
    return H.map(function (v) { return (v >>> 0).toString(16).padStart(8, "0"); }).join("");
  }

  async function sha256Hex(text) {
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      try {
        var buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
        return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
      } catch (_) {}
    }
    return sha256HexFallback(text);
  }

  async function verifyAccountPassword(found, rawPassword) {
    if (found.passwordHash && String(found.passwordHash).indexOf("sha256:") === 0) {
      var expected = String(found.passwordHash).slice(7);
      var hashed = await sha256Hex("artcanvas-admin:" + rawPassword);
      if (hashed === expected) return true;
    }
    return found.password != null && String(found.password) === rawPassword;
  }

  function initNoticeFromQuery() {
    var params = new URLSearchParams(window.location.search);
    var reason = params.get("reason");
    var tab = params.get("tab");
    var portal = params.get("portal");
    if (tab === "register") switchTab("register");

    if (portal === "admin") {
      showNotice("Cổng Quản trị viên (dành riêng cho Quản trị viên & Giảng viên chấm bài). Vui lòng đăng nhập bằng tài khoản Quản trị.", false);
    } else if (reason === "auth") {
      showNotice("Vui lòng đăng nhập bằng tài khoản Học sinh hoặc Giáo viên để tiếp tục.", false);
    } else if (reason === "locked") {
      showNotice("Tài khoản của bạn đã bị Quản trị viên khóa hoặc ngừng kích hoạt.", true);
    } else if (reason === "admin_only") {
      showNotice("Khu vực Quản trị viên chỉ được phép mở trên máy chủ Admin hoặc bản Demo dành cho Giảng viên.", true);
    } else if (reason === "role") {
      showNotice("Bạn chỉ được phép truy cập giao diện tương ứng với vai trò tài khoản của mình.", true);
    }
  }

  function initOwnerHostQuickAccess() {
    if (typeof isOwnerMachine !== "function" || !isOwnerMachine()) return;
    var box = document.getElementById("owner-host-box");
    if (!box) return;
    box.hidden = false;

    document.getElementById("btn-owner-admin").addEventListener("click", async function () {
      var btn = this;
      btn.disabled = true;
      try {
        var users = await apiGet("users");
        var adminUser = (users || []).find(function (u) { return u.role === "admin" && u.status === "active"; });
        if (!adminUser) {
          showNotice("Không tìm thấy tài khoản Admin đang hoạt động trong db.json.", true);
          return;
        }
        setCurrentUser(adminUser);
        window.location.href = ROLE_HOME.admin;
      } catch (err) {
        showNotice("Lỗi kết nối JSON Server: " + err.message, true);
      } finally {
        btn.disabled = false;
      }
    });
  }

  function initStaticDemoQuickAccess() {
    if (typeof isStaticDemoHost !== "function" || !isStaticDemoHost()) return;
    var box = document.getElementById("demo-guest-box");
    if (!box) return;
    box.hidden = false;

    box.querySelectorAll("[data-demo-login]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        var email = btn.getAttribute("data-demo-login");
        btn.disabled = true;
        try {
          var users = await apiGet("users");
          var account = (users || []).find(function (u) {
            return String(u.email || "").trim().toLowerCase() === String(email).toLowerCase() && u.status === "active";
          });
          if (!account) {
            showNotice("Không tìm thấy tài khoản demo trong dữ liệu mẫu.", true);
            return;
          }
          setCurrentUser(account);
          showToast("Đã vào tài khoản demo " + account.hoTen, "success");
          setTimeout(function () {
            window.location.href = ROLE_HOME[account.role] || "visitor-art-overview.html";
          }, 220);
        } catch (err) {
          showNotice(err.message, true);
        } finally {
          btn.disabled = false;
        }
      });
    });

    var resetBtn = document.getElementById("btn-reset-demo-db");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        if (typeof resetStaticDemoDb === "function") resetStaticDemoDb();
        showToast("Đã khôi phục dữ liệu mẫu ban đầu.", "info");
      });
    }
  }

  function initLogin() {
    var form = document.getElementById("login-form");
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      showFormError("login-error", "");

      var email = (document.getElementById("login-email").value || "").trim().toLowerCase();
      var password = document.getElementById("login-password").value || "";
      if (!email || !password) {
        showFormError("login-error", "Vui lòng nhập đầy đủ Email và Mật khẩu.");
        return;
      }

      var submitBtn = document.getElementById("btn-login-submit");
      submitBtn.disabled = true;
      submitBtn.textContent = "Đang kiểm tra…";

      try {
        var found = null;
        if (typeof HAS_HOST_PROXY !== "undefined" && HAS_HOST_PROXY) {
          try {
            found = await apiPost("auth/login", { email: email, password: password });
          } catch (loginErr) {
            var msg = String(loginErr && loginErr.message || "");
            var cleanMsg = msg.indexOf(" — ") !== -1 ? msg.split(" — ").slice(1).join(" — ") : msg;
            try {
              var parsedErr = JSON.parse(cleanMsg);
              if (parsedErr && parsedErr.error) cleanMsg = parsedErr.error;
            } catch (_) {}
            showFormError("login-error", cleanMsg || "Email hoặc mật khẩu không chính xác.");
            return;
          }
        } else {
          var users = await apiGet("users");
          found = (users || []).find(function (u) {
            return String(u.email || "").trim().toLowerCase() === email;
          });
          var okPwd = found ? await verifyAccountPassword(found, password) : false;
          if (!okPwd) {
            showFormError("login-error", "Email hoặc mật khẩu không chính xác.");
            return;
          }
          if (found.status !== "active") {
            showFormError("login-error", "Tài khoản này đang bị Quản trị viên khóa hoặc lưu trữ.");
            return;
          }
        }

        setCurrentUser(found);
        showToast("Đăng nhập thành công! Đang chuyển trang…", "success");
        setTimeout(function () {
          window.location.href = ROLE_HOME[found.role] || "visitor-art-overview.html";
        }, 250);
      } catch (err) {
        showFormError("login-error", err.message);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Đăng nhập →";
      }
    });
  }

  function initRegister() {
    var form = document.getElementById("register-form");
    document.querySelectorAll('input[name="regRole"]').forEach(function (radio) {
      radio.addEventListener("change", updateRegisterMeta);
    });

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      showFormError("reg-error", "");

      var roleEl = document.querySelector('input[name="regRole"]:checked');
      var role = roleEl && roleEl.value === "teacher" ? "teacher" : "student";
      var hoTen = (document.getElementById("reg-name").value || "").trim();
      var email = (document.getElementById("reg-email").value || "").trim().toLowerCase();
      var meta = (document.getElementById("reg-meta").value || "").trim();
      var password = document.getElementById("reg-password").value || "";
      var confirm = document.getElementById("reg-confirm").value || "";

      if (!hoTen) {
        showFormError("reg-error", "Vui lòng nhập họ và tên.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showFormError("reg-error", "Vui lòng nhập địa chỉ email hợp lệ.");
        return;
      }
      if (!meta) {
        showFormError("reg-error", role === "teacher" ? "Vui lòng nhập chuyên môn giảng dạy." : "Vui lòng nhập lớp học.");
        return;
      }
      if (password.length < 4) {
        showFormError("reg-error", "Mật khẩu cần tối thiểu 4 ký tự.");
        return;
      }
      if (password !== confirm) {
        showFormError("reg-error", "Mật khẩu nhập lại chưa khớp.");
        return;
      }

      var submitBtn = document.getElementById("btn-reg-submit");
      submitBtn.disabled = true;
      submitBtn.textContent = "Đang tạo tài khoản…";

      try {
        var existing = await apiGet("users");
        if ((existing || []).some(function (u) { return String(u.email || "").trim().toLowerCase() === email; })) {
          showFormError("reg-error", "Email này đã được đăng ký. Hãy chuyển sang tab Đăng nhập.");
          return;
        }

        var payload = {
          hoTen: hoTen,
          email: email,
          password: password,
          role: role,
          status: "active",
          selfRegistered: true,
          createdAt: new Date().toISOString()
        };
        if (role === "teacher") payload.chuyenMon = meta;
        else payload.lop = meta;

        var created = await apiPost("users", payload);
        setCurrentUser(created);
        showToast("Đăng ký tài khoản thành công!", "success");
        setTimeout(function () {
          window.location.href = ROLE_HOME[role];
        }, 250);
      } catch (err) {
        showFormError("reg-error", err.message);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Tạo tài khoản & Vào lớp →";
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-auth-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchTab(btn.getAttribute("data-auth-tab"));
      });
    });
    updateRegisterMeta();
    initNoticeFromQuery();
    initOwnerHostQuickAccess();
    initStaticDemoQuickAccess();
    initLogin();
    initRegister();
  });
})();
