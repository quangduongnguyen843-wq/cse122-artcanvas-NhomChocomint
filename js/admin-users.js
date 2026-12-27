"use strict";

(() => {
  // Tạm bỏ resource để layout dùng chung không ghi đè trạng thái của trang.
  const resource = document.body.dataset.resource;
  delete document.body.dataset.resource;

  document.addEventListener("DOMContentLoaded", () => {
    document.body.dataset.resource = resource;
    const get = (id) => document.getElementById(id);
    const strip = get("api-status");
    const table = get("users-table");
    const rows = get("users-rows");
    const add = get("user-add");
    const form = get("user-form");
    const formError = get("user-form-error");
    const fields = form.elements;
    const roles = {
      student: { label: "Học sinh", field: "lop", meta: "Lớp", badge: "indigo" },
      teacher: { label: "Giáo viên", field: "chuyenMon", meta: "Chuyên môn", badge: "moss" },
      admin: { label: "Quản trị viên", field: "chucVu", meta: "Chức vụ", badge: "vermilion" }
    };
    const statuses = {
      active: ["Hoạt động", "moss"], disabled: ["Đã khóa", "danger"], archived: ["Đã lưu trữ", "stone"]
    };
    const date = new Intl.DateTimeFormat("vi-VN");
    let users = [];
    let loaded = false;
    let saving = false;
    let editing = null;
    let opener = null;

    function showState(mode, message = "") {
      strip.hidden = false;
      strip.querySelectorAll("[data-state]").forEach((pane) => { pane.hidden = pane.dataset.state !== mode; });
      if (mode === "error") strip.querySelector("[data-error-message]").textContent = message;
      if (mode === "empty") strip.querySelector(".state-empty .state-note").textContent = message;
      if (mode === "ok") strip.querySelector(".api-ok").textContent = message;
    }

    function normalize(value) {
      return String(value ?? "").toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/\p{Diacritic}/gu, "");
    }

    function render() {
      if (!loaded) return;
      const keyword = normalize(get("user-search").value.trim());
      const role = get("user-role-filter").value;
      const status = get("user-status-filter").value;
      const visible = users.filter((user) =>
        (!role || user.role === role) && (!status || user.status === status) &&
        (normalize(user.hoTen).includes(keyword) || normalize(user.email).includes(keyword))
      );
      table.hidden = visible.length === 0;
      showState(visible.length ? "ok" : "empty", visible.length
        ? `Hiển thị ${visible.length} / ${users.length} tài khoản.`
        : users.length ? "Không có tài khoản khớp bộ lọc. Thử đổi từ khóa hoặc bộ lọc."
          : "Chưa có tài khoản. Nhấn “+ Thêm tài khoản” để tạo mới.");
      rows.innerHTML = visible.map((user) => {
        const roleInfo = Object.hasOwn(roles, user.role) ? roles[user.role] : null;
        const [statusLabel, statusBadge] = Object.hasOwn(statuses, user.status) ? statuses[user.status] : ["Không rõ", "stone"];
        const time = Date.parse(user.createdAt);
        const regTag = user.selfRegistered ? ' <span class="badge badge-stone" style="font-size:10px;padding:2px 7px">Tự đăng ký</span>' : "";
        return `<tr>
          <td>${escapeHtml(user.id)}</td>
          <td><strong>${escapeHtml(user.hoTen)}</strong>${regTag}<br><span class="muted small">${escapeHtml(user.email)}</span></td>
          <td><span class="badge badge-${roleInfo?.badge ?? "stone"}">${escapeHtml(roleInfo?.label ?? user.role)}</span></td>
          <td>${escapeHtml(user[roleInfo?.field] || "—")}</td>
          <td><span class="badge badge-${statusBadge}">${statusLabel}</span></td>
          <td>${Number.isFinite(time) ? date.format(time) : "—"}</td>
          <td><div class="action-group">
            <button class="btn btn-indigo btn-sm" type="button" data-edit="${escapeHtml(user.id)}">Sửa</button>
            <button class="btn btn-outline btn-sm" type="button" data-toggle="${escapeHtml(user.id)}">${user.status === "active" ? "Khóa" : "Mở khóa"}</button>
          </div></td>
        </tr>`;
      }).join("");
    }

    async function load() {
      loaded = false;
      add.disabled = true;
      table.hidden = true;
      showState("loading");
      try {
        users = await apiGet("users");
        if (!Array.isArray(users)) throw new Error("Dữ liệu tài khoản không đúng định dạng.");
        loaded = true;
        add.disabled = false;
        render();
      } catch (error) {
        showState("error", error.message);
      }
    }

    function updateMeta() {
      const info = roles[fields.role.value];
      get("user-meta-label").textContent = info.meta;
      fields.meta.value = editing?.[info.field] ?? "";
    }

    function openEditor(user, trigger) {
      if (saving) return;
      editing = user;
      opener = trigger;
      form.reset();
      formError.hidden = true;
      fields.hoTen.value = user?.hoTen ?? "";
      fields.email.value = user?.email ?? "";
      fields.role.value = user && Object.hasOwn(roles, user.role) ? user.role : "student";
      fields.password.value = "";
      get("user-password-label").textContent = user ? "Mật khẩu mới (để trống nếu giữ nguyên)" : "Mật khẩu *";
      updateMeta();
      get("user-modal-title").textContent = user ? "Sửa tài khoản" : "Thêm tài khoản";
      openModal("user-modal");
      fields.hoTen.focus();
    }

    function invalid(message, field) {
      formError.textContent = message;
      formError.hidden = false;
      if (field) field.focus();
    }

    fields.role.addEventListener("change", updateMeta);
    add.addEventListener("click", () => openEditor(null, add));
    strip.querySelector("[data-retry]").addEventListener("click", load);
    get("user-search").addEventListener("input", render);
    get("user-role-filter").addEventListener("change", render);
    get("user-status-filter").addEventListener("change", render);

    rows.addEventListener("click", async (event) => {
      const button = event.target.closest("button[data-edit], button[data-toggle]");
      if (!button || saving) return;
      const id = button.dataset.edit ?? button.dataset.toggle;
      const user = users.find((item) => String(item.id) === id);
      if (!user) return;
      if (button.dataset.edit !== undefined) return openEditor(user, button);
      const status = user.status === "active" ? "disabled" : "active";
      button.disabled = true;
      saving = true;
      try {
        const updated = await apiPatch(`users/${encodeURIComponent(id)}`, { status });
        users = users.map((item) => (String(item.id) === String(updated.id) ? updated : item));
        render();
        showToast(status === "active" ? "Đã mở khóa tài khoản." : "Đã khóa tài khoản.", "success");
      } catch (error) {
        showToast(error.message, "error");
      } finally {
        saving = false;
        button.disabled = false;
      }
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (saving) return;
      formError.hidden = true;
      const hoTen = fields.hoTen.value.trim();
      const email = fields.email.value.trim().toLowerCase();
      const role = fields.role.value;
      const password = fields.password.value;
      if (!hoTen) return invalid("Vui lòng nhập họ tên.", fields.hoTen);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !fields.email.validity.valid) {
        return invalid("Vui lòng nhập email hợp lệ.", fields.email);
      }
      if (!Object.hasOwn(roles, role)) return invalid("Vui lòng chọn vai trò hợp lệ.", fields.role);
      if (!editing && password.length < 4) {
        return invalid("Vui lòng nhập mật khẩu (tối thiểu 4 ký tự).", fields.password);
      }
      if (editing && password.length > 0 && password.length < 4) {
        return invalid("Mật khẩu mới cần tối thiểu 4 ký tự.", fields.password);
      }
      const payload = { hoTen, email, role, [roles[role].field]: fields.meta.value.trim() };
      if (password.length >= 4) {
        payload.password = password;
        payload.passwordHash = null;
      }
      const submit = form.querySelector('[type="submit"]');
      const current = editing;
      saving = true;
      submit.disabled = true;
      try {
        const latestUsers = await apiGet("users");
        if (latestUsers.some((user) => String(user.id) !== String(current?.id) && String(user.email).trim().toLowerCase() === email)) {
          return invalid("Email này đã được sử dụng.", fields.email);
        }
        if (current && role !== current.role) {
          for (const info of Object.values(roles)) {
            if (info.field !== roles[role].field && Object.hasOwn(current, info.field)) payload[info.field] = null;
          }
        }
        const saved = current
          ? await apiPatch(`users/${encodeURIComponent(current.id)}`, payload)
          : await apiPost("users", { ...payload, status: "active", createdAt: new Date().toISOString() });
        users = current
          ? latestUsers.map((user) => (String(user.id) === String(saved.id) ? saved : user))
          : [...latestUsers, saved];
        closeModal("user-modal");
        render();
        (opener?.isConnected ? opener : add).focus();
        showToast(current ? "Đã cập nhật tài khoản." : "Đã thêm tài khoản.", "success");
      } catch (error) {
        invalid(error.message);
        showToast(error.message, "error");
      } finally {
        saving = false;
        submit.disabled = false;
      }
    });

    load();
  });
})();
