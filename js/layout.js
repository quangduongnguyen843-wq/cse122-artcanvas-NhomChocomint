/* ============================================================
   ArtCanvas — js/layout.js
   Tự render Topbar (Khách) hoặc Sidebar + Header (HS/GV/Admin)
   dựa trên <body data-role="..." data-page="...">.
   Kèm: Demo Switcher, toast, modal, kiểm tra kết nối API đầu trang.
   ============================================================ */

"use strict";

const ROLE_NAV = {
  visitor: {
    label: "Khách",
    home: "visitor-art-overview.html",
    items: [
      { page: "visitor-art-overview", href: "visitor-art-overview.html", label: "Tổng quan Mỹ thuật", icon: "compass" },
      { page: "visitor-gallery-preview", href: "visitor-gallery-preview.html", label: "Triển lãm Tiêu biểu", icon: "gallery" },
      { page: "visitor-gallery-3d", href: "visitor-gallery-3d.html?enter=1", label: "Phòng tranh 3D", icon: "gallery" },
      { page: "visitor-still-life", href: "visitor-still-life.html", label: "Dạy vẽ tĩnh vật", icon: "brush" },
      { page: "visitor-art-feedback", href: "visitor-art-feedback.html", label: "Góp ý & Cảm nhận", icon: "chat" }
    ]
  },
  student: {
    label: "Học sinh",
    home: "student-dashboard.html",
    items: [
      { page: "student-dashboard", href: "student-dashboard.html", label: "Góc học tập", icon: "book" },
      { page: "student-canvas", href: "student-canvas.html", label: "Xưởng vẽ Canvas", icon: "brush" },
      { page: "student-practice", href: "student-practice.html", label: "Luyện vẽ tĩnh vật", icon: "brush" },
      { page: "student-coloring", href: "student-coloring.html", label: "Tô màu theo mẫu", icon: "palette" },
      { page: "student-gallery", href: "student-gallery.html", label: "Phòng tranh của tôi", icon: "gallery" },
      { page: "student-submission", href: "student-submission.html", label: "Nộp bài & Chấm điểm", icon: "check" }
    ]
  },
  teacher: {
    label: "Giáo viên",
    home: "teacher-dashboard.html",
    items: [
      { page: "teacher-dashboard", href: "teacher-dashboard.html", label: "Bảng điều khiển", icon: "grid" },
      { page: "teacher-theory-manage", href: "teacher-theory-manage.html", label: "Quản lý Lý thuyết", icon: "book" },
      { page: "teacher-assignment", href: "teacher-assignment.html", label: "Ra bài tập", icon: "file" },
      { page: "teacher-grading", href: "teacher-grading.html", label: "Chấm điểm & Nhận xét", icon: "check" },
      { page: "teacher-class-analysis", href: "teacher-class-analysis.html", label: "Phân tích Lớp học", icon: "chart" }
    ]
  },
  admin: {
    label: "Quản trị viên",
    home: "admin-dashboard.html",
    items: [
      { page: "admin-dashboard", href: "admin-dashboard.html", label: "Bảng điều khiển", icon: "grid" },
      { page: "admin-user-management", href: "admin-user-management.html", label: "Quản lý Người dùng", icon: "users" },
      { page: "admin-catalog-config", href: "admin-catalog-config.html", label: "Cấu hình Danh mục", icon: "layers" }
    ]
  }
};

/* Tài khoản demo khớp bản ghi trong db.json (không cần gọi API). */
const DEMO_USERS = {
  student: { id: 4, hoTen: "Trần Mai Chi", email: "chi.tran@student.artcanvas.vn", role: "student", lop: "MT12A" },
  teacher: { id: 2, hoTen: "Nguyễn Thu Hà", email: "ha.nguyen@artcanvas.vn", role: "teacher", chuyenMon: "Bố cục & Phối cảnh" },
  admin: { id: 1, hoTen: "Lê Văn An", email: "an.le@artcanvas.vn", role: "admin", chucVu: "Quản trị hệ thống" }
};

/* ---------- Tiện ích nhỏ ---------- */

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function el(html) {
  const template = document.createElement("template");
  template.innerHTML = html.trim();
  return template.content.firstElementChild;
}

function initialsOf(name) {
  const parts = String(name || "?").trim().split(/\s+/);
  return parts[parts.length - 1].charAt(0).toUpperCase();
}

/* ---------- Toast ---------- */

function showToast(message, type = "info", duration = 3500) {
  let region = document.querySelector(".toast-region");
  if (!region) {
    region = el('<div class="toast-region" aria-live="polite"></div>');
    document.body.appendChild(region);
  }
  const icons = { success: "✓", error: "✕", warning: "!", info: "i" };
  const toast = el(
    `<div class="toast toast-${type}" role="status">
       <span class="toast-icon">${icons[type] || icons.info}</span>
       <span class="toast-message"></span>
     </div>`
  );
  toast.querySelector(".toast-message").textContent = message;
  region.appendChild(toast);
  setTimeout(() => {
    toast.classList.add("is-leaving");
    toast.addEventListener("animationend", () => toast.remove(), { once: true });
  }, duration);
  return toast;
}

/* ---------- Modal ---------- */

function openModal(id) {
  const overlay = document.getElementById(id);
  if (overlay) overlay.classList.add("is-open");
}

function closeModal(id) {
  const overlay = document.getElementById(id);
  if (overlay) overlay.classList.remove("is-open");
}

function bindModalGlobal() {
  document.addEventListener("click", (event) => {
    const opener = event.target.closest("[data-modal-open]");
    if (opener) {
      openModal(opener.getAttribute("data-modal-open"));
      return;
    }
    const closer = event.target.closest("[data-modal-close]");
    if (closer) {
      const overlay = closer.closest(".modal-overlay");
      if (overlay) overlay.classList.remove("is-open");
      return;
    }
    if (event.target.classList && event.target.classList.contains("modal-overlay")) {
      event.target.classList.remove("is-open");
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      document.querySelectorAll(".modal-overlay.is-open").forEach((m) => m.classList.remove("is-open"));
      document.body.classList.remove("sidebar-open");
    }
  });
}

/* ---------- Bảo vệ phân quyền & Đồng bộ phiên ---------- */

function enforceRoleAccess(role, page, user) {
  const onOwnerHost = typeof isOwnerMachine === "function" ? isOwnerMachine() : true;
  const allowAdminHere = typeof canAccessAdminHere === "function" ? canAccessAdminHere() : onOwnerHost;
  if (role === "visitor" || page === "auth") return true;

  let denyUrl = "";
  if (role === "admin" && !allowAdminHere) {
    denyUrl = "auth.html?reason=admin_only";
  } else if (!user || !user.role) {
    denyUrl = role === "admin" ? "auth.html?portal=admin" : "auth.html?reason=auth";
  } else if (user.role !== role) {
    if (user.role === "admin" && !allowAdminHere) {
      logout();
      denyUrl = "auth.html?reason=admin_only";
    } else {
      const targetHome = (ROLE_NAV[user.role] && ROLE_NAV[user.role].home) || "auth.html";
      denyUrl = targetHome + "?reason=role";
    }
  }

  if (denyUrl) {
    window.__ARTCANVAS_ACCESS_DENIED = true;
    const mainEl = document.getElementById("app-main");
    if (mainEl) mainEl.hidden = true;
    window.location.replace(denyUrl);
    setTimeout(() => {
      if (mainEl) {
        mainEl.hidden = false;
        mainEl.className = "visitor-main";
        mainEl.innerHTML = `<div class="card frame-card" style="max-width:520px;margin:40px auto;text-align:center">
          <p class="kicker">ArtCanvas · Phân quyền</p>
          <h2 style="margin-bottom:10px">Khu vực không thuộc quyền truy cập</h2>
          <p class="muted" style="margin-bottom:18px">Vui lòng chuyển về đúng giao diện tài khoản của bạn hoặc đăng nhập lại.</p>
          <a class="btn btn-primary" href="${denyUrl}">Tiếp tục →</a>
        </div>`;
      }
    }, 150);
    return false;
  }

  return true;
}

function verifyLiveSession(user, role) {
  if (!user || user.id == null || role === "visitor") return;
  apiGet("users/" + encodeURIComponent(user.id))
    .then((fresh) => {
      if (!fresh || fresh.status !== "active" || fresh.role !== user.role) {
        logout();
        window.location.replace("auth.html?reason=locked");
        return;
      }
      setCurrentUser(fresh);
    })
    .catch(() => {
      /* Giữ phiên hiện tại nếu mạng chập chờn */
    });
}

/* ---------- Render khung theo vai trò ---------- */

function userChipHtml(user, roleLabel) {
  if (user) {
    return `
      <span class="user-chip">
        <span class="user-avatar">${escapeHtml(initialsOf(user.hoTen))}</span>
        <span class="user-chip-name">${escapeHtml(user.hoTen)}</span>
      </span>`;
  }
  return `
    <span class="user-chip">
      <span class="user-avatar" style="background: var(--stone);">K</span>
      <span class="user-chip-name">${escapeHtml(roleLabel)}</span>
    </span>`;
}

function brandHtml(homeHref) {
  return `
    <a class="brand" href="${homeHref}">
      <span class="brand-mark" aria-hidden="true">
        <svg class="brand-mark-glyph" viewBox="0 0 100 100" fill="currentColor" fill-rule="evenodd" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" xmlns="http://www.w3.org/2000/svg">
          <path d="M85.5,17.8 L86.8,18.1 L91.0,22.1 L93.7,23.1 L94.0,24.1 L86.1,36.2 L79.6,52.3 L77.6,62.5 L77.3,72.0 L77.6,73.0 L78.2,73.0 L77.6,75.9 L72.3,72.7 L67.4,71.0 L67.4,65.1 L71.0,52.3 L55.3,53.9 L45.4,64.1 L34.9,73.0 L27.7,77.9 L19.1,81.9 L16.2,81.9 L9.6,75.6 L6.0,73.6 L6.0,73.0 L8.3,72.0 L9.3,70.7 L9.9,70.7 L9.3,72.3 L9.6,74.6 L19.8,73.3 L32.3,68.1 L42.1,61.8 L47.0,57.9 L49.3,54.9 L40.5,56.9 L39.8,54.3 L37.9,51.3 L42.8,49.7 L45.4,47.0 L45.1,51.3 L53.9,50.7 Z M78.9,30.3 L63.5,44.7 L59.2,50.3 L72.3,49.7 L73.3,45.7 L79.2,31.3 Z"/>
        </svg>
      </span>
      <span>
        <span class="brand-name">ArtCanvas</span>
        <span class="brand-tag">Nhật ký họa sĩ · Triển lãm nhỏ</span>
      </span>
    </a>`;
}

function renderVisitorLayout(cfg, page, user) {
  const main = document.getElementById("app-main");
  if (!main) return;
  main.classList.add("visitor-main");

  const themePickerHtml = window.ArtThemes ? window.ArtThemes.pillButtonHtml(true) : "";
  const onOwnerHost = typeof isOwnerMachine === "function" ? isOwnerMachine() : true;
  const allowAdminHere = typeof canAccessAdminHere === "function" ? canAccessAdminHere() : onOwnerHost;
  const canUseSession = user && (user.role !== "admin" || allowAdminHere);

  let authControlsHtml = "";
  if (canUseSession && ROLE_NAV[user.role]) {
    const roleCfg = ROLE_NAV[user.role];
    authControlsHtml = `
      <a class="btn btn-primary btn-sm" href="${roleCfg.home}">Vào ${escapeHtml(roleCfg.label)} →</a>
      ${userChipHtml(user, roleCfg.label)}
      <button class="btn btn-outline btn-sm" type="button" data-visitor-logout style="color:var(--chrome-ink);border-color:var(--chrome-border)">Thoát</button>`;
  } else {
    authControlsHtml = `
      <a class="btn btn-primary btn-sm" href="auth.html">Đăng nhập / Đăng ký</a>
      ${onOwnerHost ? `<a class="btn btn-outline btn-sm" href="auth.html" style="color:var(--chrome-accent);border-color:var(--chrome-border)" title="Chỉ hiện trên máy chủ Admin">Quản trị</a>` : ""}`;
  }

  const topbar = el(`
    <header class="visitor-topbar">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;">
        <button class="ac-drawer-btn" type="button" data-drawer-open aria-label="Mở phụ lục điều hướng" title="Mở phụ lục">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>
        </button>
        ${brandHtml(cfg.home)}
      </div>
      <div class="topbar-actions">
        ${themePickerHtml}
        ${colorModeBtnHtml()}
        ${authControlsHtml}
      </div>
    </header>`);
  main.before(topbar);

  const logoutBtn = topbar.querySelector("[data-visitor-logout]");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      logout();
      showToast("Đã đăng xuất.", "info");
      setTimeout(() => window.location.reload(), 250);
    });
  }

  const footerLinks = cfg.items
    .map((item) => {
      const active = item.page === page ? ' class="active"' : "";
      return `<li><a href="${item.href}"${active}>${escapeHtml(item.label)}</a></li>`;
    })
    .join("");

  const roleLinks = [
    '<li><a href="auth.html">Đăng nhập Học sinh / Giáo viên</a></li>',
    '<li><a href="auth.html?tab=register">Đăng ký tài khoản mới</a></li>',
    onOwnerHost ? '<li><a href="admin-dashboard.html">Cổng Quản trị viên (Máy chủ)</a></li>' : ""
  ].join("");

  const footer = el(`
    <footer class="visitor-footer">
      <div class="footer-grid">
        <div class="footer-col">
          ${brandHtml(cfg.home)}
          <p class="muted small" style="margin-top: 12px; max-width: 34ch;">
            Hệ thống hỗ trợ giảng dạy và học tập Mỹ thuật: bố cục, màu sắc, phối cảnh —
            đồ án CSE122, phát triển bằng HTML, CSS và JavaScript thuần.
          </p>
        </div>
        <nav class="footer-col" aria-label="Điều hướng khách">
          <h4>Khám phá</h4>
          <ul class="footer-nav">${footerLinks}</ul>
        </nav>
        <nav class="footer-col" aria-label="Khu vực thành viên">
          <h4>Tài khoản &amp; Lớp học</h4>
          <ul class="footer-nav">${roleLinks}</ul>
        </nav>
      </div>
      <div class="footer-note">
        <span>© 2026 ArtCanvas — Nhóm đồ án CSE122.</span>
        <span>Không gian Danh họa Kinh điển · Học sinh &amp; Giáo viên tự đăng ký</span>
      </div>
    </footer>`);
  main.after(footer);
}

function renderAppLayout(cfg, role, page, user) {
  const main = document.getElementById("app-main");
  if (!main) return;
  main.classList.add("app-main");

  const currentItem = cfg.items.find((item) => item.page === page);
  const currentLabel = currentItem ? currentItem.label : "Trang";

  const navLinks = cfg.items
    .map((item) => {
      const active = item.page === page ? " active" : "";
      const iconSvg = (typeof DRAWER_ICONS !== "undefined" && DRAWER_ICONS[item.icon]) || DRAWER_ICONS.compass;
      return `
        <a class="side-link${active}" href="${item.href}">
          <span class="side-icon" aria-hidden="true">${iconSvg}</span>
          <span>${escapeHtml(item.label)}</span>
        </a>`;
    })
    .join("");

  const shownUser = user && user.role === role ? user : null;
  const userName = shownUser ? shownUser.hoTen : "Chưa đăng nhập";
  const userMeta = shownUser
    ? (shownUser.lop || shownUser.chuyenMon || shownUser.chucVu || cfg.label)
    : cfg.label;

  const extraShortcut = role === "admin"
    ? '<a class="btn btn-outline btn-sm" href="visitor-art-overview.html" style="color:var(--chrome-accent);border-color:var(--chrome-border);width:100%">Xem trang Khách ↗</a>'
    : '<a class="btn btn-ghost btn-sm" href="visitor-gallery-preview.html" style="color:var(--chrome-muted);border-color:var(--chrome-border);width:100%">Xem Triển lãm mở ↗</a>';

  const sidebar = el(`
    <aside class="sidebar" id="app-sidebar" aria-label="Điều hướng chính">
      <div class="sidebar-brand">
        ${brandHtml(cfg.home)}
        <div class="sidebar-role"><span class="badge badge-indigo">${escapeHtml(cfg.label)}</span></div>
      </div>
      <nav class="sidebar-nav">${navLinks}</nav>
      <div class="sidebar-foot">
        ${window.ArtThemes ? window.ArtThemes.pillButtonHtml(false) : ""}
        ${extraShortcut}
        <div class="sidebar-user">
          <span class="user-avatar">${escapeHtml(initialsOf(shownUser ? shownUser.hoTen : "?"))}</span>
          <div class="sidebar-user-meta">
            <p class="sidebar-user-name">${escapeHtml(userName)}</p>
            <p class="sidebar-user-role">${escapeHtml(userMeta)}</p>
          </div>
          <button class="btn btn-ghost btn-sm" type="button" data-logout title="Đăng xuất">Thoát</button>
        </div>
      </div>
    </aside>`);

  const overlay = el('<div class="sidebar-overlay" data-sidebar-close></div>');

  const header = el(`
    <header class="app-header">
      <button class="hamburger" type="button" data-sidebar-toggle aria-label="Mở/đóng menu"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
      <button class="ac-drawer-btn" type="button" data-drawer-open aria-label="Mở phụ lục điều hướng" title="Phụ lục nhanh">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>
      </button>
      <div class="breadcrumb">
        ${escapeHtml(cfg.label)}<span class="crumb-sep">/</span><strong>${escapeHtml(currentLabel)}</strong>
      </div>
      ${window.ArtThemes ? window.ArtThemes.pillButtonHtml(true) : ""}
      ${colorModeBtnHtml()}
      ${userChipHtml(shownUser, cfg.label)}
    </header>`);

  const shell = el('<div class="app-shell"></div>');
  const appBody = el('<div class="app-body"></div>');
  main.replaceWith(shell);
  appBody.appendChild(header);
  appBody.appendChild(main);
  shell.appendChild(sidebar);
  shell.appendChild(overlay);
  shell.appendChild(appBody);

  const toggle = header.querySelector("[data-sidebar-toggle]");
  toggle.addEventListener("click", () => document.body.classList.toggle("sidebar-open"));
  overlay.addEventListener("click", () => document.body.classList.remove("sidebar-open"));
  sidebar.querySelectorAll(".side-link").forEach((link) =>
    link.addEventListener("click", () => document.body.classList.remove("sidebar-open"))
  );

  sidebar.querySelector("[data-logout]").addEventListener("click", () => {
    logout();
    showToast("Đã đăng xuất.", "info");
    setTimeout(() => (window.location.href = "auth.html"), 300);
  });
}

/* ---------- Kiểm tra kết nối API + 3 trạng thái đầu trang ---------- */

function bootApiStatus() {
  const strip = document.getElementById("api-status");
  if (!strip) return;
  const resource = document.body.dataset.resource;
  if (!resource) {
    strip.hidden = true;
    return;
  }
  const query = document.body.dataset.query || "";

  const panes = {
    loading: strip.querySelector('[data-state="loading"]'),
    empty: strip.querySelector('[data-state="empty"]'),
    error: strip.querySelector('[data-state="error"]'),
    ok: strip.querySelector('[data-state="ok"]')
  };
  const errorMessage = strip.querySelector("[data-error-message]");
  const retryButton = strip.querySelector("[data-retry]");

  function show(name) {
    Object.entries(panes).forEach(([key, pane]) => {
      if (pane) pane.hidden = key !== name;
    });
  }

  async function run() {
    show("loading");
    try {
      const data = await apiGet(resource, query);
      const count = Array.isArray(data) ? data.length : data ? 1 : 0;
      if (count === 0) {
        show("empty");
      } else {
        if (panes.ok) {
          const isDemo = typeof isStaticDemoHost === "function" && isStaticDemoHost();
          panes.ok.textContent = isDemo
            ? `Đã nạp dữ liệu Demo (${count} bản ghi từ bảng "${resource}" · lưu tạm trên trình duyệt).`
            : `Đã kết nối JSON Server · bảng "${resource}" trả về ${count} bản ghi.`;
        }
        show("ok");
      }
    } catch (error) {
      if (errorMessage) errorMessage.textContent = error.message;
      show("error");
    }
  }

  if (retryButton) retryButton.addEventListener("click", run);
  run();
}

/* ---------- Phụ lục kéo bên cạnh (Áp dụng cho cả 4 vai trò) ---------- */

const DRAWER_ICONS = {
  compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
  gallery: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 15l-5-5L5 20"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5a2 2 0 0 1 2-2h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H4a2 2 0 0 1-2-2V5z"/><path d="M22 5a2 2 0 0 0-2-2h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7a2 2 0 0 0 2-2V5z"/></svg>',
  brush: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M18.37 2.63 14 7l-1.59-1.59a2 2 0 0 0-2.82 0L8 7l9 9 1.59-1.59a2 2 0 0 0 0-2.82L17 10l4.37-4.37a2.12 2.12 0 1 0-3-3Z"/><path d="M9 8c-2 3-4 3.5-7 4l8 10c2-1 6-5 6-7"/></svg>',
  palette: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="M40.5 11.2 C25.5 4.2 10.5 10.2 8.2 19.5 C6.5 26.2 16.5 28.5 17.8 34.8 C19.2 41.2 8.5 46.5 11.8 53.2 C16.5 62.2 41.5 60.5 50.8 45.8 C57.2 35.8 55.8 20.5 46.2 14.5"/><circle cx="23.5" cy="18.5" r="4.2"/><circle cx="44.2" cy="31.5" r="4.2"/><circle cx="37.2" cy="46.8" r="4.2"/><circle cx="22.8" cy="47.2" r="4.2"/><path d="M47.8 6.5 C50.5 8.2 42.2 21.8 35.8 29.8 L31.2 26.8 C36.2 18.2 45.2 4.8 47.8 6.5 Z"/><path d="M31.2 26.8 C27.2 27.6 25.4 31.8 26.8 35.2 C25.8 37.5 24.4 39.2 23.0 39.8 C27.2 41.4 32.8 40.6 34.8 36.2 C36.2 33.4 36.4 31.2 35.8 29.8 Z"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 3v4M17 5h4"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>',
  file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>'
};

const ROLE_DRAWER = {
  visitor: {
    searchPlaceholder: "Tìm kiếm trong triển lãm…",
    mottoTitle: "Nhìn thế giới. Vẽ câu chuyện.",
    mottoDesc: "Khám phá kiệt tác hội họa, ngôn ngữ bố cục và không gian sáng tạo của ArtCanvas.",
    footerLabel: "CSE122 · Triển lãm Khách",
    groups: [
      {
        caption: "Khám phá triển lãm",
        items: [
          { page: "visitor-art-overview", href: "visitor-art-overview.html", label: "Tổng quan Mỹ thuật", icon: "compass" },
          { page: "visitor-gallery-preview", href: "visitor-gallery-preview.html", label: "Triển lãm Tiêu biểu", icon: "gallery", badge: "MỚI" },
          { page: "visitor-art-feedback", href: "visitor-art-feedback.html", label: "Góp ý & Cảm nhận", icon: "chat" }
        ]
      },
      {
        caption: "Khu vực thành viên",
        items: [
          { action: "open-account", label: "Tài khoản của bạn", icon: "users" },
          { href: "student-dashboard.html", label: "Khu Học sinh", icon: "brush" },
          { href: "teacher-dashboard.html", label: "Khu Giáo viên", icon: "book" },
          { href: "admin-dashboard.html", label: "Khu Quản trị viên", icon: "layers" }
        ]
      }
    ]
  },
  student: {
    searchPlaceholder: "Tìm kiếm mục học tập…",
    mottoTitle: "Mỗi nét vẽ. Một góc nhìn.",
    mottoDesc: "Học lý thuyết mỹ thuật, vẽ trực tiếp trên Canvas, nộp bài & nhận chấm điểm cùng Cô Lucy.",
    footerLabel: "CSE122 · Không gian Học sinh",
    groups: [
      {
        caption: "Không gian học tập",
        items: [
          { page: "student-dashboard", href: "student-dashboard.html", label: "Góc học tập", icon: "book" },
          { page: "student-canvas", href: "student-canvas.html", label: "Xưởng vẽ Canvas", icon: "brush" },
          { page: "student-coloring", href: "student-coloring.html", label: "Tô màu theo mẫu", icon: "palette", badge: "MỚI" },
          { page: "student-gallery", href: "student-gallery.html", label: "Phòng tranh của tôi", icon: "gallery" },
          { page: "student-submission", href: "student-submission.html", label: "Nộp bài & Chấm điểm", icon: "check" }
        ]
      },
      {
        caption: "Tiện ích nhanh",
        items: [
          { action: "open-ai", label: "AI Art (Hỏi đáp nhanh)", icon: "palette", badge: "AI" },
          { action: "open-account", label: "Tài khoản của bạn", icon: "users" },
          { href: "visitor-gallery-preview.html", label: "Xem Triển lãm mở", icon: "compass" }
        ]
      }
    ]
  },
  teacher: {
    searchPlaceholder: "Tìm kiếm công cụ giảng dạy…",
    mottoTitle: "Dẫn lối sáng tạo.",
    mottoDesc: "Quản lý bài giảng lý thuyết, giao đề vẽ, chấm điểm chi tiết và theo dõi tiến độ lớp học.",
    footerLabel: "CSE122 · Không gian Giáo viên",
    groups: [
      {
        caption: "Giảng dạy & Đánh giá",
        items: [
          { page: "teacher-dashboard", href: "teacher-dashboard.html", label: "Bảng điều khiển", icon: "grid" },
          { page: "teacher-theory-manage", href: "teacher-theory-manage.html", label: "Quản lý Lý thuyết", icon: "book" },
          { page: "teacher-assignment", href: "teacher-assignment.html", label: "Ra bài tập", icon: "file" },
          { page: "teacher-grading", href: "teacher-grading.html", label: "Chấm điểm & Nhận xét", icon: "check", badge: "MỚI" },
          { page: "teacher-class-analysis", href: "teacher-class-analysis.html", label: "Phân tích Lớp học", icon: "chart" }
        ]
      },
      {
        caption: "Khám phá nhanh",
        items: [
          { action: "open-account", label: "Tài khoản của bạn", icon: "users" },
          { href: "visitor-gallery-preview.html", label: "Xem Triển lãm mở", icon: "gallery" },
          { href: "student-dashboard.html", label: "Chuyển sang Học sinh", icon: "brush" }
        ]
      }
    ]
  },
  admin: {
    searchPlaceholder: "Tìm kiếm mục quản trị…",
    mottoTitle: "Quản trị gọn gàng.",
    mottoDesc: "Giám sát hệ thống, quản lý tài khoản người dùng và cấu hình danh mục mỹ thuật ArtCanvas.",
    footerLabel: "CSE122 · Khu Quản trị viên",
    groups: [
      {
        caption: "Hệ thống ArtCanvas",
        items: [
          { page: "admin-dashboard", href: "admin-dashboard.html", label: "Bảng điều khiển", icon: "grid" },
          { page: "admin-user-management", href: "admin-user-management.html", label: "Quản lý Người dùng", icon: "users" },
          { page: "admin-catalog-config", href: "admin-catalog-config.html", label: "Cấu hình Danh mục", icon: "layers", badge: "MỚI" }
        ]
      },
      {
        caption: "Chuyển nhanh khu vực",
        items: [
          { action: "open-account", label: "Tài khoản của bạn", icon: "users" },
          { href: "teacher-dashboard.html", label: "Khu Giáo viên", icon: "book" },
          { href: "student-dashboard.html", label: "Khu Học sinh", icon: "brush" },
          { href: "visitor-art-overview.html", label: "Trang chủ Khách", icon: "compass" }
        ]
      }
    ]
  }
};

function renderAppendixDrawer(cfg, role, page) {
  const drawerCfg = ROLE_DRAWER[role] || ROLE_DRAWER.visitor;

  const groupsHtml = drawerCfg.groups
    .map((group) => {
      const itemsHtml = group.items
        .map((item) => {
          const isActive = item.page && item.page === page ? " active" : "";
          const icon = DRAWER_ICONS[item.icon] || DRAWER_ICONS.compass;
          const badge = item.badge ? `<span class="ac-drawer-badge">${escapeHtml(item.badge)}</span>` : "";
          if (item.action) {
            return `
              <button class="ac-drawer-link" type="button" data-drawer-action="${escapeHtml(item.action)}" data-search="${escapeHtml(item.label.toLowerCase())}">
                ${icon}
                <span>${escapeHtml(item.label)}</span>
                ${badge}
              </button>`;
          }
          return `
            <a class="ac-drawer-link${isActive}" href="${escapeHtml(item.href)}" data-search="${escapeHtml(item.label.toLowerCase())}">
              ${icon}
              <span>${escapeHtml(item.label)}</span>
              ${badge}
            </a>`;
        })
        .join("");

      return `
        <div class="ac-drawer-group" data-drawer-group>
          <p class="ac-drawer-caption">${escapeHtml(group.caption)}</p>
          <div class="ac-drawer-list">${itemsHtml}</div>
        </div>`;
    })
    .join("");

  const scrim = el('<div class="ac-drawer-scrim" data-drawer-close></div>');
  const drawer = el(`
    <aside class="ac-drawer" id="ac-appendix-drawer" role="dialog" aria-modal="true" aria-label="Phụ lục điều hướng">
      <div class="ac-drawer-head">
        ${brandHtml(cfg.home)}
        <button class="ac-drawer-close" type="button" data-drawer-close aria-label="Đóng phụ lục">&times;</button>
      </div>
      <div class="ac-drawer-search">
        ${DRAWER_ICONS.search}
        <input type="search" id="ac-drawer-search-input" placeholder="${escapeHtml(drawerCfg.searchPlaceholder)}" autocomplete="off">
      </div>
      ${groupsHtml}
      <div class="ac-drawer-note">
        <strong>${escapeHtml(drawerCfg.mottoTitle)}</strong>
        <p>${escapeHtml(drawerCfg.mottoDesc)}</p>
      </div>
      <div class="ac-drawer-foot">${escapeHtml(drawerCfg.footerLabel)}</div>
    </aside>`);

  document.body.appendChild(scrim);
  document.body.appendChild(drawer);

  const searchInput = drawer.querySelector("#ac-drawer-search-input");

  function openDrawer() {
    document.body.classList.add("ac-drawer-open");
    if (searchInput) setTimeout(() => searchInput.focus(), 80);
  }
  function closeDrawer() {
    document.body.classList.remove("ac-drawer-open");
  }

  document.querySelectorAll("[data-drawer-open]").forEach((btn) => btn.addEventListener("click", openDrawer));
  scrim.addEventListener("click", closeDrawer);
  drawer.querySelectorAll("[data-drawer-close]").forEach((btn) => btn.addEventListener("click", closeDrawer));
  drawer.querySelectorAll(".ac-drawer-link").forEach((elItem) => {
    elItem.addEventListener("click", () => {
      const action = elItem.getAttribute("data-drawer-action");
      closeDrawer();
      if (action === "open-ai" && typeof window.openArtCanvasAI === "function") {
        window.openArtCanvasAI();
      } else if (action === "open-account" && typeof window.openArtCanvasAccount === "function") {
        window.openArtCanvasAccount();
      }
    });
  });

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      const q = searchInput.value.trim().toLowerCase();
      drawer.querySelectorAll("[data-drawer-group]").forEach((grp) => {
        let visibleCount = 0;
        grp.querySelectorAll(".ac-drawer-link").forEach((link) => {
          const hay = (link.getAttribute("data-search") || "") + " " + link.textContent.toLowerCase();
          const show = !q || hay.includes(q);
          link.style.display = show ? "" : "none";
          if (show) visibleCount++;
        });
        grp.style.display = visibleCount > 0 ? "" : "none";
      });
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeDrawer();
  });
}

/* ---------- Nút nổi "Hỏi AI" & Khung trợ lý AI (Chỉ giao diện Học sinh) ---------- */

function mountStudentAiWidget(page) {
  if (page === "student-ai-chat") return;

  const quillBrushSvg = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M40.5 11.2 C25.5 4.2 10.5 10.2 8.2 19.5 C6.5 26.2 16.5 28.5 17.8 34.8 C19.2 41.2 8.5 46.5 11.8 53.2 C16.5 62.2 41.5 60.5 50.8 45.8 C57.2 35.8 55.8 20.5 46.2 14.5"/><circle cx="23.5" cy="18.5" r="4.2"/><circle cx="44.2" cy="31.5" r="4.2"/><circle cx="37.2" cy="46.8" r="4.2"/><circle cx="22.8" cy="47.2" r="4.2"/><path d="M47.8 6.5 C50.5 8.2 42.2 21.8 35.8 29.8 L31.2 26.8 C36.2 18.2 45.2 4.8 47.8 6.5 Z"/><line x1="32.4" y1="24.8" x2="37.2" y2="27.8"/><path d="M31.2 26.8 C27.2 27.6 25.4 31.8 26.8 35.2 C25.8 37.5 24.4 39.2 23.0 39.8 C27.2 41.4 32.8 40.6 34.8 36.2 C36.2 33.4 36.4 31.2 35.8 29.8 Z"/></svg>';
  const sendSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>';
  const trashSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="15" height="15"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>';

  const launcher = el(`
    <button class="ac-ai-launcher" type="button" id="ac-ai-launcher" aria-label="Mở AI Art" aria-expanded="false">
      ${quillBrushSvg}
      <span>AI Art</span>
    </button>`);

  const backdrop = el('<div class="ac-ai-backdrop" id="ac-ai-backdrop"></div>');

  const panel = el(`
    <section class="ac-ai-panel" id="ac-ai-panel" role="dialog" aria-modal="false" aria-label="AI Art — Trợ lý Mỹ thuật">
      <div class="ac-ai-header">
        <span class="ac-ai-emblem" aria-hidden="true">${quillBrushSvg}</span>
        <div class="ac-ai-head-text">
          <p class="ac-ai-eyebrow">Bạn đồng hành học Mỹ thuật</p>
          <h2 class="ac-ai-title">AI Art</h2>
        </div>
        <button class="ac-ai-icon-btn" type="button" id="ac-ai-close" aria-label="Đóng trợ lý">&times;</button>
      </div>

      <div class="ac-ai-toolbar">
        <div class="ac-ai-modes" role="group" aria-label="Chế độ trả lời">
          <button class="ac-ai-mode-btn" type="button" data-ai-mode="ai" aria-pressed="true">Hỏi AI</button>
          <button class="ac-ai-mode-btn" type="button" data-ai-mode="lookup" aria-pressed="false">Tra cứu mỹ thuật</button>
        </div>
        <button class="ac-ai-icon-btn" type="button" id="lucy-chat-clear" title="Xóa hội thoại" aria-label="Xóa hội thoại">${trashSvg}</button>
      </div>

      <p class="ac-ai-status" id="lucy-status-sub">AI cục bộ nâng cao · Sẵn sàng giải đáp phối màu, bố cục &amp; đề vẽ</p>

      <div class="ac-ai-messages" id="lucy-chat-messages" role="log" aria-live="polite"></div>

      <div class="ac-ai-suggestions sv-chat-suggestions" aria-label="Gợi ý câu hỏi nhanh">
        <button class="ac-ai-chip" type="button" data-lucy-q="Cách tăng điểm bài vẽ?">Cách tăng điểm</button>
        <button class="ac-ai-chip" type="button" data-lucy-q="Cách phối màu hài hòa theo quy tắc 60-30-10?">Phối màu 60-30-10</button>
        <button class="ac-ai-chip" type="button" data-lucy-q="Cách pha màu da người tự nhiên?">Pha màu da người</button>
        <button class="ac-ai-chip" type="button" data-lucy-q="Đố em 1 câu về mỹ thuật">Đố vui Quiz</button>
        <button class="ac-ai-chip" type="button" data-lucy-q="Các đề vẽ nào đang mở?">Đề vẽ đang mở</button>
      </div>

      <form class="ac-ai-form" id="lucy-chat-form" autocomplete="off">
        <div class="ac-ai-input-row">
          <textarea id="lucy-chat-input" rows="1" maxlength="1200" placeholder="Nhập câu hỏi của bạn (vd: pha màu cam, quy tắc 1/3)…" aria-label="Câu hỏi cho Trợ lý AI"></textarea>
          <button class="ac-ai-send-btn" type="submit" aria-label="Gửi câu hỏi">${sendSvg}</button>
        </div>
        <div class="ac-ai-compose-note">
          <span>Enter để gửi · Shift + Enter xuống dòng</span>
          <span id="ac-ai-count">0/1200</span>
        </div>
      </form>
    </section>`);

  document.body.appendChild(backdrop);
  document.body.appendChild(panel);
  document.body.appendChild(launcher);

  const closeBtn = panel.querySelector("#ac-ai-close");
  const input = panel.querySelector("#lucy-chat-input");
  const form = panel.querySelector("#lucy-chat-form");
  const counter = panel.querySelector("#ac-ai-count");

  function openPanel() {
    panel.classList.add("is-open");
    backdrop.classList.add("is-open");
    launcher.setAttribute("aria-expanded", "true");
    setTimeout(() => { if (input) input.focus(); }, 120);
  }
  function closePanel() {
    panel.classList.remove("is-open");
    backdrop.classList.remove("is-open");
    launcher.setAttribute("aria-expanded", "false");
  }
  window.openArtCanvasAI = openPanel;

  launcher.addEventListener("click", () => {
    if (panel.classList.contains("is-open")) closePanel();
    else openPanel();
  });
  closeBtn.addEventListener("click", closePanel);
  backdrop.addEventListener("click", closePanel);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && panel.classList.contains("is-open")) closePanel();
  });

  // Đếm ký tự & hỗ trợ Enter để gửi / Shift+Enter xuống dòng
  if (input && form) {
    input.addEventListener("input", () => {
      if (counter) counter.textContent = `${input.value.length}/1200`;
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (input.value.trim()) {
          form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
          if (counter) counter.textContent = "0/1200";
        }
      }
    });
    form.addEventListener("submit", () => {
      setTimeout(() => { if (counter) counter.textContent = `${input.value.length}/1200`; }, 20);
    });
  }

  // Nút chuyển chế độ Hỏi AI / Tra cứu mỹ thuật (đổi bộ chip gợi ý tương ứng)
  panel.querySelectorAll("[data-ai-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.getAttribute("data-ai-mode");
      panel.querySelectorAll("[data-ai-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      const wrap = panel.querySelector(".ac-ai-suggestions");
      if (!wrap) return;
      const aiChips = [
        ["Cách tăng điểm", "Cách tăng điểm bài vẽ?"],
        ["Phối màu 60-30-10", "Cách phối màu hài hòa theo quy tắc 60-30-10?"],
        ["Pha màu da người", "Cách pha màu da người tự nhiên?"],
        ["Đố vui Quiz", "Đố em 1 câu về mỹ thuật"],
        ["Đề vẽ đang mở", "Các đề vẽ nào đang mở?"]
      ];
      const lookupChips = [
        ["Quy tắc 1/3", "Quy tắc 1/3 là gì?"],
        ["Tỉ lệ vàng", "Tỉ lệ vàng là gì?"],
        ["Phối cảnh 2 điểm tụ", "Cách vẽ phối cảnh 2 điểm tụ?"],
        ["Đánh bóng tạo khối", "Cách đánh bóng tạo khối"],
        ["Chọn bút vẽ", "Gợi ý chọn bút vẽ"]
      ];
      const list = mode === "lookup" ? lookupChips : aiChips;
      wrap.innerHTML = list
        .map(([label, q]) => `<button class="ac-ai-chip" type="button" data-lucy-q="${escapeHtml(q)}">${escapeHtml(label)}</button>`)
        .join("");
      wrap.querySelectorAll("[data-lucy-q]").forEach((chip) => {
        chip.addEventListener("click", () => {
          const text = chip.getAttribute("data-lucy-q") || chip.textContent;
          if (input && form) {
            input.value = text;
            form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
          }
        });
      });
    });
  });

  // Tải động bộ não AI sẵn có (js/student-ai-chat.js) mà không cần sửa từng file HTML
  if (typeof window.ArtCanvasAIBoot === "function") {
    window.ArtCanvasAIBoot();
  } else {
    const script = document.createElement("script");
    script.src = "js/student-ai-chat.js?v=2";
    document.body.appendChild(script);
  }
}

/* ---------- Tài khoản của bạn (Avatar, Thông tin, Đổi mật khẩu) ---------- */

const ACCOUNT_PROFILE_KEY = "artcanvas.accountProfiles.v1";

function loadAccountProfile(role, fallbackUser) {
  let map = {};
  try {
    map = JSON.parse(localStorage.getItem(ACCOUNT_PROFILE_KEY) || "{}") || {};
  } catch (e) {}
  const base = fallbackUser || DEMO_USERS[role] || {
    hoTen: "Khách tham quan",
    email: "khach@artcanvas.vn",
    role: "visitor"
  };
  const saved = map[role] || {};
  return {
    ...base,
    ...saved,
    role
  };
}

function saveAccountProfile(role, profile) {
  let map = {};
  try {
    map = JSON.parse(localStorage.getItem(ACCOUNT_PROFILE_KEY) || "{}") || {};
  } catch (e) {}
  map[role] = profile;
  localStorage.setItem(ACCOUNT_PROFILE_KEY, JSON.stringify(map));
  if (role !== "visitor" && typeof setCurrentUser === "function") {
    const clean = { ...profile };
    delete clean.passwordHash;
    setCurrentUser(clean);
  }
}

function syncUserUi(profile) {
  const name = profile.hoTen || "Người dùng";
  const meta = profile.lop || profile.chuyenMon || profile.chucVu || (ROLE_NAV[profile.role] ? ROLE_NAV[profile.role].label : "");
  const initial = initialsOf(name);

  document.querySelectorAll(".user-avatar").forEach((av) => {
    if (profile.avatarData) {
      av.style.backgroundImage = `url("${profile.avatarData}")`;
      av.classList.add("has-photo");
      av.textContent = "";
    } else {
      av.style.backgroundImage = "";
      av.classList.remove("has-photo");
      av.textContent = initial;
    }
  });
  document.querySelectorAll(".user-chip-name").forEach((elName) => { elName.textContent = name; });
  document.querySelectorAll(".sidebar-user-name").forEach((elName) => { elName.textContent = name; });
  document.querySelectorAll(".sidebar-user-role").forEach((elMeta) => { if (meta) elMeta.textContent = meta; });
}

function compressAvatarFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được file ảnh."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("File không phải ảnh hợp lệ."));
      img.onload = () => {
        const size = 200;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const c = canvas.getContext("2d");
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        c.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function mountAccountModal(cfg, role, user) {
  let profile = loadAccountProfile(role, user && user.role === role ? user : null);
  syncUserUi(profile);

  const metaLabel = role === "student" ? "Lớp" : role === "teacher" ? "Chuyên môn" : role === "admin" ? "Chức vụ" : "Ghi chú";
  const metaValue = profile.lop || profile.chuyenMon || profile.chucVu || "";

  const overlay = el(`
    <div class="ac-account-overlay" id="ac-account-overlay" role="dialog" aria-modal="true" aria-label="Tài khoản của bạn">
      <div class="ac-account-modal">
        <div class="ac-account-head">
          <div>
            <p class="ac-account-eyebrow">Cài đặt tài khoản</p>
            <h2 class="ac-account-title">Tài khoản của bạn</h2>
          </div>
          <button class="ac-ai-icon-btn" type="button" id="ac-account-close" aria-label="Đóng">&times;</button>
        </div>

        <div class="ac-account-body">
          <div class="ac-account-avatar-card">
            <div class="ac-account-avatar-preview" id="ac-acc-avatar-preview"></div>
            <div class="ac-account-avatar-meta">
              <p class="ac-account-avatar-name" id="ac-acc-display-name"></p>
              <p class="ac-account-avatar-sub">${escapeHtml(cfg.label)} · ${escapeHtml(profile.email || "")}</p>
              <div class="ac-account-avatar-actions">
                <label class="btn btn-primary btn-sm" for="ac-acc-avatar-input" style="cursor:pointer;">Đổi ảnh đại diện</label>
                <input type="file" id="ac-acc-avatar-input" accept="image/*" hidden>
                <button class="btn btn-outline btn-sm" type="button" id="ac-acc-avatar-remove">Xóa ảnh</button>
              </div>
            </div>
          </div>

          <form class="ac-account-section" id="ac-acc-info-form">
            <h3>Thông tin tài khoản</h3>
            <div class="ac-account-grid">
              <div class="ac-account-field">
                <label for="ac-acc-name">Họ và tên</label>
                <input id="ac-acc-name" type="text" required value="${escapeHtml(profile.hoTen || "")}">
              </div>
              <div class="ac-account-field">
                <label for="ac-acc-role">Vai trò</label>
                <input id="ac-acc-role" type="text" readonly value="${escapeHtml(cfg.label)}">
              </div>
              <div class="ac-account-field is-full">
                <label for="ac-acc-email">Email</label>
                <input id="ac-acc-email" type="email" required value="${escapeHtml(profile.email || "")}">
              </div>
              <div class="ac-account-field">
                <label for="ac-acc-meta">${escapeHtml(metaLabel)}</label>
                <input id="ac-acc-meta" type="text" value="${escapeHtml(metaValue)}">
              </div>
              <div class="ac-account-field">
                <label for="ac-acc-phone">Số điện thoại</label>
                <input id="ac-acc-phone" type="tel" placeholder="Chưa cập nhật" value="${escapeHtml(profile.phone || "")}">
              </div>
            </div>
            <p class="ac-account-msg" id="ac-acc-info-msg" aria-live="polite"></p>
            <div class="ac-account-actions">
              <button class="btn btn-primary btn-sm" type="submit">Lưu thông tin</button>
            </div>
          </form>

          <form class="ac-account-section" id="ac-acc-pw-form">
            <h3>Đổi mật khẩu</h3>
            <div class="ac-account-grid">
              <div class="ac-account-field is-full">
                <label for="ac-pw-current">Mật khẩu hiện tại</label>
                <div class="ac-account-pw-wrap">
                  <input id="ac-pw-current" type="password" placeholder="Nhập mật khẩu hiện tại">
                  <button class="ac-account-pw-toggle" type="button" data-pw-toggle="ac-pw-current" aria-label="Hiện/ẩn mật khẩu"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg></button>
                </div>
              </div>
              <div class="ac-account-field">
                <label for="ac-pw-new">Mật khẩu mới</label>
                <div class="ac-account-pw-wrap">
                  <input id="ac-pw-new" type="password" placeholder="Tối thiểu 6 ký tự">
                  <button class="ac-account-pw-toggle" type="button" data-pw-toggle="ac-pw-new" aria-label="Hiện/ẩn mật khẩu"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg></button>
                </div>
              </div>
              <div class="ac-account-field">
                <label for="ac-pw-confirm">Xác nhận mật khẩu mới</label>
                <div class="ac-account-pw-wrap">
                  <input id="ac-pw-confirm" type="password" placeholder="Nhập lại mật khẩu mới">
                  <button class="ac-account-pw-toggle" type="button" data-pw-toggle="ac-pw-confirm" aria-label="Hiện/ẩn mật khẩu"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg></button>
                </div>
              </div>
            </div>
            <p class="ac-account-msg" id="ac-acc-pw-msg" aria-live="polite"></p>
            <div class="ac-account-actions">
              <button class="btn btn-outline btn-sm" type="submit">Cập nhật mật khẩu</button>
            </div>
          </form>
        </div>
      </div>
    </div>`);

  document.body.appendChild(overlay);

  const preview = overlay.querySelector("#ac-acc-avatar-preview");
  const displayName = overlay.querySelector("#ac-acc-display-name");
  const avatarInput = overlay.querySelector("#ac-acc-avatar-input");
  const removeBtn = overlay.querySelector("#ac-acc-avatar-remove");
  const infoForm = overlay.querySelector("#ac-acc-info-form");
  const infoMsg = overlay.querySelector("#ac-acc-info-msg");
  const pwForm = overlay.querySelector("#ac-acc-pw-form");
  const pwMsg = overlay.querySelector("#ac-acc-pw-msg");

  function refreshPreview() {
    displayName.textContent = profile.hoTen || "Người dùng";
    if (profile.avatarData) {
      preview.style.backgroundImage = `url("${profile.avatarData}")`;
      preview.textContent = "";
      removeBtn.disabled = false;
    } else {
      preview.style.backgroundImage = "";
      preview.textContent = initialsOf(profile.hoTen || "?");
      removeBtn.disabled = true;
    }
  }
  refreshPreview();

  function openAccount() {
    refreshPreview();
    overlay.classList.add("is-open");
  }
  function closeAccount() {
    overlay.classList.remove("is-open");
  }
  window.openArtCanvasAccount = openAccount;

  overlay.querySelector("#ac-account-close").addEventListener("click", closeAccount);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) closeAccount(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAccount(); });

  // Cho phép bấm trực tiếp vào chip user ở header hoặc thanh user ở sidebar
  document.querySelectorAll(".user-chip").forEach((chip) => {
    chip.classList.add("is-clickable");
    chip.setAttribute("title", "Mở cài đặt Tài khoản của bạn");
    chip.addEventListener("click", openAccount);
  });
  document.querySelectorAll(".sidebar-user").forEach((card) => {
    card.classList.add("is-clickable");
    card.setAttribute("title", "Mở cài đặt Tài khoản của bạn");
    card.addEventListener("click", (e) => {
      if (e.target.closest("[data-logout]")) return;
      openAccount();
    });
  });

  // Đổi ảnh đại diện
  avatarInput.addEventListener("change", async () => {
    const file = avatarInput.files && avatarInput.files[0];
    if (!file) return;
    try {
      const dataUrl = await compressAvatarFile(file);
      profile.avatarData = dataUrl;
      saveAccountProfile(role, profile);
      refreshPreview();
      syncUserUi(profile);
      if (typeof showToast === "function") showToast("Đã cập nhật ảnh đại diện!", "success");
    } catch (err) {
      if (typeof showToast === "function") showToast(err.message || "Lỗi tải ảnh.", "error");
    } finally {
      avatarInput.value = "";
    }
  });

  removeBtn.addEventListener("click", () => {
    delete profile.avatarData;
    saveAccountProfile(role, profile);
    refreshPreview();
    syncUserUi(profile);
    if (typeof showToast === "function") showToast("Đã xóa ảnh đại diện.", "info");
  });

  // Lưu thông tin tài khoản
  infoForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const hoTen = overlay.querySelector("#ac-acc-name").value.trim();
    const email = overlay.querySelector("#ac-acc-email").value.trim();
    const metaVal = overlay.querySelector("#ac-acc-meta").value.trim();
    const phone = overlay.querySelector("#ac-acc-phone").value.trim();

    if (!hoTen || !email) {
      infoMsg.textContent = "Vui lòng nhập đầy đủ họ tên và email.";
      infoMsg.className = "ac-account-msg is-error";
      return;
    }

    profile.hoTen = hoTen;
    profile.email = email;
    profile.phone = phone;
    if (role === "student") profile.lop = metaVal;
    else if (role === "teacher") profile.chuyenMon = metaVal;
    else if (role === "admin") profile.chucVu = metaVal;

    saveAccountProfile(role, profile);
    refreshPreview();
    syncUserUi(profile);
    infoMsg.textContent = "Đã lưu thông tin tài khoản thành công.";
    infoMsg.className = "ac-account-msg is-ok";
    if (typeof showToast === "function") showToast("Đã lưu thông tin tài khoản!", "success");
  });

  // Đổi mật khẩu (lưu demo ở localStorage)
  overlay.querySelectorAll("[data-pw-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = overlay.querySelector("#" + btn.getAttribute("data-pw-toggle"));
      if (!target) return;
      target.type = target.type === "password" ? "text" : "password";
    });
  });

  pwForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const cur = overlay.querySelector("#ac-pw-current").value;
    const nw = overlay.querySelector("#ac-pw-new").value;
    const cf = overlay.querySelector("#ac-pw-confirm").value;
    const storedPw = profile.demoPassword || "123456";

    if (!cur || !nw || !cf) {
      pwMsg.textContent = "Vui lòng nhập đầy đủ 3 ô mật khẩu.";
      pwMsg.className = "ac-account-msg is-error";
      return;
    }
    if (cur !== storedPw) {
      pwMsg.textContent = "Mật khẩu hiện tại không chính xác (mặc định demo: 123456).";
      pwMsg.className = "ac-account-msg is-error";
      return;
    }
    if (nw.length < 6) {
      pwMsg.textContent = "Mật khẩu mới phải có ít nhất 6 ký tự.";
      pwMsg.className = "ac-account-msg is-error";
      return;
    }
    if (nw !== cf) {
      pwMsg.textContent = "Xác nhận mật khẩu mới không khớp.";
      pwMsg.className = "ac-account-msg is-error";
      return;
    }

    profile.demoPassword = nw;
    saveAccountProfile(role, profile);
    pwForm.reset();
    pwMsg.textContent = "Đã cập nhật mật khẩu mới thành công.";
    pwMsg.className = "ac-account-msg is-ok";
    if (typeof showToast === "function") showToast("Đã đổi mật khẩu thành công!", "success");
  });
}

/* ---------- Chế độ Sáng / Tối (Áp dụng cho cả 4 vai trò) ---------- */

const COLOR_MODE_KEY = "artcanvas.colorMode.v1";

const SUN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
const MOON_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

function getColorMode() {
  try {
    return localStorage.getItem(COLOR_MODE_KEY) === "dark" ? "dark" : "light";
  } catch (e) {
    return "light";
  }
}

function applyColorMode(mode) {
  const next = mode === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-color-mode", next);
  try {
    localStorage.setItem(COLOR_MODE_KEY, next);
  } catch (e) {}
  document.querySelectorAll("[data-color-mode-toggle]").forEach((btn) => {
    const isDark = next === "dark";
    btn.innerHTML = isDark ? SUN_ICON : MOON_ICON;
    btn.setAttribute("aria-label", isDark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối");
    btn.setAttribute("title", isDark ? "Giao diện sáng" : "Giao diện tối");
    btn.setAttribute("aria-pressed", String(isDark));
  });
}

function colorModeBtnHtml() {
  const isDark = getColorMode() === "dark";
  return `<button class="ac-theme-mode-btn" type="button" data-color-mode-toggle aria-pressed="${isDark}" aria-label="${isDark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}" title="${isDark ? "Giao diện sáng" : "Giao diện tối"}">${isDark ? SUN_ICON : MOON_ICON}</button>`;
}

// Áp dụng ngay để hạn chế chớp sáng khi tải trang
document.documentElement.setAttribute("data-color-mode", getColorMode());

function bindColorModeToggles() {
  document.querySelectorAll("[data-color-mode-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      applyColorMode(getColorMode() === "dark" ? "light" : "dark");
    });
  });
}

/* ---------- Khởi động ---------- */

const BOOT_ROLE = (document.body && document.body.dataset.role) || "visitor";
const BOOT_PAGE = (document.body && document.body.dataset.page) || "";
const BOOT_ALLOWED = enforceRoleAccess(BOOT_ROLE, BOOT_PAGE, getCurrentUser());

document.addEventListener("DOMContentLoaded", () => {
  if (!BOOT_ALLOWED) return;
  const role = document.body.dataset.role || "visitor";
  const page = document.body.dataset.page || "";
  const cfg = ROLE_NAV[role] || ROLE_NAV.visitor;
  const user = getCurrentUser();

  if (!enforceRoleAccess(role, page, user)) return;

  if (role === "visitor") {
    renderVisitorLayout(cfg, page, user);
  } else {
    renderAppLayout(cfg, role, page, user);
    verifyLiveSession(user, role);
  }

  renderAppendixDrawer(cfg, role, page);
  mountAccountModal(cfg, role, user);
  bindColorModeToggles();
  applyColorMode(getColorMode());
  if (role === "student") {
    mountStudentAiWidget(page);
  }
  bindModalGlobal();
  bootApiStatus();

  // Chuyển mục mượt mà (cross-fade nhẹ trước khi sang trang mới, tránh nháy)
  document.addEventListener("click", (e) => {
    const link = e.target.closest("a[href]");
    if (!link) return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const href = link.getAttribute("href") || "";
    if (!href || href.startsWith("#") || href.startsWith("http") || href.startsWith("mailto:") || link.target === "_blank") return;
    if (link.hasAttribute("download")) return;
    if (window.location.pathname.endsWith("/" + href) || window.location.pathname === href) return;
    e.preventDefault();
    document.body.classList.add("ac-navigating");
    setTimeout(() => { window.location.href = href; }, 95);
  });
});