/* ============================================================
   ArtCanvas - js/student-fallback.js
   Helper dùng chung cho 4 trang Học sinh:
   1. Ưu tiên gọi JSON Server (apiGet / apiPost / apiPatch / apiDelete).
   2. Nếu JSON Server chưa bật / lỗi mạng, tự động chuyển sang dữ liệu dự phòng:
      localStorage -> fetch('./db.json') -> DEFAULT_DB nhúng sẵn (chạy được cả file://).
   KHÔNG sửa db.json, css/common.css, js/api.js, js/layout.js.
   ============================================================ */
"use strict";

(function () {
  var STORAGE_KEY = "artcanvas.studentFallbackDb.v1";
  var serverOffline = false;
  var dbPromise = null;
  var memoryDb = null;

  var DEFAULT_DB = {
    genres: [
      {
        id: "1",
        ten: "Bố cục",
        moTa: "Nguyên lý sắp đặt hình khối, đường dẫn mắt và điểm nhấn trong khuôn khổ tranh.",
        thuTu: 1,
        status: "active"
      },
      {
        id: "2",
        ten: "Màu sắc",
        moTa: "Vòng thuần sắc, hòa sắc tương đồng - tương phản và tâm lý màu trong hội họa.",
        thuTu: 2,
        status: "active"
      },
      {
        id: "3",
        ten: "Phối cảnh",
        moTa: "Đường chân trời, điểm tụ và cách tạo chiều sâu không gian trên mặt phẳng.",
        thuTu: 3,
        status: "active"
      },
      {
        id: "4",
        ten: "Hình họa cơ bản",
        moTa: "Dựng hình khối kỷ hà, tỷ lệ và sắc độ trước khi lên màu.",
        thuTu: 4,
        status: "archived"
      }
    ],
    lessons: [
      {
        id: "1",
        genreId: 1,
        teacherId: 2,
        tieuDe: "Quy tắc một phần ba trong bố cục tranh",
        tomTat: "Chia khung tranh thành lưới 3x3 và đặt chủ thể vào giao điểm để bố cục tự nhiên, có nhịp.",
        noiDung: "Lưới một phần ba chia bức tranh thành 9 ô bằng nhau. Đặt đường chân trời ở vạch ngang trên hoặc dưới, đặt chủ thể chính tại một trong bốn giao điểm.",
        flashcards: [
          { matTruoc: "Quy tắc một phần ba là gì?", matSau: "Chia khung tranh thành lưới 3x3, đặt chủ thể tại giao điểm các đường." },
          { matTruoc: "Đường chân trời nên đặt ở đâu?", matSau: "Ở vạch ngang 1/3 trên hoặc dưới, không đặt chính giữa khung." },
          { matTruoc: "Khi nào được đặt chủ thể chính giữa?", matSau: "Khi cần bố cục đối xứng, trang trọng có chủ đích." }
        ],
        quiz: [
          {
            cauHoi: "Chủ thể chính nên đặt ở vị trí nào theo quy tắc một phần ba?",
            luaChon: ["Chính giữa khung tranh", "Tại giao điểm các đường chia ba", "Sát mép dưới khung tranh", "Bất kỳ vị trí nào"],
            dapAnDung: 1
          },
          {
            cauHoi: "Lưới một phần ba chia bức tranh thành bao nhiêu ô?",
            luaChon: ["4 ô", "6 ô", "9 ô", "12 ô"],
            dapAnDung: 2
          }
        ],
        status: "active",
        updatedAt: "2026-12-10T14:00:00.000Z"
      },
      {
        id: "2",
        genreId: 2,
        teacherId: 3,
        tieuDe: "Vòng thuần sắc & hòa sắc tương đồng",
        tomTat: "Đọc vòng thuần sắc, chọn 3 màu cạnh nhau để dựng hòa sắc dịu như tranh Monet.",
        noiDung: "Hòa sắc tương đồng dùng các màu nằm cạnh nhau trên vòng thuần sắc (ví dụ lam - lam lục - lục). Giữ một màu làm chủ đạo chiếm diện tích lớn.",
        paletteRefs: [1, 2],
        flashcards: [
          { matTruoc: "Hòa sắc tương đồng là gì?", matSau: "Phối các màu nằm cạnh nhau trên vòng thuần sắc." },
          { matTruoc: "Màu chủ đạo nên chiếm bao nhiêu diện tích?", matSau: "Khoảng 60-70% diện tích tranh, còn lại là phụ và nhấn." }
        ],
        quiz: [
          {
            cauHoi: "Bộ ba màu nào sau đây là hòa sắc tương đồng?",
            luaChon: ["Đỏ - Lục - Lam", "Lam - Lam lục - Lục", "Đỏ - Xanh lục", "Vàng - Tím"],
            dapAnDung: 1
          }
        ],
        status: "active",
        updatedAt: "2026-12-12T09:30:00.000Z"
      },
      {
        id: "3",
        genreId: 3,
        teacherId: 2,
        tieuDe: "Phối cảnh một điểm tụ",
        tomTat: "Dựng con phố hội tụ về một điểm trên đường chân trời để tạo chiều sâu.",
        noiDung: "Vẽ đường chân trời ngang tầm mắt người xem. Chọn một điểm tụ trên đường chân trời; mọi đường song song hướng xa dần đều hội tụ về điểm đó.",
        flashcards: [
          { matTruoc: "Điểm tụ nằm ở đâu?", matSau: "Trên đường chân trời, ngang tầm mắt người xem." },
          { matTruoc: "Vật ở xa thay đổi thế nào?", matSau: "Nhỏ hơn, nhạt hơn và ít chi tiết hơn vật ở gần." }
        ],
        quiz: [
          {
            cauHoi: "Trong phối cảnh một điểm tụ, các đường song song hướng ra xa sẽ thế nào?",
            luaChon: ["Giữ nguyên khoảng cách", "Hội tụ về một điểm trên đường chân trời", "Tỏa rộng ra ngoài khung", "Cong lên phía trên"],
            dapAnDung: 1
          }
        ],
        status: "active",
        updatedAt: "2026-12-15T16:00:00.000Z"
      }
    ],
    assignments: [
      {
        id: "1",
        genreId: 1,
        teacherId: 2,
        tieuDe: "Bài 1: Tĩnh vật với quy tắc một phần ba",
        yeuCau: "Vẽ một tĩnh vật (bình hoa, ấm trà, chồng sách). Đặt chủ thể tại giao điểm lưới 3x3, chụp lại lưới bố cục trong lớp nháp.",
        lop: "MT12A",
        hanNop: "2026-12-30T23:59:00.000Z",
        thangDiem: 10,
        status: "active",
        createdAt: "2026-12-08T08:00:00.000Z"
      },
      {
        id: "2",
        genreId: 2,
        teacherId: 3,
        tieuDe: "Bài 2: Phong cảnh theo bộ màu Monet",
        yeuCau: "Dùng bộ màu 'Monet - Ao súng' trong thư viện, vẽ phong cảnh mặt nước với hòa sắc tương đồng. Giữ màu chủ đạo chiếm khoảng 60% diện tích.",
        lop: "MT12A",
        hanNop: "2027-01-06T23:59:00.000Z",
        thangDiem: 10,
        status: "active",
        createdAt: "2026-12-12T08:00:00.000Z"
      }
    ],
    artworks: [
      {
        id: "1",
        studentId: 4,
        assignmentId: 1,
        tieuDe: "Bình gốm bên cửa sổ",
        paletteId: 3,
        brushPresetId: 1,
        version: 1,
        parentArtworkId: null,
        canvasData: null,
        thumbnail: null,
        isFeatured: true,
        diem: 8.5,
        status: "graded",
        createdAt: "2026-12-14T10:00:00.000Z",
        updatedAt: "2026-12-18T15:00:00.000Z"
      },
      {
        id: "2",
        studentId: 4,
        assignmentId: 1,
        tieuDe: "Bình gốm bên cửa sổ (bản sửa theo nhận xét)",
        paletteId: 3,
        brushPresetId: 2,
        version: 2,
        parentArtworkId: 1,
        canvasData: null,
        thumbnail: null,
        isFeatured: false,
        diem: null,
        status: "revised",
        createdAt: "2026-12-19T09:00:00.000Z",
        updatedAt: "2026-12-20T20:30:00.000Z"
      },
      {
        id: "5",
        studentId: 4,
        assignmentId: 2,
        tieuDe: "Mặt nước mùa thu",
        paletteId: 2,
        brushPresetId: 3,
        version: 1,
        parentArtworkId: null,
        canvasData: null,
        thumbnail: null,
        isFeatured: false,
        diem: null,
        status: "submitted",
        createdAt: "2026-12-21T16:30:00.000Z",
        updatedAt: "2026-12-22T10:00:00.000Z"
      }
    ],
    reviews: [
      {
        id: "1",
        artworkId: 1,
        teacherId: 2,
        nhanXet: "Bố cục chắc chắn: bình gốm đặt đúng giao điểm phải, khoảng thở phía trái tốt. Cần làm mềm mép bóng đổ và thêm một nhịp phụ ở tiền cảnh.",
        tieuChi: { boCuc: 9, mauSac: 8, phoiCanh: 8 },
        diemTong: 8.5,
        createdAt: "2026-12-18T15:00:00.000Z"
      },
      {
        id: "3",
        artworkId: 2,
        teacherId: 2,
        nhanXet: "Bản sửa đã xử lý đúng góp ý về bóng đổ, tiền cảnh có nhịp phụ hợp lý. So với bản 1, chiều sâu tốt hơn rõ rệt.",
        tieuChi: { boCuc: 9, mauSac: 8, phoiCanh: 9 },
        diemTong: null,
        createdAt: "2026-12-21T09:00:00.000Z"
      }
    ],
    brushPresets: [
      {
        id: "1",
        ten: "Chì 2B ký họa",
        loai: "pencil",
        moTa: "Nét chì khô, bám giấy, phù hợp dựng hình và đi nét bố cục.",
        params: { size: 2, opacity: 0.9, hardness: 0.85, flow: 0.7, spacing: 0.08 },
        status: "active"
      },
      {
        id: "2",
        ten: "Cọ sơn dầu bản phẳng",
        loai: "oil",
        moTa: "Bản cọ phẳng, màu đặc, mép nét dứt khoát theo hướng kéo cọ.",
        params: { size: 14, opacity: 0.8, hardness: 0.6, flow: 0.9, spacing: 0.05 },
        status: "active"
      },
      {
        id: "3",
        ten: "Màu nước loang mềm",
        loai: "watercolor",
        moTa: "Nét loang trong trẻo, chồng lớp tạo độ sâu như màu nước thật.",
        params: { size: 22, opacity: 0.35, hardness: 0.15, flow: 0.5, spacing: 0.04 },
        status: "active"
      }
    ],
    colorPalettes: [
      {
        id: "1",
        ten: "Monet - Ao súng",
        nguonGoc: "Claude Monet, loạt tranh Water Lilies (1897-1926)",
        moTa: "Hòa sắc tương đồng lam lục dịu, điểm nhấn hồng phấn của hoa súng trên mặt nước.",
        colors: ["#6B8F71", "#FFFFFF", "#D9D4C5", "#5C6E91", "#E8B4B8"],
        status: "active"
      },
      {
        id: "2",
        ten: "Van Gogh - Đêm đầy sao",
        nguonGoc: "Vincent van Gogh, The Starry Night (1889)",
        moTa: "Lam chàm xoáy cuộn đối chọi vàng hổ phách rực sáng.",
        colors: ["#14213D", "#1E3A5F", "#2E5EAA", "#F2C14E", "#E8D8A0"],
        status: "active"
      },
      {
        id: "3",
        ten: "Gốm Chu Đậu - Men lam",
        nguonGoc: "Gốm Chu Đậu thế kỷ XV, Hải Dương",
        moTa: "Cốt men trắng ngà, vẽ lam chàm trầm, điểm lục rêu và nâu đất nung mộc mạc.",
        colors: ["#F5EFE0", "#1E3A5F", "#3F6212", "#C2410C", "#8A6D3B"],
        status: "active"
      }
    ]
  };

  function clone(val) {
    return JSON.parse(JSON.stringify(val));
  }

  function loadDb() {
    if (memoryDb) return Promise.resolve(memoryDb);
    if (dbPromise) return dbPromise;

    try {
      var cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        var parsed = JSON.parse(cached);
        if (parsed && typeof parsed === "object") {
          memoryDb = parsed;
          return Promise.resolve(memoryDb);
        }
      }
    } catch (e) {
      // Bỏ qua lỗi đọc localStorage
    }

    if (window.location.protocol === "file:") {
      memoryDb = clone(DEFAULT_DB);
      persistDb(memoryDb);
      return Promise.resolve(memoryDb);
    }

    dbPromise = fetch("./db.json")
      .then(function (res) {
        if (!res.ok) throw new Error("Không tải được db.json");
        return res.json();
      })
      .then(function (json) {
        memoryDb = json && typeof json === "object" ? json : clone(DEFAULT_DB);
        persistDb(memoryDb);
        return memoryDb;
      })
      .catch(function () {
        memoryDb = clone(DEFAULT_DB);
        persistDb(memoryDb);
        return memoryDb;
      });

    return dbPromise;
  }

  function persistDb(db) {
    memoryDb = db;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (e) {
      // localStorage đầy (ví dụ ảnh canvasData lớn) thì vẫn giữ trong memoryDb
    }
  }

  function parsePath(path) {
    var clean = String(path || "").replace(/^\/+|\/+$/g, "");
    var parts = clean.split("/");
    return {
      collection: parts[0] || "",
      id: parts.length > 1 ? parts[1] : null
    };
  }

  function filterByQuery(list, query) {
    if (!Array.isArray(list)) return [];
    if (!query || typeof query !== "object") return clone(list);
    var keys = Object.keys(query);
    if (keys.length === 0) return clone(list);
    return clone(
      list.filter(function (item) {
        return keys.every(function (k) {
          return String(item[k]) === String(query[k]);
        });
      })
    );
  }

  function generateId(list) {
    var maxId = 0;
    (list || []).forEach(function (item) {
      var n = Number(item.id);
      if (isFinite(n) && n > maxId) maxId = n;
    });
    return String(maxId + 1);
  }

  function setApiStatus(state, message) {
    var strip = document.getElementById("api-status");
    if (!strip) return;
    if (state === "hidden") {
      strip.hidden = true;
      return;
    }
    strip.hidden = false;
    var panes = {
      loading: strip.querySelector('[data-state="loading"]'),
      empty: strip.querySelector('[data-state="empty"]'),
      error: strip.querySelector('[data-state="error"]'),
      ok: strip.querySelector('[data-state="ok"]')
    };
    Object.keys(panes).forEach(function (key) {
      if (panes[key]) panes[key].hidden = key !== state;
    });
    if (state === "ok" && panes.ok && message) {
      panes.ok.textContent = message;
    }
    if (state === "error" && message) {
      var msgEl = strip.querySelector("[data-error-message]");
      if (msgEl) msgEl.textContent = message;
    }
  }

  function markFallback(note) {
    serverOffline = true;
    setApiStatus("hidden");
    if (note) {
      // Giữ giao diện sạch, không hiện banner lỗi đỏ
      setApiStatus("hidden");
    }
  }

  function svGet(path, query) {
    var fallback = function () {
      return loadDb().then(function (db) {
        var parsed = parsePath(path);
        var list = db[parsed.collection] || [];
        if (parsed.id !== null) {
          var found = list.find(function (item) {
            return String(item.id) === String(parsed.id);
          });
          return found ? clone(found) : null;
        }
        return filterByQuery(list, query);
      });
    };

    if (serverOffline || typeof apiGet !== "function") {
      return fallback();
    }

    return apiGet(path, query)
      .then(function (data) {
        setApiStatus("hidden");
        return data;
      })
      .catch(function () {
        markFallback();
        return fallback();
      });
  }

  function svPost(path, body) {
    var fallback = function () {
      return loadDb().then(function (db) {
        var parsed = parsePath(path);
        if (!Array.isArray(db[parsed.collection])) db[parsed.collection] = [];
        var list = db[parsed.collection];
        var record = clone(body || {});
        if (record.id == null || record.id === "") {
          record.id = generateId(list);
        }
        list.push(record);
        persistDb(db);
        return clone(record);
      });
    };

    if (serverOffline || typeof apiPost !== "function") {
      return fallback();
    }

    return apiPost(path, body).catch(function () {
      markFallback();
      return fallback();
    });
  }

  function svPatch(path, body) {
    var fallback = function () {
      return loadDb().then(function (db) {
        var parsed = parsePath(path);
        var list = db[parsed.collection] || [];
        var idx = list.findIndex(function (item) {
          return String(item.id) === String(parsed.id);
        });
        if (idx === -1) return null;
        list[idx] = Object.assign({}, list[idx], clone(body || {}));
        persistDb(db);
        return clone(list[idx]);
      });
    };

    if (serverOffline || typeof apiPatch !== "function") {
      return fallback();
    }

    return apiPatch(path, body).catch(function () {
      markFallback();
      return fallback();
    });
  }

  function svDelete(path) {
    var fallback = function () {
      return loadDb().then(function (db) {
        var parsed = parsePath(path);
        var list = db[parsed.collection] || [];
        var idx = list.findIndex(function (item) {
          return String(item.id) === String(parsed.id);
        });
        if (idx !== -1) {
          list.splice(idx, 1);
          persistDb(db);
        }
        return null;
      });
    };

    if (serverOffline || typeof apiDelete !== "function") {
      return fallback();
    }

    return apiDelete(path).catch(function () {
      markFallback();
      return fallback();
    });
  }

  function svGetStudentId() {
    var u = typeof getCurrentUser === "function" ? getCurrentUser() : null;
    if (u && u.id != null) return Number(u.id);
    // Mặc định tài khoản học sinh demo Trần Mai Chi (id=4) để trang luôn có dữ liệu xem thử
    return 4;
  }

  window.svGet = svGet;
  window.svPost = svPost;
  window.svPatch = svPatch;
  window.svDelete = svDelete;
  window.svGetStudentId = svGetStudentId;
  window.svSetApiStatus = setApiStatus;
  window.svIsUsingFallback = function () { return serverOffline; };
})();
