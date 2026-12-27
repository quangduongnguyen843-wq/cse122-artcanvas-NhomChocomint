"use strict";

(() => {
  const get = (id) => document.getElementById(id);
  const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" });
  const sameId = (left, right) => left != null && right != null && String(left) === String(right);
  const timestamp = (value) => Date.parse(value) || 0;
  const newest = (a, b) => timestamp(b.updatedAt || b.createdAt) - timestamp(a.updatedAt || a.createdAt);
  const sampleImages = new Map([
    ["Bình gốm bên cửa sổ", "assets/visitor/ceramic.png"],
    ["Ao súng buổi sớm", "assets/visitor/pond.png"]
  ]);

  async function loadSection(container, task, render) {
    container.setAttribute("aria-busy", "true");
    container.innerHTML = '<div class="visitor-state state-loading"><span class="spinner" aria-hidden="true"></span><p class="state-note">Đang tải nội dung…</p></div>';
    try {
      render(await task());
    } catch {
      container.innerHTML = `<div class="visitor-state state-error"><p class="state-title">Chưa tải được nội dung</p><p class="state-note">Vui lòng kiểm tra kết nối đến ArtCanvas và thử lại.</p><button type="button" class="btn btn-outline btn-sm">Thử lại</button></div>`;
      container.querySelector("button").addEventListener("click", () => loadSection(container, task, render));
    } finally {
      container.setAttribute("aria-busy", "false");
    }
  }

  function empty(container, message) {
    container.innerHTML = `<div class="visitor-state state-empty"><p class="state-title">${escapeHtml(message)}</p></div>`;
  }

  async function getFeatured() {
    const items = await apiGet("artworks", { isFeatured: true });
    return items.filter((item) => item.isFeatured === true && ["submitted", "graded", "revised"].includes(item.status)).sort(newest);
  }

  function imageSource(value) {
    if (typeof value !== "string" || !value) return "";
    if (/^data:image\/(png|jpe?g|webp);base64,[a-z0-9+/=\s]+$/i.test(value)) return value;
    if (/^(?:\.\/)?assets\/(?:[\w-]+\/)*[\w.-]+\.(png|jpe?g|webp|gif|avif)$/i.test(value)) return value;
    return "";
  }

  function artworkImage(item) {
    const original = imageSource(item.thumbnail) || imageSource(item.canvasData);
    const illustration = sampleImages.get(item.tieuDe);
    const source = original || illustration;
    if (!source) return '<figure class="exhibit-frame"><div class="missing-art">Tác phẩm chưa có ảnh xem trước.</div></figure>';
    return `<figure class="exhibit-frame${original ? "" : " is-illustration"}">
      <img src="${escapeHtml(source)}" alt="${escapeHtml(original ? item.tieuDe : `Minh họa cho chủ đề ${item.tieuDe}`)}" width="1536" height="1024" loading="lazy">
      ${original ? "" : '<figcaption>Ảnh minh họa · Chưa có ảnh tác phẩm gốc</figcaption>'}
    </figure>`;
  }

  function handleBrokenImages(container) {
    container.querySelectorAll(".exhibit-frame img").forEach((image) => {
      const replace = () => {
        const message = document.createElement("div");
        message.className = "missing-art";
        message.textContent = "Không tải được ảnh tác phẩm.";
        image.replaceWith(message);
      };
      if (image.complete && !image.naturalWidth) replace();
      else image.addEventListener("error", replace, { once: true });
    });
  }

  function syncVisitorTheme(theme) {
    if (!theme) return;
    const coverImg = get("cover-master-img");
    const coverCaption = get("cover-master-caption");
    const coverEra = get("cover-master-era");
    if (coverImg) {
      coverImg.src = theme.image;
      coverImg.alt = theme.title + " — " + theme.artist;
      coverImg.style.objectPosition = theme.focalPoint || "50% 50%";
    }
    if (coverCaption) coverCaption.textContent = theme.artist + " · " + theme.title + " (" + theme.year + ")";
    if (coverEra) coverEra.textContent = theme.movement;

    const mastheadImg = get("gallery-masthead-img");
    const mastheadCap = get("gallery-masthead-caption");
    if (mastheadImg) {
      mastheadImg.src = theme.image;
      mastheadImg.alt = theme.title + " — " + theme.artist;
      mastheadImg.style.objectPosition = theme.focalPoint || "50% 50%";
    }
    if (mastheadCap) mastheadCap.textContent = theme.artist + " · " + theme.title + " (" + theme.year + ")";

    const guestImg = get("guestbook-master-img");
    const guestCap = get("guestbook-master-caption");
    if (guestImg) {
      guestImg.src = theme.image;
      guestImg.alt = theme.title + " — " + theme.artist;
    }
    if (guestCap) guestCap.textContent = theme.artist + " · " + theme.title + " (" + theme.year + ")";

    document.querySelectorAll("[data-master-id]").forEach((card) => {
      const id = card.getAttribute("data-master-id");
      const active = id === theme.id;
      card.classList.toggle("is-active-theme", active);
      const badge = card.querySelector("[data-master-active]");
      if (badge) badge.hidden = !active;
      const applyBtn = card.querySelector("[data-apply-theme]");
      if (applyBtn) applyBtn.textContent = active ? "Đang áp dụng ✓" : "Áp dụng giao diện";
    });
  }

  function renderMasterpieces() {
    const grid = get("visitor-masters");
    const filterBar = get("visitor-masters-filter");
    const dialog = get("masterpiece-dialog");
    const details = get("masterpiece-details");
    if (!grid || !window.ArtThemes) return;

    const masters = window.ArtThemes.CATALOG.filter((t) => t.id !== "atelier-classic");
    const vnCount = masters.filter((t) => t.origin === "vn").length;
    const intlCount = masters.filter((t) => t.origin !== "vn").length;
    const activeId = window.ArtThemes.getCurrentThemeId();

    if (filterBar) {
      filterBar.innerHTML =
        `<button type="button" class="theme-filter-pill is-active" data-master-filter="all">Tất cả <span class="theme-filter-count">${masters.length}</span></button>` +
        `<button type="button" class="theme-filter-pill" data-master-filter="vn">Mỹ thuật Việt Nam <span class="theme-filter-count">${vnCount}</span></button>` +
        `<button type="button" class="theme-filter-pill" data-master-filter="intl">Danh họa Thế giới <span class="theme-filter-count">${intlCount}</span></button>`;

      filterBar.addEventListener("click", (event) => {
        const pill = event.target.closest("[data-master-filter]");
        if (!pill) return;
        const origin = pill.getAttribute("data-master-filter");
        filterBar.querySelectorAll("[data-master-filter]").forEach((b) => {
          b.classList.toggle("is-active", b === pill);
        });
        grid.querySelectorAll("[data-master-id]").forEach((card) => {
          card.hidden = origin !== "all" && card.getAttribute("data-master-origin") !== origin;
        });
      });
    }

    grid.innerHTML = masters.map((t) => {
      const isCurrent = t.id === activeId;
      const originKey = t.origin || "intl";
      const originCls = originKey === "vn" ? "badge-vermilion" : "badge-stone";
      const focalStyle = t.focalPoint ? ` style="object-position:${escapeHtml(t.focalPoint)}"` : "";
      const swatches = `<div class="exhibit-swatches" role="img" aria-label="Bảng màu ${escapeHtml(t.title)}">${t.colors.map((c) => `<span style="background-color:${escapeHtml(c)}" title="${escapeHtml(c)}"></span>`).join("")}</div>`;
      return `<article class="card frame-card master-card${isCurrent ? " is-active-theme" : ""}" data-master-id="${escapeHtml(t.id)}" data-master-origin="${escapeHtml(originKey)}">
        <figure class="master-frame">
          <span class="badge badge-moss master-active-tag" data-master-active${isCurrent ? "" : " hidden"}>Đang áp dụng</span>
          <span class="badge ${originCls} master-origin-tag">${escapeHtml(t.originLabel || "Thế giới")}</span>
          <img src="${escapeHtml(t.image)}" alt="${escapeHtml(t.title)} — ${escapeHtml(t.artist)}" width="1200" height="900"${focalStyle} loading="lazy">
        </figure>
        <p class="kicker">${escapeHtml(t.movement)} · ${escapeHtml(t.year)}</p>
        <h3>${escapeHtml(t.title)}</h3>
        <p class="master-meta">${escapeHtml(t.artist)}</p>
        ${swatches}
        <p class="master-note">${escapeHtml(t.studyNote)}</p>
        <div class="master-actions">
          <button type="button" class="btn btn-primary btn-sm" data-apply-theme="${escapeHtml(t.id)}">${isCurrent ? "Đang áp dụng ✓" : "Áp dụng giao diện"}</button>
          <button type="button" class="btn btn-outline btn-sm" data-inspect-master="${escapeHtml(t.id)}">Phân tích tranh</button>
        </div>
      </article>`;
    }).join("");

    grid.addEventListener("click", (event) => {
      const applyTrigger = event.target.closest("[data-apply-theme]");
      if (applyTrigger) {
        const chosen = window.ArtThemes.applyTheme(applyTrigger.getAttribute("data-apply-theme"), true);
        if (typeof showToast === "function") {
          showToast("Đã đổi chủ đề: " + chosen.shortLabel, "success");
        }
        return;
      }

      const inspectTrigger = event.target.closest("[data-inspect-master]");
      if (inspectTrigger && dialog && details) {
        const t = window.ArtThemes.getTheme(inspectTrigger.getAttribute("data-inspect-master"));
        const swatches = `<div class="exhibit-swatches" style="max-width:220px;height:18px" role="img" aria-label="Bảng màu ${escapeHtml(t.title)}">${t.colors.map((c) => `<span style="background-color:${escapeHtml(c)}" title="${escapeHtml(c)}"></span>`).join("")}</div>`;
        details.innerHTML = `<p class="kicker">${escapeHtml(t.movement)} · ${escapeHtml(t.year)}</p>
          <h2 id="masterpiece-dialog-title">${escapeHtml(t.title)}</h2>
          <p class="muted">${escapeHtml(t.artist)} — ${escapeHtml(t.mood)}</p>
          <figure class="master-dialog-art"><img src="${escapeHtml(t.image)}" alt="${escapeHtml(t.title)}"></figure>
          <div><p class="small-caps" style="margin-bottom:6px">5 sắc tố chủ đạo (${t.colors.join(" · ")})</p>${swatches}</div>
          <div class="master-dialog-cols">
            <div class="master-dialog-box"><h4>Phân tích Bố cục &amp; Đường dẫn mắt</h4><p>${escapeHtml(t.compositionNote)}</p></div>
            <div class="master-dialog-box"><h4>Hòa sắc &amp; Kỹ thuật bút pháp</h4><p>${escapeHtml(t.paletteNote)}</p></div>
          </div>
          <div class="editorial-actions"><button type="button" class="btn btn-primary" data-dialog-apply="${escapeHtml(t.id)}">Áp dụng chủ đề tranh này</button></div>`;
        const applyDialogBtn = details.querySelector("[data-dialog-apply]");
        if (applyDialogBtn) {
          applyDialogBtn.addEventListener("click", () => {
            const chosen = window.ArtThemes.applyTheme(t.id, true);
            if (typeof showToast === "function") showToast("Đã đổi chủ đề: " + chosen.shortLabel, "success");
            dialog.close();
          });
        }
        dialog.showModal();
      }
    });
  }

  function overview() {
    const genres = get("visitor-genres");
    const preview = get("visitor-preview");
    renderMasterpieces();
    loadSection(genres, () => apiGet("genres", { status: "active" }), (items) => {
      if (!items.length) return empty(genres, "Các học phần sẽ sớm được cập nhật.");
      genres.innerHTML = items.sort((a, b) => a.thuTu - b.thuTu).map((item, index) => `<article class="card study-card">
        <p class="study-index" aria-hidden="true">${String(index + 1).padStart(2, "0")}</p>
        <h3>${escapeHtml(item.ten)}</h3><p>${escapeHtml(item.moTa)}</p></article>`).join("");
    });
    loadSection(preview, getFeatured, (items) => {
      if (!items.length) return empty(preview, "Chưa có tác phẩm được chọn để trưng bày.");
      preview.innerHTML = items.slice(0, 2).map((item) => `<article class="card frame-card exhibit-card">
        ${artworkImage(item)}<p class="kicker">Tác phẩm tiêu biểu</p><h3>${escapeHtml(item.tieuDe)}</h3>
        <div class="editorial-actions"><a class="text-link" href="visitor-gallery-preview.html?artwork=${encodeURIComponent(item.id)}">Xem tác phẩm <span aria-hidden="true">↗</span></a></div>
      </article>`).join("");
      handleBrokenImages(preview);
    });
  }

  async function galleryData() {
    const items = await getFeatured();
    if (!items.length) return [];
    const authors = new Map();
    const readAuthor = (id) => {
      if (id == null) return Promise.resolve(null);
      if (!authors.has(id)) {
        authors.set(id, apiGet(`users/${encodeURIComponent(id)}`).then((user) => user.hoTen).catch(() => null));
      }
      return authors.get(id);
    };
    const [genres, assignments, palettes] = await Promise.all([apiGet("genres"), apiGet("assignments"), apiGet("colorPalettes")]);
    return Promise.all(items.map(async (item) => {
      const assignment = assignments.find((entry) => sameId(entry.id, item.assignmentId));
      const [student, reviews] = await Promise.all([readAuthor(item.studentId), apiGet("reviews", { artworkId: item.id })]);
      const review = reviews.filter((entry) => entry.status !== "archived" && entry.status !== "disabled").sort(newest)[0];
      const teacher = review ? await readAuthor(review.teacherId) : null;
      return { item, assignment, student, review, teacher,
        genre: genres.find((entry) => sameId(entry.id, assignment?.genreId)),
        palette: palettes.find((entry) => sameId(entry.id, item.paletteId)) };
    }));
  }

  function paletteSwatches(palette) {
    const colors = palette?.colors?.filter((color) => /^#[0-9a-f]{6}$/i.test(color)) || [];
    if (!colors.length) return "";
    return `<div class="exhibit-swatches" role="img" aria-label="${escapeHtml(palette.ten)}">${colors.map((color) => `<span style="background-color:${color}" title="${color}"></span>`).join("")}</div>`;
  }

  function gallery() {
    const grid = get("visitor-gallery");
    const toolbar = get("gallery-toolbar");
    const genreSelect = get("gallery-genre");
    const sortSelect = get("gallery-sort");
    const dialog = get("artwork-dialog");
    const details = get("artwork-details");
    let works = [];

    function showArtwork(work) {
      const { item, student, assignment, genre, palette, review, teacher } = work;
      const criteria = [["Bố cục", "boCuc"], ["Màu sắc", "mauSac"], ["Phối cảnh", "phoiCanh"]];
      const scores = criteria.filter(([, key]) => Number.isFinite(review?.tieuChi?.[key]));
      details.innerHTML = `<p class="kicker">${escapeHtml(genre?.ten || "Triển lãm tiêu biểu")}</p>
        <h2 id="artwork-dialog-title">${escapeHtml(item.tieuDe)}</h2>
        <p class="muted">${escapeHtml(student || "Học sinh ArtCanvas")}${assignment ? ` · ${escapeHtml(assignment.tieuDe)}` : ""}</p>
        ${artworkImage(item)}${palette ? `<p><strong>Bộ màu:</strong> ${escapeHtml(palette.ten)}</p>${paletteSwatches(palette)}` : ""}
        <section class="dialog-review"><h3>Nhận xét của giáo viên</h3>
          ${review?.nhanXet ? `<blockquote>${escapeHtml(review.nhanXet)}</blockquote><p class="muted small">${escapeHtml(teacher || "Giáo viên ArtCanvas")}</p>` : '<p class="muted">Chưa có nhận xét.</p>'}
          ${scores.length ? `<div class="data-chips">${scores.map(([label, key]) => `<span class="badge badge-indigo">${label}: ${escapeHtml(review.tieuChi[key])}/10</span>`).join("")}</div>` : ""}
        </section>`;
      dialog.showModal();
      handleBrokenImages(details);
    }

    function render() {
      const visible = works.filter((work) => !genreSelect.value || sameId(work.genre?.id, genreSelect.value));
      if (sortSelect.value === "score") {
        const score = ({ item, review }) => item.diem ?? review?.diemTong ?? -Infinity;
        visible.sort((a, b) => score(b) - score(a) || newest(a.item, b.item));
      }
      get("gallery-count").textContent = `${visible.length} tác phẩm`;
      if (!visible.length) return empty(grid, "Chưa có tác phẩm phù hợp.");
      grid.innerHTML = visible.map(({ item, student, genre, review, palette }) => `<article class="card frame-card exhibit-card">
        ${artworkImage(item)}<p class="kicker">${escapeHtml(genre?.ten || "Tác phẩm tiêu biểu")}</p>
        <h3>${escapeHtml(item.tieuDe)}</h3><p class="muted small">${escapeHtml(student || "Học sinh ArtCanvas")}${timestamp(item.updatedAt) ? ` · ${dateFormat.format(timestamp(item.updatedAt))}` : ""}</p>
        ${paletteSwatches(palette)}${review?.nhanXet ? `<blockquote>${escapeHtml(review.nhanXet)}</blockquote>` : ""}
        <div class="editorial-actions"><button type="button" class="btn btn-outline btn-sm" data-artwork="${escapeHtml(item.id)}" aria-label="Xem chi tiết: ${escapeHtml(item.tieuDe)}">Xem chi tiết <span aria-hidden="true">↗</span></button></div>
      </article>`).join("");
      handleBrokenImages(grid);
    }

    genreSelect.addEventListener("change", render);
    sortSelect.addEventListener("change", render);
    grid.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-artwork]");
      const work = trigger && works.find(({ item }) => sameId(item.id, trigger.dataset.artwork));
      if (work) showArtwork(work);
    });
    loadSection(grid, galleryData, (items) => {
      works = items;
      toolbar.hidden = !works.length;
      if (!works.length) return empty(grid, "Chưa có tác phẩm được chọn để trưng bày.");
      const options = new Map(works.filter(({ genre }) => genre).map(({ genre }) => [genre.id, genre.ten]));
      for (const [id, label] of options) genreSelect.add(new Option(label, id));
      render();
      const target = new URLSearchParams(location.search).get("artwork");
      const selected = works.find(({ item }) => sameId(item.id, target));
      if (selected) showArtwork(selected);
    });
  }

  function guestbook() {
    const form = get("visitor-feedback-form");
    const result = get("feedback-result");
    const note = get("guest-note");
    const updateCount = () => { get("guest-count").textContent = `${note.value.length} / 600 ký tự`; };
    note.addEventListener("input", updateCount);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const submit = form.querySelector('[type="submit"]');
      if (submit.disabled) return;
      result.hidden = true;
      const fields = new FormData(form);
      const hoTen = fields.get("hoTen").trim();
      const email = fields.get("email").trim();
      const chuDe = fields.get("chuDe");
      const noiDung = note.value.trim();
      const danhGia = Number(fields.get("danhGia"));
      const checks = [
        [get("guest-name"), "guest-name-error", hoTen && hoTen.length <= 80 ? "" : "Vui lòng nhập họ tên, tối đa 80 ký tự."],
        [get("guest-email"), "guest-email-error", !email || (email.length <= 254 && get("guest-email").validity.valid) ? "" : "Vui lòng nhập địa chỉ email hợp lệ."],
        [get("guest-topic"), "guest-topic-error", chuDe ? "" : "Vui lòng chọn chủ đề."],
        [form.querySelector('[name="danhGia"]'), "guest-rating-error", Number.isInteger(danhGia) && danhGia >= 1 && danhGia <= 5 ? "" : "Vui lòng chọn mức đánh giá từ 1 đến 5."],
        [note, "guest-note-error", noiDung && noiDung.length <= 600 ? "" : "Vui lòng nhập nội dung, tối đa 600 ký tự."]
      ];
      for (const [field, errorId, message] of checks) {
        const error = get(errorId);
        error.textContent = message;
        error.hidden = !message;
        field.setAttribute("aria-invalid", String(Boolean(message)));
        field.closest(".form-group")?.classList.toggle("has-error", Boolean(message));
      }
      const invalid = checks.find(([, , message]) => message);
      if (invalid) { invalid[0].focus(); return; }
      submit.disabled = true;
      submit.textContent = "Đang gửi…";
      try {
        await apiPost("feedbacks", { hoTen, email, chuDe, noiDung, danhGia, status: "active", createdAt: new Date().toISOString() });
        form.reset();
        updateCount();
        result.classList.remove("is-error");
        result.textContent = "Đã gửi cảm nhận. Cảm ơn bạn đã ghé ArtCanvas!";
      } catch {
        result.classList.add("is-error");
        result.textContent = "Chưa gửi được cảm nhận. Nội dung vẫn được giữ lại; bạn có thể thử lại.";
      } finally {
        result.hidden = false;
        submit.disabled = false;
        submit.textContent = "Gửi cảm nhận ↗";
      }
    });
  }

  if (window.ArtThemes) {
    syncVisitorTheme(window.ArtThemes.getCurrentTheme());
    document.addEventListener("artcanvas:themechange", (e) => syncVisitorTheme(e.detail));
  }

  function initBackgroundParallax() {
    if (document.body.dataset.role !== "visitor") return;

    const root = document.documentElement;
    const MAX_X = 72;
    const MAX_Y = 48;
    const BASE_ZOOM = 1.12;
    let targetX = 0;
    let targetY = 0;
    let targetZoom = BASE_ZOOM;
    let currentX = 0;
    let currentY = 0;
    let currentZoom = BASE_ZOOM;
    let rafId = 0;

    function animate() {
      currentX += (targetX - currentX) * 0.12;
      currentY += (targetY - currentY) * 0.12;
      currentZoom += (targetZoom - currentZoom) * 0.12;
      root.style.setProperty("--bg-pan-x", currentX.toFixed(2) + "px");
      root.style.setProperty("--bg-pan-y", currentY.toFixed(2) + "px");
      root.style.setProperty("--bg-zoom", currentZoom.toFixed(4));

      if (
        Math.abs(targetX - currentX) > 0.08 ||
        Math.abs(targetY - currentY) > 0.08 ||
        Math.abs(targetZoom - currentZoom) > 0.0008
      ) {
        rafId = window.requestAnimationFrame(animate);
      } else {
        rafId = 0;
      }
    }

    function scheduleFrame() {
      if (!rafId) rafId = window.requestAnimationFrame(animate);
    }

    window.addEventListener("mousemove", (e) => {
      const nx = (e.clientX / (window.innerWidth || 1)) * 2 - 1;
      const ny = (e.clientY / (window.innerHeight || 1)) * 2 - 1;
      targetX = -nx * MAX_X;
      targetY = -ny * MAX_Y;
      targetZoom = BASE_ZOOM + 0.04;
      scheduleFrame();
    }, { passive: true });

    document.addEventListener("mouseleave", () => {
      targetX = 0;
      targetY = 0;
      targetZoom = BASE_ZOOM;
      scheduleFrame();
    });
  }

  initBackgroundParallax();
  const pages = { "visitor-art-overview": overview, "visitor-gallery-preview": gallery, "visitor-art-feedback": guestbook };
  pages[document.body.dataset.page]?.();
})();
