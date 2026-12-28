import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PORT = 5500;
const API_PORT = 3000;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".wasm": "application/wasm"
};

function isDirectOwnerRequest(req) {
  if (req.headers["cf-connecting-ip"] || req.headers["x-forwarded-for"] || req.headers["x-forwarded-host"]) {
    return false;
  }
  const hostHeader = String(req.headers.host || "").split(":")[0].toLowerCase();
  const isLocalHostHeader = hostHeader === "127.0.0.1" || hostHeader === "localhost" || hostHeader === "[::1]";
  const remote = String(req.socket && req.socket.remoteAddress || "");
  const isLoopback = remote === "127.0.0.1" || remote === "::1" || remote === "::ffff:127.0.0.1";
  return isLocalHostHeader && isLoopback;
}

function sanitizeUser(u) {
  if (!u || typeof u !== "object") return u;
  const clean = { ...u };
  delete clean.password;
  delete clean.passwordHash;
  return clean;
}

function sanitizeJsonText(text) {
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return JSON.stringify(parsed.map(sanitizeUser));
    if (parsed && typeof parsed === "object") return JSON.stringify(sanitizeUser(parsed));
  } catch (_) {
    /* ignore non-JSON */
  }
  return text;
}

function verifyUserPassword(user, rawPassword) {
  if (!user) return false;
  if (user.passwordHash && String(user.passwordHash).startsWith("sha256:")) {
    const expected = String(user.passwordHash).slice(7);
    const actual = crypto.createHash("sha256").update("artcanvas-admin:" + rawPassword, "utf8").digest("hex");
    if (actual === expected) return true;
  }
  return user.password != null && String(user.password) === String(rawPassword);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 64) {
        reject(new Error("Payload too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function fetchUsersFromJsonServer() {
  return new Promise((resolve, reject) => {
    const r = http.request({ hostname: "127.0.0.1", port: API_PORT, path: "/users", method: "GET" }, (resp) => {
      let data = "";
      resp.on("data", (c) => { data += c; });
      resp.on("end", () => {
        try {
          resolve(JSON.parse(data || "[]"));
        } catch (err) {
          reject(err);
        }
      });
    });
    r.on("error", reject);
    r.end();
  });
}

async function handleProxyLogin(req, res) {
  try {
    const body = await readJsonBody(req);
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!email || !password) {
      res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Vui lòng nhập đầy đủ Email và Mật khẩu." }));
      return;
    }
    const users = await fetchUsersFromJsonServer();
    const found = (Array.isArray(users) ? users : []).find(
      (u) => String(u.email || "").trim().toLowerCase() === email
    );
    if (!found || !verifyUserPassword(found, password)) {
      res.writeHead(401, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Email hoặc mật khẩu không chính xác." }));
      return;
    }
    if (found.status !== "active") {
      res.writeHead(403, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Tài khoản này đang bị Quản trị viên khóa hoặc lưu trữ." }));
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(sanitizeUser(found)));
  } catch (err) {
    res.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "Không kết nối được máy chủ dữ liệu JSON Server." }));
  }
}

function proxyToJsonServer(req, res) {
  const rawUrl = req.url || "/";
  const targetPath = rawUrl.replace(/^\/_api(?=\/|\?|$)/, "") || "/";

  if (req.method === "POST" && targetPath.split("?")[0] === "/auth/login") {
    handleProxyLogin(req, res);
    return;
  }

  const isUsersRead = req.method === "GET" && /^\/users(\/|\?|$)/.test(targetPath);
  const forwardHeaders = { ...req.headers, host: `127.0.0.1:${API_PORT}` };
  delete forwardHeaders["accept-encoding"];

  const proxyReq = http.request(
    {
      hostname: "127.0.0.1",
      port: API_PORT,
      path: targetPath,
      method: req.method,
      headers: forwardHeaders
    },
    (proxyRes) => {
      if (isUsersRead) {
        let chunks = "";
        proxyRes.on("data", (c) => { chunks += c; });
        proxyRes.on("end", () => {
          const sanitized = sanitizeJsonText(chunks);
          const outHeaders = { ...proxyRes.headers };
          delete outHeaders["content-length"];
          res.writeHead(proxyRes.statusCode || 200, outHeaders);
          res.end(sanitized);
        });
        return;
      }
      res.writeHead(proxyRes.statusCode || 200, proxyRes.headers);
      proxyRes.pipe(res);
    }
  );

  proxyReq.on("error", () => {
    if (!res.headersSent) {
      res.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
    }
    res.end(JSON.stringify({ error: "JSON Server offline on port " + API_PORT }));
  });

  req.pipe(proxyReq);
}

const server = http.createServer((req, res) => {
  const rawUrl = req.url || "/";
  if (rawUrl === "/_api" || rawUrl.startsWith("/_api/") || rawUrl.startsWith("/_api?")) {
    proxyToJsonServer(req, res);
    return;
  }

  let urlPath;
  try {
    urlPath = decodeURIComponent(rawUrl.split("?")[0]);
  } catch (_) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad Request");
    return;
  }

  const relPath = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const normalizedRel = relPath.replace(/\\/g, "/").toLowerCase();

  if (!isDirectOwnerRequest(req)) {
    if (
      normalizedRel === "db.json" ||
      normalizedRel.startsWith(".git") ||
      normalizedRel.startsWith("scripts/") ||
      normalizedRel === "start-host-lan.bat"
    ) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Forbidden");
      return;
    }
  }

  const filePath = path.resolve(ROOT, relPath);
  if (!filePath.startsWith(path.resolve(ROOT))) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(err.code === "ENOENT" ? 404 : 500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(err.code === "ENOENT" ? "404 Not Found" : "500 Internal Server Error");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const headers = { "Content-Type": MIME[ext] || "application/octet-stream" };

    if (ext === ".html") {
      headers["Cache-Control"] = "no-store, no-cache, must-revalidate";
      const html = data.toString("utf8");
      const injected = html.includes("</head>")
        ? html.replace("</head>", '<script>window.__ARTCANVAS_PROXY_ORIGIN=true;</script>\n</head>')
        : '<script>window.__ARTCANVAS_PROXY_ORIGIN=true;</script>\n' + html;
      res.writeHead(200, headers);
      res.end(injected, "utf8");
      return;
    }

    if (ext === ".js" || ext === ".css" || ext === ".json") {
      headers["Cache-Control"] = "no-store, no-cache, must-revalidate";
    }

    res.writeHead(200, headers);
    res.end(data);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`ArtCanvas Web (Admin/May chu): http://127.0.0.1:${PORT}`);
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === "IPv4" && !net.internal && !net.address.startsWith("169.254.")) {
        console.log(`Link LAN (${name}): http://${net.address}:${PORT}`);
      }
    }
  }
});
