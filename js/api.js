/* ============================================================
   ArtCanvas — js/api.js
   Gọi JSON Server (http://localhost:3000) + phiên đăng nhập giả lập.
   Vanilla JS (ES6+), không thư viện ngoài.
   ============================================================ */

"use strict";

const API_BASE = "http://localhost:3000";
const SESSION_KEY = "artcanvas.currentUser";

/* ---------- Gọi API dùng chung ---------- */

function buildUrl(path, query) {
  const cleanPath = String(path).replace(/^\/+/, "");
  let url = `${API_BASE}/${cleanPath}`;
  if (query && typeof query === "object" && Object.keys(query).length > 0) {
    url += "?" + new URLSearchParams(query).toString();
  } else if (typeof query === "string" && query.length > 0) {
    url += "?" + query.replace(/^\?/, "");
  }
  return url;
}

async function requestJson(method, path, { body, query } = {}) {
  const url = buildUrl(path, query);
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (networkError) {
    throw new Error(
      "Không kết nối được JSON Server tại " + API_BASE +
      ". Hãy chạy lệnh: npx json-server --watch db.json --port 3000"
    );
  }

  if (!response.ok) {
    let detail = "";
    try {
      const text = await response.text();
      detail = text ? " — " + text.slice(0, 160) : "";
    } catch (ignored) {
      detail = "";
    }
    throw new Error(`Lỗi API ${response.status} (${method} ${url})${detail}`);
  }

  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch (parseError) {
    throw new Error(`Phản hồi từ ${url} không phải JSON hợp lệ.`);
  }
}

/** GET — ví dụ: apiGet("artworks"), apiGet("artworks", { studentId: 4, status: "submitted" }) */
async function apiGet(path, query) {
  return requestJson("GET", path, { query });
}

/** POST — ví dụ: apiPost("feedbacks", { hoTen: "...", noiDung: "..." }) */
async function apiPost(path, body) {
  return requestJson("POST", path, { body });
}

/** PATCH — ví dụ: apiPatch("artworks/2", { status: "revised" }) */
async function apiPatch(path, body) {
  return requestJson("PATCH", path, { body });
}

/** DELETE — dự án ưu tiên "xóa mềm": apiPatch("users/5", { status: "disabled" }) */
async function apiDelete(path) {
  return requestJson("DELETE", path);
}

/* ---------- Phiên đăng nhập giả lập (localStorage) ---------- */

/** Trả về object người dùng hiện tại hoặc null nếu chưa đăng nhập. */
function getCurrentUser() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const user = JSON.parse(raw);
    return user && typeof user === "object" && user.role ? user : null;
  } catch (error) {
    return null;
  }
}

/** Lưu người dùng hiện tại (đồng bộ tên trên mọi giao diện). */
function setCurrentUser(user) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  return user;
}

/** Xóa phiên. Việc chuyển trang do nơi gọi quyết định. */
function logout() {
  localStorage.removeItem(SESSION_KEY);
}