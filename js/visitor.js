"use strict";

(() => {
  const get = (id) => document.getElementById(id);
  const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" });
  const sameId = (left, right) => left != null && right != null && String(left) === String(right);
  const timestamp = (value) => Date.parse(value) || 0;
  const newest = (a, b) => timestamp(b.updatedAt || b.createdAt) - timestamp(a.updatedAt || b.createdAt);
  /* Thứ tự do giáo viên xếp trong trang Trưng bày; chưa xếp thì để cuối. */
  const curatorOrder = (item) => {
    const n = Number(item && item.exhibit && item.exhibit.order);
    return Number.isFinite(n) && n > 0 ? n : 999;
  };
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
    return items.filter((item) => item.isFeatured === true && ["submitted", "graded", "revised"].includes(item.status))
      .sort((a, b) => curatorOrder(a) - curatorOrder(b) || newest(a, b));
  }

  function imageSource(value) {
    if (typeof value !== "string" || !value) return "";
    if (/^data:image\/(png|jpe?g|webp);base64,[a-z0-9+/=\s]+$/i.test(value)) return value;
    if (/^(?:\.\/)?assets\/(?:[\w-]+\/)*[\w.-]+\.(png|jpe?g|webp|gif|avif)$/i.test(value)) return value;
    return "";
  }

  function artworkSource(item) {
    return imageSource(item.thumbnail) || imageSource(item.canvasData) || sampleImages.get(item.tieuDe) || "";
  }

  function artworkImage(item) {
    const original = imageSource(item.thumbnail) || imageSource(item.canvasData);
    const source = artworkSource(item);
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

  /* Lời thoại chi tiết dùng chung cho phòng tranh lướt và phòng tranh 3D. */
  function artworkDetailHtml(work) {
    const { item, student, assignment, genre, palette, review, teacher } = work;
    const criteria = [["Bố cục", "boCuc"], ["Màu sắc", "mauSac"], ["Phối cảnh", "phoiCanh"]];
    const scores = criteria.filter(([, key]) => Number.isFinite(review?.tieuChi?.[key]));
    return `<p class="kicker">${escapeHtml(genre?.ten || "Triển lãm tiêu biểu")}</p>
      <h2 id="artwork-dialog-title">${escapeHtml(item.tieuDe)}</h2>
      <p class="muted">${escapeHtml(student || "Học sinh ArtCanvas")}${assignment ? ` · ${escapeHtml(assignment.tieuDe)}` : ""}</p>
      ${artworkImage(item)}${palette ? `<p><strong>Bộ màu:</strong> ${escapeHtml(palette.ten)}</p>${paletteSwatches(palette)}` : ""}
      <section class="dialog-review"><h3>Nhận xét của giáo viên</h3>
        ${review?.nhanXet ? `<blockquote>${escapeHtml(review.nhanXet)}</blockquote><p class="muted small">${escapeHtml(teacher || "Giáo viên ArtCanvas")}</p>` : '<p class="muted">Chưa có nhận xét.</p>'}
        ${scores.length ? `<div class="data-chips">${scores.map(([label, key]) => `<span class="badge badge-indigo">${label}: ${escapeHtml(review.tieuChi[key])}/10</span>`).join("")}</div>` : ""}
      </section>`;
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
      details.innerHTML = artworkDetailHtml(work);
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

  /* ---------- Phòng tranh 3D (CSS 3D transforms, không dùng thư viện ngoài) ---------- */

  const ROOM = { width: 1500, depth: 1050, height: 700 };
  const WALLS = {
    back: { label: "Tường trung tâm", x: 0, z: -ROOM.depth / 2, nx: 0, nz: 1, ax: 1, az: 0, yaw: 0 },
    left: { label: "Tường trái", x: -ROOM.width / 2, z: 0, nx: 1, nz: 0, ax: 0, az: -1, yaw: -90 },
    right: { label: "Tường phải", x: ROOM.width / 2, z: 0, nx: -1, nz: 0, ax: 0, az: 1, yaw: 90 }
  };
  const LOOK_PER_PIXEL = 0.16;
  const TILT_PER_PIXEL = 0.1;
  /* Sức chứa mỗi tường tính theo chiều dài tường và bề ngang khung tranh. */
  const WALL_CAP = { back: 3, left: 2, right: 2 };
  const WALL_CYCLE = ["back", "left", "right"];

  function masterPieces() {
    if (!window.ArtThemes) return [];
    return window.ArtThemes.CATALOG
      .filter((t) => t.id !== "atelier-classic")
      .map((t) => ({ kind: "master", label: t.title, sub: t.artist, src: t.image, theme: t }));
  }

  function roomPieces(works) {
    const artworks = works.map((work) => {
      const ex = work.item.exhibit || {};
      return {
        kind: "artwork",
        label: work.item.tieuDe,
        sub: work.student || "Học sinh ArtCanvas",
        note: typeof ex.note === "string" ? ex.note : "",
        wallPref: WALL_CAP[ex.wall] ? ex.wall : "",
        spotlight: ex.spotlight === true,
        order: Number.isFinite(Number(ex.order)) ? Number(ex.order) : 999,
        src: artworkSource(work.item),
        work
      };
    });
    /* Giáo viên đã đánh số thứ tự thì giữ nguyên trình tự trưng bày. */
    artworks.sort((a, b) => a.order - b.order || newest(a.work.item, b.work.item));
    const slots = WALL_CAP.back + WALL_CAP.left + WALL_CAP.right;
    const masters = masterPieces().slice(0, Math.max(0, slots - artworks.length));
    return artworks.slice(0, slots).concat(masters);
  }

  function pieceHtml(piece, index) {
    const art = piece.src
      ? `<span class="rg-frame"><img src="${escapeHtml(piece.src)}" alt="${escapeHtml(piece.label)}" draggable="false"></span>`
      : '<span class="rg-frame rg-frame--empty">Chưa có ảnh tác phẩm</span>';
    return `<button class="rg-piece${piece.spotlight ? " is-spotlight" : ""}" type="button" data-piece="${index}" title="${escapeHtml(piece.label)}">
      ${art}
      <span class="rg-plaque">
        <span class="rg-plaque-title">${escapeHtml(piece.label)}</span>
        <span class="rg-plaque-sub">${escapeHtml(piece.sub)}</span>
        ${piece.note ? `<span class="rg-plaque-note">${escapeHtml(piece.note)}</span>` : ""}
      </span>
    </button>`;
  }

  function roomShellHtml(perWall) {
    const walls = Object.entries(WALLS).map(([key, wall]) =>
      `<div class="rg-wall rg-wall--${key}" data-span="${wall.span}">${perWall[key].map((p) => p.html).join("")}</div>`
    ).join("");
    return `<div class="rg-world">
      ${walls}
      <div class="rg-wall rg-wall--front"><span class="rg-doorway"><span>Lối vào</span></span></div>
      <div class="rg-plane rg-plane--floor"><span class="rg-rug"></span></div>
      <div class="rg-plane rg-plane--ceiling"></div>
    </div>`;
  }

  function gallery3d() {
    const stage = get("room-stage");
    const dialog = get("artwork-dialog");
    const details = get("artwork-details");
    const strip = get("room-strip");
    const readout = get("room-readout");
    if (!stage) return;

    stage.innerHTML = '<div class="visitor-state state-loading"><span class="spinner" aria-hidden="true"></span><p class="state-note">Đang dựng phòng tranh…</p></div>';

    const finish = (works) => {
      const pieces = roomPieces(works);
      if (!pieces.length) {
        stage.innerHTML = '<div class="visitor-state state-empty"><p class="state-title">Phòng tranh chưa có tác phẩm</p></div>';
        return;
      }
      const perWall = { back: [], left: [], right: [] };
      const count = { back: 0, left: 0, right: 0 };
      const assign = (piece, index) => {
        const wall = piece.wallPref && count[piece.wallPref] < WALL_CAP[piece.wallPref]
          ? piece.wallPref
          : WALL_CYCLE.find((w) => count[w] < WALL_CAP[w]);
        if (!wall) return;
        count[wall]++;
        piece.wall = wall;
        perWall[wall].push({ piece, html: pieceHtml(piece, index) });
      };
      /* Giữ đúng tường giáo viên đã chọn trước, phần còn lại phân bổ luân phiên. */
      pieces.forEach((piece, index) => { if (piece.wallPref) assign(piece, index); });
      pieces.forEach((piece, index) => { if (!piece.wall) assign(piece, index); });
      drawRoom(perWall, pieces, stage, strip, readout, dialog, details);
    };

    /* Phòng 3D vẫn dựng được khi JSON Server chưa chạy: tường chỉ có kiệt tác danh họa. */
    galleryData().then(finish).catch(() => finish([]));
  }

  function drawRoom(perWall, pieces, stage, strip, readout, dialog, details) {
    const worldHost = el(`<div class="rg-viewport" tabindex="0" role="application"
        aria-label="Phòng tranh 3D. Kéo chuột để nhìn quanh, dùng phím mũi tên để di chuyển.">
        ${roomShellHtml(perWall)}
        <span class="rg-vignette" aria-hidden="true"></span>
      </div>`);
    stage.innerHTML = "";
    stage.appendChild(worldHost);
    const world = worldHost.querySelector(".rg-world");

    pieces.forEach((piece, index) => {
      piece.el = worldHost.querySelector(`[data-piece="${index}"]`);
      piece.wallEl = piece.el.closest(".rg-wall");
      const image = piece.el.querySelector("img");
      if (image) {
        image.addEventListener("error", () => {
          image.closest(".rg-frame").classList.add("rg-frame--empty");
          image.remove();
        }, { once: true });
      }
    });

    strip.innerHTML = pieces.map((piece, index) => `<button type="button" class="rg-thumb" data-goto="${index}">
        <img src="${escapeHtml(piece.src || "assets/visitor/ceramic.png")}" alt="" loading="lazy">
        <span>${escapeHtml(piece.label)}</span>
      </button>`).join("");

    const cam = { x: 0, y: 0, z: ROOM.depth / 2 - 170, yaw: 0, pitch: 0, scale: 1 };
    let focus = -1;
    let raf = 0;

    function fitScale() {
      /* Để nét, phòng chỉ bị thu nhẹ: từ 1040px trở lên vẽ 1:1, không downscale ảnh. */
      cam.scale = Math.min(1, Math.max(0.78, worldHost.clientWidth / 1040));
    }

    function applyCam() {
      world.style.transform =
        `scale3d(${cam.scale}, ${cam.scale}, ${cam.scale}) rotateX(${cam.pitch.toFixed(2)}deg) ` +
        `rotateY(${cam.yaw.toFixed(2)}deg) translate3d(${(-cam.x).toFixed(1)}px, ${(-cam.y).toFixed(1)}px, ${(-cam.z).toFixed(1)}px)`;
    }

    function clampCam() {
      const margin = 150;
      cam.x = Math.min(ROOM.width / 2 - margin, Math.max(-ROOM.width / 2 + margin, cam.x));
      cam.z = Math.min(ROOM.depth / 2 - 90, Math.max(-ROOM.depth / 2 + margin, cam.z));
      cam.pitch = Math.min(20, Math.max(-20, cam.pitch));
    }

    function lookDir() {
      const rad = (cam.yaw * Math.PI) / 180;
      return { x: Math.sin(rad), z: -Math.cos(rad) };
    }

    function stepForward(px) {
      const dir = lookDir();
      cam.x += dir.x * px;
      cam.z += dir.z * px;
      clampCam();
      applyCam();
    }

    /* Đường đi của camera nội suy trong một khung hình để không giật khi nhảy giữa các bức. */
    function glide(target, duration = 620) {
      const from = { ...cam };
      let deltaYaw = ((target.yaw - from.yaw + 540) % 360) - 180;
      const started = performance.now();
      cancelAnimationFrame(raf);
      const tick = (now) => {
        const t = Math.min(1, (now - started) / duration);
        const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        cam.x = from.x + (target.x - from.x) * eased;
        cam.z = from.z + (target.z - from.z) * eased;
        cam.yaw = from.yaw + deltaYaw * eased;
        cam.pitch = from.pitch + ((target.pitch || 0) - from.pitch) * eased;
        clampCam();
        applyCam();
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    function viewOf(piece) {
      const wall = WALLS[piece.wall];
      const offset = piece.el.offsetLeft + piece.el.offsetWidth / 2 - piece.wallEl.offsetWidth / 2;
      const distance = Math.min(520, piece.el.offsetWidth * 0.95 + 190);
      return {
        x: wall.x + wall.ax * offset + wall.nx * distance,
        z: wall.z + wall.az * offset + wall.nz * distance,
        yaw: wall.yaw,
        pitch: 0
      };
    }

    function setFocus(index) {
      focus = index;
      strip.querySelectorAll("[data-goto]").forEach((btn) => {
        btn.classList.toggle("is-active", Number(btn.dataset.goto) === index);
      });
      const piece = pieces[index];
      readout.textContent = piece
        ? `${WALLS[piece.wall].label} · ${piece.label} — ${piece.sub}`
        : `Đang đứng giữa phòng · ${pieces.length} tác phẩm trên tường`;
    }

    function walkTo(index) {
      const piece = pieces[index];
      if (!piece) return;
      setFocus(index);
      glide(viewOf(piece));
    }

    function openPiece(piece) {
      if (piece.kind === "master") {
        const t = piece.theme;
        details.innerHTML = `<p class="kicker">${escapeHtml(t.movement)} · ${escapeHtml(t.year)}</p>
          <h2 id="artwork-dialog-title">${escapeHtml(t.title)}</h2>
          <p class="muted">${escapeHtml(t.artist)} — bản trưng bày trong phòng 3D</p>
          <figure class="master-dialog-art"><img src="${escapeHtml(t.image)}" alt="${escapeHtml(t.title)}"></figure>
          <p>${escapeHtml(t.studyNote)}</p>
          <div class="editorial-actions"><button type="button" class="btn btn-primary btn-sm" data-room-apply-theme="${escapeHtml(t.id)}">Áp dụng chủ đề ${escapeHtml(t.shortLabel)}</button></div>`;
        const apply = details.querySelector("[data-room-apply-theme]");
        if (apply) {
          apply.addEventListener("click", () => {
            const chosen = window.ArtThemes.applyTheme(t.id, true);
            if (typeof showToast === "function") showToast("Đã đổi chủ đề: " + chosen.shortLabel, "success");
            dialog.close();
          });
        }
      } else {
        details.innerHTML = artworkDetailHtml(piece.work);
      }
      dialog.showModal();
    }

    let drag = null;
    worldHost.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      drag = { x: event.clientX, y: event.clientY, yaw: cam.yaw, pitch: cam.pitch, moved: 0 };
      worldHost.setPointerCapture(event.pointerId);
      worldHost.classList.add("is-grabbing");
    });
    worldHost.addEventListener("pointermove", (event) => {
      if (!drag) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy));
      cam.yaw = drag.yaw - dx * LOOK_PER_PIXEL;
      cam.pitch = drag.pitch - dy * TILT_PER_PIXEL;
      clampCam();
      applyCam();
    });
    const endDrag = () => {
      if (!drag) return;
      worldHost.classList.remove("is-grabbing");
      const moved = drag.moved;
      drag = null;
      if (moved > 8) worldHost.dataset.justDragged = "1";
      setTimeout(() => { delete worldHost.dataset.justDragged; }, 60);
    };
    worldHost.addEventListener("pointerup", endDrag);
    worldHost.addEventListener("pointercancel", endDrag);

    worldHost.addEventListener("wheel", (event) => {
      event.preventDefault();
      stepForward(event.deltaY > 0 ? -95 : 95);
    }, { passive: false });

    worldHost.addEventListener("click", (event) => {
      if (worldHost.dataset.justDragged) return;
      const trigger = event.target.closest("[data-piece]");
      if (!trigger) return;
      const piece = pieces[Number(trigger.dataset.piece)];
      if (!piece) return;
      setFocus(Number(trigger.dataset.piece));
      openPiece(piece);
    });

    worldHost.addEventListener("keydown", (event) => {
      const keys = {
        ArrowLeft: () => glide({ ...cam, x: cam.x, z: cam.z, yaw: cam.yaw - 18 }),
        ArrowRight: () => glide({ ...cam, x: cam.x, z: cam.z, yaw: cam.yaw + 18 }),
        ArrowUp: () => stepForward(-170),
        ArrowDown: () => stepForward(170),
        f: () => toggleFullscreen(),
        F: () => toggleFullscreen()
      };
      const run = keys[event.key];
      if (!run) return;
      event.preventDefault();
      run();
    });

    const fsBtn = document.querySelector('[data-room-cmd="fs"]');
    const fsHost = () => document.getElementById("app-main") || stage;
    const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;
    const syncFsLabel = () => {
      if (fsBtn) fsBtn.textContent = fsElement() ? "⤡ Thoát toàn màn hình" : "⛶ Toàn màn hình";
    };
    function toggleFullscreen() {
      if (fsElement()) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) Promise.resolve(exit.call(document)).catch(() => {});
        return;
      }
      const host = fsHost();
      const request = host.requestFullscreen || host.webkitRequestFullscreen;
      if (typeof request !== "function") {
        if (typeof showToast === "function") showToast("Trình duyệt không hỗ trợ chế độ toàn màn hình.", "error");
        return;
      }
      Promise.resolve(request.call(host)).catch(() => {
        if (typeof showToast === "function") showToast("Không vào được chế độ toàn màn hình.", "error");
      });
    }
    const onFsChange = () => {
      syncFsLabel();
      if (fsElement()) worldHost.focus({ preventScroll: true });
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    syncFsLabel();

    stage.parentElement.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-room-cmd]");
      if (btn) {
        const cmd = btn.dataset.roomCmd;
        if (cmd === "left") glide({ ...cam, yaw: cam.yaw - 30 });
        else if (cmd === "right") glide({ ...cam, yaw: cam.yaw + 30 });
        else if (cmd === "near") stepForward(-210);
        else if (cmd === "far") stepForward(210);
        else if (cmd === "back") { setFocus(-1); glide({ x: 0, z: ROOM.depth / 2 - 170, yaw: 0, pitch: 0 }); }
        else if (cmd === "next") walkTo((focus + 1) % pieces.length);
        else if (cmd === "prev") walkTo((focus - 1 + pieces.length) % pieces.length);
        else if (cmd === "fs") toggleFullscreen();
        return;
      }
      const thumb = event.target.closest("[data-goto]");
      if (thumb) walkTo(Number(thumb.dataset.goto));
    });

    if (typeof ResizeObserver === "function") {
      new ResizeObserver(() => { fitScale(); applyCam(); }).observe(worldHost);
    } else {
      window.addEventListener("resize", () => { fitScale(); applyCam(); });
    }

    fitScale();
    applyCam();
    setFocus(-1);
    const wanted = new URLSearchParams(location.search).get("piece");
    const spot = pieces.findIndex((p) => p.spotlight);
    const first = wanted != null ? Number(wanted) : (spot >= 0 ? spot : 0);
    if (Number.isInteger(first) && pieces[first]) walkTo(first);
  }

  /* ---------- Dạy vẽ tĩnh vật (Khách): bàn xoay khối dựng bằng CSS 3D ---------- */
  const SL_SHAPES = [
    { id: "cube", label: "Khối lập phương", kind: "box", w: 196, h: 196, d: 196 },
    { id: "box", label: "Khối hộp chữ nhật", kind: "box", w: 250, h: 148, d: 176 },
    { id: "cylinder", label: "Khối trụ", kind: "cylinder", r: 96, h: 212 },
    { id: "sphere", label: "Khối cầu", kind: "sphere", r: 102 }
  ];
  const SL_VIEWS = [
    { id: "front", label: "Chính diện", yaw: 0, pitch: 14 },
    { id: "left34", label: "3/4 trái", yaw: -34, pitch: 18 },
    { id: "right34", label: "3/4 phải", yaw: 34, pitch: 18 },
    { id: "high", label: "Trên cao", yaw: 26, pitch: 58 },
    { id: "eye", label: "Ngang tầm mắt", yaw: 18, pitch: 3 },
    { id: "back", label: "Mặt sau", yaw: 180, pitch: 16 }
  ];
  const SL_DIRS = ["trước", "trước phải", "phải", "sau phải", "sau", "sau trái", "trái", "trước trái"];
  const SL_WRAP = (deg) => ((deg % 360) + 360) % 360;
  const SL_CLAMP = (n, min, max) => Math.min(max, Math.max(min, n));
  const SL_DIR_NAME = (azDeg) => SL_DIRS[Math.round(SL_WRAP(azDeg) / 45) % 8];
  /* az 0° = đèn đặt phía trước người vẽ, tăng theo chiều kim đồng hồ khi nhìn từ trên xuống. */
  function slLight(azDeg, elDeg) {
    const az = (SL_WRAP(azDeg) * Math.PI) / 180;
    const el = (elDeg * Math.PI) / 180;
    return { x: Math.sin(az) * Math.cos(el), y: -Math.sin(el), z: Math.cos(az) * Math.cos(el) };
  }
  /* Trục tung dương của CSS hướng xuống dưới nên mặt nhận sáng là mặt ngược chiều vectơ đèn. */
  function slFaceColor(dot, ambient, gray) {
    const v = SL_CLAMP(0.13 + 0.87 * Math.pow(Math.max(0, dot), 0.72) + ambient, 0, 1);
    return `hsl(34 ${gray ? 4 : 31}% ${(10 + 74 * v).toFixed(1)}%)`;
  }
  function slParts(shape) {
    if (shape.kind === "box") {
      return [
        { n: [0, 0, 1], w: shape.w, h: shape.h, t: `translateZ(${shape.d / 2}px)`, a: 0.02 },
        { n: [0, 0, -1], w: shape.w, h: shape.h, t: `rotateY(180deg) translateZ(${shape.d / 2}px)`, a: 0 },
        { n: [1, 0, 0], w: shape.d, h: shape.h, t: `rotateY(90deg) translateZ(${shape.w / 2}px)`, a: 0.01 },
        { n: [-1, 0, 0], w: shape.d, h: shape.h, t: `rotateY(-90deg) translateZ(${shape.w / 2}px)`, a: 0.01 },
        { n: [0, -1, 0], w: shape.w, h: shape.d, t: `rotateX(90deg) translateZ(${shape.h / 2}px)`, a: 0.09 },
        { n: [0, 1, 0], w: shape.w, h: shape.d, t: `rotateX(-90deg) translateZ(${shape.h / 2}px)`, a: -0.04 }
      ];
    }
    if (shape.kind === "cylinder") {
      const sides = 18;
      const sideW = 2 * shape.r * Math.tan(Math.PI / sides) + 2;
      const walls = Array.from({ length: sides }, (_, i) => {
        const deg = (360 / sides) * i;
        const rad = (deg * Math.PI) / 180;
        return { n: [Math.sin(rad), 0, Math.cos(rad)], w: sideW, h: shape.h, t: `rotateY(${deg}deg) translateZ(${shape.r}px)`, a: 0.02 };
      });
      return walls.concat([
        { n: [0, -1, 0], w: shape.r * 2, h: shape.r * 2, t: `rotateX(90deg) translateZ(${shape.h / 2}px)`, a: 0.1, round: true },
        { n: [0, 1, 0], w: shape.r * 2, h: shape.r * 2, t: `rotateX(-90deg) translateZ(${shape.h / 2}px)`, a: -0.05, round: true }
      ]);
    }
    return [];
  }

  function stillLife() {
    const stage = get("sl-stage");
    const scene = get("sl-scene");
    const object = get("sl-object");
    if (!stage || !scene || !object) return;
    const shadow = get("sl-shadow");
    const readout = get("sl-readout");
    const shapeHost = get("sl-shapes");
    const viewHost = get("sl-views");
    const inputs = {
      yaw: get("sl-yaw"), pitch: get("sl-pitch"), zoom: get("sl-zoom"), az: get("sl-light-az"), el: get("sl-light-el")
    };
    const toggles = { shadow: true, gray: false, wire: true };
    let shape = SL_SHAPES[0];

    shapeHost.innerHTML = SL_SHAPES.map((s) => `<button type="button" class="sl-pill" data-shape="${s.id}">${escapeHtml(s.label)}</button>`).join("");
    viewHost.innerHTML = SL_VIEWS.map((v) => `<button type="button" class="sl-pill" data-view="${v.id}">${escapeHtml(v.label)}</button>`).join("");

    const sizeOf = (s) => (s.kind === "sphere" || s.kind === "cylinder"
      ? { ow: s.r * 2, oh: s.kind === "sphere" ? s.r * 2 : s.h, reach: s.r }
      : { ow: Math.max(s.w, s.d), oh: s.h, reach: Math.max(s.w, s.d) / 2 });

    function build() {
      const { ow, oh, reach } = sizeOf(shape);
      object.style.setProperty("--ow", `${ow}px`);
      object.style.setProperty("--oh", `${oh}px`);
      scene.style.setProperty("--floor-y", `${Math.round(oh / 2)}px`);
      const side = Math.round(reach * 2.15);
      shadow.style.width = `${side}px`;
      shadow.style.height = `${side}px`;
      shadow.style.margin = `${-side / 2}px 0 0 ${-side / 2}px`;
      if (shape.kind === "sphere") {
        object.innerHTML = '<span class="sl-sphere" data-face="sphere"></span><span class="sl-marker"></span>';
        return;
      }
      object.innerHTML = slParts(shape).map((p, i) => `<span class="${p.round ? "sl-cap" : "sl-face"}" data-face="${i}" style="left:50%;top:50%;width:${p.w}px;height:${p.h}px;margin:${-p.h / 2}px 0 0 ${-p.w / 2}px;transform:${p.t}"></span>`).join("");
    }

    function paint() {
      const yaw = Number(inputs.yaw.value);
      const pitch = Number(inputs.pitch.value);
      const zoom = Number(inputs.zoom.value) / 100;
      const az = Number(inputs.az.value);
      const elevation = Number(inputs.el.value);
      const L = slLight(az, elevation);
      const rad = (yaw * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const parts = slParts(shape);
      const preset = SL_VIEWS.find((v) => v.yaw === yaw && v.pitch === pitch);

      scene.style.setProperty("--cam-x", `${-pitch}deg`);
      scene.style.setProperty("--zoom", zoom.toFixed(3));
      object.style.setProperty("--yaw", `${yaw}deg`);
      scene.classList.toggle("no-shadow", !toggles.shadow);
      object.classList.toggle("no-wire", !toggles.wire);

      object.querySelectorAll("[data-face]").forEach((node) => {
        if (node.dataset.face === "sphere") {
          /* Cầu xoay tại chỗ không đổi hình dáng, chỉ đổi vị trí vùng sáng — đúng với khối cầu thật. */
          const hx = 50 + 30 * L.x;
          const hy = 50 + 30 * L.y;
          const sat = toggles.gray ? 4 : 34;
          node.style.background = `radial-gradient(circle at ${hx.toFixed(1)}% ${hy.toFixed(1)}%, hsl(36 ${sat + 6}% 92%) 0%, hsl(34 ${sat}% 71%) 28%, hsl(32 ${sat}% 47%) 56%, hsl(30 ${sat}% 26%) 80%, hsl(28 ${sat}% 15%) 100%)`
            + `, radial-gradient(circle at ${(100 - hx).toFixed(1)}% ${(100 - hy).toFixed(1)}%, rgba(255, 238, 206, .26), rgba(255, 238, 206, 0) 46%)`;
          return;
        }
        const part = parts[Number(node.dataset.face)];
        if (!part) return;
        const nx = cos * part.n[0] + sin * part.n[2];
        const nz = -sin * part.n[0] + cos * part.n[2];
        node.style.background = slFaceColor(nx * L.x + part.n[1] * L.y + nz * L.z, part.a, toggles.gray);
      });

      const marker = object.querySelector(".sl-marker");
      if (marker) {
        marker.style.transform = `translateZ(${shape.r}px)`;
        marker.style.opacity = cos > 0.08 ? "1" : "0";
      }

      const { reach } = sizeOf(shape);
      const horiz = Math.hypot(L.x, L.z) || 1e-6;
      const flatten = 1 - elevation / 90;
      scene.style.setProperty("--sh-rot", `${(Math.atan2(-L.z / horiz, -L.x / horiz) * 180 / Math.PI).toFixed(1)}deg`);
      scene.style.setProperty("--sh-dist", `${Math.round(reach * (0.22 + 0.8 * flatten))}px`);
      scene.style.setProperty("--sh-len", (0.9 + 1.8 * flatten).toFixed(2));
      scene.style.setProperty("--sh-wet", (0.46 + 0.42 * (elevation / 90)).toFixed(2));

      Object.keys(inputs).forEach((key) => {
        const out = get(`sl-${key === "az" || key === "el" ? `light-${key}` : key}-val`);
        if (out) out.textContent = key === "zoom" ? `${Math.round(zoom * 100)}%` : `${inputs[key].value}°`;
      });
      viewHost.querySelectorAll("[data-view]").forEach((btn) => btn.classList.toggle("is-active", Boolean(preset) && preset.id === btn.dataset.view));
      shapeHost.querySelectorAll("[data-shape]").forEach((btn) => btn.classList.toggle("is-active", btn.dataset.shape === shape.id));
      if (readout) {
        readout.textContent = `${shape.label} · ${preset ? preset.label : "góc tự do"} · quay ${Math.round(yaw)}°, `
          + `cao độ ${Math.round(pitch)}°, ${(zoom * 100).toFixed(0)}% · đèn hướng ${SL_DIR_NAME(az)} (${Math.round(az)}°), `
          + `cao ${Math.round(elevation)}° · bóng đổ về ${SL_DIR_NAME(az + 180)}`;
      }
    }

    Object.values(inputs).forEach((input) => input.addEventListener("input", paint));
    shapeHost.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-shape]");
      if (!btn) return;
      shape = SL_SHAPES.find((s) => s.id === btn.dataset.shape) || shape;
      build();
      paint();
    });
    viewHost.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-view]");
      if (!btn) return;
      const preset = SL_VIEWS.find((v) => v.id === btn.dataset.view);
      if (!preset) return;
      inputs.yaw.value = preset.yaw;
      inputs.pitch.value = preset.pitch;
      paint();
    });

    document.querySelectorAll(".sl-tool-row [data-sl-cmd]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cmd = btn.dataset.slCmd;
        if (cmd === "turn-l" || cmd === "turn-r") {
          inputs.yaw.value = SL_CLAMP(Number(inputs.yaw.value) + (cmd === "turn-l" ? -15 : 15), -180, 180);
        } else if (cmd === "reset") {
          Object.entries({ yaw: 34, pitch: 18, zoom: 100, az: 315, el: 42 }).forEach(([key, value]) => { inputs[key].value = value; });
          Object.keys(toggles).forEach((key) => { toggles[key] = key === "shadow" || key === "wire"; });
          document.querySelectorAll(".sl-tool-row [data-sl-cmd='shadow'], .sl-tool-row [data-sl-cmd='gray'], .sl-tool-row [data-sl-cmd='wire']")
            .forEach((node) => node.setAttribute("aria-pressed", String(toggles[node.dataset.slCmd])));
        } else {
          toggles[cmd] = !toggles[cmd];
          btn.setAttribute("aria-pressed", String(toggles[cmd]));
        }
        paint();
      });
    });

    let drag = null;
    stage.setAttribute("tabindex", "0");
    stage.setAttribute("role", "application");
    stage.setAttribute("aria-label", "Bàn xoay khối 3D. Kéo chuột để xoay, cuộn chuột để phóng to, phím mũi tên để chỉnh góc nhìn.");
    stage.addEventListener("pointerdown", (event) => {
      drag = { x: event.clientX, y: event.clientY, yaw: Number(inputs.yaw.value), pitch: Number(inputs.pitch.value) };
      stage.classList.add("is-grabbing");
      stage.setPointerCapture(event.pointerId);
    });
    stage.addEventListener("pointermove", (event) => {
      if (!drag) return;
      inputs.yaw.value = SL_CLAMP(drag.yaw + (event.clientX - drag.x) * 0.45, -180, 180);
      inputs.pitch.value = SL_CLAMP(drag.pitch - (event.clientY - drag.y) * 0.3, 2, 80);
      paint();
    });
    const endDrag = () => { drag = null; stage.classList.remove("is-grabbing"); };
    stage.addEventListener("pointerup", endDrag);
    stage.addEventListener("pointercancel", endDrag);
    stage.addEventListener("lostpointercapture", endDrag);
    stage.addEventListener("wheel", (event) => {
      event.preventDefault();
      inputs.zoom.value = SL_CLAMP(Number(inputs.zoom.value) + (event.deltaY > 0 ? -7 : 7), 65, 165);
      paint();
    }, { passive: false });
    stage.addEventListener("keydown", (event) => {
      const turn = { ArrowLeft: -12, ArrowRight: 12 }[event.key];
      const lift = { ArrowUp: 6, ArrowDown: -6 }[event.key];
      if (turn == null && lift == null) return;
      event.preventDefault();
      if (turn != null) inputs.yaw.value = SL_CLAMP(Number(inputs.yaw.value) + turn, -180, 180);
      if (lift != null) inputs.pitch.value = SL_CLAMP(Number(inputs.pitch.value) + lift, 2, 80);
      paint();
    });

    build();
    paint();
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
  const pages = {
    "visitor-art-overview": overview,
    "visitor-gallery-preview": gallery,
    "visitor-gallery-3d": gallery3d,
    "visitor-still-life": stillLife,
    "visitor-art-feedback": guestbook
  };
  pages[document.body.dataset.page]?.();
})();
