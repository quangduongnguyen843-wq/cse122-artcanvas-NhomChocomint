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

  function initNoticeFromQuery() {
    var params = new URLSearchParams(window.location.search);
    var reason = params.get("reason");
    var tab = params.get("tab");
    if (tab === "register") switchTab("register");

    if (reason === "auth") {
      showNotice("Vui lòng đăng nhập bằng tài khoản Học sinh hoặc Giáo viên để tiếp tục.", false);
    } else if (reason === "locked") {
      showNotice("Tài khoản của bạn đã bị Quản trị viên khóa hoặc ngừng kích hoạt.", true);
    } else if (reason === "admin_only") {
      showNotice("Khu vực Quản trị viên chỉ được phép mở từ máy chủ của Admin.", true);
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
        var users = await apiGet("users");
        var found = (users || []).find(function (u) {
          return String(u.email || "").trim().toLowerCase() === email;
        });

        if (!found || String(found.password || "") !== password) {
          showFormError("login-error", "Email hoặc mật khẩu không chính xác.");
          return;
        }
        if (found.status !== "active") {
          showFormError("login-error", "Tài khoản này đang bị Quản trị viên khóa hoặc lưu trữ.");
          return;
        }
        if (found.role === "admin" && !isOwnerMachine()) {
          showFormError("login-error", "Quyền Quản trị viên chỉ được đăng nhập trực tiếp trên máy chủ Admin.");
          return;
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
