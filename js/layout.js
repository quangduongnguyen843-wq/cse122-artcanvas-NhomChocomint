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
      { page: "visitor-art-overview", href: "visitor-art-overview.html", label: "Tổng quan Mỹ thuật" },
      { page: "visitor-gallery-preview", href: "visitor-gallery-preview.html", label: "Triển lãm Tiêu biểu" },
      { page: "visitor-art-feedback", href: "visitor-art-feedback.html", label: "Góp ý & Cảm nhận" }
    ]
  },
  student: {
    label: "Học sinh",
    home: "student-dashboard.html",
    items: [
      { page: "student-dashboard", href: "student-dashboard.html", label: "Góc học tập" },
      { page: "student-canvas", href: "student-canvas.html", label: "Xưởng vẽ Canvas" },
      { page: "student-gallery", href: "student-gallery.html", label: "Phòng tranh của tôi" },
      { page: "student-submission", href: "student-submission.html", label: "Nộp bài & Chấm điểm" },
      { page: "student-ai-chat", href: "student-ai-chat.html", label: "Hỏi bài Cô Lucy" }
    ]
  },
  teacher: {
    label: "Giáo viên",
    home: "teacher-dashboard.html",
    items: [
      { page: "teacher-dashboard", href: "teacher-dashboard.html", label: "Bảng điều khiển" },
      { page: "teacher-theory-manage", href: "teacher-theory-manage.html", label: "Quản lý Lý thuyết" },
      { page: "teacher-assignment", href: "teacher-assignment.html", label: "Ra bài tập" },
      { page: "teacher-grading", href: "teacher-grading.html", label: "Chấm điểm & Nhận xét" },
      { page: "teacher-class-analysis", href: "teacher-class-analysis.html", label: "Phân tích Lớp học" }
    ]
  },
  admin: {
    label: "Quản trị viên",
    home: "admin-dashboard.html",
    items: [
      { page: "admin-dashboard", href: "admin-dashboard.html", label: "Bảng điều khiển" },
      { page: "admin-user-management", href: "admin-user-management.html", label: "Quản lý Người dùng" },
      { page: "admin-catalog-config", href: "admin-catalog-config.html", label: "Cấu hình Danh mục" }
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

/* ---------- Demo Switcher ---------- */

function switcherHtml(currentRole, compact) {
  const options = ["visitor", "student", "teacher", "admin"]
    .map((role) => {
      const selected = role === currentRole ? " selected" : "";
      return `<option value="${role}"${selected}>${ROLE_NAV[role].label}</option>`;
    })
    .join("");
  return `
    <div class="demo-switcher${compact ? " demo-switcher-compact" : ""}">
      <label for="demo-role-${compact ? "top" : "side"}">Chuyển nhanh vai trò</label>
      <select id="demo-role-${compact ? "top" : "side"}" data-demo-switcher title="Demo: đổi vai trò để test luồng">
        ${options}
      </select>
    </div>`;
}

function bindDemoSwitcher() {
  document.querySelectorAll("[data-demo-switcher]").forEach((select) => {
    select.addEventListener("change", () => {
      const role = select.value;
      if (role === "visitor") {
        logout();
        window.location.href = ROLE_NAV.visitor.home;
        return;
      }
      setCurrentUser(DEMO_USERS[role]);
      window.location.href = ROLE_NAV[role].home;
    });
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

  const topbar = el(`
    <header class="visitor-topbar">
      ${brandHtml(cfg.home)}
      <div class="topbar-actions">
        ${themePickerHtml}
        ${switcherHtml("visitor", true)}
        ${userChipHtml(user && user.role === "visitor" ? user : null, "Khách tham quan")}
      </div>
    </header>`);
  main.before(topbar);

  const footerLinks = cfg.items
    .map((item) => {
      const active = item.page === page ? ' class="active"' : "";
      return `<li><a href="${item.href}"${active}>${escapeHtml(item.label)}</a></li>`;
    })
    .join("");

  const roleLinks = ["student", "teacher", "admin"]
    .map((role) => `<li><a href="${ROLE_NAV[role].home}">Khu ${ROLE_NAV[role].label}</a></li>`)
    .join("");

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
          <h4>Khu vực thành viên</h4>
          <ul class="footer-nav">${roleLinks}</ul>
        </nav>
      </div>
      <div class="footer-note">
        <span>© 2026 ArtCanvas — Nhóm đồ án CSE122.</span>
        <span>Ấn phẩm giấy ngà · Đỏ son · Xanh chàm · Xanh rêu</span>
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
    .map((item, index) => {
      const active = item.page === page ? " active" : "";
      const num = String(index + 1).padStart(2, "0");
      return `
        <a class="side-link${active}" href="${item.href}">
          <span class="side-num">${num}</span>
          <span>${escapeHtml(item.label)}</span>
        </a>`;
    })
    .join("");

  const shownUser = user && user.role === role ? user : null;
  const userName = shownUser ? shownUser.hoTen : "Chưa đăng nhập";
  const userMeta = shownUser
    ? (shownUser.lop || shownUser.chuyenMon || shownUser.chucVu || cfg.label)
    : "Chọn vai trò demo bên dưới";

  const sidebar = el(`
    <aside class="sidebar" id="app-sidebar" aria-label="Điều hướng chính">
      <div class="sidebar-brand">
        ${brandHtml(cfg.home)}
        <div class="sidebar-role"><span class="badge badge-indigo">${escapeHtml(cfg.label)}</span></div>
      </div>
      <nav class="sidebar-nav">${navLinks}</nav>
      <div class="sidebar-foot">
        ${window.ArtThemes ? window.ArtThemes.pillButtonHtml(false) : ""}
        ${switcherHtml(role, false)}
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
      <button class="hamburger" type="button" data-sidebar-toggle aria-label="Mở/đóng menu">☰</button>
      <div class="breadcrumb">
        ${escapeHtml(cfg.label)}<span class="crumb-sep">/</span><strong>${escapeHtml(currentLabel)}</strong>
      </div>
      ${window.ArtThemes ? window.ArtThemes.pillButtonHtml(true) : ""}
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
    showToast("Đã đăng khỏi phiên demo.", "info");
    setTimeout(() => (window.location.href = ROLE_NAV.visitor.home), 400);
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
          panes.ok.textContent = `Đã kết nối JSON Server · bảng "${resource}" trả về ${count} bản ghi.`;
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

/* ---------- Khởi động ---------- */

document.addEventListener("DOMContentLoaded", () => {
  const role = document.body.dataset.role || "visitor";
  const page = document.body.dataset.page || "";
  const cfg = ROLE_NAV[role] || ROLE_NAV.visitor;
  const user = getCurrentUser();

  if (role === "visitor") {
    renderVisitorLayout(cfg, page, user);
  } else {
    renderAppLayout(cfg, role, page, user);
  }

  bindDemoSwitcher();
  bindModalGlobal();
  bootApiStatus();
});