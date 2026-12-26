"use strict";

(() => {
  // Tạm bỏ resource để layout dùng chung không ghi đè trạng thái của trang.
  const resource = document.body.dataset.resource;
  delete document.body.dataset.resource;

  document.addEventListener("DOMContentLoaded", () => {
    document.body.dataset.resource = resource;
    const get = (id) => document.getElementById(id);
    const strip = get("api-status");
    const content = get("dashboard-data");
    const rows = get("feedback-rows");
    const collections = ["users", "lessons", "assignments", "artworks", "feedbacks"];
    const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });
    const numberFormat = new Intl.NumberFormat("vi-VN");
    let snapshot;
    let saving = false;

    function showState(mode, message = "") {
      strip.hidden = false;
      strip.querySelectorAll("[data-state]").forEach((pane) => { pane.hidden = pane.dataset.state !== mode; });
      if (mode === "error") strip.querySelector("[data-error-message]").textContent = message;
      if (mode === "empty") strip.querySelector(".state-empty .state-note").textContent = "Cả năm bảng dữ liệu tổng quan đều đang trống.";
      if (mode === "ok") {
        const isDemo = typeof isStaticDemoHost === "function" && isStaticDemoHost();
        strip.querySelector(".api-ok").textContent = isDemo
          ? "Đã nạp dữ liệu tổng quan từ bản Demo (db.json · lưu tạm trên trình duyệt)."
          : "Đã tải dữ liệu tổng quan từ JSON Server.";
      }
    }

    function render() {
      const { users, lessons, assignments, artworks, feedbacks } = snapshot;
      const countActive = (list) => list.filter((item) => item.status === "active").length;
      const openLessons = countActive(lessons);
      const openAssignments = assignments.filter((item) => item.status === "active" &&
        (!item.hanNop || Date.parse(item.hanNop) >= Date.now())).length;
      const pending = countActive(feedbacks);
      const kpis = [
        ["Tổng người dùng", users.length, `${users.filter((user) => user.role === "student").length} học sinh · ${users.filter((user) => user.role === "teacher").length} giáo viên`],
        ["Bài giảng & đề vẽ đang mở", openLessons + openAssignments, `${openLessons} bài giảng · ${openAssignments} đề vẽ`],
        ["Tổng tác phẩm", artworks.length, `${artworks.filter((item) => item.isFeatured === true).length} tác phẩm tiêu biểu`],
        ["Góp ý chờ xử lý", pending, `${feedbacks.length} góp ý đã nhận`]
      ];
      get("dashboard-kpis").innerHTML = kpis.map(([label, value, note]) => `
        <article class="card frame-card kpi-card">
          <h3 class="kpi-label">${label}</h3>
          <p class="kpi-value">${numberFormat.format(value)}</p>
          <p class="kpi-sub">${note}</p>
        </article>`).join("");

      const timestamp = (item) => Date.parse(item.createdAt) || 0;
      const recent = [...feedbacks].sort((a, b) => timestamp(b) - timestamp(a)).slice(0, 5);
      get("feedback-table").hidden = recent.length === 0;
      get("feedback-empty").hidden = recent.length > 0;
      rows.innerHTML = recent.map((item) => {
        const active = item.status === "active";
        const status = active ? "Chờ xử lý" : item.status === "archived" ? "Đã xử lý" : "Tạm ngưng";
        return `<tr>
          <td><strong>${escapeHtml(item.hoTen || "Khách")}</strong><br><span class="muted small">${timestamp(item) ? dateFormat.format(timestamp(item)) : "—"}</span></td>
          <td><strong>${escapeHtml(item.chuDe || "Góp ý chung")}</strong><br>${escapeHtml(item.noiDung)}<br><span class="muted small">${escapeHtml(item.danhGia ?? "—")}/5 điểm</span></td>
          <td><span class="badge badge-${active ? "amber" : "stone"}">${status}</span></td>
          <td>${active ? `<button class="btn btn-outline btn-sm" type="button" data-archive="${escapeHtml(item.id)}">Đánh dấu đã xử lý</button>` : "—"}</td>
        </tr>`;
      }).join("");
    }

    async function load() {
      content.hidden = true;
      showState("loading");
      try {
        const lists = await Promise.all(collections.map((name) => apiGet(name)));
        if (!lists.every(Array.isArray)) throw new Error("Dữ liệu tổng quan không đúng định dạng.");
        snapshot = Object.fromEntries(collections.map((name, index) => [name, lists[index]]));
        const hasData = lists.some((list) => list.length > 0);
        render();
        content.hidden = false;
        showState(hasData ? "ok" : "empty");
      } catch (error) {
        showState("error", error.message);
      }
    }

    strip.querySelector("[data-retry]").addEventListener("click", load);
    rows.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-archive]");
      if (!button || saving) return;
      const id = button.dataset.archive;
      button.disabled = true;
      saving = true;
      try {
        const saved = await apiPatch(`feedbacks/${encodeURIComponent(id)}`, { status: "archived" });
        snapshot.feedbacks = snapshot.feedbacks.map((item) => String(item.id) === id ? saved : item);
        render();
        get("feedback-table").focus();
        showToast("Đã đánh dấu góp ý là đã xử lý và lưu trữ.", "success");
      } catch (error) {
        showToast(error.message, "error");
      } finally {
        saving = false;
        button.disabled = false;
      }
    });

    load();
  });
})();
