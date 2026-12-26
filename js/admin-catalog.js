/* ============================================================
   ArtCanvas — js/admin-catalog.js
   Quản lý 3 danh mục xưởng vẽ: Học phần (genres),
   Bộ màu kinh điển (colorPalettes), Preset nét bút (brushPresets).
   ============================================================ */

"use strict";

(function () {
  // Layout bỏ qua kiểm tra mặc định khi resource vắng mặt.
  const resource = document.body.dataset.resource;
  delete document.body.dataset.resource;
  const resources = { genres: "genres", palettes: "colorPalettes", brushes: "brushPresets" };
  const tabStates = {};
  let moving = false;
  const isHex = (value) => /^#[0-9a-f]{6}$/i.test(value);

  const state = {
    activeTab: "genres",
    genres: [],
    palettes: [],
    brushes: [],
    paletteColors: ["#1E3A5F", "#C2410C", "#3F6212", "#FAF8F5"],
    isDrawing: false,
    lastPoint: null
  };

  const BRUSH_TYPE_LABELS = {
    pencil: "Chì",
    oil: "Sơn dầu",
    watercolor: "Màu nước",
    ink: "Bút sắt"
  };

  const TAB_META = {
    genres: {
      label: "Học phần",
      emptyText: "Chưa có học phần nào. Nhấn \"+ Thêm học phần\" để tạo mới."
    },
    palettes: {
      label: "Bộ màu kinh điển",
      emptyText: "Chưa có bộ màu nào trong kho. Thêm bộ màu đầu tiên để học sinh có vật liệu vẽ."
    },
    brushes: {
      label: "Preset nét bút",
      emptyText: "Chưa có preset nét bút nào. Nhấn \"+ Thêm nét bút\" để cấu hình."
    }
  };

  /* ---------- Trạng thái #api-status ---------- */

  function setApiStatus(mode, detail) {
    const strip = document.getElementById("api-status");
    if (!strip) return;
    strip.hidden = false;
    const panes = {
      loading: strip.querySelector('[data-state="loading"]'),
      empty: strip.querySelector('[data-state="empty"]'),
      error: strip.querySelector('[data-state="error"]'),
      ok: strip.querySelector('[data-state="ok"]')
    };
    Object.entries(panes).forEach(([key, pane]) => {
      if (pane) pane.hidden = key !== mode;
    });
    if (mode === "empty" && panes.empty) {
      const note = panes.empty.querySelector(".state-note");
      if (note && detail) note.textContent = detail;
    }
    if (mode === "error" && panes.error) {
      const errEl = panes.error.querySelector("[data-error-message]");
      if (errEl) errEl.textContent = detail || "Không thể tải dữ liệu danh mục.";
    }
    if (mode === "ok" && panes.ok) {
      panes.ok.textContent = detail || "Đã đồng bộ dữ liệu danh mục.";
    }
  }

  function syncTabApiStatus() {
    const tabState = tabStates[state.activeTab];
    if (tabState?.mode !== "ready") {
      setApiStatus(tabState?.mode || "loading", tabState?.message);
      return;
    }
    const list = state[state.activeTab];
    const meta = TAB_META[state.activeTab];
    if (list.length === 0) {
      setApiStatus("empty", meta.emptyText);
    } else {
      const isDemo = typeof isStaticDemoHost === "function" && isStaticDemoHost();
      setApiStatus("ok", isDemo
        ? `Đã nạp dữ liệu Demo · tab "${meta.label}" có ${list.length} bản ghi.`
        : `Đã kết nối JSON Server · tab "${meta.label}" có ${list.length} bản ghi.`);
    }
  }

  /* ---------- Tiện ích validation ---------- */

  function clearFieldError(groupId, errId) {
    const group = document.getElementById(groupId);
    const err = document.getElementById(errId);
    if (group) group.classList.remove("has-error");
    if (err) {
      err.textContent = "";
      err.hidden = true;
    }
  }

  function setFieldError(groupId, errId, message) {
    const group = document.getElementById(groupId);
    const err = document.getElementById(errId);
    if (group) group.classList.add("has-error");
    if (err) {
      err.textContent = message;
      err.hidden = false;
    }
  }

  /* ---------- Tải dữ liệu ---------- */

  async function loadCatalogData(tab = state.activeTab) {
    tabStates[tab] = { mode: "loading" };
    if (tab === state.activeTab) syncTabApiStatus();
    const panel = document.getElementById(`panel-${tab}`);
    panel.querySelectorAll("button").forEach((button) => { button.disabled = true; });
    try {
      const list = await apiGet(resources[tab]);
      if (!Array.isArray(list)) throw new Error("Dữ liệu danh mục không đúng định dạng.");
      state[tab] = list;
      tabStates[tab] = { mode: "ready" };
      panel.querySelector(".section-head button").disabled = false;
      renderAll();
    } catch (error) {
      tabStates[tab] = { mode: "error", message: error.message };
    }
    if (tab === state.activeTab) syncTabApiStatus();
  }

  function updateTabCounts() {
    document.getElementById("count-genres").textContent = String(state.genres.length);
    document.getElementById("count-palettes").textContent = String(state.palettes.length);
    document.getElementById("count-brushes").textContent = String(state.brushes.length);
  }

  function renderAll() {
    updateTabCounts();
    if (tabStates.genres?.mode === "ready") renderGenres();
    if (tabStates.palettes?.mode === "ready") renderPalettes();
    if (tabStates.brushes?.mode === "ready") renderBrushes();
  }

  /* ---------- Chuyển Tab ---------- */

  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll("[data-tab]").forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
      btn.tabIndex = active ? 0 : -1;
    });
    document.getElementById("panel-genres").hidden = tabName !== "genres";
    document.getElementById("panel-palettes").hidden = tabName !== "palettes";
    document.getElementById("panel-brushes").hidden = tabName !== "brushes";
    if (!tabStates[tabName]) loadCatalogData(tabName);
    else syncTabApiStatus();
  }

  /* ---------- TAB 1: Học phần (genres) ---------- */

  function getSortedGenres() {
    return [...state.genres].sort((a, b) => {
      const diff = Number(a.thuTu || 0) - Number(b.thuTu || 0);
      return diff !== 0 ? diff : String(a.id).localeCompare(String(b.id), undefined, { numeric: true });
    });
  }

  function renderGenres() {
    const tbody = document.getElementById("genres-tbody");
    const sorted = getSortedGenres();
    if (sorted.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="muted" style="text-align: center; padding: 28px;">
            Chưa có học phần nào trong danh mục.
          </td>
        </tr>`;
      return;
    }

    tbody.innerHTML = sorted
      .map((item, index) => {
        const isActive = item.status === "active";
        const statusBadge = isActive
          ? '<span class="badge badge-moss">Đang mở</span>'
          : '<span class="badge badge-stone">Đã lưu trữ</span>';
        const toggleLabel = isActive ? "Lưu trữ" : "Kích hoạt";
        const toggleClass = isActive ? "btn-outline" : "btn-moss";

        return `
          <tr>
            <td class="num" style="text-align: left;">#${escapeHtml(item.id)}</td>
            <td><strong>${escapeHtml(item.thuTu)}</strong></td>
            <td><strong>${escapeHtml(item.ten)}</strong></td>
            <td class="muted">${escapeHtml(item.moTa || "—")}</td>
            <td>${statusBadge}</td>
            <td>
              <div class="action-group">
                <button class="btn btn-outline btn-sm" type="button" data-genre-move="up" data-id="${escapeHtml(item.id)}" ${index === 0 ? "disabled" : ""} title="Đưa lên">↑</button>
                <button class="btn btn-outline btn-sm" type="button" data-genre-move="down" data-id="${escapeHtml(item.id)}" ${index === sorted.length - 1 ? "disabled" : ""} title="Đưa xuống">↓</button>
                <button class="btn btn-indigo btn-sm" type="button" data-genre-edit="${escapeHtml(item.id)}">Sửa</button>
                <button class="btn ${toggleClass} btn-sm" type="button" data-genre-toggle="${escapeHtml(item.id)}">${toggleLabel}</button>
              </div>
            </td>
          </tr>`;
      })
      .join("");
  }

  async function moveGenre(id, direction) {
    const sorted = getSortedGenres();
    const index = sorted.findIndex((g) => String(g.id) === String(id));
    if (index === -1) return;
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sorted.length) return;

    const current = sorted[index];
    const target = sorted[targetIndex];
    if (moving) return;
    const orderA = current.thuTu;
    const orderB = target.thuTu;
    moving = true;
    let firstSaved = false;
    try {
      const updatedCurrent = await apiPatch(`genres/${encodeURIComponent(current.id)}`, { thuTu: orderB });
      firstSaved = true;
      const updatedTarget = await apiPatch(`genres/${encodeURIComponent(target.id)}`, { thuTu: orderA });
      state.genres = state.genres.map((g) => {
        if (g === current) return updatedCurrent;
        if (g === target) return updatedTarget;
        return g;
      });
      renderGenres();
      showToast(`Đã đổi thứ tự học phần "${current.ten}".`, "success");
    } catch (error) {
      if (firstSaved) {
        try {
          await apiPatch(`genres/${encodeURIComponent(current.id)}`, { thuTu: orderA });
        } catch {
          if (state.activeTab === "genres") await loadCatalogData();
          else delete tabStates.genres;
          showToast("Không thể hoàn tác thứ tự. Hãy kiểm tra lại danh sách học phần.", "error");
          return;
        }
      }
      showToast(error.message, "error");
    } finally {
      moving = false;
    }
  }

  async function toggleGenreStatus(id) {
    const item = state.genres.find((g) => String(g.id) === String(id));
    if (!item) return;
    const nextStatus = item.status === "active" ? "archived" : "active";
    try {
      const updated = await apiPatch(`genres/${encodeURIComponent(item.id)}`, { status: nextStatus });
      state.genres = state.genres.map((g) => (String(g.id) === String(item.id) ? updated : g));
      renderGenres();
      showToast(
        nextStatus === "active"
          ? `Đã kích hoạt học phần "${item.ten}".`
          : `Đã lưu trữ học phần "${item.ten}".`,
        "success"
      );
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  function openGenreModal(genre) {
    clearFieldError("group-genre-ten", "err-genre-ten");
    clearFieldError("group-genre-thuTu", "err-genre-thuTu");
    const isEdit = Boolean(genre);
    document.getElementById("modal-genre-title").textContent = isEdit ? "Chỉnh sửa học phần" : "Thêm học phần mới";
    document.getElementById("genre-id").value = isEdit ? genre.id : "";
    document.getElementById("genre-ten").value = isEdit ? genre.ten : "";
    const maxOrder = state.genres.reduce((max, g) => Math.max(max, Number(g.thuTu || 0)), 0);
    document.getElementById("genre-thuTu").value = isEdit ? genre.thuTu : maxOrder + 1;
    document.getElementById("genre-moTa").value = isEdit ? (genre.moTa || "") : "";
    openModal("modal-genre");
    document.getElementById("genre-ten").focus();
  }

  async function handleGenreSubmit(event) {
    event.preventDefault();
    clearFieldError("group-genre-ten", "err-genre-ten");
    clearFieldError("group-genre-thuTu", "err-genre-thuTu");

    const id = document.getElementById("genre-id").value.trim();
    const ten = document.getElementById("genre-ten").value.trim();
    const thuTuRaw = document.getElementById("genre-thuTu").value.trim();
    const thuTu = Number(thuTuRaw);
    const moTa = document.getElementById("genre-moTa").value.trim();

    let valid = true;
    if (!ten) {
      setFieldError("group-genre-ten", "err-genre-ten", "Vui lòng nhập tên học phần.");
      valid = false;
    }
    if (!thuTuRaw || !Number.isSafeInteger(thuTu) || thuTu < 1) {
      setFieldError("group-genre-thuTu", "err-genre-thuTu", "Thứ tự phải là số nguyên từ 1 trở lên.");
      valid = false;
    } else if (state.genres.some((genre) => String(genre.id) !== id && Number(genre.thuTu) === thuTu)) {
      setFieldError("group-genre-thuTu", "err-genre-thuTu", "Thứ tự này đã có học phần khác. Dùng nút ↑ / ↓ để đổi chỗ.");
      valid = false;
    }
    if (!valid) return;

    const btn = document.getElementById("btn-save-genre");
    btn.disabled = true;
    try {
      if (id) {
        const updated = await apiPatch(`genres/${encodeURIComponent(id)}`, { ten, thuTu, moTa });
        state.genres = state.genres.map((g) => (String(g.id) === String(id) ? updated : g));
        showToast(`Đã cập nhật học phần "${ten}".`, "success");
      } else {
        const created = await apiPost("genres", { ten, thuTu, moTa, status: "active" });
        state.genres.push(created);
        showToast(`Đã thêm học phần "${ten}".`, "success");
      }
      closeModal("modal-genre");
      renderAll();
      syncTabApiStatus();
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      btn.disabled = false;
    }
  }

  /* ---------- TAB 2: Bộ màu kinh điển (colorPalettes) ---------- */

  function renderPalettes() {
    const grid = document.getElementById("palettes-grid");
    if (state.palettes.length === 0) {
      grid.innerHTML = `
        <div class="state-empty" style="grid-column: 1 / -1;">
          <span class="state-icon" aria-hidden="true">◌</span>
          <p class="state-title">Chưa có bộ màu nào</p>
          <p class="state-note">Nhấn "+ Thêm bộ màu" để tạo bộ màu kinh điển đầu tiên.</p>
        </div>`;
      return;
    }

    grid.innerHTML = state.palettes
      .map((item) => {
        const isActive = item.status === "active";
        const statusBadge = isActive
          ? '<span class="badge badge-moss">Đang phát hành</span>'
          : '<span class="badge badge-stone">Đã lưu trữ</span>';
        const toggleLabel = isActive ? "Lưu trữ" : "Kích hoạt";
        const toggleClass = isActive ? "btn-outline" : "btn-moss";
        const colors = Array.isArray(item.colors) ? item.colors.filter(isHex) : [];

        const swatchesHtml = colors
          .map(
            (hex) =>
              `<span style="background: ${escapeHtml(hex)};" title="${escapeHtml(hex)}" aria-label="Màu ${escapeHtml(hex)}"></span>`
          )
          .join("");

        const hexPillsHtml = colors
          .map((hex) => `<span class="hex-pill">${escapeHtml(String(hex).toUpperCase())}</span>`)
          .join("");

        return `
          <article class="card frame-card palette-card">
            <div>
              <div class="section-head" style="margin-bottom: 8px;">
                <h3 style="margin: 0; font-size: 20px;">${escapeHtml(item.ten)}</h3>
                ${statusBadge}
              </div>
              <p class="small muted" style="margin-bottom: 8px;"><strong>Nguồn gốc:</strong> ${escapeHtml(item.nguonGoc || "—")}</p>
              <p class="small" style="margin-bottom: 14px;">${escapeHtml(item.moTa || "Chưa có mô tả.")}</p>
              <div class="palette">
                <div class="palette-swatches">${swatchesHtml}</div>
                <div class="palette-meta">
                  <p class="palette-name">${colors.length} sắc độ chuẩn</p>
                  <div class="palette-hex-row">${hexPillsHtml}</div>
                </div>
              </div>
            </div>
            <div class="action-group" style="justify-content: flex-end; padding-top: 8px; border-top: 1px solid var(--line);">
              <button class="btn btn-indigo btn-sm" type="button" data-palette-edit="${escapeHtml(item.id)}">Sửa</button>
              <button class="btn ${toggleClass} btn-sm" type="button" data-palette-toggle="${escapeHtml(item.id)}">${toggleLabel}</button>
            </div>
          </article>`;
      })
      .join("");
  }

  function renderPaletteColorInputs() {
    const container = document.getElementById("palette-color-inputs");
    container.innerHTML = state.paletteColors
      .map(
        (hex, idx) => `
          <div class="color-picker-item">
            <input type="color" value="${escapeHtml(hex)}" data-color-index="${idx}" aria-label="Màu thứ ${idx + 1}">
            <span class="color-picker-hex" data-hex-label="${idx}">${escapeHtml(hex.toUpperCase())}</span>
          </div>`
      )
      .join("");

    document.getElementById("btn-remove-color").disabled = state.paletteColors.length <= 4;
    document.getElementById("btn-add-color").disabled = state.paletteColors.length >= 6;
  }

  function openPaletteModal(palette) {
    clearFieldError("group-palette-ten", "err-palette-ten");
    clearFieldError("group-palette-nguonGoc", "err-palette-nguonGoc");
    clearFieldError("group-palette-colors", "err-palette-colors");

    const isEdit = Boolean(palette);
    document.getElementById("modal-palette-title").textContent = isEdit ? "Chỉnh sửa bộ màu" : "Thêm bộ màu kinh điển";
    document.getElementById("palette-id").value = isEdit ? palette.id : "";
    document.getElementById("palette-ten").value = isEdit ? palette.ten : "";
    document.getElementById("palette-nguonGoc").value = isEdit ? (palette.nguonGoc || "") : "";
    document.getElementById("palette-moTa").value = isEdit ? (palette.moTa || "") : "";

    const initialColors = isEdit && Array.isArray(palette.colors) && palette.colors.length >= 4
      ? palette.colors.slice(0, 6)
      : ["#1E3A5F", "#C2410C", "#3F6212", "#F5EFE0"];
    state.paletteColors = initialColors.map((c) => (/^#[0-9a-fA-F]{6}$/.test(c) ? c : "#1E3A5F"));
    renderPaletteColorInputs();
    openModal("modal-palette");
    document.getElementById("palette-ten").focus();
  }

  async function togglePaletteStatus(id) {
    const item = state.palettes.find((p) => String(p.id) === String(id));
    if (!item) return;
    const nextStatus = item.status === "active" ? "archived" : "active";
    try {
      const updated = await apiPatch(`colorPalettes/${encodeURIComponent(item.id)}`, { status: nextStatus });
      state.palettes = state.palettes.map((p) => (String(p.id) === String(item.id) ? updated : p));
      renderPalettes();
      showToast(
        nextStatus === "active"
          ? `Đã phát hành bộ màu "${item.ten}".`
          : `Đã lưu trữ bộ màu "${item.ten}".`,
        "success"
      );
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  async function handlePaletteSubmit(event) {
    event.preventDefault();
    clearFieldError("group-palette-ten", "err-palette-ten");
    clearFieldError("group-palette-nguonGoc", "err-palette-nguonGoc");
    clearFieldError("group-palette-colors", "err-palette-colors");

    const id = document.getElementById("palette-id").value.trim();
    const ten = document.getElementById("palette-ten").value.trim();
    const nguonGoc = document.getElementById("palette-nguonGoc").value.trim();
    const moTa = document.getElementById("palette-moTa").value.trim();
    const colors = state.paletteColors.map((c) => c.toUpperCase());

    let valid = true;
    if (!ten) {
      setFieldError("group-palette-ten", "err-palette-ten", "Vui lòng nhập tên bộ màu.");
      valid = false;
    }
    if (!nguonGoc) {
      setFieldError("group-palette-nguonGoc", "err-palette-nguonGoc", "Vui lòng nhập nguồn gốc hoặc tác phẩm tham chiếu.");
      valid = false;
    }
    if (colors.length < 4 || colors.length > 6 || colors.some((c) => !/^#[0-9A-F]{6}$/.test(c))) {
      setFieldError("group-palette-colors", "err-palette-colors", "Bộ màu phải có từ 4 đến 6 mã màu hex hợp lệ.");
      valid = false;
    }
    if (!valid) return;

    const btn = document.getElementById("btn-save-palette");
    btn.disabled = true;
    try {
      if (id) {
        const updated = await apiPatch(`colorPalettes/${encodeURIComponent(id)}`, { ten, nguonGoc, moTa, colors });
        state.palettes = state.palettes.map((p) => (String(p.id) === String(id) ? updated : p));
        showToast(`Đã cập nhật bộ màu "${ten}".`, "success");
      } else {
        const created = await apiPost("colorPalettes", { ten, nguonGoc, moTa, colors, status: "active" });
        state.palettes.push(created);
        showToast(`Đã thêm bộ màu "${ten}".`, "success");
      }
      closeModal("modal-palette");
      renderAll();
      syncTabApiStatus();
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      btn.disabled = false;
    }
  }

  /* ---------- TAB 3: Preset nét bút (brushPresets) ---------- */

  function renderBrushes() {
    const grid = document.getElementById("brushes-grid");
    if (state.brushes.length === 0) {
      grid.innerHTML = `
        <div class="state-empty" style="grid-column: 1 / -1;">
          <span class="state-icon" aria-hidden="true">◌</span>
          <p class="state-title">Chưa có preset nét bút nào</p>
          <p class="state-note">Nhấn "+ Thêm nét bút" để tạo preset đầu tiên cho xưởng vẽ.</p>
        </div>`;
      return;
    }

    grid.innerHTML = state.brushes
      .map((item) => {
        const isActive = item.status === "active";
        const statusBadge = isActive
          ? '<span class="badge badge-moss">Đang phát hành</span>'
          : '<span class="badge badge-amber">Tạm ngưng</span>';
        const toggleLabel = isActive ? "Tạm ngưng" : "Kích hoạt";
        const toggleClass = isActive ? "btn-outline" : "btn-moss";
        const typeLabel = BRUSH_TYPE_LABELS[item.loai] || item.loai;
        const p = item.params || {};

        return `
          <article class="card frame-card palette-card">
            <div>
              <div class="section-head" style="margin-bottom: 8px;">
                <h3 style="margin: 0; font-size: 20px;">${escapeHtml(item.ten)}</h3>
                ${statusBadge}
              </div>
              <div style="margin-bottom: 10px;">
                <span class="badge badge-indigo">${escapeHtml(typeLabel)} (${escapeHtml(item.loai)})</span>
              </div>
              <p class="small" style="margin-bottom: 8px;">${escapeHtml(item.moTa || "Chưa có mô tả.")}</p>
              <div class="param-chips">
                <span class="param-chip">size: ${escapeHtml(p.size)}</span>
                <span class="param-chip">opacity: ${escapeHtml(p.opacity)}</span>
                <span class="param-chip">hardness: ${escapeHtml(p.hardness)}</span>
                <span class="param-chip">flow: ${escapeHtml(p.flow)}</span>
                <span class="param-chip">spacing: ${escapeHtml(p.spacing)}</span>
              </div>
            </div>
            <div class="action-group" style="justify-content: flex-end; padding-top: 8px; border-top: 1px solid var(--line);">
              <button class="btn btn-indigo btn-sm" type="button" data-brush-edit="${escapeHtml(item.id)}">Sửa &amp; Vẽ thử</button>
              <button class="btn ${toggleClass} btn-sm" type="button" data-brush-toggle="${escapeHtml(item.id)}">${toggleLabel}</button>
            </div>
          </article>`;
      })
      .join("");
  }

  function readBrushParamsFromForm() {
    return {
      size: Number(document.getElementById("param-size").value),
      opacity: Number(document.getElementById("param-opacity").value),
      hardness: Number(document.getElementById("param-hardness").value),
      flow: Number(document.getElementById("param-flow").value),
      spacing: Number(document.getElementById("param-spacing").value)
    };
  }

  function updateBrushSliderLabels() {
    const p = readBrushParamsFromForm();
    document.getElementById("val-size").textContent = `${p.size} px`;
    document.getElementById("val-opacity").textContent = p.opacity.toFixed(2);
    document.getElementById("val-hardness").textContent = p.hardness.toFixed(2);
    document.getElementById("val-flow").textContent = p.flow.toFixed(2);
    document.getElementById("val-spacing").textContent = p.spacing.toFixed(2);
  }

  function clearBrushCanvas() {
    const canvas = document.getElementById("brush-preview-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#E7E5E4";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, canvas.height / 2);
    ctx.lineTo(canvas.width, canvas.height / 2);
    ctx.stroke();
  }

  function stampBrush(ctx, x, y, loai, params) {
    const radius = Math.max(0.75, params.size / 2);
    const alpha = Math.min(1, Math.max(0.02, params.opacity * params.flow));

    ctx.save();
    if (loai === "pencil") {
      ctx.fillStyle = `rgba(28, 25, 23, ${alpha * 0.85})`;
      const grains = Math.max(3, Math.round(radius * 2));
      for (let i = 0; i < grains; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.random() * radius;
        ctx.beginPath();
        ctx.arc(x + Math.cos(angle) * dist, y + Math.sin(angle) * dist, Math.max(0.6, radius * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (loai === "oil") {
      ctx.translate(x, y);
      ctx.rotate(-0.35);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#1E3A5F";
      const w = radius * 2.1;
      const h = Math.max(2, radius * (0.7 + params.hardness * 0.6));
      ctx.fillRect(-w / 2, -h / 2, w, h);
    } else if (loai === "watercolor") {
      const grad = ctx.createRadialGradient(x, y, radius * params.hardness * 0.4, x, y, radius * 1.35);
      grad.addColorStop(0, `rgba(194, 65, 12, ${alpha * 0.45})`);
      grad.addColorStop(0.7, `rgba(194, 65, 12, ${alpha * 0.2})`);
      grad.addColorStop(1, "rgba(194, 65, 12, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius * 1.35, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // ink
      const grad = ctx.createRadialGradient(x, y, radius * params.hardness * 0.85, x, y, radius);
      grad.addColorStop(0, `rgba(28, 25, 23, ${alpha})`);
      grad.addColorStop(1, `rgba(28, 25, 23, ${params.hardness >= 0.9 ? alpha : 0})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBrushSegment(from, to) {
    const canvas = document.getElementById("brush-preview-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const loai = document.getElementById("brush-loai").value;
    const params = readBrushParamsFromForm();

    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy);
    const step = Math.max(1, params.size * params.spacing);
    const steps = Math.max(1, Math.ceil(dist / step));

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      stampBrush(ctx, from.x + dx * t, from.y + dy * t, loai, params);
    }
  }

  function getCanvasPoint(canvas, event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY
    };
  }

  function bindBrushCanvas() {
    const canvas = document.getElementById("brush-preview-canvas");
    if (!canvas) return;

    canvas.addEventListener("pointerdown", (event) => {
      state.isDrawing = true;
      canvas.setPointerCapture(event.pointerId);
      const pt = getCanvasPoint(canvas, event);
      state.lastPoint = pt;
      drawBrushSegment(pt, pt);
    });

    canvas.addEventListener("pointermove", (event) => {
      if (!state.isDrawing || !state.lastPoint) return;
      const pt = getCanvasPoint(canvas, event);
      drawBrushSegment(state.lastPoint, pt);
      state.lastPoint = pt;
    });

    const stopDrawing = () => {
      state.isDrawing = false;
      state.lastPoint = null;
    };
    canvas.addEventListener("pointerup", stopDrawing);
    canvas.addEventListener("pointercancel", stopDrawing);
    canvas.addEventListener("pointerleave", stopDrawing);
  }

  function openBrushModal(brush) {
    clearFieldError("group-brush-ten", "err-brush-ten");
    const isEdit = Boolean(brush);
    document.getElementById("modal-brush-title").textContent = isEdit ? "Chỉnh sửa preset nét bút" : "Thêm preset nét bút";
    document.getElementById("brush-id").value = isEdit ? brush.id : "";
    document.getElementById("brush-ten").value = isEdit ? brush.ten : "";
    document.getElementById("brush-loai").value = isEdit ? brush.loai : "pencil";
    document.getElementById("brush-moTa").value = isEdit ? (brush.moTa || "") : "";

    const p = (isEdit && brush.params) || { size: 8, opacity: 0.85, hardness: 0.75, flow: 0.8, spacing: 0.06 };
    document.getElementById("param-size").value = p.size;
    document.getElementById("param-opacity").value = p.opacity;
    document.getElementById("param-hardness").value = p.hardness;
    document.getElementById("param-flow").value = p.flow;
    document.getElementById("param-spacing").value = p.spacing;

    updateBrushSliderLabels();
    clearBrushCanvas();
    openModal("modal-brush");
    document.getElementById("brush-ten").focus();
  }

  async function toggleBrushStatus(id) {
    const item = state.brushes.find((b) => String(b.id) === String(id));
    if (!item) return;
    const nextStatus = item.status === "active" ? "disabled" : "active";
    try {
      const updated = await apiPatch(`brushPresets/${encodeURIComponent(item.id)}`, { status: nextStatus });
      state.brushes = state.brushes.map((b) => (String(b.id) === String(item.id) ? updated : b));
      renderBrushes();
      showToast(
        nextStatus === "active"
          ? `Đã kích hoạt nét bút "${item.ten}".`
          : `Đã tạm ngưng nét bút "${item.ten}".`,
        "success"
      );
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  async function handleBrushSubmit(event) {
    event.preventDefault();
    clearFieldError("group-brush-ten", "err-brush-ten");

    const id = document.getElementById("brush-id").value.trim();
    const ten = document.getElementById("brush-ten").value.trim();
    const loai = document.getElementById("brush-loai").value;
    const moTa = document.getElementById("brush-moTa").value.trim();
    const params = readBrushParamsFromForm();

    if (!ten) {
      setFieldError("group-brush-ten", "err-brush-ten", "Vui lòng nhập tên preset nét bút.");
      return;
    }

    if (!Object.hasOwn(BRUSH_TYPE_LABELS, loai) || Object.values(params).some((value) => !Number.isFinite(value))) {
      showToast("Vui lòng kiểm tra loại nét bút và các thông số.", "error");
      return;
    }
    const btn = document.getElementById("btn-save-brush");
    btn.disabled = true;
    try {
      if (id) {
        const updated = await apiPatch(`brushPresets/${encodeURIComponent(id)}`, { ten, loai, moTa, params });
        state.brushes = state.brushes.map((b) => (String(b.id) === String(id) ? updated : b));
        showToast(`Đã cập nhật nét bút "${ten}".`, "success");
      } else {
        const created = await apiPost("brushPresets", { ten, loai, moTa, params, status: "active" });
        state.brushes.push(created);
        showToast(`Đã thêm nét bút "${ten}".`, "success");
      }
      closeModal("modal-brush");
      renderAll();
      syncTabApiStatus();
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      btn.disabled = false;
    }
  }

  /* ---------- Gắn sự kiện ---------- */

  function bindEvents() {
    const tabs = [...document.querySelectorAll("[data-tab]")];
    tabs.forEach((btn, index) => {
      btn.tabIndex = index === 0 ? 0 : -1;
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
      btn.addEventListener("keydown", (event) => {
        const next = {
          ArrowRight: (index + 1) % tabs.length,
          ArrowLeft: (index + tabs.length - 1) % tabs.length,
          Home: 0,
          End: tabs.length - 1
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        switchTab(tabs[next].dataset.tab);
        tabs[next].focus();
      });
    });

    const retryBtn = document.querySelector("#api-status [data-retry]");
    if (retryBtn) retryBtn.addEventListener("click", () => loadCatalogData(state.activeTab));

    // Tab 1: Học phần
    document.getElementById("btn-add-genre").addEventListener("click", () => openGenreModal(null));
    document.getElementById("form-genre").addEventListener("submit", handleGenreSubmit);
    document.getElementById("genres-tbody").addEventListener("click", (event) => {
      const moveBtn = event.target.closest("[data-genre-move]");
      if (moveBtn) {
        moveGenre(moveBtn.dataset.id, moveBtn.dataset.genreMove);
        return;
      }
      const editBtn = event.target.closest("[data-genre-edit]");
      if (editBtn) {
        const item = state.genres.find((g) => String(g.id) === String(editBtn.dataset.genreEdit));
        if (item) openGenreModal(item);
        return;
      }
      const toggleBtn = event.target.closest("[data-genre-toggle]");
      if (toggleBtn) {
        toggleGenreStatus(toggleBtn.dataset.genreToggle);
      }
    });

    // Tab 2: Bộ màu
    document.getElementById("btn-add-palette").addEventListener("click", () => openPaletteModal(null));
    document.getElementById("form-palette").addEventListener("submit", handlePaletteSubmit);
    document.getElementById("btn-add-color").addEventListener("click", () => {
      if (state.paletteColors.length < 6) {
        state.paletteColors.push("#C2410C");
        renderPaletteColorInputs();
      }
    });
    document.getElementById("btn-remove-color").addEventListener("click", () => {
      if (state.paletteColors.length > 4) {
        state.paletteColors.pop();
        renderPaletteColorInputs();
      }
    });
    document.getElementById("palette-color-inputs").addEventListener("input", (event) => {
      const input = event.target.closest("input[type='color']");
      if (!input) return;
      const idx = Number(input.dataset.colorIndex);
      state.paletteColors[idx] = input.value;
      const label = document.querySelector(`[data-hex-label="${idx}"]`);
      if (label) label.textContent = input.value.toUpperCase();
    });
    document.getElementById("palettes-grid").addEventListener("click", (event) => {
      const editBtn = event.target.closest("[data-palette-edit]");
      if (editBtn) {
        const item = state.palettes.find((p) => String(p.id) === String(editBtn.dataset.paletteEdit));
        if (item) openPaletteModal(item);
        return;
      }
      const toggleBtn = event.target.closest("[data-palette-toggle]");
      if (toggleBtn) {
        togglePaletteStatus(toggleBtn.dataset.paletteToggle);
      }
    });

    // Tab 3: Nét bút
    document.getElementById("btn-add-brush").addEventListener("click", () => openBrushModal(null));
    document.getElementById("form-brush").addEventListener("submit", handleBrushSubmit);
    ["param-size", "param-opacity", "param-hardness", "param-flow", "param-spacing"].forEach((id) => {
      document.getElementById(id).addEventListener("input", updateBrushSliderLabels);
    });
    document.getElementById("btn-clear-brush-canvas").addEventListener("click", clearBrushCanvas);
    document.getElementById("brushes-grid").addEventListener("click", (event) => {
      const editBtn = event.target.closest("[data-brush-edit]");
      if (editBtn) {
        const item = state.brushes.find((b) => String(b.id) === String(editBtn.dataset.brushEdit));
        if (item) openBrushModal(item);
        return;
      }
      const toggleBtn = event.target.closest("[data-brush-toggle]");
      if (toggleBtn) {
        toggleBrushStatus(toggleBtn.dataset.brushToggle);
      }
    });

    bindBrushCanvas();
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.body.dataset.resource = resource;
    bindEvents();
    Promise.all(["genres", "palettes", "brushes"].map((tab) => loadCatalogData(tab)));
  });
})();
