/* ============================================================
   ArtCanvas — js/api.js
   Gọi JSON Server (http://localhost:3000) + phiên đăng nhập giả lập.
   Vanilla JS (ES6+), không thư viện ngoài.
   ============================================================ */

"use strict";

const API_HOST = (window.location.protocol !== "file:" && window.location.hostname)
  ? window.location.hostname
  : "localhost";
const API_PROTO = window.location.protocol === "https:" ? "https:" : "http:";
const HAS_HOST_PROXY = Boolean(window.__ARTCANVAS_PROXY_ORIGIN) && window.location.protocol !== "file:";
const API_BASE = HAS_HOST_PROXY ? `${window.location.origin}/_api` : `${API_PROTO}//${API_HOST}:3000`;
const SESSION_KEY = "artcanvas.currentUser";
const DEMO_DB_KEY = "artcanvas.staticDemoDb.v2";
const FORCE_DEMO_KEY = "artcanvas.forceStaticDemo";

function isOwnerMachine() {
  const host = (window.location.hostname || "").toLowerCase();
  return window.location.protocol === "file:" ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "[::1]";
}

function isPrivateLanIp(host) {
  return /^192\.168\.\d+\.\d+$/.test(host) ||
    /^10\.\d+\.\d+\.\d+$/.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/.test(host);
}

function isStaticDemoHost() {
  try {
    const params = new URLSearchParams(window.location.search || "");
    const demoFlag = params.get("demo");
    if (demoFlag === "1") sessionStorage.setItem(FORCE_DEMO_KEY, "1");
    else if (demoFlag === "0") sessionStorage.removeItem(FORCE_DEMO_KEY);
    if (sessionStorage.getItem(FORCE_DEMO_KEY) === "1") return true;
  } catch (_) {
    /* ignore storage error */
  }
  if (HAS_HOST_PROXY) return false;
  if (window.location.protocol === "file:") return false;
  const host = (window.location.hostname || "").toLowerCase();
  if (!host) return false;
  return !isOwnerMachine() && !isPrivateLanIp(host);
}

function canAccessAdminHere() {
  return true;
}

/* ---------- Kho dữ liệu tĩnh cho GitHub Pages (Static Demo) ---------- */

let demoDbMemory = null;
let demoDbLoadPromise = null;

function cloneJson(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function persistDemoDb() {
  if (!demoDbMemory) return;
  try {
    localStorage.setItem(DEMO_DB_KEY, JSON.stringify(demoDbMemory));
  } catch (_) {
    /* Vẫn giữ bản trong RAM suốt phiên nếu vượt quota localStorage */
  }
}

function readDemoDbCache() {
  try {
    const cached = localStorage.getItem(DEMO_DB_KEY);
    if (!cached) return null;
    const parsed = JSON.parse(cached);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch (_) {
    /* ignore corrupt cache */
    return null;
  }
}

async function loadDemoDb() {
  if (demoDbMemory) return demoDbMemory;
  const cached = readDemoDbCache();
  /* Máy lập trình viên: db.json trên đĩa là nguồn thật, sửa file là trang thấy ngay.
     GitHub Pages: đọc localStorage để chỉnh sửa trong demo còn sót lại giữa các trang. */
  if (cached && !isOwnerMachine()) {
    demoDbMemory = cached;
    return demoDbMemory;
  }

  if (!demoDbLoadPromise) {
    demoDbLoadPromise = fetch("./db.json", { cache: "no-cache" })
      .then((res) => {
        if (!res.ok) throw new Error(`Không tải được dữ liệu mẫu db.json (${res.status})`);
        return res.json();
      })
      .then((data) => {
        demoDbMemory = data && typeof data === "object" ? data : {};
        persistDemoDb();
        return demoDbMemory;
      })
      .catch((err) => {
        if (cached) {
          demoDbMemory = cached;
          return demoDbMemory;
        }
        throw err;
      })
      .finally(() => {
        demoDbLoadPromise = null;
      });
  }
  return demoDbLoadPromise;
}

function resetStaticDemoDb() {
  demoDbMemory = null;
  demoDbLoadPromise = null;
  try {
    localStorage.removeItem(DEMO_DB_KEY);
  } catch (_) {
    /* ignore */
  }
}

function parseDemoTarget(path, query) {
  const [rawPath, inlineQuery] = String(path).replace(/^\/+/, "").split("?");
  const segments = rawPath.split("/").filter(Boolean);
  const collection = segments[0] || "";
  const id = segments[1] != null ? decodeURIComponent(segments[1]) : null;
  const params = new URLSearchParams(inlineQuery || "");
  if (query && typeof query === "object") {
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
    });
  } else if (typeof query === "string" && query.length > 0) {
    new URLSearchParams(query.replace(/^\?/, "")).forEach((v, k) => {
      params.set(k, v);
    });
  }
  return { collection, id, params };
}

async function requestStaticDemo(method, path, { body, query } = {}) {
  const db = await loadDemoDb();
  const { collection, id, params } = parseDemoTarget(path, query);
  if (!Array.isArray(db[collection])) {
    if (method === "GET") db[collection] = [];
    else db[collection] = [];
  }
  const rows = db[collection];

  if (method === "GET") {
    if (id !== null) {
      const found = rows.find((item) => item && String(item.id) === String(id));
      if (!found) throw new Error(`Lỗi API 404 (GET ./db.json#${collection}/${id})`);
      return cloneJson(found);
    }
    let result = rows.filter((item) => {
      if (!item || typeof item !== "object") return false;
      for (const [key, val] of params.entries()) {
        if (key.startsWith("_")) continue;
        if (String(item[key]) !== String(val)) return false;
      }
      return true;
    });
    const sortKey = params.get("_sort");
    if (sortKey) {
      const desc = String(params.get("_order") || "asc").toLowerCase() === "desc";
      result = result.slice().sort((a, b) => {
        const av = a[sortKey];
        const bv = b[sortKey];
        if (av === bv) return 0;
        const cmp = String(av ?? "").localeCompare(String(bv ?? ""), "vi", { numeric: true });
        return desc ? -cmp : cmp;
      });
    }
    const limit = Number(params.get("_limit"));
    if (Number.isFinite(limit) && limit > 0) {
      result = result.slice(0, limit);
    }
    return cloneJson(result);
  }

  if (method === "POST") {
    const created = cloneJson(body && typeof body === "object" ? body : {});
    if (created.id == null || created.id === "") {
      created.id = "demo-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    }
    rows.push(created);
    persistDemoDb();
    return cloneJson(created);
  }

  if (method === "PATCH") {
    const target = rows.find((item) => item && String(item.id) === String(id));
    if (!target) throw new Error(`Lỗi API 404 (PATCH ./db.json#${collection}/${id})`);
    Object.assign(target, cloneJson(body && typeof body === "object" ? body : {}));
    persistDemoDb();
    return cloneJson(target);
  }

  if (method === "DELETE") {
    const next = rows.filter((item) => !item || String(item.id) !== String(id));
    db[collection] = next;
    persistDemoDb();
    return {};
  }

  return null;
}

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
  if (window.__ARTCANVAS_ACCESS_DENIED) {
    return new Promise(() => {});
  }
  if (isStaticDemoHost()) {
    return requestStaticDemo(method, path, { body, query });
  }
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
      ". Hãy chạy lệnh: npx json-server --host 0.0.0.0 --port 3000 db.json"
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

/** Lưu người dùng hiện tại (không lưu mật khẩu vào localStorage). */
function setCurrentUser(user) {
  if (!user) return null;
  const clean = { ...user };
  delete clean.password;
  delete clean.passwordHash;
  localStorage.setItem(SESSION_KEY, JSON.stringify(clean));
  return clean;
}

/** Xóa phiên. Việc chuyển trang do nơi gọi quyết định. */
function logout() {
  localStorage.removeItem(SESSION_KEY);
}