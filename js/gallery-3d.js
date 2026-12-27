/* ============================================================
   ArtCanvas — js/gallery-3d.js
   Phòng triển lãm 3D góc nhìn thứ nhất (Three.js r147 WebGL)
   - Hành lang lối vào + 4 ngọn đuốc lập lòe + Cánh cửa vòm mở đôi
     tràn ánh sáng vàng ấm & bước chân góc nhìn thứ nhất đi vào phòng
   - Sảnh triển lãm rộng 24m x 22m x 5.4m với 2 chế độ ánh sáng:
     1) Triển lãm Đương đại (tường tối, đèn rọi ray trần, sàn phản chiếu)
     2) Bảo tàng Mỹ thuật (tường sáng ngà, trần giật cấp, sàn gỗ bóng)
   - Nạp tác phẩm học sinh tiêu biểu từ db.json + Kiệt tác danh họa VN & Thế giới
   - Di chuyển WASD / mũi tên / kéo chuột / FPS Pointer Lock / bấm sàn đi tới
   - Bấm vào tranh hiện khung ngắm cận cảnh toàn màn hình có Zoom & Pan
   ============================================================ */

"use strict";

(function () {
  var EYE_Y = 1.68;
  var HALL = { w: 24, d: 22, h: 5.4 };
  var DOOR_Z = 11.12;
  var DOOR_HALF_W = 1.72;
  var DOOR_H = 3.62;

  /* 16 vị trí treo tranh tiêu chuẩn trên 4 bức tường rộng */
  var SLOTS = [
    // Tường trung tâm (North, z = -11, nhìn về +z) — 4 bức chủ đạo
    { wall: "back",  label: "Tường Trung tâm",  x: -7.6, z: -10.94, rotY: 0,           nx: 0,  nz: 1  },
    { wall: "back",  label: "Tường Trung tâm",  x: -2.55, z: -10.94, rotY: 0,          nx: 0,  nz: 1  },
    { wall: "back",  label: "Tường Trung tâm",  x:  2.55, z: -10.94, rotY: 0,          nx: 0,  nz: 1  },
    { wall: "back",  label: "Tường Trung tâm",  x:  7.6, z: -10.94, rotY: 0,           nx: 0,  nz: 1  },
    // Tường trái (West, x = -12, nhìn về +x) — 4 bức (chia 2 khoang bởi vách kính)
    { wall: "left",  label: "Tường Tây · Khoang sau",   x: -11.94, z: -7.4, rotY: Math.PI / 2,  nx: 1,  nz: 0  },
    { wall: "left",  label: "Tường Tây · Khoang sau",   x: -11.94, z: -3.0, rotY: Math.PI / 2,  nx: 1,  nz: 0  },
    { wall: "left",  label: "Tường Tây · Khoang trước", x: -11.94, z:  3.7, rotY: Math.PI / 2,  nx: 1,  nz: 0  },
    { wall: "left",  label: "Tường Tây · Khoang trước", x: -11.94, z:  7.8, rotY: Math.PI / 2,  nx: 1,  nz: 0  },
    // Tường phải (East, x = +12, nhìn về -x) — 4 bức
    { wall: "right", label: "Tường Đông · Khoang sau",   x: 11.94, z: -7.4, rotY: -Math.PI / 2, nx: -1, nz: 0  },
    { wall: "right", label: "Tường Đông · Khoang sau",   x: 11.94, z: -3.0, rotY: -Math.PI / 2, nx: -1, nz: 0  },
    { wall: "right", label: "Tường Đông · Khoang trước", x: 11.94, z:  3.7, rotY: -Math.PI / 2, nx: -1, nz: 0  },
    { wall: "right", label: "Tường Đông · Khoang trước", x: 11.94, z:  7.8, rotY: -Math.PI / 2, nx: -1, nz: 0  },
    // Tường lối vào hai bên cửa vòm (South, z = +11, nhìn về -z) — 4 bức
    { wall: "south", label: "Tường Sảnh vào",   x: -8.6, z: 10.94, rotY: Math.PI,      nx: 0,  nz: -1 },
    { wall: "south", label: "Tường Sảnh vào",   x: -4.6, z: 10.94, rotY: Math.PI,      nx: 0,  nz: -1 },
    { wall: "south", label: "Tường Sảnh vào",   x:  4.6, z: 10.94, rotY: Math.PI,      nx: 0,  nz: -1 },
    { wall: "south", label: "Tường Sảnh vào",   x:  8.6, z: 10.94, rotY: Math.PI,      nx: 0,  nz: -1 }
  ];

  /* Chướng ngại vật trong phòng để trượt va chạm mượt */
  var OBSTACLES = [
    { minX: -1.75, maxX: 1.75, minZ: 1.05, maxZ: 2.55 },   // Ghế gỗ ngắm tranh giữa phòng
    { minX:  5.25, maxX: 7.15, minZ: -3.15, maxZ: -1.25 }, // Bệ tượng điêu khắc đương đại
    { minX: -3.35, maxX: -2.25, minZ: 7.75, maxZ: 8.85 }   // Bục giới thiệu triển lãm
  ];

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sameId(a, b) {
    return a != null && b != null && String(a) === String(b);
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutQuart(t) {
    return 1 - Math.pow(1 - t, 4);
  }

  /* ---------- Âm thanh mở cửa nhẹ (Web Audio, tự bỏ qua nếu tắt) ---------- */
  function playDoorEntranceChime() {
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      var ctx = new AudioCtx();
      var master = ctx.createGain();
      master.gain.setValueAtTime(0.001, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 0.35);
      master.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + 3.2);
      master.connect(ctx.destination);

      // Tiếng cánh cửa gỗ nặng chuyển động trầm ấm
      var rumble = ctx.createOscillator();
      var rumbleFilter = ctx.createBiquadFilter();
      var rumbleGain = ctx.createGain();
      rumble.type = "sawtooth";
      rumble.frequency.setValueAtTime(62, ctx.currentTime);
      rumble.frequency.exponentialRampToValueAtTime(42, ctx.currentTime + 1.25);
      rumbleFilter.type = "lowpass";
      rumbleFilter.frequency.setValueAtTime(170, ctx.currentTime);
      rumbleGain.gain.setValueAtTime(0.001, ctx.currentTime);
      rumbleGain.gain.linearRampToValueAtTime(0.32, ctx.currentTime + 0.18);
      rumbleGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.3);
      rumble.connect(rumbleFilter);
      rumbleFilter.connect(rumbleGain);
      rumbleGain.connect(master);
      rumble.start();
      rumble.stop(ctx.currentTime + 1.35);

      // Hợp âm ánh sáng chào đón ấm áp khi cửa mở rộng
      [293.66, 369.99, 440.0, 587.33].forEach(function (freq, idx) {
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        var start = ctx.currentTime + 0.42 + idx * 0.12;
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.18, start + 0.45);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 2.6);
        osc.connect(g);
        g.connect(master);
        osc.start(start);
        osc.stop(start + 2.7);
      });

      window.setTimeout(function () {
        try { ctx.close(); } catch (_) {}
      }, 3600);
    } catch (_) {}
  }

  /* ---------- Nạp danh sách tác phẩm (db.json + Danh họa VN & Thế giới) ---------- */
  function safeArtSrc(item) {
    var src = item && (item.canvasData || item.thumbnail) || "";
    if (/^(data:image\/(png|jpeg|webp);base64,|assets\/)/i.test(src)) return src;
    return "";
  }

  async function loadGalleryCollection() {
    var studentWorks = [];
    if (typeof apiGet === "function") {
      try {
        var rawArtworks = await apiGet("artworks", { isFeatured: true });
        var featured = (rawArtworks || []).filter(function (a) {
          return a.isFeatured === true && ["submitted", "graded", "revised"].indexOf(a.status) !== -1;
        });
        var extra = await Promise.all([
          apiGet("users").catch(function () { return []; }),
          apiGet("assignments").catch(function () { return []; }),
          apiGet("genres").catch(function () { return []; }),
          apiGet("colorPalettes").catch(function () { return []; }),
          apiGet("reviews").catch(function () { return []; })
        ]);
        var users = extra[0] || [];
        var assignments = extra[1] || [];
        var genres = extra[2] || [];
        var palettes = extra[3] || [];
        var reviews = extra[4] || [];

        featured.sort(function (a, b) {
          var oa = a.exhibit && Number.isFinite(Number(a.exhibit.order)) ? Number(a.exhibit.order) : 999;
          var ob = b.exhibit && Number.isFinite(Number(b.exhibit.order)) ? Number(b.exhibit.order) : 999;
          if (oa !== ob) return oa - ob;
          return Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0);
        });

        studentWorks = featured.map(function (item) {
          var student = users.find(function (u) { return sameId(u.id, item.studentId); });
          var assignment = assignments.find(function (a) { return sameId(a.id, item.assignmentId); });
          var genre = genres.find(function (g) { return assignment && sameId(g.id, assignment.genreId); });
          var palette = palettes.find(function (p) { return sameId(p.id, item.paletteId); });
          var artReviews = reviews.filter(function (r) {
            return sameId(r.artworkId, item.id) && r.status !== "archived" && r.status !== "disabled";
          });
          var review = artReviews[artReviews.length - 1] || null;
          var teacher = review ? users.find(function (u) { return sameId(u.id, review.teacherId); }) : null;
          var ex = item.exhibit || {};
          var imgSrc = safeArtSrc(item);
          if (!imgSrc) {
            imgSrc = (item.id == 3 || String(item.tieuDe || "").toLowerCase().indexOf("súng") !== -1)
              ? "assets/visitor/pond.png"
              : "assets/visitor/ceramic.png";
          }
          return {
            kind: "student",
            id: "art-" + item.id,
            title: item.tieuDe || "Tác phẩm học sinh",
            artist: (student && student.hoTen) || "Học sinh ArtCanvas",
            subtitle: (genre ? genre.ten : "Tác phẩm tiêu biểu") + (assignment ? " · " + assignment.tieuDe : ""),
            kicker: "TÁC PHẨM HỌC SINH TIÊU BIỂU",
            src: imgSrc,
            wallPref: ex.wall || "",
            spotlight: ex.spotlight === true,
            note: ex.note || "",
            score: item.diem != null ? item.diem : (review && review.diemTong != null ? review.diemTong : null),
            review: review,
            teacherName: teacher ? teacher.hoTen : "Giáo viên ArtCanvas",
            palette: palette
          };
        });
      } catch (_) {
        studentWorks = [];
      }
    }

    var masters = [];
    if (window.ArtThemes && Array.isArray(window.ArtThemes.CATALOG)) {
      masters = window.ArtThemes.CATALOG
        .filter(function (t) { return t.id !== "atelier-classic"; })
        .map(function (t) {
          return {
            kind: "master",
            id: "master-" + t.id,
            themeId: t.id,
            title: t.title,
            artist: t.artist + " (" + t.year + ")",
            subtitle: t.movement + " · " + (t.originLabel || ""),
            kicker: t.origin === "vn" ? "KIỆT TÁC MỸ THUẬT VIỆT NAM" : "KIỆT TÁC DANH HỌA THẾ GIỚI",
            src: t.image,
            wallPref: "",
            spotlight: t.id === "van-gogh-starry-night" || t.id === "vn-to-ngoc-van-hoa-hue",
            note: t.mood || "",
            studyNote: t.studyNote || "",
            compositionNote: t.compositionNote || "",
            paletteNote: t.paletteNote || "",
            colors: Array.isArray(t.colors) ? t.colors : [],
            shortLabel: t.shortLabel
          };
        });
    }

    // Phân bổ tối đa 16 tác phẩm vào 16 khung vị trí (ưu tiên wallPref giáo viên đã chọn)
    var assigned = new Array(SLOTS.length).fill(null);

    function placePiece(piece) {
      if (piece.wallPref) {
        for (var i = 0; i < SLOTS.length; i += 1) {
          if (!assigned[i] && SLOTS[i].wall === piece.wallPref) {
            assigned[i] = piece;
            return true;
          }
        }
      }
      for (var j = 0; j < SLOTS.length; j += 1) {
        if (!assigned[j]) {
          assigned[j] = piece;
          return true;
        }
      }
      return false;
    }

    // Đặt tranh học sinh có wallPref trước, sau đó tranh học sinh khác, sau đó kiệt tác
    studentWorks.filter(function (p) { return Boolean(p.wallPref); }).forEach(placePiece);
    studentWorks.filter(function (p) { return !p.wallPref; }).forEach(placePiece);
    masters.forEach(placePiece);

    var result = [];
    for (var s = 0; s < SLOTS.length; s += 1) {
      if (assigned[s]) {
        result.push({ slot: SLOTS[s], slotIndex: s, piece: assigned[s] });
      }
    }
    return result;
  }

  /* ---------- Bộ sinh vật liệu thủ tục (Procedural Textures) ---------- */
  function makeCanvasTex(w, h, drawFn, repeatX, repeatY, isSRGB) {
    var canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d");
    drawFn(ctx, w, h);
    var tex = new THREE.CanvasTexture(canvas);
    if (repeatX || repeatY) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX || 1, repeatY || 1);
    }
    if (isSRGB !== false) {
      tex.encoding = THREE.sRGBEncoding;
    }
    tex.needsUpdate = true;
    return tex;
  }

  function makeConcreteFloorTexture(isBright) {
    return makeCanvasTex(512, 512, function (ctx, w, h) {
      if (isBright) {
        // Sàn gỗ bảo tàng nâu ấm đánh bóng (theo Ảnh mẫu 1)
        ctx.fillStyle = "#5c4330";
        ctx.fillRect(0, 0, w, h);
        var plankH = 64;
        for (var y = 0; y < h; y += plankH) {
          var rowTone = ((y / plankH) % 2 === 0) ? 1 : -1;
          for (var x = 0; x < w; x += 256) {
            var offset = ((y / plankH) % 2) * 128;
            var px = (x + offset) % w;
            var shade = 82 + Math.floor(Math.sin((x + y) * 0.05) * 10) + rowTone * 4;
            ctx.fillStyle = "rgb(" + (shade + 14) + "," + (shade - 10) + "," + (shade - 26) + ")";
            ctx.fillRect(px, y, 255, plankH - 1);
            // Vân gỗ mịn
            ctx.strokeStyle = "rgba(38, 22, 12, 0.16)";
            ctx.lineWidth = 1;
            for (var g = 0; g < 6; g += 1) {
              ctx.beginPath();
              ctx.moveTo(px, y + 6 + g * 10);
              ctx.bezierCurveTo(px + 80, y + 4 + g * 10, px + 170, y + 9 + g * 10, px + 255, y + 6 + g * 10);
              ctx.stroke();
            }
          }
          ctx.fillStyle = "rgba(24, 14, 8, 0.35)";
          ctx.fillRect(0, y, w, 1.5);
        }
      } else {
        // Sàn bê tông mài kiến trúc bóng ấm (theo Ảnh mẫu 2 & 3)
        ctx.fillStyle = "#3a3530";
        ctx.fillRect(0, 0, w, h);
        for (var i = 0; i < 180; i += 1) {
          var rx = Math.random() * w;
          var ry = Math.random() * h;
          var rr = 28 + Math.random() * 88;
          var grad = ctx.createRadialGradient(rx, ry, 2, rx, ry, rr);
          var bright = Math.random() > 0.5;
          grad.addColorStop(0, bright ? "rgba(138, 126, 112, 0.08)" : "rgba(22, 19, 17, 0.09)");
          grad.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = grad;
          ctx.fillRect(rx - rr, ry - rr, rr * 2, rr * 2);
        }
        // Khe giãn nở tinh tế của sàn triển lãm
        ctx.strokeStyle = "rgba(18, 16, 14, 0.32)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(0, 0, w, h);
        ctx.beginPath();
        ctx.moveTo(w / 2, 0);
        ctx.lineTo(w / 2, h);
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();
      }
    }, 6, 6, true);
  }

  function makeWallTexture(isBright) {
    return makeCanvasTex(512, 512, function (ctx, w, h) {
      var grad = ctx.createLinearGradient(0, 0, 0, h);
      if (isBright) {
        grad.addColorStop(0, "#f5f1e8");
        grad.addColorStop(0.12, "#ece6da");
        grad.addColorStop(0.88, "#e6dfd1");
        grad.addColorStop(1, "#d5cbb9");
      } else {
        // Tường triển lãm đương đại (trên có hắt sáng khe trần cove LED như Ảnh 3!)
        grad.addColorStop(0, "#5e564e");
        grad.addColorStop(0.07, "#3a3531");
        grad.addColorStop(0.24, "#292624");
        grad.addColorStop(0.88, "#232120");
        grad.addColorStop(1, "#181716");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Hạt vữa sơn mờ tinh tế
      for (var i = 0; i < 1600; i += 1) {
        var nx = Math.random() * w;
        var ny = Math.random() * h;
        ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.018)" : "rgba(0,0,0,0.024)";
        ctx.fillRect(nx, ny, 2, 2);
      }
    }, 1, 1, true);
  }

  function makeCorridorBrickTexture() {
    return makeCanvasTex(512, 512, function (ctx, w, h) {
      ctx.fillStyle = "#1d1210";
      ctx.fillRect(0, 0, w, h);
      var bh = 32;
      var bw = 64;
      for (var r = 0; r < h / bh; r += 1) {
        var offset = (r % 2) * (bw / 2);
        for (var c = -1; c <= w / bw; c += 1) {
          var x = c * bw + offset;
          var y = r * bh;
          var red = 78 + Math.floor(Math.random() * 28);
          var grn = 32 + Math.floor(Math.random() * 14);
          var blu = 26 + Math.floor(Math.random() * 12);
          ctx.fillStyle = "rgb(" + red + "," + grn + "," + blu + ")";
          ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
          ctx.fillStyle = "rgba(0,0,0,0.22)";
          ctx.fillRect(x + 2, y + bh - 6, bw - 4, 4);
        }
      }
    }, 3, 2, true);
  }

  function makeDoorLeafTexture(isRight) {
    return makeCanvasTex(512, 1024, function (ctx, w, h) {
      // Cánh cửa gỗ sồi cổ kính với bản lề sắt rèn uốn lượn (gợi cảm hứng video mở cửa!)
      var g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, "#3b2617");
      g.addColorStop(0.5, "#4c321e");
      g.addColorStop(1, "#332013");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Các tấm ván gỗ dọc
      for (var x = 0; x < w; x += 64) {
        ctx.fillStyle = "rgba(22, 12, 6, 0.45)";
        ctx.fillRect(x, 0, 3, h);
        ctx.fillStyle = "rgba(110, 74, 42, 0.14)";
        ctx.fillRect(x + 3, 0, 2, h);
      }

      // Khung viền đố gỗ dày
      ctx.strokeStyle = "#26170d";
      ctx.lineWidth = 28;
      ctx.strokeRect(14, 14, w - 28, h - 28);

      // Ô pano chìm cổ điển
      ctx.strokeStyle = "rgba(218, 178, 108, 0.24)";
      ctx.lineWidth = 4;
      ctx.strokeRect(56, 70, w - 112, 360);
      ctx.strokeRect(56, 490, w - 112, 430);

      // 3 thanh bản lề sắt rèn hoa văn uốn đầu
      var hingeYs = [220, 520, 820];
      hingeYs.forEach(function (hy) {
        ctx.save();
        if (isRight) {
          ctx.translate(w, 0);
          ctx.scale(-1, 1);
        }
        ctx.fillStyle = "#19181a";
        ctx.fillRect(10, hy - 14, w * 0.62, 28);
        ctx.strokeStyle = "#5a5248";
        ctx.lineWidth = 3;
        ctx.strokeRect(10, hy - 14, w * 0.62, 28);
        // Đầu cuộn sắt uốn cổ điển
        ctx.strokeStyle = "#201e20";
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(w * 0.64, hy - 18, 16, Math.PI * 0.4, Math.PI * 1.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w * 0.64, hy + 18, 16, -Math.PI * 0.4, -Math.PI * 1.85, true);
        ctx.stroke();
        // Đinh tán đồng
        ctx.fillStyle = "#c99b4a";
        [56, 130, 210, 285].forEach(function (rx) {
          ctx.beginPath();
          ctx.arc(rx, hy, 5.5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      });

      // Tay nắm vòng đồng cổ ở mép giữa cánh cửa
      var handleX = isRight ? 74 : w - 74;
      var handleY = 560;
      ctx.fillStyle = "#a8792c";
      ctx.beginPath();
      ctx.arc(handleX, handleY - 26, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#e6bc66";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(handleX, handleY + 14, 34, 0, Math.PI * 2);
      ctx.stroke();
    }, 1, 1, true);
  }

  function makeSpotlightWashTexture() {
    return makeCanvasTex(512, 512, function (ctx, w, h) {
      // Quầng đèn rọi elip đổ chéo từ trên xuống khung tranh (đúng ánh sáng Ảnh 2 & 3!)
      var g = ctx.createRadialGradient(w * 0.5, h * 0.28, 16, w * 0.5, h * 0.46, w * 0.5);
      g.addColorStop(0, "rgba(255, 241, 208, 0.68)");
      g.addColorStop(0.28, "rgba(255, 229, 178, 0.36)");
      g.addColorStop(0.62, "rgba(255, 214, 152, 0.11)");
      g.addColorStop(1, "rgba(255, 210, 145, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1, true);
  }

  function makeFloorPoolTexture() {
    return makeCanvasTex(256, 256, function (ctx, w, h) {
      var g = ctx.createRadialGradient(w * 0.5, h * 0.5, 6, w * 0.5, h * 0.5, w * 0.5);
      g.addColorStop(0, "rgba(255, 232, 186, 0.32)");
      g.addColorStop(0.45, "rgba(255, 215, 156, 0.13)");
      g.addColorStop(1, "rgba(255, 205, 140, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1, true);
  }

  function makeDropShadowTexture() {
    return makeCanvasTex(256, 256, function (ctx, w, h) {
      var g = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.22, w * 0.5, h * 0.5, w * 0.5);
      g.addColorStop(0, "rgba(0, 0, 0, 0.62)");
      g.addColorStop(0.7, "rgba(0, 0, 0, 0.25)");
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1, true);
  }

  function makeLightConeTexture() {
    return makeCanvasTex(128, 256, function (ctx, w, h) {
      var g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "rgba(255, 244, 214, 0.92)");
      g.addColorStop(0.28, "rgba(255, 234, 188, 0.42)");
      g.addColorStop(0.72, "rgba(255, 224, 168, 0.10)");
      g.addColorStop(1, "rgba(255, 218, 155, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1, true);
  }

  function makeGodRayTexture() {
    return makeCanvasTex(256, 512, function (ctx, w, h) {
      var g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "rgba(255, 248, 224, 0.92)");
      g.addColorStop(0.35, "rgba(255, 225, 162, 0.45)");
      g.addColorStop(1, "rgba(255, 204, 118, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      var edge = ctx.createLinearGradient(0, 0, w, 0);
      edge.addColorStop(0, "rgba(0,0,0,1)");
      edge.addColorStop(0.18, "rgba(0,0,0,0)");
      edge.addColorStop(0.82, "rgba(0,0,0,0)");
      edge.addColorStop(1, "rgba(0,0,0,1)");
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1, true);
  }

  function makeTorchFlameTexture() {
    return makeCanvasTex(128, 128, function (ctx, w, h) {
      var g = ctx.createRadialGradient(w * 0.5, h * 0.62, 4, w * 0.5, h * 0.52, w * 0.48);
      g.addColorStop(0, "rgba(255, 255, 225, 1)");
      g.addColorStop(0.28, "rgba(255, 198, 72, 0.92)");
      g.addColorStop(0.62, "rgba(240, 96, 22, 0.45)");
      g.addColorStop(1, "rgba(220, 40, 0, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1, true);
  }

  function makePlaqueTexture(title, artist) {
    return makeCanvasTex(512, 192, function (ctx, w, h) {
      ctx.fillStyle = "#f4efe4";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#b89656";
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = "#181a22";
      ctx.font = '700 30px Georgia, serif';
      var t = String(title || "");
      if (t.length > 26) t = t.slice(0, 25) + "…";
      ctx.fillText(t, 28, 82);
      ctx.fillStyle = "#5b564e";
      ctx.font = '500 22px "Inter", Arial, sans-serif';
      var a = String(artist || "");
      if (a.length > 34) a = a.slice(0, 33) + "…";
      ctx.fillText(a, 28, 134);
    }, 1, 1, true);
  }

  function makeLecternTexture() {
    return makeCanvasTex(512, 256, function (ctx, w, h) {
      ctx.fillStyle = "#1b1a1c";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#d8ad56";
      ctx.lineWidth = 5;
      ctx.strokeRect(12, 12, w - 24, h - 24);
      ctx.fillStyle = "#f2c14e";
      ctx.font = '700 18px "Inter", Arial, sans-serif';
      ctx.fillText("ARTCANVAS · GRAND EXHIBITION", 34, 62);
      ctx.fillStyle = "#fffaf0";
      ctx.font = '700 34px Georgia, serif';
      ctx.fillText("Không gian Mỹ thuật 3D", 34, 118);
      ctx.fillStyle = "rgba(246,241,230,0.82)";
      ctx.font = '400 20px "Inter", Arial, sans-serif';
      ctx.fillText("Chạm vào từng bức tranh để ngắm cận cảnh", 34, 168);
      ctx.fillText("và đọc nhận xét phân tích hội họa.", 34, 200);
    }, 1, 1, true);
  }

  /* ---------- Dựng thế giới 3D & Vòng lặp tương tác ---------- */
  async function bootGallery3D() {
    var host = document.getElementById("g3d-canvas-host");
    var fallbackEl = document.getElementById("g3d-fallback");
    if (!host || typeof THREE === "undefined") {
      if (fallbackEl) fallbackEl.hidden = false;
      return;
    }

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch (e) {
      if (fallbackEl) fallbackEl.hidden = false;
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    host.appendChild(renderer.domElement);

    var maxAniso = renderer.capabilities && renderer.capabilities.getMaxAnisotropy
      ? Math.min(8, renderer.capabilities.getMaxAnisotropy())
      : 4;

    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0b0e);
    scene.fog = new THREE.FogExp2(0x101014, 0.017);

    var camera = new THREE.PerspectiveCamera(
      62,
      (host.clientWidth || window.innerWidth) / Math.max(1, host.clientHeight || window.innerHeight),
      0.08,
      70
    );
    camera.rotation.order = "YXZ";

    // Nạp dữ liệu tranh trước khi dựng khung
    var exhibition = await loadGalleryCollection();

    /* ---- Ánh sáng tổng thể (tự chuyển đổi giữa Đương đại Tối & Bảo tàng Sáng) ---- */
    var hemiLight = new THREE.HemisphereLight(0xfff1dc, 0x26211c, 0.65);
    scene.add(hemiLight);

    var hallFillLight = new THREE.DirectionalLight(0xffe9c8, 0.52);
    hallFillLight.position.set(2, 10, 4);
    scene.add(hallFillLight);

    var centerGlow = new THREE.PointLight(0xffe0b2, 1.35, 22, 1.4);
    centerGlow.position.set(0, 4.7, -2);
    scene.add(centerGlow);

    var backWallAccent = new THREE.PointLight(0xffdfb0, 1.25, 18, 1.35);
    backWallAccent.position.set(0, 4.4, -7.8);
    scene.add(backWallAccent);

    var sculptureSpot = new THREE.PointLight(0xffe8c2, 1.45, 11, 1.5);
    sculptureSpot.position.set(6.2, 4.6, -2.0);
    scene.add(sculptureSpot);

    // Đèn tràn cửa sáng rực khi mở cánh cửa
    var doorLight = new THREE.PointLight(0xffe4aa, 0.35, 18, 1.4);
    doorLight.position.set(0, 2.3, DOOR_Z - 0.6);
    scene.add(doorLight);

    /* ---- Vật liệu kiến trúc có thể chuyển chế độ sáng/tối ---- */
    var darkWallTex = makeWallTexture(false);
    var brightWallTex = makeWallTexture(true);
    var darkFloorTex = makeConcreteFloorTexture(false);
    var brightFloorTex = makeConcreteFloorTexture(true);
    var washTex = makeSpotlightWashTexture();
    var floorPoolTex = makeFloorPoolTexture();
    var shadowTex = makeDropShadowTexture();
    var lightConeTex = makeLightConeTexture();

    var wallMat = new THREE.MeshStandardMaterial({
      map: darkWallTex,
      roughness: 0.88,
      metalness: 0.04
    });

    var floorMat = new THREE.MeshStandardMaterial({
      map: darkFloorTex,
      roughness: 0.24,
      metalness: 0.28
    });

    var ceilingMat = new THREE.MeshStandardMaterial({
      color: 0x161619,
      roughness: 0.92,
      metalness: 0.05
    });

    var trackRailMat = new THREE.MeshStandardMaterial({
      color: 0xd9d6ce,
      roughness: 0.35,
      metalness: 0.65
    });

    var coveLightMat = new THREE.MeshBasicMaterial({ color: 0xfff0d4 });
    var bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff5de });

    var spotlightWashMats = [];
    var coneMats = [];
    var floorPoolMats = [];

    /* ---- 1. Sảnh Triển Lãm Chính (24m x 22m x 5.4m) ---- */
    var floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(HALL.w, HALL.d), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, 0, 0);
    floorMesh.userData.isFloor = true;
    scene.add(floorMesh);

    var ceilingMesh = new THREE.Mesh(new THREE.PlaneGeometry(HALL.w, HALL.d), ceilingMat);
    ceilingMesh.rotation.x = Math.PI / 2;
    ceilingMesh.position.set(0, HALL.h, 0);
    scene.add(ceilingMesh);

    // Tường Bắc (Trung tâm)
    var northWall = new THREE.Mesh(new THREE.PlaneGeometry(HALL.w, HALL.h), wallMat);
    northWall.position.set(0, HALL.h / 2, -HALL.d / 2);
    scene.add(northWall);

    // Tường Tây (Trái)
    var westWall = new THREE.Mesh(new THREE.PlaneGeometry(HALL.d, HALL.h), wallMat);
    westWall.rotation.y = Math.PI / 2;
    westWall.position.set(-HALL.w / 2, HALL.h / 2, 0);
    scene.add(westWall);

    // Tường Đông (Phải)
    var eastWall = new THREE.Mesh(new THREE.PlaneGeometry(HALL.d, HALL.h), wallMat);
    eastWall.rotation.y = -Math.PI / 2;
    eastWall.position.set(HALL.w / 2, HALL.h / 2, 0);
    scene.add(eastWall);

    // Tường Nam (Lối vào) — chừa cửa vòm ở giữa x ∈ [-1.75, +1.75], y ∈ [0, 3.65]
    var sideW = HALL.w / 2 - DOOR_HALF_W;
    var southLeft = new THREE.Mesh(new THREE.PlaneGeometry(sideW, HALL.h), wallMat);
    southLeft.rotation.y = Math.PI;
    southLeft.position.set(-DOOR_HALF_W - sideW / 2, HALL.h / 2, HALL.d / 2);
    scene.add(southLeft);

    var southRight = new THREE.Mesh(new THREE.PlaneGeometry(sideW, HALL.h), wallMat);
    southRight.rotation.y = Math.PI;
    southRight.position.set(DOOR_HALF_W + sideW / 2, HALL.h / 2, HALL.d / 2);
    scene.add(southRight);

    var lintelH = HALL.h - DOOR_H;
    var southLintel = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_HALF_W * 2, lintelH), wallMat);
    southLintel.rotation.y = Math.PI;
    southLintel.position.set(0, DOOR_H + lintelH / 2, HALL.d / 2);
    scene.add(southLintel);

    // Len chân tường (baseboard) tạo độ sắc nét giữa tường và sàn phản chiếu
    var trimMat = new THREE.MeshStandardMaterial({ color: 0x121215, roughness: 0.6, metalness: 0.2 });
    [
      { w: HALL.w, d: 0.08, x: 0, z: -HALL.d / 2 + 0.04 },
      { w: 0.08, d: HALL.d, x: -HALL.w / 2 + 0.04, z: 0 },
      { w: 0.08, d: HALL.d, x: HALL.w / 2 - 0.04, z: 0 },
      { w: sideW, d: 0.08, x: -DOOR_HALF_W - sideW / 2, z: HALL.d / 2 - 0.04 },
      { w: sideW, d: 0.08, x: DOOR_HALF_W + sideW / 2, z: HALL.d / 2 - 0.04 }
    ].forEach(function (b) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.14, b.d), trimMat);
      m.position.set(b.x, 0.07, b.z);
      scene.add(m);
    });

    // Dải đèn LED âm khe trần (Ceiling Cove Lighting — đúng kiến trúc Ảnh mẫu 3!)
    var coveY = HALL.h - 0.06;
    [
      { w: HALL.w - 0.4, d: 0.14, x: 0, z: -HALL.d / 2 + 0.12 },
      { w: HALL.w - 0.4, d: 0.14, x: 0, z: HALL.d / 2 - 0.12 },
      { w: 0.14, d: HALL.d - 0.4, x: -HALL.w / 2 + 0.12, z: 0 },
      { w: 0.14, d: HALL.d - 0.4, x: HALL.w / 2 - 0.12, z: 0 }
    ].forEach(function (c) {
      var strip = new THREE.Mesh(new THREE.BoxGeometry(c.w, 0.05, c.d), coveLightMat);
      strip.position.set(c.x, coveY, c.z);
      scene.add(strip);
    });

    // Hệ thống thanh ray đèn rọi treo trần (Track Rails — đúng Ảnh mẫu 2 & 3!)
    var trackY = HALL.h - 0.34;
    var trackInset = 1.65;
    [
      { w: HALL.w - 2.6, d: 0.065, x: 0, z: -HALL.d / 2 + trackInset },
      { w: HALL.w - 2.6, d: 0.065, x: 0, z: HALL.d / 2 - trackInset },
      { w: 0.065, d: HALL.d - 2.6, x: -HALL.w / 2 + trackInset, z: 0 },
      { w: 0.065, d: HALL.d - 2.6, x: HALL.w / 2 - trackInset, z: 0 }
    ].forEach(function (r) {
      var rail = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.055, r.d), trackRailMat);
      rail.position.set(r.x, trackY, r.z);
      scene.add(rail);
    });

    // Vách kính xám khói kiến trúc dọc hai tường bên (lấy cảm hứng từ Ảnh mẫu 3!)
    var glassFinMat = new THREE.MeshStandardMaterial({
      color: 0x181a1f,
      roughness: 0.08,
      metalness: 0.72,
      transparent: true,
      opacity: 0.52
    });
    [-1, 1].forEach(function (side) {
      var fin = new THREE.Mesh(new THREE.BoxGeometry(1.1, HALL.h - 0.12, 0.06), glassFinMat);
      fin.position.set(side * (HALL.w / 2 - 0.56), (HALL.h - 0.12) / 2, 0.4);
      scene.add(fin);
    });

    /* ---- 2. Nội thất bảo tàng: Ghế gỗ giữa phòng + Tượng điêu khắc + Bục giới thiệu ---- */
    var oakMat = new THREE.MeshStandardMaterial({ color: 0x6f4e32, roughness: 0.55, metalness: 0.06 });
    var steelMat = new THREE.MeshStandardMaterial({ color: 0x1c1d22, roughness: 0.38, metalness: 0.72 });
    var benchGroup = new THREE.Group();
    benchGroup.position.set(0, 0, 1.8);
    var benchSeat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.09, 0.86), oakMat);
    benchSeat.position.y = 0.45;
    benchGroup.add(benchSeat);
    [-1.12, 1.12].forEach(function (lx) {
      var leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.76), steelMat);
      leg.position.set(lx, 0.21, 0);
      benchGroup.add(leg);
    });
    var benchShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 1.45),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.65, depthWrite: false })
    );
    benchShadow.rotation.x = -Math.PI / 2;
    benchShadow.position.y = 0.008;
    benchGroup.add(benchShadow);
    scene.add(benchGroup);

    // Tượng điêu khắc đương đại màu đồng đen (lệch về khoang Đông để không che tranh tường chính)
    var sculptureGroup = new THREE.Group();
    sculptureGroup.position.set(6.2, 0, -2.2);
    var plinth = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.82, 1.15),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55, metalness: 0.18 })
    );
    plinth.position.y = 0.41;
    sculptureGroup.add(plinth);
    var bronzeMat = new THREE.MeshStandardMaterial({ color: 0x26211d, roughness: 0.28, metalness: 0.78 });
    var lathePts = [
      new THREE.Vector2(0.02, 0.0),
      new THREE.Vector2(0.26, 0.06),
      new THREE.Vector2(0.16, 0.45),
      new THREE.Vector2(0.28, 0.92),
      new THREE.Vector2(0.12, 1.42),
      new THREE.Vector2(0.22, 1.86),
      new THREE.Vector2(0.13, 2.25),
      new THREE.Vector2(0.03, 2.48)
    ];
    var statueMesh = new THREE.Mesh(new THREE.LatheGeometry(lathePts, 28), bronzeMat);
    statueMesh.position.y = 0.82;
    statueMesh.scale.set(1.0, 1.0, 0.62);
    sculptureGroup.add(statueMesh);
    var statuePool = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({
        map: floorPoolTex, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending
      })
    );
    statuePool.rotation.x = -Math.PI / 2;
    statuePool.position.y = 0.01;
    sculptureGroup.add(statuePool);
    floorPoolMats.push(statuePool.material);
    scene.add(sculptureGroup);

    // Bục chào mừng Triển lãm gần lối vào
    var lecternGroup = new THREE.Group();
    lecternGroup.position.set(-2.8, 0, 8.3);
    lecternGroup.rotation.y = 0.32;
    var lecPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.02, 0.16), steelMat);
    lecPost.position.y = 0.51;
    lecternGroup.add(lecPost);
    var lecBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.46, 0.04),
      [
        steelMat, steelMat, steelMat, steelMat,
        new THREE.MeshStandardMaterial({ map: makeLecternTexture(), roughness: 0.4, metalness: 0.1 }),
        steelMat
      ]
    );
    lecBoard.position.set(0, 1.05, 0.06);
    lecBoard.rotation.x = -0.58;
    lecternGroup.add(lecBoard);
    scene.add(lecternGroup);

    /* ---- 3. Hành lang Lối vào + 4 Ngọn đuốc + Cánh cửa vòm mở đôi (Cảm hứng Video!) ---- */
    var corrW = 5.4;
    var corrD = 8.4;
    var corrH = 4.6;
    var corrZCenter = HALL.d / 2 + corrD / 2;
    var brickMat = new THREE.MeshStandardMaterial({
      map: makeCorridorBrickTexture(),
      roughness: 0.92,
      metalness: 0.05
    });
    var corrFloorMat = new THREE.MeshStandardMaterial({ color: 0x161414, roughness: 0.72, metalness: 0.15 });

    var corrFloor = new THREE.Mesh(new THREE.PlaneGeometry(corrW, corrD), corrFloorMat);
    corrFloor.rotation.x = -Math.PI / 2;
    corrFloor.position.set(0, 0.002, corrZCenter);
    scene.add(corrFloor);

    var corrCeil = new THREE.Mesh(new THREE.PlaneGeometry(corrW, corrD), new THREE.MeshStandardMaterial({ color: 0x120e0d, roughness: 0.95 }));
    corrCeil.rotation.x = Math.PI / 2;
    corrCeil.position.set(0, corrH, corrZCenter);
    scene.add(corrCeil);

    var corrLeft = new THREE.Mesh(new THREE.PlaneGeometry(corrD, corrH), brickMat);
    corrLeft.rotation.y = Math.PI / 2;
    corrLeft.position.set(-corrW / 2, corrH / 2, corrZCenter);
    scene.add(corrLeft);

    var corrRight = new THREE.Mesh(new THREE.PlaneGeometry(corrD, corrH), brickMat);
    corrRight.rotation.y = -Math.PI / 2;
    corrRight.position.set(corrW / 2, corrH / 2, corrZCenter);
    scene.add(corrRight);

    var corrBack = new THREE.Mesh(new THREE.PlaneGeometry(corrW, corrH), brickMat);
    corrBack.rotation.y = Math.PI;
    corrBack.position.set(0, corrH / 2, HALL.d / 2 + corrD);
    scene.add(corrBack);

    // Tường chắn hành lang bọc kín quanh khung cửa vòm (chặn lọt sáng từ phòng chính khi cửa đóng)
    var corrSideW = (corrW / 2) - DOOR_HALF_W;
    [-1, 1].forEach(function (side) {
      var bulkhead = new THREE.Mesh(new THREE.PlaneGeometry(corrSideW + 0.1, corrH), brickMat);
      bulkhead.position.set(side * (DOOR_HALF_W + corrSideW / 2), corrH / 2, DOOR_Z + 0.08);
      scene.add(bulkhead);
    });
    var corrUpperH = corrH - DOOR_H;
    var corrHeader = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_HALF_W * 2 + 0.2, corrUpperH + 0.1), brickMat);
    corrHeader.position.set(0, DOOR_H + corrUpperH / 2, DOOR_Z + 0.08);
    scene.add(corrHeader);

    // Khung vòm đá quanh lối vào
    var stoneArchMat = new THREE.MeshStandardMaterial({ color: 0x3b2c24, roughness: 0.85, metalness: 0.08 });
    [-DOOR_HALF_W - 0.18, DOOR_HALF_W + 0.18].forEach(function (px) {
      var pillar = new THREE.Mesh(new THREE.BoxGeometry(0.36, DOOR_H + 0.25, 0.56), stoneArchMat);
      pillar.position.set(px, (DOOR_H + 0.25) / 2, DOOR_Z);
      scene.add(pillar);
    });
    var archBeam = new THREE.Mesh(new THREE.BoxGeometry(DOOR_HALF_W * 2 + 0.72, 0.45, 0.58), stoneArchMat);
    archBeam.position.set(0, DOOR_H + 0.22, DOOR_Z);
    scene.add(archBeam);

    // Các khung vòm dầm dọc hành lang
    [13.4, 15.8, 18.0].forEach(function (rz) {
      var beamTop = new THREE.Mesh(new THREE.BoxGeometry(corrW, 0.34, 0.34), stoneArchMat);
      beamTop.position.set(0, corrH - 0.17, rz);
      scene.add(beamTop);
      [-corrW / 2 + 0.14, corrW / 2 - 0.14].forEach(function (rx) {
        var col = new THREE.Mesh(new THREE.BoxGeometry(0.28, corrH, 0.32), stoneArchMat);
        col.position.set(rx, corrH / 2, rz);
        scene.add(col);
      });
    });

    // 4 ngọn đuốc tường lập lòe hai bên hành lang
    var flameTex = makeTorchFlameTexture();
    var torchFlames = [];
    var torchLights = [];
    var torchCoords = [
      { x: -2.52, z: 13.6 },
      { x:  2.52, z: 13.6 },
      { x: -2.52, z: 16.2 },
      { x:  2.52, z: 16.2 }
    ];
    var ironMat = new THREE.MeshStandardMaterial({ color: 0x1a191c, roughness: 0.45, metalness: 0.75 });
    torchCoords.forEach(function (tc, idx) {
      var tg = new THREE.Group();
      tg.position.set(tc.x, 2.15, tc.z);
      var stick = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.032, 0.56, 10), oakMat);
      stick.rotation.z = tc.x < 0 ? -0.3 : 0.3;
      tg.add(stick);
      var cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.06, 0.12, 10), ironMat);
      cup.position.set(tc.x < 0 ? 0.09 : -0.09, 0.26, 0);
      tg.add(cup);

      var flameMat = new THREE.SpriteMaterial({
        map: flameTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      var flame = new THREE.Sprite(flameMat);
      flame.position.set(tc.x < 0 ? 0.11 : -0.11, 0.44, 0);
      flame.scale.set(0.54, 0.72, 1);
      tg.add(flame);
      torchFlames.push({ sprite: flame, phase: idx * 1.7 });
      scene.add(tg);

      if (idx < 2) {
        var pl = new THREE.PointLight(0xff892e, 1.4, 8.5, 1.8);
        pl.position.set(tc.x * 0.72, 2.55, 14.9);
        scene.add(pl);
        torchLights.push({ light: pl, phase: idx * 2.3 });
      }
    });

    // Hai cánh cửa gỗ mở đôi có trục xoay (Pivot) đúng bản lề
    var leftDoorPivot = new THREE.Group();
    leftDoorPivot.position.set(-DOOR_HALF_W, 0, DOOR_Z);
    var leftDoorMat = new THREE.MeshStandardMaterial({ map: makeDoorLeafTexture(false), roughness: 0.68, metalness: 0.16 });
    var leftLeaf = new THREE.Mesh(new THREE.BoxGeometry(DOOR_HALF_W - 0.015, DOOR_H, 0.14), leftDoorMat);
    leftLeaf.position.set((DOOR_HALF_W - 0.015) / 2, DOOR_H / 2, 0);
    leftLeaf.userData.isDoor = true;
    leftDoorPivot.add(leftLeaf);
    scene.add(leftDoorPivot);

    var rightDoorPivot = new THREE.Group();
    rightDoorPivot.position.set(DOOR_HALF_W, 0, DOOR_Z);
    var rightDoorMat = new THREE.MeshStandardMaterial({ map: makeDoorLeafTexture(true), roughness: 0.68, metalness: 0.16 });
    var rightLeaf = new THREE.Mesh(new THREE.BoxGeometry(DOOR_HALF_W - 0.015, DOOR_H, 0.14), rightDoorMat);
    rightLeaf.position.set(-(DOOR_HALF_W - 0.015) / 2, DOOR_H / 2, 0);
    rightLeaf.userData.isDoor = true;
    rightDoorPivot.add(rightLeaf);
    scene.add(rightDoorPivot);

    // Chùm tia sáng vàng ấm tràn ra hành lang khi cánh cửa mở
    var godRayTex = makeGodRayTexture();
    var godRayMat = new THREE.MeshBasicMaterial({
      map: godRayTex,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    var godRayGroup = new THREE.Group();
    godRayGroup.position.set(0, 1.78, DOOR_Z + 0.05);
    var rayFloor = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 6.2), godRayMat);
    rayFloor.rotation.x = -Math.PI / 2 + 0.08;
    rayFloor.position.set(0, -1.62, 3.0);
    godRayGroup.add(rayFloor);
    [-0.45, 0, 0.45].forEach(function (angle) {
      var beam = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.8), godRayMat);
      beam.rotation.x = -Math.PI / 2 + 0.22;
      beam.rotation.z = angle * 0.35;
      beam.position.set(angle * 0.7, 0.05, 2.7);
      godRayGroup.add(beam);
    });
    // Vệt sáng rực đứng thẳng qua khe cửa
    var crackLightMat = new THREE.MeshBasicMaterial({
      color: 0xfff5d6,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    var crackPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.35, DOOR_H - 0.08), crackLightMat);
    crackPlane.position.set(0, DOOR_H / 2, DOOR_Z - 0.04);
    scene.add(crackPlane);
    scene.add(godRayGroup);

    /* ---- 4. Treo 16 Khung Tranh 3D + Đèn Rọi Ray Trần + Quầng Sáng & Phản Chiếu ---- */
    var interactiveTargets = [leftLeaf, rightLeaf, floorMesh];
    var artworkEntries = [];
    var texLoader = new THREE.TextureLoader();
    texLoader.setCrossOrigin("anonymous");

    var frameDarkMat = new THREE.MeshStandardMaterial({ color: 0x1d1a18, roughness: 0.44, metalness: 0.22 });
    var frameGoldMat = new THREE.MeshStandardMaterial({ color: 0xb68a3c, roughness: 0.34, metalness: 0.62 });
    var matBoardMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.88, metalness: 0.02 });
    var spotCanMat = new THREE.MeshStandardMaterial({ color: 0xe6e3dc, roughness: 0.34, metalness: 0.55 });
    var spotLensMat = new THREE.MeshBasicMaterial({ color: 0xfff4d4 });

    function buildArtworkUnit(entry, index) {
      var slot = entry.slot;
      var piece = entry.piece;
      var group = new THREE.Group();
      group.position.set(slot.x, 2.26, slot.z);
      group.rotation.y = slot.rotY;

      // Kích thước khung tỷ lệ chuẩn bảo tàng (tự chỉnh lại khi ảnh load xong)
      var artW = piece.spotlight ? 2.24 : 1.92;
      var artH = piece.spotlight ? 1.66 : 1.46;
      var matPad = 0.14;
      var frameW = artW + matPad * 2 + 0.14;
      var frameH = artH + matPad * 2 + 0.14;

      // 1) Quầng sáng đèn rọi trên tường phía sau & phía trên khung tranh
      var washMat = new THREE.MeshBasicMaterial({
        map: washTex,
        transparent: true,
        opacity: piece.spotlight ? 0.92 : 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      spotlightWashMats.push(washMat);
      var washPlane = new THREE.Mesh(new THREE.PlaneGeometry(frameW * 1.95, frameH * 2.15), washMat);
      washPlane.position.set(0, 0.34, 0.012);
      group.add(washPlane);

      // 2) Bóng đổ mềm ngay dưới khung tranh tạo chiều sâu nổi khỏi tường
      var dropPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(frameW * 1.18, frameH * 1.18),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.72, depthWrite: false })
      );
      dropPlane.position.set(0, -0.09, 0.018);
      group.add(dropPlane);

      // 3) Khung gỗ/vàng 3D có độ dày thật + lớp giấy bo (passe-partout)
      var outerFrame = new THREE.Mesh(
        new THREE.BoxGeometry(frameW, frameH, 0.075),
        piece.spotlight ? frameGoldMat : frameDarkMat
      );
      outerFrame.position.set(0, 0, 0.055);
      group.add(outerFrame);

      var matBoard = new THREE.Mesh(
        new THREE.BoxGeometry(artW + matPad * 2, artH + matPad * 2, 0.024),
        matBoardMat
      );
      matBoard.position.set(0, 0, 0.088);
      group.add(matBoard);

      // 4) Bề mặt bức tranh (chờ ảnh load để cập nhật đúng tỷ lệ ngang/dọc)
      var artMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.42,
        metalness: 0.04,
        emissive: new THREE.Color(0xfff1d6),
        emissiveIntensity: 0.12
      });
      var artMesh = new THREE.Mesh(new THREE.PlaneGeometry(artW, artH), artMat);
      artMesh.position.set(0, 0, 0.103);
      artMesh.userData.artIndex = index;
      group.add(artMesh);
      interactiveTargets.push(artMesh);

      // 5) Bảng tên nhỏ gắn tường cạnh khung tranh
      var plaqueMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.17, 0.015),
        new THREE.MeshStandardMaterial({ map: makePlaqueTexture(piece.title, piece.artist), roughness: 0.55 })
      );
      plaqueMesh.position.set(frameW / 2 + 0.32, -frameH / 2 + 0.24, 0.025);
      plaqueMesh.userData.artIndex = index;
      group.add(plaqueMesh);
      interactiveTargets.push(plaqueMesh);

      // 6) Đèn rọi ray trần thực tế (gắn tại khoảng cách trackInset = 1.65m trước mặt tranh!)
      var fixtureGroup = new THREE.Group();
      fixtureGroup.position.set(0, trackY - 2.26, trackInset);
      var stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 8), trackRailMat);
      stem.position.y = -0.09;
      fixtureGroup.add(stem);

      var headPivot = new THREE.Group();
      headPivot.position.y = -0.18;
      // Nghiêng đèn hướng chính xác về tâm bức tranh
      headPivot.rotation.x = Math.atan2(trackInset, trackY - 2.26 - 0.18) - Math.PI / 2;
      var can = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.26, 14), spotCanMat);
      can.rotation.x = Math.PI / 2;
      headPivot.add(can);
      var lens = new THREE.Mesh(new THREE.CircleGeometry(0.06, 12), spotLensMat);
      lens.position.z = -0.132;
      lens.rotation.y = Math.PI;
      headPivot.add(lens);

      // Chùm sáng thể tích tan mềm mại từ ống đèn xuống khung tranh (không có viền cắt cứng)
      var coneLen = 2.45;
      var coneMat = new THREE.MeshBasicMaterial({
        map: lightConeTex,
        color: 0xffe6ba,
        transparent: true,
        opacity: piece.spotlight ? 0.11 : 0.085,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      coneMats.push(coneMat);
      var cone = new THREE.Mesh(new THREE.ConeGeometry(0.95, coneLen, 18, 1, true), coneMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.z = -coneLen / 2 - 0.13;
      headPivot.add(cone);

      fixtureGroup.add(headPivot);
      group.add(fixtureGroup);

      // 7) Vệt phản chiếu ánh đèn ấm xuống sàn đánh bóng phía trước tranh (Ảnh 2 & 3!)
      var floorPoolMat = new THREE.MeshBasicMaterial({
        map: floorPoolTex,
        transparent: true,
        opacity: piece.spotlight ? 0.72 : 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      floorPoolMats.push(floorPoolMat);
      var floorPool = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.0), floorPoolMat);
      floorPool.rotation.x = -Math.PI / 2;
      floorPool.position.set(0, -2.252, 1.55);
      group.add(floorPool);

      scene.add(group);

      // Nạp texture tranh & điều chỉnh tỷ lệ thật không méo ảnh
      if (piece.src) {
        texLoader.load(
          piece.src,
          function (tex) {
            tex.encoding = THREE.sRGBEncoding;
            tex.anisotropy = maxAniso;
            artMat.map = tex;
            artMat.needsUpdate = true;

            if (tex.image && tex.image.width && tex.image.height) {
              var ratio = tex.image.width / tex.image.height;
              var maxW = piece.spotlight ? 2.48 : 2.18;
              var maxH = piece.spotlight ? 1.88 : 1.72;
              var nextW = maxW;
              var nextH = nextW / ratio;
              if (nextH > maxH) {
                nextH = maxH;
                nextW = nextH * ratio;
              }
              var sx = nextW / artW;
              var sy = nextH / artH;
              artMesh.scale.set(sx, sy, 1);
              var nFW = nextW + matPad * 2 + 0.14;
              var nFH = nextH + matPad * 2 + 0.14;
              outerFrame.scale.set(nFW / frameW, nFH / frameH, 1);
              matBoard.scale.set((nextW + matPad * 2) / (artW + matPad * 2), (nextH + matPad * 2) / (artH + matPad * 2), 1);
              dropPlane.scale.set(nFW / frameW, nFH / frameH, 1);
              plaqueMesh.position.set(nFW / 2 + 0.32, -nFH / 2 + 0.24, 0.025);
            }
          },
          undefined,
          function () {
            artMat.color.setHex(0x2a2d36);
          }
        );
      }

      // Tính vị trí đứng lý tưởng phía trước bức tranh (cách tường 3.15m, quay mặt thẳng vào tranh)
      var viewX = slot.x + slot.nx * 3.15;
      var viewZ = slot.z + slot.nz * 3.15;
      var viewYaw = Math.atan2(slot.nx, slot.nz);

      artworkEntries.push({
        index: index,
        slot: slot,
        piece: piece,
        group: group,
        artMesh: artMesh,
        outerFrame: outerFrame,
        viewPos: { x: viewX, z: viewZ, yaw: viewYaw }
      });
    }

    exhibition.forEach(buildArtworkUnit);

    /* ---- 5. Chế độ ánh sáng: Triển lãm Đương đại (Tối) ↔ Bảo tàng Mỹ thuật (Sáng) ---- */
    var lightingMode = "dark";
    var btnLighting = document.getElementById("g3d-btn-lighting");

    function applyLightingMode(mode) {
      lightingMode = mode === "bright" ? "bright" : "dark";
      var isBright = lightingMode === "bright";

      wallMat.map = isBright ? brightWallTex : darkWallTex;
      wallMat.needsUpdate = true;
      floorMat.map = isBright ? brightFloorTex : darkFloorTex;
      floorMat.roughness = isBright ? 0.18 : 0.24;
      floorMat.metalness = isBright ? 0.16 : 0.28;
      floorMat.needsUpdate = true;
      ceilingMat.color.setHex(isBright ? 0xf2ede4 : 0x161619);

      scene.background.setHex(isBright ? 0xdad2c4 : 0x0b0b0e);
      scene.fog.color.setHex(isBright ? 0xe5ded2 : 0x101014);
      scene.fog.density = isBright ? 0.008 : 0.017;

      hemiLight.intensity = isBright ? 1.05 : 0.62;
      hallFillLight.intensity = isBright ? 0.85 : 0.50;
      centerGlow.intensity = isBright ? 1.1 : 1.35;
      renderer.toneMappingExposure = isBright ? 1.06 : 1.14;

      spotlightWashMats.forEach(function (m) { m.opacity = isBright ? 0.38 : 0.82; });
      coneMats.forEach(function (m) { m.opacity = isBright ? 0.035 : 0.095; });
      floorPoolMats.forEach(function (m) { m.opacity = isBright ? 0.25 : 0.56; });

      if (btnLighting) {
        btnLighting.textContent = isBright ? "☀️ Bảo tàng sáng" : "🌙 Đèn rọi tối";
        btnLighting.classList.toggle("is-active", isBright);
      }
    }
    applyLightingMode("dark");

    /* ---- 6. Trạng thái Camera Góc nhìn thứ nhất & Hiệu ứng Mở cửa Bước vào ---- */
    var state = {
      phase: "intro", // "intro" | "entering" | "exploring"
      enterStart: 0,
      enterDuration: 3650,
      doorAngle: 0,
      x: 0,
      y: EYE_Y,
      z: 17.5,
      yaw: 0,
      pitch: 0.02,
      bobPhase: 0,
      bobAmount: 0,
      walkTarget: null,
      pointerLocked: false,
      activeIndex: -1,
      hoveredIndex: -1,
      lightboxOpen: false
    };

    var keys = { w: false, a: false, s: false, d: false, shift: false };
    var doorFlashEl = document.getElementById("g3d-door-flash");
    var introOverlay = document.getElementById("g3d-intro-overlay");
    var hudBottom = document.getElementById("g3d-hud-bottom");
    var catalogDrawer = document.getElementById("g3d-catalog-drawer");
    var catalogPanel = document.getElementById("g3d-catalog-panel");
    var zoneLabel = document.getElementById("g3d-zone-label");
    var reticleEl = document.getElementById("g3d-reticle");
    var hoverBadge = document.getElementById("g3d-hover-badge");
    var hoverTitle = document.getElementById("g3d-hover-title");
    var hoverSub = document.getElementById("g3d-hover-sub");
    var btnFps = document.getElementById("g3d-btn-fps");

    function updateCameraTransform() {
      camera.position.set(state.x, state.y + state.bobAmount, state.z);
      camera.rotation.y = state.yaw;
      camera.rotation.x = state.pitch;
      camera.rotation.z = 0;
    }

    function updateZoneLabel() {
      if (!zoneLabel) return;
      if (state.phase === "intro") {
        zoneLabel.textContent = "Hành lang lối vào · Bấm mở cửa";
        return;
      }
      if (state.phase === "entering") {
        zoneLabel.textContent = "Đang mở cửa bước vào Triển lãm…";
        return;
      }
      if (state.z > 10.6) {
        zoneLabel.textContent = "Hành lang vòm đá";
      } else if (state.z < -5.2) {
        zoneLabel.textContent = "Khu Tường Trung tâm";
      } else if (state.x < -5.2) {
        zoneLabel.textContent = "Khu Tường Tây";
      } else if (state.x > 5.2) {
        zoneLabel.textContent = "Khu Tường Đông & Điêu khắc";
      } else {
        zoneLabel.textContent = "Sảnh chính · " + artworkEntries.length + " tác phẩm";
      }
    }

    function startEntranceSequence() {
      if (state.phase === "entering") return;
      state.phase = "entering";
      state.enterStart = performance.now();
      state.walkTarget = null;
      state.x = 0;
      state.y = EYE_Y;
      state.z = 17.5;
      state.yaw = 0;
      state.pitch = 0.02;
      state.doorAngle = 0;
      leftDoorPivot.rotation.y = 0;
      rightDoorPivot.rotation.y = 0;
      if (introOverlay) introOverlay.classList.add("is-hidden");
      if (hudBottom) hudBottom.hidden = true;
      if (catalogDrawer) catalogDrawer.hidden = true;
      playDoorEntranceChime();
      updateZoneLabel();
      host.focus({ preventScroll: true });
    }

    function resetToDoorIntro() {
      if (state.lightboxOpen) closeLightbox();
      if (document.pointerLockElement) {
        try { document.exitPointerLock(); } catch (_) {}
      }
      state.phase = "intro";
      state.doorAngle = 0;
      state.x = 0;
      state.y = EYE_Y;
      state.z = 17.5;
      state.yaw = 0;
      state.pitch = 0.02;
      state.bobAmount = 0;
      state.walkTarget = null;
      leftDoorPivot.rotation.y = 0;
      rightDoorPivot.rotation.y = 0;
      godRayMat.opacity = 0;
      crackLightMat.opacity = 0;
      doorLight.intensity = 0.35;
      if (doorFlashEl) doorFlashEl.style.opacity = "0";
      if (introOverlay) introOverlay.classList.remove("is-hidden");
      if (hudBottom) hudBottom.hidden = true;
      if (catalogDrawer) catalogDrawer.hidden = true;
      updateZoneLabel();
    }

    /* ---- Va chạm biên tường & đồ nội thất mượt ---- */
    function resolveCollision(nx, nz) {
      var pad = 0.85;
      var inDoorway = Math.abs(nx) < (DOOR_HALF_W - 0.42) && state.doorAngle > 0.7;

      // Giới hạn tổng thể
      if (nz > HALL.d / 2 - pad) {
        if (inDoorway) {
          nx = clamp(nx, -(DOOR_HALF_W - 0.45), DOOR_HALF_W - 0.45);
          nz = clamp(nz, HALL.d / 2 - pad, 17.9);
        } else {
          nz = HALL.d / 2 - pad;
        }
      }
      if (nz <= HALL.d / 2 - pad) {
        nx = clamp(nx, -HALL.w / 2 + pad, HALL.w / 2 - pad);
        nz = clamp(nz, -HALL.d / 2 + pad, HALL.d / 2 - pad);
      }

      // Đẩy nhẹ ra ngoài khối ghế / bệ tượng / bục giới thiệu
      for (var i = 0; i < OBSTACLES.length; i += 1) {
        var o = OBSTACLES[i];
        if (nx > o.minX && nx < o.maxX && nz > o.minZ && nz < o.maxZ) {
          var dl = Math.abs(nx - o.minX);
          var dr = Math.abs(o.maxX - nx);
          var dt = Math.abs(nz - o.minZ);
          var db = Math.abs(o.maxZ - nz);
          var m = Math.min(dl, dr, dt, db);
          if (m === dl) nx = o.minX;
          else if (m === dr) nx = o.maxX;
          else if (m === dt) nz = o.minZ;
          else nz = o.maxZ;
        }
      }
      return { x: nx, z: nz };
    }

    function walkToTarget(tx, tz, targetYaw, focusArtIdx) {
      if (state.phase !== "exploring") return;
      var clamped = resolveCollision(tx, tz);
      state.walkTarget = {
        x: clamped.x,
        z: clamped.z,
        yaw: typeof targetYaw === "number" ? targetYaw : null
      };
      if (typeof focusArtIdx === "number") {
        setActiveCatalogThumb(focusArtIdx);
      }
    }

    /* ---- 7. Danh sách chọn nhanh & Bản đồ mini 2D ---- */
    var workCountEl = document.getElementById("g3d-work-count");
    if (workCountEl) workCountEl.textContent = String(artworkEntries.length);

    if (catalogPanel) {
      catalogPanel.innerHTML = artworkEntries.map(function (entry) {
        return '<button type="button" class="g3d-thumb-btn" data-g3d-jump="' + entry.index + '">' +
          '<img src="' + esc(entry.piece.src) + '" alt="" loading="lazy">' +
          '<span>' + esc(entry.piece.title) + '</span>' +
          '</button>';
      }).join("");
      catalogPanel.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-g3d-jump]");
        if (!btn) return;
        var idx = Number(btn.getAttribute("data-g3d-jump"));
        var entry = artworkEntries[idx];
        if (entry) {
          walkToTarget(entry.viewPos.x, entry.viewPos.z, entry.viewPos.yaw, idx);
        }
      });
    }

    function setActiveCatalogThumb(idx) {
      state.activeIndex = idx;
      if (!catalogPanel) return;
      catalogPanel.querySelectorAll("[data-g3d-jump]").forEach(function (el) {
        el.classList.toggle("is-active", Number(el.getAttribute("data-g3d-jump")) === idx);
      });
    }

    var minimapCanvas = document.getElementById("g3d-minimap");
    var minimapCtx = minimapCanvas ? minimapCanvas.getContext("2d") : null;

    function drawMinimap() {
      if (!minimapCtx || !minimapCanvas) return;
      var mw = minimapCanvas.width;
      var mh = minimapCanvas.height;
      minimapCtx.clearRect(0, 0, mw, mh);

      minimapCtx.fillStyle = "#11131a";
      minimapCtx.fillRect(0, 0, mw, mh);

      // Chuyển toạ độ phòng (-12..12, -11..19) sang bản đồ
      var pad = 10;
      var scaleX = (mw - pad * 2) / HALL.w;
      var scaleZ = (mh - pad * 2) / 30.5;
      var toMX = function (wx) { return pad + (wx + HALL.w / 2) * scaleX; };
      var toMZ = function (wz) { return pad + (wz + HALL.d / 2) * scaleZ; };

      // Khung sảnh chính
      minimapCtx.fillStyle = "rgba(255, 245, 224, 0.08)";
      minimapCtx.strokeStyle = "rgba(242, 193, 78, 0.55)";
      minimapCtx.lineWidth = 1.4;
      minimapCtx.fillRect(toMX(-12), toMZ(-11), HALL.w * scaleX, HALL.d * scaleZ);
      minimapCtx.strokeRect(toMX(-12), toMZ(-11), HALL.w * scaleX, HALL.d * scaleZ);

      // Khung hành lang vào
      minimapCtx.fillStyle = "rgba(184, 90, 20, 0.16)";
      minimapCtx.fillRect(toMX(-2.7), toMZ(11), 5.4 * scaleX, 8.2 * scaleZ);
      minimapCtx.strokeRect(toMX(-2.7), toMZ(11), 5.4 * scaleX, 8.2 * scaleZ);

      // Ghế giữa phòng & tượng điêu khắc
      minimapCtx.fillStyle = "rgba(255,255,255,0.22)";
      minimapCtx.fillRect(toMX(-1.4), toMZ(1.35), 2.8 * scaleX, 0.9 * scaleZ);
      minimapCtx.beginPath();
      minimapCtx.arc(toMX(6.2), toMZ(-2.2), 3.4, 0, Math.PI * 2);
      minimapCtx.fill();

      // Chấm vị trí 16 bức tranh trên tường
      artworkEntries.forEach(function (entry) {
        minimapCtx.fillStyle = entry.index === state.activeIndex ? "#ffffff" : "#f2c14e";
        minimapCtx.beginPath();
        minimapCtx.arc(toMX(entry.slot.x), toMZ(entry.slot.z), entry.index === state.activeIndex ? 3 : 2.1, 0, Math.PI * 2);
        minimapCtx.fill();
      });

      // Vùng nhìn & chấm vị trí người chơi
      var px = toMX(state.x);
      var pz = toMZ(state.z);
      var dirX = -Math.sin(state.yaw);
      var dirZ = -Math.cos(state.yaw);
      var baseAngle = Math.atan2(dirZ, dirX);

      minimapCtx.fillStyle = "rgba(242, 193, 78, 0.25)";
      minimapCtx.beginPath();
      minimapCtx.moveTo(px, pz);
      minimapCtx.arc(px, pz, 16, baseAngle - 0.52, baseAngle + 0.52);
      minimapCtx.closePath();
      minimapCtx.fill();

      minimapCtx.fillStyle = "#fffdf7";
      minimapCtx.beginPath();
      minimapCtx.arc(px, pz, 3.6, 0, Math.PI * 2);
      minimapCtx.fill();
    }

    /* ---- 8. Modal Ngắm Tranh Cận Cảnh (Zoom + Pan + Thông tin chi tiết) ---- */
    var lb = document.getElementById("g3d-lightbox");
    var lbStage = document.getElementById("g3d-lb-stage");
    var lbFrame = document.getElementById("g3d-lb-frame");
    var lbImg = document.getElementById("g3d-lb-img");
    var lbKicker = document.getElementById("g3d-lb-kicker");
    var lbTitle = document.getElementById("g3d-lb-title");
    var lbAuthor = document.getElementById("g3d-lb-author");
    var lbBody = document.getElementById("g3d-lb-body");
    var lbFoot = document.getElementById("g3d-lb-foot");
    var zoomValEl = document.getElementById("g3d-zoom-val");

    var lbIndex = 0;
    var lbZoom = 1;
    var lbPanX = 0;
    var lbPanY = 0;
    var lbPanDrag = null;

    function applyLightboxTransform() {
      if (!lbFrame) return;
      if (lbZoom <= 1.01) {
        lbZoom = 1;
        lbPanX = 0;
        lbPanY = 0;
      }
      lbFrame.style.transform = "translate3d(" + lbPanX.toFixed(1) + "px, " + lbPanY.toFixed(1) + "px, 0) scale(" + lbZoom.toFixed(2) + ")";
      if (lbStage) lbStage.classList.toggle("is-zoomed", lbZoom > 1.01);
      if (zoomValEl) zoomValEl.textContent = Math.round(lbZoom * 100) + "%";
    }

    function openLightbox(index) {
      var entry = artworkEntries[index];
      if (!entry || !lb) return;
      if (document.pointerLockElement) {
        try { document.exitPointerLock(); } catch (_) {}
      }
      lbIndex = index;
      lbZoom = 1;
      lbPanX = 0;
      lbPanY = 0;
      state.lightboxOpen = true;
      setActiveCatalogThumb(index);

      var p = entry.piece;
      lbImg.src = p.src;
      lbImg.alt = p.title;
      lbKicker.textContent = p.kicker + " · " + entry.slot.label;
      lbTitle.textContent = p.title;
      lbAuthor.textContent = p.artist + (p.subtitle ? " — " + p.subtitle : "");

      var blocks = [];
      if (p.note) {
        blocks.push('<div class="g3d-lb-box"><h4>Chú thích bảng tên</h4><blockquote>' + esc(p.note) + '</blockquote></div>');
      }

      if (p.kind === "student") {
        var reviewText = p.review && p.review.nhanXet ? p.review.nhanXet : "Tác phẩm được chọn trưng bày tại phòng triển lãm 3D ArtCanvas.";
        var chips = [];
        if (p.score != null) chips.push('<span class="g3d-lb-chip">Tổng điểm: ' + esc(p.score) + '/10</span>');
        if (p.review && p.review.tieuChi) {
          if (Number.isFinite(Number(p.review.tieuChi.boCuc))) chips.push('<span class="g3d-lb-chip">Bố cục: ' + esc(p.review.tieuChi.boCuc) + '/10</span>');
          if (Number.isFinite(Number(p.review.tieuChi.mauSac))) chips.push('<span class="g3d-lb-chip">Màu sắc: ' + esc(p.review.tieuChi.mauSac) + '/10</span>');
          if (Number.isFinite(Number(p.review.tieuChi.phoiCanh))) chips.push('<span class="g3d-lb-chip">Phối cảnh: ' + esc(p.review.tieuChi.phoiCanh) + '/10</span>');
        }
        blocks.push(
          '<div class="g3d-lb-box"><h4>Nhận xét của giáo viên (' + esc(p.teacherName) + ')</h4>' +
          '<blockquote>' + esc(reviewText) + '</blockquote>' +
          (chips.length ? '<div class="g3d-lb-chips">' + chips.join("") + '</div>' : '') +
          '</div>'
        );
        if (p.palette && Array.isArray(p.palette.colors) && p.palette.colors.length) {
          blocks.push(
            '<div class="g3d-lb-box"><h4>Bảng màu sử dụng · ' + esc(p.palette.ten) + '</h4>' +
            '<div class="g3d-lb-swatches">' +
            p.palette.colors.map(function (c) {
              return '<span class="g3d-lb-swatch" style="background:' + esc(c) + '" title="' + esc(c) + '"></span>';
            }).join("") +
            '</div></div>'
          );
        }
      } else {
        if (p.studyNote) {
          blocks.push('<div class="g3d-lb-box"><h4>Cảm thụ tác phẩm</h4><p>' + esc(p.studyNote) + '</p></div>');
        }
        if (p.compositionNote) {
          blocks.push('<div class="g3d-lb-box"><h4>Phân tích bố cục</h4><p>' + esc(p.compositionNote) + '</p></div>');
        }
        if (p.paletteNote || (p.colors && p.colors.length)) {
          blocks.push(
            '<div class="g3d-lb-box"><h4>Hòa sắc &amp; Bảng màu kinh điển</h4>' +
            (p.paletteNote ? '<p>' + esc(p.paletteNote) + '</p>' : '') +
            (p.colors && p.colors.length
              ? '<div class="g3d-lb-swatches">' + p.colors.map(function (c) {
                  return '<span class="g3d-lb-swatch" style="background:' + esc(c) + '" title="' + esc(c) + '"></span>';
                }).join("") + '</div>'
              : '') +
            '</div>'
          );
        }
      }
      lbBody.innerHTML = blocks.join("");

      var footHtml = '<button type="button" class="g3d-btn" id="g3d-lb-walk-here">🚶 Đứng ngay trước tranh này</button>';
      if (p.kind === "master" && p.themeId && window.ArtThemes) {
        footHtml += '<button type="button" class="g3d-btn g3d-btn-gold" id="g3d-lb-apply-theme">🎨 Áp dụng chủ đề ' + esc(p.shortLabel || p.title) + '</button>';
      }
      lbFoot.innerHTML = footHtml;

      var walkBtn = document.getElementById("g3d-lb-walk-here");
      if (walkBtn) {
        walkBtn.addEventListener("click", function () {
          closeLightbox();
          walkToTarget(entry.viewPos.x, entry.viewPos.z, entry.viewPos.yaw, index);
        });
      }
      var themeBtn = document.getElementById("g3d-lb-apply-theme");
      if (themeBtn) {
        themeBtn.addEventListener("click", function () {
          window.ArtThemes.applyTheme(p.themeId, true);
          themeBtn.textContent = "✓ Đã áp dụng chủ đề cho web";
        });
      }

      applyLightboxTransform();
      lb.classList.add("is-open");
    }

    function closeLightbox() {
      if (!lb) return;
      state.lightboxOpen = false;
      lb.classList.remove("is-open");
      host.focus({ preventScroll: true });
    }

    if (lbStage) {
      lbStage.addEventListener("wheel", function (e) {
        if (!state.lightboxOpen) return;
        e.preventDefault();
        lbZoom = clamp(lbZoom + (e.deltaY < 0 ? 0.25 : -0.25), 1, 3);
        applyLightboxTransform();
      }, { passive: false });

      lbStage.addEventListener("pointerdown", function (e) {
        if (e.target.closest("button")) return;
        if (lbZoom <= 1.01) {
          lbZoom = 1.85;
          applyLightboxTransform();
          return;
        }
        lbPanDrag = { x: e.clientX, y: e.clientY, px: lbPanX, py: lbPanY };
        lbStage.classList.add("is-panning");
        lbStage.setPointerCapture(e.pointerId);
      });
      lbStage.addEventListener("pointermove", function (e) {
        if (!lbPanDrag) return;
        lbPanX = clamp(lbPanDrag.px + (e.clientX - lbPanDrag.x), -420, 420);
        lbPanY = clamp(lbPanDrag.py + (e.clientY - lbPanDrag.y), -320, 320);
        applyLightboxTransform();
      });
      var stopPan = function () {
        lbPanDrag = null;
        lbStage.classList.remove("is-panning");
      };
      lbStage.addEventListener("pointerup", stopPan);
      lbStage.addEventListener("pointercancel", stopPan);
    }

    document.getElementById("g3d-zoom-in").addEventListener("click", function () {
      lbZoom = clamp(lbZoom + 0.35, 1, 3);
      applyLightboxTransform();
    });
    document.getElementById("g3d-zoom-out").addEventListener("click", function () {
      lbZoom = clamp(lbZoom - 0.35, 1, 3);
      applyLightboxTransform();
    });
    document.getElementById("g3d-zoom-reset").addEventListener("click", function () {
      lbZoom = 1;
      applyLightboxTransform();
    });
    document.getElementById("g3d-lb-close").addEventListener("click", closeLightbox);
    document.getElementById("g3d-lb-prev").addEventListener("click", function () {
      if (!artworkEntries.length) return;
      openLightbox((lbIndex - 1 + artworkEntries.length) % artworkEntries.length);
    });
    document.getElementById("g3d-lb-next").addEventListener("click", function () {
      if (!artworkEntries.length) return;
      openLightbox((lbIndex + 1) % artworkEntries.length);
    });
    lb.addEventListener("click", function (e) {
      if (e.target === lb) closeLightbox();
    });

    /* ---- 9. Raycasting (Hover tranh, bấm tranh mở ngắm cận cảnh, bấm sàn đi tới) ---- */
    var raycaster = new THREE.Raycaster();
    var pointerNdc = new THREE.Vector2(0, 0);

    function setHoverState(artIndex) {
      if (state.hoveredIndex === artIndex) return;
      state.hoveredIndex = artIndex;
      host.classList.toggle("is-hovering-art", artIndex >= 0);
      if (reticleEl) reticleEl.classList.toggle("is-target", artIndex >= 0);
      if (hoverBadge) {
        if (artIndex >= 0 && artworkEntries[artIndex]) {
          var p = artworkEntries[artIndex].piece;
          hoverTitle.textContent = p.title;
          hoverSub.textContent = p.artist + " · Bấm vào tranh để ngắm cận cảnh";
          hoverBadge.classList.add("is-visible");
        } else {
          hoverBadge.classList.remove("is-visible");
        }
      }
    }

    function pickAt(clientX, clientY) {
      var rect = host.getBoundingClientRect();
      if (state.pointerLocked) {
        pointerNdc.set(0, 0);
      } else {
        pointerNdc.set(
          ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
          -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
        );
      }
      raycaster.setFromCamera(pointerNdc, camera);
      var hits = raycaster.intersectObjects(interactiveTargets, false);
      return hits.length ? hits[0] : null;
    }

    /* ---- 10. Điều khiển Chuột, FPS Pointer Lock, Bàn phím & Cảm ứng ---- */
    var drag = null;

    host.addEventListener("pointerdown", function (e) {
      if (state.lightboxOpen) return;
      if (state.phase === "intro") {
        startEntranceSequence();
        return;
      }
      if (state.phase !== "exploring") return;
      if (state.pointerLocked) {
        var hit = pickAt(0, 0);
        if (hit && typeof hit.object.userData.artIndex === "number") {
          openLightbox(hit.object.userData.artIndex);
        }
        return;
      }
      if (e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, yaw: state.yaw, pitch: state.pitch, dist: 0 };
      state.walkTarget = null;
      host.classList.add("is-dragging");
      host.setPointerCapture(e.pointerId);
    });

    host.addEventListener("pointermove", function (e) {
      if (state.lightboxOpen || state.phase !== "exploring") return;
      if (state.pointerLocked) {
        state.yaw -= (e.movementX || 0) * 0.0022;
        state.pitch = clamp(state.pitch - (e.movementY || 0) * 0.002, -0.58, 0.58);
        return;
      }
      if (drag) {
        var dx = e.clientX - drag.x;
        var dy = e.clientY - drag.y;
        drag.dist = Math.max(drag.dist, Math.abs(dx) + Math.abs(dy));
        state.yaw = drag.yaw + dx * 0.0042;
        state.pitch = clamp(drag.pitch + dy * 0.0032, -0.58, 0.58);
        return;
      }
      var hit = pickAt(e.clientX, e.clientY);
      if (hit && typeof hit.object.userData.artIndex === "number" && hit.distance < 15.5) {
        setHoverState(hit.object.userData.artIndex);
      } else {
        setHoverState(-1);
      }
    });

    function finishDrag(e) {
      if (!drag) return;
      var moved = drag.dist;
      drag = null;
      host.classList.remove("is-dragging");
      if (moved < 8 && e && state.phase === "exploring" && !state.pointerLocked) {
        var hit = pickAt(e.clientX, e.clientY);
        if (!hit) return;
        if (typeof hit.object.userData.artIndex === "number") {
          openLightbox(hit.object.userData.artIndex);
        } else if (hit.object.userData.isFloor && hit.distance < 20) {
          walkToTarget(hit.point.x, hit.point.z, null);
        }
      }
    }
    host.addEventListener("pointerup", finishDrag);
    host.addEventListener("pointercancel", function () {
      drag = null;
      host.classList.remove("is-dragging");
    });

    host.addEventListener("wheel", function (e) {
      if (state.lightboxOpen || state.phase !== "exploring") return;
      e.preventDefault();
      state.walkTarget = null;
      var step = e.deltaY < 0 ? 1.15 : -1.15;
      var next = resolveCollision(
        state.x - Math.sin(state.yaw) * step,
        state.z - Math.cos(state.yaw) * step
      );
      state.x = next.x;
      state.z = next.z;
    }, { passive: false });

    document.addEventListener("pointerlockchange", function () {
      state.pointerLocked = document.pointerLockElement === host;
      if (reticleEl) reticleEl.classList.toggle("is-visible", state.pointerLocked);
      if (btnFps) {
        btnFps.classList.toggle("is-active", state.pointerLocked);
        btnFps.textContent = state.pointerLocked ? "🎯 Đang khóa FPS (Esc)" : "🎯 Góc nhìn FPS";
      }
    });

    window.addEventListener("keydown", function (e) {
      var tag = e.target && e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (state.lightboxOpen) {
        if (e.key === "Escape") closeLightbox();
        else if (e.key === "ArrowLeft") openLightbox((lbIndex - 1 + artworkEntries.length) % artworkEntries.length);
        else if (e.key === "ArrowRight") openLightbox((lbIndex + 1) % artworkEntries.length);
        return;
      }

      if (state.phase === "intro" && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        startEntranceSequence();
        return;
      }

      var k = e.key.toLowerCase();
      if (k === "w" || e.key === "ArrowUp") { keys.w = true; state.walkTarget = null; }
      else if (k === "s" || e.key === "ArrowDown") { keys.s = true; state.walkTarget = null; }
      else if (k === "a" || e.key === "ArrowLeft") { keys.a = true; state.walkTarget = null; }
      else if (k === "d" || e.key === "ArrowRight") { keys.d = true; state.walkTarget = null; }
      else if (e.key === "Shift") { keys.shift = true; }
      else if (k === "f") { toggleFullscreen(); }
    });

    window.addEventListener("keyup", function (e) {
      var k = e.key.toLowerCase();
      if (k === "w" || e.key === "ArrowUp") keys.w = false;
      else if (k === "s" || e.key === "ArrowDown") keys.s = false;
      else if (k === "a" || e.key === "ArrowLeft") keys.a = false;
      else if (k === "d" || e.key === "ArrowRight") keys.d = false;
      else if (e.key === "Shift") keys.shift = false;
    });

    /* ---- 11. Các nút HUD trên màn hình ---- */
    document.getElementById("g3d-btn-enter").addEventListener("click", startEntranceSequence);
    document.getElementById("g3d-btn-replay").addEventListener("click", function () {
      resetToDoorIntro();
      window.setTimeout(startEntranceSequence, 180);
    });
    if (btnLighting) {
      btnLighting.addEventListener("click", function () {
        applyLightingMode(lightingMode === "dark" ? "bright" : "dark");
      });
    }
    if (btnFps) {
      btnFps.addEventListener("click", function () {
        if (state.phase === "intro") {
          startEntranceSequence();
          return;
        }
        if (document.pointerLockElement) {
          document.exitPointerLock();
        } else if (host.requestPointerLock) {
          host.requestPointerLock();
        }
      });
    }

    function toggleFullscreen() {
      var root = document.getElementById("g3d-root");
      if (document.fullscreenElement) {
        if (document.exitFullscreen) document.exitFullscreen();
      } else if (root && root.requestFullscreen) {
        root.requestFullscreen().catch(function () {});
      }
    }
    document.getElementById("g3d-btn-fs").addEventListener("click", toggleFullscreen);

    document.getElementById("g3d-btn-catalog").addEventListener("click", function () {
      if (!catalogPanel) return;
      catalogPanel.hidden = !catalogPanel.hidden;
    });
    document.getElementById("g3d-btn-prev-work").addEventListener("click", function () {
      if (!artworkEntries.length) return;
      var next = state.activeIndex <= 0 ? artworkEntries.length - 1 : state.activeIndex - 1;
      var entry = artworkEntries[next];
      walkToTarget(entry.viewPos.x, entry.viewPos.z, entry.viewPos.yaw, next);
    });
    document.getElementById("g3d-btn-next-work").addEventListener("click", function () {
      if (!artworkEntries.length) return;
      var next = (state.activeIndex + 1) % artworkEntries.length;
      var entry = artworkEntries[next];
      walkToTarget(entry.viewPos.x, entry.viewPos.z, entry.viewPos.yaw, next);
    });

    /* ---- 12. Vòng lặp Render 60 FPS ---- */
    var lastTime = performance.now();

    function onResize() {
      var w = host.clientWidth || window.innerWidth;
      var h = Math.max(1, host.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener("resize", onResize);

    function animate(now) {
      requestAnimationFrame(animate);
      var dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      var sec = now * 0.001;

      // Hiệu ứng 4 ngọn đuốc hành lang lập lòe tự nhiên
      for (var ti = 0; ti < torchFlames.length; ti += 1) {
        var tf = torchFlames[ti];
        var flick = 0.88 + Math.sin(sec * 11 + tf.phase) * 0.09 + Math.sin(sec * 19 + tf.phase * 2) * 0.05;
        tf.sprite.scale.set(0.52 * flick, 0.72 * flick, 1);
      }
      for (var tl = 0; tl < torchLights.length; tl += 1) {
        var tli = torchLights[tl];
        tli.light.intensity = 1.25 + Math.sin(sec * 9.5 + tli.phase) * 0.25 + Math.cos(sec * 17 + tli.phase) * 0.12;
      }

      // Xoay nhẹ tượng điêu khắc đương đại cực chậm tạo sức sống bảo tàng
      statueMesh.rotation.y = Math.sin(sec * 0.18) * 0.22;

      if (state.phase === "intro") {
        // Nhịp thở nhẹ góc nhìn thứ nhất khi đứng chờ trước cánh cửa mở
        state.bobAmount = Math.sin(sec * 1.4) * 0.015;
        state.yaw = Math.sin(sec * 0.35) * 0.025;
      } else if (state.phase === "entering") {
        var p = clamp((now - state.enterStart) / state.enterDuration, 0, 1);

        // 0% -> 46%: Hai cánh cửa gỗ mở rộng vào trong (0° -> 108°)
        var doorT = easeInOutCubic(clamp(p / 0.46, 0, 1));
        state.doorAngle = doorT * 1.88;
        leftDoorPivot.rotation.y = state.doorAngle;
        rightDoorPivot.rotation.y = -state.doorAngle;

        // Luồng ánh sáng vàng ấm trào qua khe cửa (giữ rõ nét hai cánh cửa đang mở)
        var flare = Math.sin(clamp((p - 0.05) / 0.72, 0, 1) * Math.PI);
        godRayMat.opacity = flare * 0.62;
        crackLightMat.opacity = Math.sin(clamp(p / 0.54, 0, 1) * Math.PI) * 0.64;
        doorLight.intensity = 0.4 + flare * 3.8;

        if (doorFlashEl) {
          var flash = Math.sin(clamp((p - 0.26) / 0.44, 0, 1) * Math.PI);
          doorFlashEl.style.opacity = (flash * 0.40).toFixed(3);
        }

        // 22% -> 100%: Nhân vật góc nhìn thứ nhất bước thẳng qua cửa vào sảnh triển lãm!
        var walkT = easeOutQuart(clamp((p - 0.22) / 0.78, 0, 1));
        state.z = lerp(17.5, 6.8, walkT);
        state.x = 0;
        state.yaw = 0;
        state.pitch = lerp(0.02, 0.04, walkT);
        var strideEnvelope = Math.sin(clamp((p - 0.22) / 0.78, 0, 1) * Math.PI);
        state.bobAmount = Math.sin(walkT * Math.PI * 9) * 0.045 * strideEnvelope;

        if (p >= 1) {
          state.phase = "exploring";
          state.bobAmount = 0;
          godRayMat.opacity = 0.06;
          crackLightMat.opacity = 0;
          doorLight.intensity = 0.85;
          if (doorFlashEl) doorFlashEl.style.opacity = "0";
          if (hudBottom) hudBottom.hidden = false;
          if (catalogDrawer) catalogDrawer.hidden = false;
          updateZoneLabel();
        }
      } else if (state.phase === "exploring" && !state.lightboxOpen) {
        var speed = (keys.shift ? 6.2 : 3.9) * dt;
        var moveFwd = (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
        var moveStrafe = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
        var movedNow = false;

        if (moveFwd !== 0 || moveStrafe !== 0) {
          var len = Math.hypot(moveFwd, moveStrafe) || 1;
          var fx = -Math.sin(state.yaw);
          var fz = -Math.cos(state.yaw);
          var rx = Math.cos(state.yaw);
          var rz = -Math.sin(state.yaw);
          var dx = (fx * (moveFwd / len) + rx * (moveStrafe / len)) * speed;
          var dz = (fz * (moveFwd / len) + rz * (moveStrafe / len)) * speed;
          var nextPos = resolveCollision(state.x + dx, state.z + dz);
          state.x = nextPos.x;
          state.z = nextPos.z;
          movedNow = true;
        } else if (state.walkTarget) {
          var tx = state.walkTarget.x - state.x;
          var tz = state.walkTarget.z - state.z;
          var dist = Math.hypot(tx, tz);
          if (dist > 0.14) {
            var stepLen = Math.min(dist, 5.2 * dt);
            var stepPos = resolveCollision(state.x + (tx / dist) * stepLen, state.z + (tz / dist) * stepLen);
            state.x = stepPos.x;
            state.z = stepPos.z;
            movedNow = true;
          }
          if (state.walkTarget.yaw != null) {
            var diffYaw = Math.atan2(Math.sin(state.walkTarget.yaw - state.yaw), Math.cos(state.walkTarget.yaw - state.yaw));
            state.yaw += diffYaw * Math.min(1, 6.5 * dt);
            state.pitch += (0.04 - state.pitch) * Math.min(1, 6 * dt);
            if (dist <= 0.14 && Math.abs(diffYaw) < 0.025) {
              state.walkTarget = null;
            }
          } else if (dist <= 0.14) {
            state.walkTarget = null;
          }
        }

        if (movedNow) {
          state.bobPhase += dt * (keys.shift ? 11.5 : 8.5);
          state.bobAmount = Math.sin(state.bobPhase) * 0.032;
        } else {
          state.bobAmount *= Math.pow(0.05, dt);
        }

        // Trong chế độ FPS Pointer Lock, cập nhật tâm ngắm vào tranh liên tục
        if (state.pointerLocked) {
          var centerHit = pickAt(0, 0);
          if (centerHit && typeof centerHit.object.userData.artIndex === "number" && centerHit.distance < 15.5) {
            setHoverState(centerHit.object.userData.artIndex);
          } else {
            setHoverState(-1);
          }
        }

        updateZoneLabel();
      }

      updateCameraTransform();
      renderer.render(scene, camera);
      if (state.phase === "exploring") {
        drawMinimap();
      }
    }

    updateZoneLabel();
    updateCameraTransform();
    requestAnimationFrame(animate);

    // Cho phép nhảy thẳng tới 1 bức tranh nếu có ?piece=...
    var wanted = new URLSearchParams(window.location.search || "").get("piece");
    if (wanted != null && artworkEntries[Number(wanted)]) {
      window.setTimeout(function () {
        startEntranceSequence();
        window.setTimeout(function () {
          var e = artworkEntries[Number(wanted)];
          if (e) walkToTarget(e.viewPos.x, e.viewPos.z, e.viewPos.yaw, e.index);
        }, state.enterDuration + 200);
      }, 350);
    }

    window.ArtGallery3D = {
      enter: startEntranceSequence,
      replay: resetToDoorIntro,
      setLighting: applyLightingMode,
      openArtwork: openLightbox,
      closeArtwork: closeLightbox,
      walkToArtwork: function (idx) {
        var e = artworkEntries[idx];
        if (e) walkToTarget(e.viewPos.x, e.viewPos.z, e.viewPos.yaw, idx);
      },
      getArtworkCount: function () { return artworkEntries.length; },
      getState: function () {
        return {
          phase: state.phase,
          lightingMode: lightingMode,
          x: state.x,
          z: state.z,
          yaw: state.yaw,
          lightboxOpen: state.lightboxOpen,
          artworkCount: artworkEntries.length
        };
      }
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootGallery3D);
  } else {
    bootGallery3D();
  }
})();
