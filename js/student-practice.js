/* ============================================================
   ArtCanvas — js/student-practice.js
   Phòng luyện vẽ tĩnh vật: dựng khối 3D bằng canvas 2D thuần (không thư viện).
   Người học xoay vật thể, phóng to/thu nhỏ, dời nguồn sáng để quan sát
   sáng – tối và bóng đổ, chọn sẵn góc nhìn cho bài dựng hình.
   ============================================================ */
"use strict";

(function () {
  var GROUND_Y = -1.15;
  var NEAR = 0.12;

  var scene = {
    key: "cube",
    yaw: 34,
    pitch: 18,
    dist: 4.6,
    zoom: 1,
    lightAz: 315,
    lightEl: 42,
    shadow: true,
    edges: true,
    axes: true,
    gray: false,
    spin: false,
    items: [],
    selected: 0
  };
  var uidSeq = 1;

  var VIEWS = [
    { id: "front", label: "Chính diện", yaw: 0, pitch: 14 },
    { id: "left34", label: "3/4 trái", yaw: -34, pitch: 18 },
    { id: "right34", label: "3/4 phải", yaw: 34, pitch: 18 },
    { id: "high", label: "Nhìn từ trên cao", yaw: 26, pitch: 62 },
    { id: "eye", label: "Ngang tầm mắt", yaw: 18, pitch: 4 },
    { id: "back", label: "Mặt sau", yaw: 180, pitch: 16 }
  ];

  /* ---------- Toán vectơ ---------- */

  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function length(a) { return Math.sqrt(dot(a, a)); }
  function normalize(a) { var l = length(a); return l > 1e-9 ? mul(a, 1 / l) : [0, 0, 0]; }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function rad(deg) { return (deg * Math.PI) / 180; }

  /* ---------- Lưới tam giác / tứ giác của các khối cơ bản ---------- */

  function boxMesh(w, h, d) {
    var x = w / 2, y = h / 2, z = d / 2;
    return {
      verts: [
        [-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z],
        [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]
      ],
      faces: [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]]
    };
  }

  function sphereMesh(r, segs, rings) {
    var verts = [], faces = [], i, j;
    for (i = 0; i <= rings; i++) {
      var phi = -Math.PI / 2 + (i / rings) * Math.PI;
      var y = Math.sin(phi) * r;
      var rr = Math.cos(phi) * r;
      for (j = 0; j < segs; j++) {
        var th = (j / segs) * Math.PI * 2;
        verts.push([Math.cos(th) * rr, y, Math.sin(th) * rr]);
      }
    }
    for (i = 0; i < rings; i++) {
      for (j = 0; j < segs; j++) {
        faces.push([i * segs + j, i * segs + ((j + 1) % segs), (i + 1) * segs + ((j + 1) % segs), (i + 1) * segs + j]);
      }
    }
    return { verts: verts, faces: faces };
  }

  function cylinderMesh(r, h, segs) {
    var verts = [], faces = [], j;
    for (j = 0; j < segs; j++) {
      var t = (j / segs) * Math.PI * 2;
      verts.push([Math.cos(t) * r, -h / 2, Math.sin(t) * r]);
    }
    for (j = 0; j < segs; j++) {
      var t2 = (j / segs) * Math.PI * 2;
      verts.push([Math.cos(t2) * r, h / 2, Math.sin(t2) * r]);
    }
    var bottom = verts.length; verts.push([0, -h / 2, 0]);
    var top = verts.length; verts.push([0, h / 2, 0]);
    for (j = 0; j < segs; j++) {
      var n = (j + 1) % segs;
      faces.push([j, n, segs + n, segs + j]);
      faces.push([bottom, n, j]);
      faces.push([top, segs + j, segs + n]);
    }
    return { verts: verts, faces: faces };
  }

  function coneMesh(r, h, segs) {
    var verts = [], faces = [], j;
    for (j = 0; j < segs; j++) {
      var t = (j / segs) * Math.PI * 2;
      verts.push([Math.cos(t) * r, -h / 2, Math.sin(t) * r]);
    }
    var apex = verts.length; verts.push([0, h / 2, 0]);
    var base = verts.length; verts.push([0, -h / 2, 0]);
    for (j = 0; j < segs; j++) {
      var n = (j + 1) % segs;
      faces.push([apex, n, j]);
      faces.push([base, j, n]);
    }
    return { verts: verts, faces: faces };
  }

  function pyramidMesh(side, h) {
    var s = side / 2;
    return {
      verts: [[-s, -h / 2, -s], [s, -h / 2, -s], [s, -h / 2, s], [-s, -h / 2, s], [0, h / 2, 0]],
      faces: [[4, 0, 1], [4, 2, 3], [4, 1, 2], [4, 3, 0], [0, 3, 2, 1]]
    };
  }

  /* Lưới mặt tròn xoay từ biên dạng [bán kính, cao]. Pháp tuyến tính giải tích theo
     tiếp tuyến biên dạng nên hình không bị vằn lật mặt ở chỗ lõm (cổ bình, núm táo). */
  function latheMesh(profile, segs, caps) {
    var verts = [], faces = [], normals = [], vertNormals = [], i, j;
    for (i = 0; i < profile.length; i++) {
      var r = profile[i][0], y = profile[i][1];
      for (j = 0; j < segs; j++) {
        var t = (j / segs) * Math.PI * 2;
        verts.push([Math.cos(t) * r, y, Math.sin(t) * r]);
      }
    }
    for (i = 0; i < profile.length; i++) {
      var p = profile[Math.max(0, i - 1)], q = profile[Math.min(profile.length - 1, i + 1)];
      var dr = q[0] - p[0], dy = q[1] - p[1];
      var l = Math.sqrt(dr * dr + dy * dy) || 1;
      for (j = 0; j < segs; j++) {
        var a = (j / segs) * Math.PI * 2;
        vertNormals.push([Math.cos(a) * (dy / l), -(dr / l), Math.sin(a) * (dy / l)]);
      }
    }
    for (i = 0; i < profile.length - 1; i++) {
      var r0 = profile[i][0], r1 = profile[i + 1][0];
      if (r0 < 1e-4 && r1 < 1e-4) continue;
      for (j = 0; j < segs; j++) {
        var n = (j + 1) % segs;
        faces.push([i * segs + j, i * segs + n, (i + 1) * segs + n, (i + 1) * segs + j]);
        normals.push(normalize(add(vertNormals[i * segs + j], vertNormals[(i + 1) * segs + j])));
      }
    }
    if (caps) {
      caps.forEach(function (cap) {
        var idx = cap.level, dir = cap.dir, rr = profile[idx][0];
        if (rr < 1e-4) return;
        var center = verts.length;
        verts.push([0, profile[idx][1], 0]);
        vertNormals.push([0, dir, 0]);
        for (j = 0; j < segs; j++) {
          var m = (j + 1) % segs;
          faces.push(dir > 0 ? [center, idx * segs + j, idx * segs + m] : [center, idx * segs + m, idx * segs + j]);
          normals.push([0, dir, 0]);
        }
      });
    }
    return { verts: verts, faces: faces, normals: normals, vertNormals: vertNormals };
  }

  /* Lưới ống cong theo đường dẫn: chuối, cành hoa, quai bình. */
  function tubeMesh(path, radii, segs) {
    var verts = [], faces = [], normals = [], vertNormals = [], i, j;
    for (i = 0; i < path.length; i++) {
      var prev = path[Math.max(0, i - 1)], next = path[Math.min(path.length - 1, i + 1)];
      var tan = normalize(sub(next, prev));
      var ref = Math.abs(tan[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
      var side = normalize(cross(ref, tan)), out = cross(tan, side);
      var rr = radii[i], ring = [];
      for (j = 0; j < segs; j++) {
        var t = (j / segs) * Math.PI * 2, ca = Math.cos(t), sa = Math.sin(t);
        var nrm = normalize(add(mul(side, ca), mul(out, sa)));
        verts.push(add(path[i], add(mul(side, ca * rr), mul(out, sa * rr))));
        vertNormals.push(nrm);
        ring.push(verts.length - 1);
      }
      if (i > 0) {
        for (j = 0; j < segs; j++) {
          var m = (j + 1) % segs, back = ring[j], backM = ring[m], prevRing = (i - 1) * segs;
          faces.push([prevRing + j, prevRing + m, backM, back]);
          normals.push(normalize(add(vertNormals[prevRing + j], vertNormals[back])));
        }
      }
    }
    [0, path.length - 1].forEach(function (level, end) {
      var prevL = path[Math.max(0, level - 1)], nextL = path[Math.min(path.length - 1, level + 1)];
      var dir = mul(normalize(sub(nextL, prevL)), end === 0 ? -1 : 1);
      var center = verts.length;
      verts.push(path[level]);
      vertNormals.push(dir);
      for (j = 0; j < segs; j++) {
        var m2 = (j + 1) % segs, base = level * segs;
        faces.push(end === 0 ? [center, base + m2, base + j] : [center, base + j, base + m2]);
        normals.push(dir);
      }
    });
    return { verts: verts, faces: faces, normals: normals, vertNormals: vertNormals };
  }

  function moveMesh(mesh, off) {
    return {
      verts: mesh.verts.map(function (v) { return add(v, off); }),
      faces: mesh.faces, normals: mesh.normals, vertNormals: mesh.vertNormals
    };
  }

  /* Phóng đều và xoay quanh trục đứng tại gốc tọa độ lưới. */
  function xfMesh(mesh, s, rotY) {
    var c = Math.cos(rad(rotY || 0)), sn = Math.sin(rad(rotY || 0));
    return {
      verts: mesh.verts.map(function (v) {
        return [(v[0] * c + v[2] * sn) * s, v[1] * s, (-v[0] * sn + v[2] * c) * s];
      }),
      faces: mesh.faces,
      normals: mesh.normals && mesh.normals.map(function (n) {
        return [n[0] * c + n[2] * sn, n[1], -n[0] * sn + n[2] * c];
      }),
      vertNormals: mesh.vertNormals && mesh.vertNormals.map(function (n) {
        return [n[0] * c + n[2] * sn, n[1], -n[0] * sn + n[2] * c];
      })
    };
  }

  /* Lưới dựng sẵn: đỉnh toạ độ world, pháp tuyến mặt & đỉnh để tô mượt.
     finish: "faceted" (khối phẳng), "smooth" (trụ/nón), "sphere" (tô giải tích).
     Lưới tự cung cấp pháp tuyến (lathe/tube) thì giữ nguyên, không suy từ pivot. */
  function part(mesh, pos, color, spec, finish, aux) {
    var world = mesh.verts.map(function (v) { return add(v, pos); });
    var minX = Infinity, minY = Infinity, minZ = Infinity;
    var maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    world.forEach(function (v) {
      minX = Math.min(minX, v[0]); maxX = Math.max(maxX, v[0]);
      minY = Math.min(minY, v[1]); maxY = Math.max(maxY, v[1]);
      minZ = Math.min(minZ, v[2]); maxZ = Math.max(maxZ, v[2]);
    });
    var pivot = [(minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2];
    var given = !!(mesh.normals || mesh.vertNormals);

    var faceNormals = [], faceCentroids = [];
    var vertNormals = mesh.vertNormals
      ? mesh.vertNormals.map(function (n) { return n.slice(); })
      : world.map(function () { return [0, 0, 0]; });
    mesh.faces.forEach(function (face, fi) {
      var c = centroidOf(world, face);
      faceCentroids.push(c);
      var n = mesh.normals ? mesh.normals[fi] : faceNormalAt(world, face);
      if (!n || length(n) < 1e-6) { faceNormals.push(null); return; }
      n = normalize(n);
      if (!given && dot(n, sub(c, pivot)) < 0) n = mul(n, -1);
      faceNormals.push(n);
      if (!mesh.vertNormals) face.forEach(function (i) { vertNormals[i] = add(vertNormals[i], n); });
    });
    vertNormals = vertNormals.map(function (n) { return normalize(n); });

    return {
      mesh: mesh,
      pos: pos,
      color: color,
      finish: finish || "faceted",
      spec: spec == null ? 0.14 : spec,
      aux: !!aux,
      world: world,
      pivot: pivot,
      faceNormals: faceNormals,
      faceCentroids: faceCentroids,
      vertNormals: vertNormals,
      baseRadius: Math.max(maxX - minX, maxZ - minZ) / 2,
      height: maxY - minY
    };
  }

  var G = GROUND_Y;
  var PLASTER = "#F0E6D4";
  var COMPOSITIONS = {
    cube: {
      label: "Khối lập phương",
      note: "Ba mặt nhìn thấy có độ dài cạnh ngắn dần theo phối cảnh. Kẻ trục đứng ở giữa trước, rồi mới mở rộng sang hai bên.",
      parts: [part(boxMesh(1.7, 1.7, 1.7), [0, G + 0.85, 0], PLASTER, 0.1)]
    },
    box: {
      label: "Khối hộp chữ nhật",
      note: "So sánh tỉ lệ cao – rộng – sâu bằng cách kéo các cạnh song song về điểm tụ, đừng vẽ ba mặt bằng nhau.",
      parts: [part(boxMesh(2.2, 1.3, 1.6), [0, G + 0.65, 0], PLASTER, 0.1)]
    },
    sphere: {
      label: "Khối cầu",
      note: "Vẽ đường tròn bao, hai trục elip rồi chia múi sáng tối. Giới hạn sáng tối dịch về phía nguồn sáng.",
      parts: [part(sphereMesh(0.95, 34, 18), [0, G + 0.95, 0], PLASTER, 0.55, "sphere")]
    },
    cylinder: {
      label: "Khối trụ",
      note: "Hai đáy là elip: đáy gần cong hơn đáy xa. Kiểm tra trục đứng luôn vuông góc mặt bàn.",
      parts: [part(cylinderMesh(0.8, 2, 44), [0, G + 1, 0], PLASTER, 0.3, "smooth")]
    },
    cone: {
      label: "Khối nón",
      note: "Đỉnh nón nằm trên trục đi qua tâm đáy. Đáy elip gần người vẽ cần cong rõ hơn phần xa.",
      parts: [part(coneMesh(0.85, 1.9, 44), [0, G + 0.95, 0], PLASTER, 0.3, "smooth")]
    },
    pyramid: {
      label: "Khối chóp tam giác đều",
      note: "Xác định tâm đáy trước, từ đó dựng chiều cao. Các cạnh bên hội tụ về cùng một đỉnh.",
      parts: [part(pyramidMesh(1.9, 1.8), [0, G + 0.9, 0], PLASTER, 0.12)]
    },
    still2a: {
      label: "Tĩnh vật: hộp + cầu",
      note: "So sánh chiều cao hai vật bằng thước kẻ ảo, chú ý vật nào che khuất vật nào ở góc nhìn đang chọn.",
      parts: [
        part(boxMesh(1.45, 1.45, 1.45), [-0.9, G + 0.72, 0.15], PLASTER, 0.1),
        part(sphereMesh(0.8, 34, 18), [0.85, G + 0.8, -0.45], "#E4D6BE", 0.5, "sphere")
      ]
    },
    still2b: {
      label: "Tĩnh vật: trụ + cầu",
      note: "Trụ cao – cầu thấp là cặp so sánh kinh điển. Tìm điểm chạm chung rồi mới vẽ bóng đổ nối liền hai vật.",
      parts: [
        part(cylinderMesh(0.7, 1.9, 44), [-0.78, G + 0.95, -0.2], PLASTER, 0.3, "smooth"),
        part(sphereMesh(0.85, 34, 18), [0.92, G + 0.85, 0.35], "#E4D6BE", 0.5, "sphere")
      ]
    },
    still3: {
      label: "Tĩnh vật: ba khối",
      note: "Dựng khung bao chung cho cả nhóm trước khi chia từng vật. Giữ tương quan: vật gần đậm và sắc nét hơn.",
      parts: [
        part(boxMesh(1.5, 1.15, 1.35), [-1.05, G + 0.58, 0.3], PLASTER, 0.1),
        part(cylinderMesh(0.52, 1.85, 44), [0.1, G + 0.93, -0.45], "#EADCC4", 0.28, "smooth"),
        part(coneMesh(0.6, 1.5, 44), [1.12, G + 0.75, 0.35], "#E4D6BE", 0.28, "smooth")
      ]
    },
    arrange: {
      label: "Tự xếp: hoa quả & bình",
      note: "Chọn vật trong bảng Thêm vật vào bàn, rồi kéo vật ngay trên bàn để xếp lại. Bắt đầu bằng một bình cao làm tâm điểm, sau đó đặt mấy quả thấp quanh nó.",
      parts: []
    }
  };

  /* ---------- Thư viện hoa quả & bình hoa cho chế độ Tự xếp ---------- */

  var F = 26;   /* số múi của mặt tròn xoay nhỏ */
  var FRUIT = "#B8452F";

  var APPLE_MESH = latheMesh([
    [0, 0.03], [0.18, 0.02], [0.33, 0.09], [0.42, 0.22], [0.43, 0.38],
    [0.36, 0.55], [0.24, 0.66], [0.13, 0.70], [0.07, 0.67], [0, 0.62]
  ], F);
  var PEAR_MESH = latheMesh([
    [0, 0.02], [0.16, 0.02], [0.29, 0.10], [0.34, 0.24], [0.30, 0.40],
    [0.24, 0.52], [0.20, 0.64], [0.16, 0.76], [0.10, 0.86], [0.04, 0.90], [0, 0.88]
  ], F);
  var LEMON_MESH = latheMesh([
    [0, 0.05], [0.12, 0.04], [0.24, 0.12], [0.30, 0.26], [0.28, 0.42],
    [0.18, 0.54], [0.07, 0.60], [0, 0.62]
  ], F);
  var VASE_ROUND_MESH = latheMesh([
    [0.18, 0], [0.30, 0.03], [0.41, 0.15], [0.45, 0.32], [0.41, 0.50],
    [0.30, 0.64], [0.23, 0.73], [0.22, 0.81], [0.26, 0.87]
  ], 34, [{ level: 0, dir: -1 }, { level: 8, dir: 1 }]);
  var VASE_TALL_MESH = latheMesh([
    [0.16, 0], [0.23, 0.04], [0.21, 0.24], [0.25, 0.55], [0.22, 0.76],
    [0.18, 0.88], [0.23, 0.96]
  ], 30, [{ level: 0, dir: -1 }, { level: 6, dir: 1 }]);
  var BOTTLE_MESH = latheMesh([
    [0.18, 0], [0.27, 0.02], [0.29, 0.18], [0.26, 0.41], [0.16, 0.56],
    [0.10, 0.65], [0.09, 0.87], [0.12, 0.94], [0.10, 0.97]
  ], 30, [{ level: 0, dir: -1 }, { level: 8, dir: 1 }]);
  var JUG_MESH = latheMesh([
    [0.22, 0], [0.34, 0.03], [0.44, 0.21], [0.42, 0.43], [0.30, 0.61],
    [0.22, 0.73], [0.21, 0.87], [0.26, 0.97]
  ], 32, [{ level: 0, dir: -1 }, { level: 7, dir: 1 }]);

  function stemMesh(top, bend, r0, r1) {
    return tubeMesh([
      [0, 0, 0], [bend[0] * 0.4, top[1] * 0.45, bend[2] * 0.4],
      [bend[0] * 0.8, top[1] * 0.8, bend[2] * 0.8], top
    ], [r0, (r0 + r1) / 2, (r0 + r1) / 2, r1], 9);
  }

  var GRAPES = [
    [-0.14, 0.34, 0.06], [0.02, 0.36, 0.12], [0.16, 0.33, -0.02], [-0.02, 0.32, -0.14],
    [-0.17, 0.23, -0.10], [0.10, 0.25, 0.15], [0.03, 0.23, -0.07], [0.20, 0.22, 0.04],
    [-0.08, 0.24, 0.16], [-0.10, 0.12, 0.02], [0.08, 0.12, -0.10], [-0.01, 0.13, 0.11],
    [0.14, 0.12, 0.10]
  ];

  var OBJECTS = {
    apple: {
      label: "Quả táo", group: "fruit", swatch: "#B8452F", foot: 0.44, h: 0.92,
      pieces: [
        { mesh: APPLE_MESH, color: FRUIT, spec: 0.55, finish: "smooth" },
        { mesh: stemMesh([0.02, 0.92, 0.01], [0.05, 0, 0.02], 0.028, 0.016), at: [0, 0.60, 0], color: "#6E4A28", spec: 0.18, finish: "smooth", aux: true },
        { mesh: moveMesh(boxMesh(0.22, 0.014, 0.12), [0.14, 0.76, 0.05]), color: "#5B7A2E", spec: 0.3, aux: true }
      ]
    },
    orange: {
      label: "Quả cam", group: "fruit", swatch: "#D9822B", foot: 0.40, h: 0.82,
      pieces: [
        { mesh: sphereMesh(0.40, 30, 16), at: [0, 0.40, 0], color: "#D9822B", spec: 0.6, finish: "sphere" },
        { mesh: moveMesh(coneMesh(0.055, 0.06, 12), [0, 0.82, 0]), color: "#8E6A22", spec: 0.2, aux: true }
      ]
    },
    pear: {
      label: "Quả lê", group: "fruit", swatch: "#A8A24B", foot: 0.34, h: 0.98,
      pieces: [
        { mesh: PEAR_MESH, color: "#A9A24C", spec: 0.45, finish: "smooth" },
        { mesh: stemMesh([0.01, 0.20, 0], [0.06, 0, 0.03], 0.022, 0.014), at: [0, 0.86, 0], color: "#6E4A28", spec: 0.18, finish: "smooth", aux: true }
      ]
    },
    banana: {
      label: "Quả chuối", group: "fruit", swatch: "#E0B93C", foot: 0.50, h: 0.24,
      pieces: [
        {
          mesh: tubeMesh([
            [-0.46, 0.06, 0], [-0.24, 0.14, 0.04], [0, 0.17, 0.05], [0.24, 0.13, 0.02], [0.46, 0.05, 0]
          ], [0.045, 0.10, 0.11, 0.095, 0.04], 11),
          color: "#E0B93C", spec: 0.42, finish: "smooth"
        }
      ]
    },
    lemon: {
      label: "Quả chanh", group: "fruit", swatch: "#DCC94E", foot: 0.30, h: 0.66,
      pieces: [
        { mesh: LEMON_MESH, color: "#DCC94E", spec: 0.5, finish: "smooth" },
        { mesh: moveMesh(sphereMesh(0.045, 12, 8), [0, 0.63, 0]), color: "#C9B83C", spec: 0.4, aux: true }
      ]
    },
    grapes: {
      label: "Chùm nho", group: "fruit", swatch: "#6B4B8A", foot: 0.30, h: 0.50,
      pieces: GRAPES.map(function (c, i) {
        return {
          mesh: sphereMesh(0.115, 18, 12), at: c, color: i === 0 ? "#6B4B8A" : "#5E4079",
          spec: 0.62, finish: "sphere", aux: i !== 0
        };
      }).concat([{
        mesh: stemMesh([0.02, 0.20, 0], [0.10, 0, 0.06], 0.026, 0.014), at: [0, 0.34, 0],
        color: "#6E4A28", spec: 0.16, finish: "smooth", aux: true
      }])
    },
    vaseRound: {
      label: "Bình hoa tròn", group: "vessel", swatch: "#DDD3C2", foot: 0.45, h: 1.20,
      pieces: [
        { mesh: VASE_ROUND_MESH, color: "#DFD5C4", spec: 0.34, finish: "smooth" },
        { mesh: cylinderMesh(0.18, 0.04, 28), at: [0, 0.86, 0], color: "#5C4A38", spec: 0.12, finish: "smooth", aux: true },
        { mesh: stemMesh([0.08, 0.24, 0.04], [0.20, 0, 0.09], 0.022, 0.016), at: [-0.04, 0.86, 0], color: "#4F6B25", spec: 0.2, finish: "smooth", aux: true },
        { mesh: sphereMesh(0.10, 16, 10), at: [0.04, 1.10, 0.04], color: "#C2410C", spec: 0.5, finish: "sphere", aux: true },
        { mesh: stemMesh([-0.05, 0.19, -0.07], [-0.22, 0, -0.12], 0.022, 0.016), at: [0.03, 0.86, -0.02], color: "#4F6B25", spec: 0.2, finish: "smooth", aux: true },
        { mesh: sphereMesh(0.09, 16, 10), at: [-0.02, 1.05, -0.09], color: "#D9A441", spec: 0.5, finish: "sphere", aux: true },
        { mesh: stemMesh([0.02, 0.15, 0.09], [0.02, 0, 0.24], 0.02, 0.014), at: [0, 0.86, 0.02], color: "#4F6B25", spec: 0.2, finish: "smooth", aux: true },
        { mesh: sphereMesh(0.085, 16, 10), at: [0.02, 1.01, 0.11], color: "#8E4A6B", spec: 0.5, finish: "sphere", aux: true }
      ]
    },
    vaseTall: {
      label: "Lọ cao", group: "vessel", swatch: "#C9D3DC", foot: 0.23, h: 1.00,
      pieces: [
        { mesh: VASE_TALL_MESH, color: "#CBD5DE", spec: 0.42, finish: "smooth" },
        { mesh: cylinderMesh(0.17, 0.04, 26), at: [0, 0.95, 0], color: "#4E5C6A", spec: 0.14, finish: "smooth", aux: true }
      ]
    },
    bottle: {
      label: "Chai thủy tinh", group: "vessel", swatch: "#7E9AA6", foot: 0.29, h: 1.02,
      pieces: [
        { mesh: BOTTLE_MESH, color: "#7E9AA6", spec: 0.7, finish: "smooth" },
        { mesh: moveMesh(cylinderMesh(0.055, 0.06, 16), [0, 1.00, 0]), color: "#4A5A62", spec: 0.5, finish: "smooth", aux: true }
      ]
    },
    jug: {
      label: "Bình có quai", group: "vessel", swatch: "#D9C7A9", foot: 0.44, h: 0.97,
      pieces: [
        { mesh: JUG_MESH, color: "#DCCBAA", spec: 0.36, finish: "smooth" },
        {
          mesh: tubeMesh([[0.40, 0.30, 0], [0.62, 0.40, 0], [0.63, 0.64, 0], [0.40, 0.74, 0]],
            [0.05, 0.062, 0.062, 0.048], 10),
          color: "#D3C09E", spec: 0.36, finish: "smooth", aux: true
        },
        { mesh: cylinderMesh(0.20, 0.04, 28), at: [0, 0.95, 0], color: "#6B5B47", spec: 0.14, finish: "smooth", aux: true }
      ]
    }
  };

  var SAMPLE_ITEMS = [
    { obj: "vaseRound", x: -0.75, z: -0.45, s: 1, rot: 12 },
    { obj: "apple", x: 0.30, z: 0.20, s: 1, rot: 40 },
    { obj: "orange", x: 0.95, z: -0.25, s: 1, rot: 0 },
    { obj: "pear", x: -0.15, z: 0.62, s: 1, rot: 0 },
    { obj: "banana", x: 0.72, z: 0.92, s: 1, rot: 28 }
  ];

  /* ---------- Trạng thái bàn xếp của học sinh ---------- */

  var arrangeCache = null;

  function touchArrange() { arrangeCache = null; }

  function yawVec(v, deg, s) {
    var c = Math.cos(rad(deg || 0)), sn = Math.sin(rad(deg || 0));
    return [(v[0] * c + v[2] * sn) * s, v[1] * s, (-v[0] * sn + v[2] * c) * s];
  }

  function piecePart(p, it) {
    var mesh = xfMesh(p.mesh, it.s, it.rot);
    var at = yawVec(p.at || [0, 0, 0], it.rot, it.s);
    var partObj = part(mesh, [it.x + at[0], GROUND_Y + at[1], it.z + at[2]], p.color, p.spec, p.finish, p.aux);
    partObj.item = it;
    return partObj;
  }

  function arrangementParts() {
    if (arrangeCache) return arrangeCache;
    var out = [];
    scene.items.forEach(function (it) {
      var def = OBJECTS[it.obj];
      if (!def) return;
      it.h = def.h * it.s;
      it.foot = def.foot * it.s;
      def.pieces.forEach(function (p, i) {
        var partObj = piecePart(p, it);
        if (i === 0) { partObj.itemH = it.h; partObj.footR = it.foot; }
        out.push(partObj);
      });
    });
    arrangeCache = out;
    return out;
  }

  function activeParts() {
    return scene.key === "arrange" ? arrangementParts() : COMPOSITIONS[scene.key].parts;
  }

  function selectedItem() {
    for (var i = 0; i < scene.items.length; i++) {
      if (scene.items[i].id === scene.selected) return scene.items[i];
    }
    return null;
  }

  var SPOTS = [
    [0.95, 0.5], [-0.95, 0.55], [1.3, -0.2], [-1.3, -0.25], [0.1, 0.95],
    [0.05, -0.95], [1.65, 0.35], [-1.65, 0.4], [0.6, -0.7], [-0.6, 0.9]
  ];

  function freeSpot(def) {
    for (var i = 0; i < SPOTS.length; i++) {
      var p = SPOTS[i];
      var clear = scene.items.every(function (it) {
        var need = (OBJECTS[it.obj].foot + def.foot) * 1.08;
        return Math.sqrt((p[0] - it.x) * (p[0] - it.x) + (p[1] - it.z) * (p[1] - it.z)) > need;
      });
      if (clear) return p;
    }
    return SPOTS[0];
  }

  function addItem(objId, x, z) {
    var def = OBJECTS[objId];
    if (!def) return null;
    var spot = (x == null) ? freeSpot(def) : [x, z];
    var it = {
      id: uidSeq++, obj: objId,
      x: clamp(spot[0], -2.4, 2.4), z: clamp(spot[1], -2.4, 2.4),
      s: 1, rot: 0, h: def.h, foot: def.foot
    };
    scene.items.push(it);
    scene.selected = it.id;
    touchArrange();
    return it;
  }

  function removeItem(id) {
    scene.items = scene.items.filter(function (it) { return it.id !== id; });
    if (scene.selected === id) {
      scene.selected = scene.items.length ? scene.items[scene.items.length - 1].id : 0;
    }
    touchArrange();
  }

  /* ---------- Máy ảnh & phép chiếu ---------- */

  var canvas, ctx, readoutEl, noteEl, coachEl;
  var viewW = 760, viewH = 500;
  var rafId = 0;
  var drag = null;

  function buildCamera() {
    var yaw = rad(scene.yaw);
    var pitch = rad(clamp(scene.pitch, 2, 84));
    var dir = [Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)];
    var f = mul(dir, -1);
    var r = normalize(cross(f, [0, 1, 0]));
    var u = cross(r, f);
    return { eye: mul(dir, scene.dist), f: f, r: r, u: u };
  }

  function toView(cam, p) {
    var d = sub(p, cam.eye);
    return [dot(d, cam.r), dot(d, cam.u), dot(d, cam.f)];
  }

  function projectPoint(v) {
    var k = (viewH * 1.42 * scene.zoom) / v[2];
    return [viewW / 2 + v[0] * k, viewH * 0.47 - v[1] * k];
  }

  function projectPoly(viewPts) {
    var clipped = [], i, a, b;
    for (i = 0; i < viewPts.length; i++) {
      a = viewPts[i];
      b = viewPts[(i + 1) % viewPts.length];
      var aIn = a[2] > NEAR;
      var bIn = b[2] > NEAR;
      if (aIn) clipped.push(a);
      if (aIn !== bIn) {
        var t = (NEAR - a[2]) / (b[2] - a[2]);
        clipped.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]);
      }
    }
    if (clipped.length < 3) return null;
    return clipped.map(projectPoint);
  }

  function projectSegment(cam, p0, p1) {
    var a = toView(cam, p0), b = toView(cam, p1);
    if (a[2] <= NEAR && b[2] <= NEAR) return null;
    if (a[2] <= NEAR || b[2] <= NEAR) {
      var t = (NEAR - a[2]) / (b[2] - a[2]);
      var hit = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR];
      if (a[2] <= NEAR) a = hit; else b = hit;
    }
    return [projectPoint(a), projectPoint(b)];
  }

  function lightVector() {
    var az = rad(scene.lightAz), el = rad(scene.lightEl);
    return [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
  }

  /* ---------- Tô màu ---------- */

  function hexRgb(hex) {
    return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  }

  /* k: độ sáng, warm: >0 mặt hứng sáng (ấm hơn), <0 mặt quay đi (xỉn lạnh) */
  function shade(color, k, warm) {
    var rgb = hexRgb(color);
    var t = warm || 0;
    var r = rgb[0] * k * (1 + 0.12 * t);
    var g = rgb[1] * k * (1 + 0.02 * t);
    var b = rgb[2] * k * (1 - 0.14 * t);
    if (scene.gray) {
      var lum = clamp(0.299 * r + 0.587 * g + 0.114 * b, 0, 255);
      return "rgb(" + Math.round(lum) + "," + Math.round(lum * 0.99) + "," + Math.round(lum * 0.97) + ")";
    }
    return "rgb(" + Math.round(clamp(r, 0, 255)) + "," +
      Math.round(clamp(g, 0, 255)) + "," +
      Math.round(clamp(b, 0, 255)) + ")";
  }

  function faceNormalAt(verts, face) {
    var n = [0, 0, 0];
    for (var i = 0; i < face.length; i++) {
      var a = verts[face[i]], b = verts[face[(i + 1) % face.length]];
      n[0] += (a[1] - b[1]) * (a[2] + b[2]);
      n[1] += (a[2] - b[2]) * (a[0] + b[0]);
      n[2] += (a[0] - b[0]) * (a[1] + b[1]);
    }
    return mul(n, 0.5);
  }

  function centroidOf(verts, face) {
    var c = [0, 0, 0];
    face.forEach(function (idx) { c = add(c, verts[idx]); });
    return mul(c, 1 / face.length);
  }

  /* ---------- Đường bao lồi cho bóng đổ ---------- */

  function convexHull(points) {
    var pts = points.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    if (pts.length < 3) return pts;
    function turn(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lower = [], upper = [], i;
    for (i = 0; i < pts.length; i++) {
      while (lower.length >= 2 && turn(lower[lower.length - 2], lower[lower.length - 1], pts[i]) <= 0) lower.pop();
      lower.push(pts[i]);
    }
    for (i = pts.length - 1; i >= 0; i--) {
      while (upper.length >= 2 && turn(upper[upper.length - 2], upper[upper.length - 1], pts[i]) <= 0) upper.pop();
      upper.push(pts[i]);
    }
    lower.pop(); upper.pop();
    return lower.concat(upper);
  }

  function shadowPoints(partObj, light) {
    if (light[1] <= 0.06) return [];
    var pts = [];
    partObj.mesh.verts.forEach(function (v) {
      var p = add(v, partObj.pos);
      var t = (GROUND_Y - p[1]) / light[1];
      if (t > 26) t = 26;
      pts.push(add(p, mul(light, -t)));
    });
    return pts;
  }

  /* ---------- Vẽ ---------- */

  function polyPath(poly) {
    ctx.beginPath();
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (var i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
    ctx.closePath();
  }

  function drawBackdrop(cam, light) {
    var g = ctx.createLinearGradient(0, 0, 0, viewH);
    g.addColorStop(0, "#141b2c");
    g.addColorStop(0.62, "#232c45");
    g.addColorStop(1, "#2c3550");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, viewH);

    /* Quầng sáng nhẹ phía sau vật theo hướng đèn, giúp khối tách khỏi nền. */
    var lx = viewW / 2 + dot(light, cam.r) * viewW * 0.3;
    var ly = viewH * 0.42 - dot(light, cam.u) * viewH * 0.4;
    var halo = ctx.createRadialGradient(lx, ly, 0, lx, ly, Math.max(viewW, viewH) * 0.62);
    halo.addColorStop(0, "rgba(226, 205, 165, 0.2)");
    halo.addColorStop(1, "rgba(226, 205, 165, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  function drawTable(cam, light) {
    var half = 3.2;
    var top = [
      [-half, GROUND_Y, -half], [half, GROUND_Y, -half],
      [half, GROUND_Y, half], [-half, GROUND_Y, half]
    ];
    var viewTop = top.map(function (p) { return toView(cam, p); });
    var poly = projectPoly(viewTop);
    if (!poly) return;

    /* Cạnh dày của mặt bàn: hai điểm gần máy ảnh nhất hạ xuống dưới. */
    var order = viewTop.map(function (v, i) { return { i: i, z: v[2] }; }).sort(function (a, b) { return a.z - b.z; });
    var near = [order[0].i, order[1].i];
    var thickness = 0.42;
    var side = [top[near[0]], top[near[1]],
      [top[near[1]][0], top[near[1]][1] - thickness, top[near[1]][2]],
      [top[near[0]][0], top[near[0]][1] - thickness, top[near[0]][2]]]
      .map(function (p) { return toView(cam, p); });
    var sidePoly = projectPoly(side);

    polyPath(poly);
    var lit = clamp(0.55 + dot([0, 1, 0], light) * 0.5, 0.45, 1);
    var g = ctx.createLinearGradient(0, viewH * 0.34, 0, viewH);
    g.addColorStop(0, shade("#8f7c5d", lit * 1.08, 0.2));
    g.addColorStop(1, shade("#6d5c42", lit * 0.72, -0.15));
    ctx.fillStyle = g;
    ctx.fill();

    if (sidePoly) {
      polyPath(sidePoly);
      ctx.fillStyle = shade("#5a4a34", lit * 0.5, -0.2);
      ctx.fill();
      ctx.strokeStyle = "rgba(16, 12, 8, 0.55)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    ctx.save();
    polyPath(poly);
    ctx.clip();
    ctx.strokeStyle = "rgba(24, 18, 12, 0.14)";
    ctx.lineWidth = 1;
    for (var i = -3; i <= 3; i++) {
      var seg = projectSegment(cam, [i, GROUND_Y + 0.002, -half], [i, GROUND_Y + 0.002, half]);
      if (seg) { ctx.beginPath(); ctx.moveTo(seg[0][0], seg[0][1]); ctx.lineTo(seg[1][0], seg[1][1]); ctx.stroke(); }
      seg = projectSegment(cam, [-half, GROUND_Y + 0.002, i], [half, GROUND_Y + 0.002, i]);
      if (seg) { ctx.beginPath(); ctx.moveTo(seg[0][0], seg[0][1]); ctx.lineTo(seg[1][0], seg[1][1]); ctx.stroke(); }
    }
    ctx.restore();

    ctx.strokeStyle = "rgba(248, 236, 210, 0.4)";
    ctx.lineWidth = 1.2;
    polyPath(poly);
    ctx.stroke();
  }

  function shadowPolys(cam, parts, light) {
    var polys = [];
    parts.forEach(function (partObj) {
      var flat = shadowPoints(partObj, light)
        .map(function (p) { return toView(cam, p); })
        .filter(function (v) { return v[2] > NEAR; })
        .map(projectPoint);
      if (flat.length < 3) return;
      var hull = convexHull(flat);
      if (hull.length >= 3) polys.push(hull);
    });
    return polys;
  }

  function drawShadows(cam, parts, light) {
    var polys = shadowPolys(cam, parts, light);
    if (!polys.length) return;
    var strength = 0.14 + 0.3 * (1 - Math.min(1, scene.lightEl / 80));

    ctx.save();
    if (typeof ctx.filter === "string") ctx.filter = "blur(" + (5 + (80 - scene.lightEl) / 9).toFixed(1) + "px)";
    polys.forEach(function (poly) {
      polyPath(poly);
      ctx.fillStyle = "rgba(20, 14, 9, " + strength.toFixed(3) + ")";
      ctx.fill();
    });
    ctx.restore();

    /* Chỗ vật chạm mặt bàn luôn đậm nhất (bóng tiếp xúc). */
    parts.forEach(function (partObj) {
      if (partObj.aux) return;
      var rr = partObj.footR || partObj.baseRadius;
      var c = projectPoint(toView(cam, [partObj.pos[0], GROUND_Y + 0.012, partObj.pos[2]]));
      var edge = projectPoint(toView(cam, [partObj.pos[0] + rr, GROUND_Y + 0.012, partObj.pos[2]]));
      var rx = Math.max(10, Math.abs(edge[0] - c[0]) * 1.12);
      var ry = Math.max(3.5, rx * 0.3);
      ctx.save();
      ctx.translate(c[0], c[1]);
      ctx.scale(1, ry / rx);
      var g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, "rgba(14, 10, 6, 0.55)");
      g.addColorStop(0.55, "rgba(14, 10, 6, 0.24)");
      g.addColorStop(1, "rgba(14, 10, 6, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  /* Khối cầu tô giải tích: thay cụm đa giác bằng đĩa tròn có gradient hướng sáng,
     nhờ đó bỏ được vằn đa giác và đốm specular lẻ tẻ ở vùng cận sáng tối. */
  function sphereFace(partObj, cam, light) {
    var v = toView(cam, partObj.pos);
    if (v[2] <= NEAR) return null;
    var c = projectPoint(v);
    var pr = (viewH * 1.42 * scene.zoom * partObj.baseRadius) / v[2];
    if (!(pr > 1)) return null;

    var poly = [], i;
    for (i = 0; i < 72; i++) {
      var th = (i / 72) * Math.PI * 2;
      poly.push([c[0] + Math.cos(th) * pr, c[1] + Math.sin(th) * pr]);
    }
    var toEye = normalize(sub(cam.eye, partObj.pos));
    var h = normalize(add(light, toEye));
    var rim = [];
    for (i = 0; i < poly.length; i++) rim.push([poly[i], poly[(i + 1) % poly.length]]);

    return {
      face: {
        kind: "sphere",
        poly: poly,
        depth: v[2],
        color: partObj.color,
        pr: pr,
        spec: partObj.spec,
        mean: clamp(0.2 + 0.75 * Math.max(0, dot(light, toEye)), 0, 1.1),
        warm: dot(light, toEye) - 0.35,
        lp: projectPoint(toView(cam, add(partObj.pos, mul(light, partObj.baseRadius)))),
        sp: projectPoint(toView(cam, add(partObj.pos, mul(h, partObj.baseRadius)))),
        hl: Math.max(0, dot(light, h))
      },
      rim: rim
    };
  }

  /* Tô mượt theo pháp tuyến đỉnh; gom nét bao (silhouette) và nếp gãy (crease). */
  function collectFaces(cam, parts, light) {
    var faces = [], outlines = [], creases = [];
    parts.forEach(function (partObj) {
      if (partObj.finish === "sphere") {
        var s = sphereFace(partObj, cam, light);
        if (s) {
          faces.push(s.face);
          outlines = outlines.concat(s.rim);
        }
        return;
      }

      var smooth = partObj.finish === "smooth";
      var view = partObj.world.map(function (v) { return toView(cam, v); });
      var screen = view.map(projectPoint);
      var toEye = normalize(sub(cam.eye, partObj.pivot));
      var half = normalize(add(light, toEye));
      var edgeCount = {}, edgeSeg = {}, edgeFaces = {};

      partObj.mesh.faces.forEach(function (face, fi) {
        var n = partObj.faceNormals[fi];
        if (!n) return;
        if (dot(n, normalize(sub(cam.eye, partObj.faceCentroids[fi]))) <= 0.012) return;
        var pts = face.map(function (idx) { return view[idx]; });
        var poly = projectPoly(pts);
        if (!poly) return;

        var bright = face.map(function (idx) {
          var vn = partObj.vertNormals[idx];
          var ndl = Math.max(0, dot(vn, light));
          var spec = Math.pow(Math.max(0, dot(vn, half)), 26) * partObj.spec;
          var sky = 0.08 * (0.5 + 0.5 * vn[1]);
          return 0.14 + 0.95 * ndl + spec + sky;
        });
        var warm = Math.max(0, dot(n, light)) - 0.35;
        var depth = pts.reduce(function (sum, p) { return sum + p[2]; }, 0) / pts.length;
        faces.push({
          kind: "flat",
          poly: poly, bright: bright, depth: depth, smooth: smooth,
          color: partObj.color, warm: warm,
          mean: bright.reduce(function (sum, v) { return sum + v; }, 0) / bright.length
        });

        for (var e = 0; e < face.length; e++) {
          var a = face[e], b = face[(e + 1) % face.length];
          var key = Math.min(a, b) + "-" + Math.max(a, b);
          edgeCount[key] = (edgeCount[key] || 0) + 1;
          edgeSeg[key] = [screen[a], screen[b]];
          (edgeFaces[key] = edgeFaces[key] || []).push(fi);
        }
      });

      Object.keys(edgeCount).forEach(function (key) {
        if (edgeCount[key] === 1) {
          outlines.push(edgeSeg[key]);
        } else if (smooth) {
          var pair = edgeFaces[key];
          if (pair && pair.length === 2 &&
            dot(partObj.faceNormals[pair[0]], partObj.faceNormals[pair[1]]) < 0.62) creases.push(edgeSeg[key]);
        }
      });
    });
    faces.sort(function (a, b) { return b.depth - a.depth; });
    return { faces: faces, outlines: outlines, creases: creases };
  }

  function faceFill(f) {
    var lo = 0, hi = 0, i;
    for (i = 1; i < f.bright.length; i++) {
      if (f.bright[i] < f.bright[lo]) lo = i;
      if (f.bright[i] > f.bright[hi]) hi = i;
    }
    if (hi === lo || Math.abs(f.bright[hi] - f.bright[lo]) < 0.012) {
      return shade(f.color, f.mean, f.warm);
    }
    var a = f.poly[lo], b = f.poly[hi];
    var g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
    g.addColorStop(0, shade(f.color, f.bright[lo], f.warm * 0.6));
    g.addColorStop(1, shade(f.color, f.bright[hi], f.warm));
    return g;
  }

  function drawSphere(f) {
    polyPath(f.poly);
    var g = ctx.createRadialGradient(f.lp[0], f.lp[1], f.pr * 0.04, f.lp[0], f.lp[1], f.pr * 1.75);
    g.addColorStop(0, shade(f.color, 1.06, 0.9));
    g.addColorStop(0.24, shade(f.color, 0.92, 0.55));
    g.addColorStop(0.44, shade(f.color, 0.68, 0.15));
    g.addColorStop(0.62, shade(f.color, 0.42, -0.45));
    g.addColorStop(0.8, shade(f.color, 0.24, -0.9));
    g.addColorStop(1, shade(f.color, 0.32, -0.5));
    ctx.fillStyle = g;
    ctx.fill();

    var glow = clamp(f.spec * Math.pow(f.hl, 9) * 0.85, 0, 0.62);
    if (glow > 0.02) {
      var sr = f.pr * (0.1 + 0.16 * (1 - Math.pow(f.hl, 2)));
      var sg = ctx.createRadialGradient(f.sp[0], f.sp[1], 0, f.sp[0], f.sp[1], sr);
      sg.addColorStop(0, "rgba(255, 252, 240, " + glow.toFixed(3) + ")");
      sg.addColorStop(0.55, "rgba(255, 248, 232, " + (glow * 0.35).toFixed(3) + ")");
      sg.addColorStop(1, "rgba(255, 248, 232, 0)");
      ctx.save();
      polyPath(f.poly);
      ctx.clip();
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(f.sp[0], f.sp[1], sr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawFaces(faces) {
    ctx.lineJoin = "round";
    faces.forEach(function (f) {
      if (f.kind === "sphere") {
        drawSphere(f);
        return;
      }
      polyPath(f.poly);
      var fill = faceFill(f);
      ctx.fillStyle = fill;
      ctx.fill();
      if (f.smooth) {
        /* Bo kín khe anti-aliasing giữa các mặt lưới liền mạch. */
        ctx.strokeStyle = fill;
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (scene.edges) {
        ctx.strokeStyle = "rgba(22, 16, 10, " + (0.2 + 0.3 * (1 - Math.min(1.1, f.mean))).toFixed(3) + ")";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    });
  }

  function strokeSegs(segs, color, width) {
    if (!segs.length) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    segs.forEach(function (seg) {
      ctx.moveTo(seg[0][0], seg[0][1]);
      ctx.lineTo(seg[1][0], seg[1][1]);
    });
    ctx.stroke();
    ctx.restore();
  }

  function drawOutlines(outlines, creases) {
    if (scene.edges) strokeSegs(creases, "rgba(30, 22, 14, 0.5)", 1.1);
    strokeSegs(outlines, "rgba(14, 10, 6, 0.85)", 1.9);
  }

  function drawAxes(cam, parts) {
    ctx.save();
    ctx.strokeStyle = "rgba(198, 62, 40, 0.75)";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 4]);
    parts.forEach(function (partObj) {
      if (partObj.aux) return;
      var center = [partObj.pos[0], GROUND_Y, partObj.pos[2]];
      var top = GROUND_Y + (partObj.itemH || partObj.height);
      var axis = projectSegment(cam, center, [partObj.pos[0], top, partObj.pos[2]]);
      if (axis) { ctx.beginPath(); ctx.moveTo(axis[0][0], axis[0][1]); ctx.lineTo(axis[1][0], axis[1][1]); ctx.stroke(); }

      var ring = [], r = (partObj.footR || partObj.baseRadius) * 1.02;
      for (var i = 0; i <= 48; i++) {
        var th = (i / 48) * Math.PI * 2;
        ring.push(toView(cam, [center[0] + Math.cos(th) * r, GROUND_Y + 0.004, center[2] + Math.sin(th) * r]));
      }
      var poly = projectPoly(ring);
      if (poly) {
        ctx.beginPath();
        ctx.moveTo(poly[0][0], poly[0][1]);
        for (var j = 1; j < poly.length; j++) ctx.lineTo(poly[j][0], poly[j][1]);
        ctx.stroke();
      }
    });
    ctx.restore();
  }

  function drawLightGauge(cam, light) {
    var x = viewW - 76, y = 78, len = 42;
    var dir2d = normalize2([dot(light, cam.r), -dot(light, cam.u)]);
    var end = [x + dir2d[0] * len, y + dir2d[1] * len];
    var head = Math.atan2(end[1] - y, end[0] - x);

    ctx.save();
    ctx.strokeStyle = "rgba(240, 226, 196, 0.85)";
    ctx.fillStyle = "rgba(240, 226, 196, 0.85)";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(end[0], end[1]); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(end[0], end[1]);
    ctx.lineTo(end[0] - Math.cos(head - 0.4) * 9, end[1] - Math.sin(head - 0.4) * 9);
    ctx.lineTo(end[0] - Math.cos(head + 0.4) * 9, end[1] - Math.sin(head + 0.4) * 9);
    ctx.closePath(); ctx.fill();
    ctx.font = "600 11px Inter, sans-serif";
    ctx.fillText("Nguồn sáng", x - 34, y - 16);
    ctx.restore();
  }

  function normalize2(a) {
    var l = Math.sqrt(a[0] * a[0] + a[1] * a[1]);
    return l > 1e-6 ? [a[0] / l, a[1] / l] : [0, -1];
  }

  function groundDir(v) {
    var l = Math.sqrt(v[0] * v[0] + v[2] * v[2]);
    return l > 1e-6 ? [v[0] / l, 0, v[2] / l] : [0, 0, 1];
  }

  /* Đưa điểm trên canvas về vị trí trên mặt bàn (mặt phẳng y = GROUND_Y). */
  function groundPoint(cam, sx, sy) {
    var K = viewH * 1.42 * scene.zoom;
    var a = (sx - viewW / 2) / K, b = (viewH * 0.47 - sy) / K;
    var D = normalize(add(add(mul(cam.r, a), mul(cam.u, b)), cam.f));
    if (D[1] > -1e-4) return null;
    var t = (GROUND_Y - cam.eye[1]) / D[1];
    if (!(t > 0)) return null;
    return add(cam.eye, mul(D, t));
  }

  function segDist(px, py, a, b) {
    var vx = b[0] - a[0], vy = b[1] - a[1];
    var L = vx * vx + vy * vy;
    var t = L > 1e-6 ? clamp(((px - a[0]) * vx + (py - a[1]) * vy) / L, 0, 1) : 0;
    var dx = px - (a[0] + vx * t), dy = py - (a[1] + vy * t);
    return Math.sqrt(dx * dx + dy * dy);
  }

  /* Chọn vật theo nét bao dựng đứng từ đáy tới đỉnh của vật. */
  function itemAtScreen(cam, mx, my) {
    var best = null, bestDepth = Infinity;
    scene.items.forEach(function (it) {
      var base = toView(cam, [it.x, GROUND_Y + 0.02, it.z]);
      if (base[2] <= NEAR) return;
      var p0 = projectPoint(base);
      var p1 = projectPoint(toView(cam, [it.x, GROUND_Y + Math.max(0.18, it.h), it.z]));
      var footPx = Math.max(18, Math.abs(projectPoint(toView(cam, [it.x + it.foot, GROUND_Y + 0.02, it.z]))[0] - p0[0]));
      if (segDist(mx, my, p0, p1) > footPx * 1.12) return;
      if (base[2] < bestDepth) { best = it; bestDepth = base[2]; }
    });
    return best;
  }

  function drawSelection(cam) {
    if (scene.key !== "arrange") return;
    var it = selectedItem();
    if (!it) return;
    var pts = [], i;
    for (i = 0; i <= 44; i++) {
      var th = (i / 44) * Math.PI * 2;
      var v = toView(cam, [it.x + Math.cos(th) * it.foot * 1.2, GROUND_Y + 0.008, it.z + Math.sin(th) * it.foot * 1.2]);
      if (v[2] > NEAR) pts.push(projectPoint(v));
    }
    if (pts.length < 3) return;
    ctx.save();
    ctx.strokeStyle = "rgba(242, 198, 104, 0.95)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    if (!ctx) return;
    var parts = activeParts();
    var cam = buildCamera();
    var light = lightVector();
    drawBackdrop(cam, light);
    drawTable(cam, light);
    if (scene.shadow) drawShadows(cam, parts, light);
    var built = collectFaces(cam, parts, light);
    drawFaces(built.faces);
    drawOutlines(built.outlines, built.creases);
    if (scene.axes) drawAxes(cam, parts);
    drawSelection(cam);
    drawLightGauge(cam, light);
  }

  /* ---------- Giao diện ---------- */

  function $(id) { return document.getElementById(id); }

  function syncControls() {
    setRange("sp-yaw", scene.yaw, "sp-yaw-val", Math.round(scene.yaw) + "°");
    setRange("sp-pitch", scene.pitch, "sp-pitch-val", Math.round(scene.pitch) + "°");
    setRange("sp-zoom", Math.round(scene.zoom * 100), "sp-zoom-val", Math.round(scene.zoom * 100) + "%");
    setRange("sp-dist", scene.dist, "sp-dist-val", scene.dist.toFixed(1) + "×");
    setRange("sp-light-az", scene.lightAz, "sp-light-az-val", Math.round(scene.lightAz) + "°");
    setRange("sp-light-el", scene.lightEl, "sp-light-el-val", Math.round(scene.lightEl) + "°");
    updateReadout();
    updateCoach();
    updateArrangeNote();
    syncItemPanel();
  }

  function setRange(id, value, labelId, text) {
    var input = $(id);
    if (input) input.value = value;
    var label = $(labelId);
    if (label) label.textContent = text;
  }

  function updateReadout() {
    if (!readoutEl) return;
    var cam = buildCamera();
    var L = lightVector();
    var hand = dot(L, cam.r) < 0 ? "trái" : "phải";
    var side = dot(L, cam.f) < 0 ? "chiếu từ trước" : "chiếu từ sau";
    var ratio = 1 / Math.tan(rad(clamp(scene.lightEl, 8, 80)));
    var tally = scene.key === "arrange" ? " · " + scene.items.length + " vật trên bàn" : "";
    readoutEl.textContent = "Xoay " + Math.round(scene.yaw) + "° · cao độ máy " + Math.round(scene.pitch) +
      "° · zoom " + Math.round(scene.zoom * 100) + "%" + tally + " · sáng " + hand + ", " + side +
      ", nâng " + Math.round(scene.lightEl) + "° · bóng dài " + ratio.toFixed(1) + "× chiều cao vật.";
  }

  var BOX_NORMALS = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];

  function depthOf(cam, it) {
    return dot(sub([it.x, GROUND_Y, it.z], cam.eye), cam.f);
  }

  function arrangeCoach(cam, fixes, good) {
    var items = scene.items;
    if (!items.length) {
      fixes.push("Bàn đang trống — chọn bình hoặc quả ở bảng Thêm vật vào bàn, kéo trên bàn để xếp.");
      return;
    }
    if (items.length < 3) {
      fixes.push("Mới " + items.length + " vật — nhóm tĩnh vật thường cần 3 đến 5 vật cao thấp khác nhau.");
    }
    var vessels = items.filter(function (it) { return OBJECTS[it.obj].group === "vessel"; }).length;
    if (!vessels) fixes.push("Chưa có bình, lọ hay chai — thêm một vật cao làm tâm điểm cho nhóm.");

    if (items.length > 1) {
      var near = null, nearDist = Infinity, i, j;
      for (i = 0; i < items.length; i++) {
        for (j = i + 1; j < items.length; j++) {
          var a = items[i], b = items[j];
          var gap = Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z)) - (a.foot + b.foot);
          if (gap < nearDist) { nearDist = gap; near = [a, b]; }
        }
      }
      if (nearDist < -0.2) {
        fixes.push("Có hai vật lồng hẳn vào nhau — nới ra để mỗi vật còn đọc được nét bao của mình.");
      } else if (nearDist < 0.02) {
        good.push("Các vật kề nhau vừa phải: vẽ được nét bao chung của nhóm mà vẫn tách từng vật.");
      }
      var hi = items[0], lo = items[0];
      items.forEach(function (it) { if (it.h > hi.h) hi = it; if (it.h < lo.h) lo = it; });
      if (hi.h / lo.h < 1.5) fixes.push("Các vật gần bằng nhau về cao độ — chỉnh Cỡ hoặc thêm vật thấp để nhóm có nhịp.");
      else good.push("Cao nhất là " + OBJECTS[hi.obj].label.toLowerCase() + ", thấp nhất là " +
        OBJECTS[lo.obj].label.toLowerCase() + " (tỉ lệ " + (hi.h / lo.h).toFixed(1) + "×) — dựng khung bao theo nhịp đó.");

      var front = items[0];
      items.forEach(function (it) { if (depthOf(cam, it) < depthOf(cam, front)) front = it; });
      if (front.h > 1.1) fixes.push("Vật cao nhất đang đứng trước mặt cả nhóm — lùi nó ra sau để hở các vật thấp.");
      else good.push("Vật thấp ở trước, vật cao ở sau: nhóm đã có tương quan trước – sau.");
    }
  }

  function updateCoach() {
    if (!coachEl) return;
    var cam = buildCamera();
    var L = lightVector();
    var arrange = scene.key === "arrange";
    var fixes = [], good = [];
    var rel = ((Math.round(scene.yaw) % 90) + 90) % 90;
    var off = Math.min(rel, 90 - rel);

    if (arrange) {
      arrangeCoach(cam, fixes, good);
      if (off < 10) fixes.push("Góc nhìn gần chính diện nên các vật đè lên nhau — xoay ra 3/4 để tách trước sau.");
      else good.push(off < 26 ? "Góc nhìn mới nghiêng nhẹ, vật sau còn che vật trước — xoay tiếp ra 3/4." :
        "Góc 3/4 đang ổn: các vật tách nhau rõ nên khung hình có chiều sâu.");
    } else {
      if (off < 10) fixes.push("Góc nhìn gần chính diện: hai mặt khối chồng nhau, hình dễ dẹt — xoay về 3/4.");
      else if (off < 26) fixes.push("Góc nghiêng " + Math.round(off) + "° mới mở một mặt khối — xoay tiếp để thấy hai mặt.");
      else good.push("Đang ở góc 3/4 tốt: hai mặt khối hiện cùng lúc nên hình có chiều sâu.");
    }

    if (scene.pitch < 8) fixes.push("Cao độ dưới 8° làm elip đáy gần như thẳng, khó ước lòng bình — nâng lên 18–22°.");
    else if (scene.pitch > 50) fixes.push("Nhìn từ trên cao: elip đáy mở rộng, khối thiên về mặt bằng thay vì dựng đứng.");
    else good.push("Elip đáy mở khoảng " + Math.round(Math.sin(rad(scene.pitch)) * 100) + "% — đủ để kẻ trục đứng và tâm đáy.");

    var horiz = Math.sqrt(L[0] * L[0] + L[2] * L[2]) || 1;
    var h = [L[0] / horiz, 0, L[2] / horiz];
    var frontal = Math.abs(dot(h, groundDir(cam.f)));

    if (arrange) {
      if (frontal > 0.86) fixes.push("Đèn chiếu gần theo trục nhìn nên mọi vật thiếu diện tối bên — xoay Hướng nguồn sáng ~40°.");
      else good.push("Sáng xiên từ " + (dot(h, groundDir(cam.r)) < 0 ? "trái" : "phải") +
        ", mỗi vật có một diện sáng và một diện tối rõ — kẻ ranh giới sáng tối từng vật một.");
      if (scene.lightEl > 60) fixes.push("Đèn cao " + Math.round(scene.lightEl) + "° nên bóng ngắn — hạ xuống ~15° để đọc hướng bóng.");
    } else {
      var dim = 1, bright = -1, brightNormal = h, seen = 0;
      BOX_NORMALS.forEach(function (n) {
        if (dot(n, cam.f) >= 0) return;
        var v = Math.max(0, dot(h, n));
        seen += 1;
        if (v < dim) dim = v;
        if (v > bright) { bright = v; brightNormal = n; }
      });
      var spread = seen > 1 ? bright - dim : 0;
      if (seen < 2) good.push("Đèn nâng " + Math.round(scene.lightEl) + "° nên bóng đổ dài ~" +
        (1 / Math.tan(rad(clamp(scene.lightEl, 8, 80)))).toFixed(1) + "× chiều cao khối.");
      else if (spread < 0.35) fixes.push("Sáng phủ đều, các mặt chưa tách bậc — kéo Hướng nguồn sáng lệch ~40° ra khỏi trục nhìn.");
      else {
        var sideName = dot(brightNormal, cam.r) < 0 ? "trái" : "phải";
        good.push("Diện sáng nhất ở " + sideName + ", sáng hơn diện tối " + Math.round(spread * 100) +
          "% — kẻ ranh giới sáng–tối trước khi tán đậm.");
        if (scene.lightEl > 60) fixes.push("Đèn cao " + Math.round(scene.lightEl) + "° nên bóng ngắn — hạ xuống ~15° để đọc hướng bóng.");
      }
    }
    if (!scene.shadow) fixes.push("Bóng đổ đang tắt — bật lại để thấy bóng chạy ngược hướng sáng.");
    if (scene.gray) fixes.push("Thang xám đang bật: nếu hai mặt vẫn tách hai bậc thì hình đã có khối.");

    coachEl.textContent = fixes.concat(good).slice(0, 3).join(" ");
  }

  function buildShapePills(host) {
    host.innerHTML = Object.keys(COMPOSITIONS).map(function (key) {
      return '<button type="button" class="sv-tool-btn' + (key === scene.key ? " is-active" : "") +
        '" data-shape="' + key + '" aria-pressed="' + (key === scene.key) + '">' +
        escapeHtml(COMPOSITIONS[key].label) + "</button>";
    }).join("");
  }

  function buildViewPills(host) {
    host.innerHTML = VIEWS.map(function (v) {
      return '<button type="button" class="sv-tool-btn sp-view-btn" data-view="' + v.id + '">' + escapeHtml(v.label) + "</button>";
    }).join("");
  }

  function buildPalette(host) {
    var groups = [{ id: "fruit", label: "Hoa quả" }, { id: "vessel", label: "Bình, lọ" }];
    host.innerHTML = groups.map(function (g) {
      var btns = Object.keys(OBJECTS).filter(function (k) {
        return OBJECTS[k].group === g.id;
      }).map(function (k) {
        return '<button type="button" class="sv-tool-btn sp-obj" data-obj="' + k + '">' +
          '<span class="sp-obj-dot" style="background:' + OBJECTS[k].swatch + '" aria-hidden="true"></span>' +
          escapeHtml(OBJECTS[k].label) + "</button>";
      }).join("");
      return '<p class="sp-obj-group-label">' + g.label + '</p><div class="sp-obj-grid">' + btns + "</div>";
    }).join("");
  }

  function setDisabled(id, off) {
    var el = $(id);
    if (el) el.disabled = off;
  }

  function syncItemPanel() {
    var it = scene.key === "arrange" ? selectedItem() : null;
    var label = $("sp-item-label");
    if (label) {
      if (scene.key !== "arrange") label.textContent = "Đang xem khối dựng sẵn — chọn thẻ Tự xếp để xếp bàn.";
      else if (it) label.textContent = OBJECTS[it.obj].label + " · cỡ " + Math.round(it.s * 100) + "%";
      else label.textContent = scene.items.length ? "Chạm một vật trên bàn để chỉnh." : "Bàn đang trống — chọn vật để thêm vào.";
    }
    var size = $("sp-size"), rot = $("sp-rot");
    if (size) { size.value = it ? Math.round(it.s * 100) : 100; }
    if (rot) { rot.value = it ? Math.round(it.rot) : 0; }
    var sizeVal = $("sp-size-val"), rotVal = $("sp-rot-val");
    if (sizeVal) sizeVal.textContent = it ? Math.round(it.s * 100) + "%" : "—";
    if (rotVal) rotVal.textContent = it ? Math.round(it.rot) + "°" : "—";
    setDisabled("sp-size", !it);
    setDisabled("sp-rot", !it);
    setDisabled("sp-dup", !it);
    setDisabled("sp-del", !it);
    var palette = $("sp-palette");
    if (palette) {
      palette.querySelectorAll("[data-obj]").forEach(function (b) {
        b.classList.toggle("is-selected", !!it && b.dataset.obj === it.obj);
      });
    }
  }

  function updateArrangeNote() {
    if (!noteEl || scene.key !== "arrange") return;
    if (!scene.items.length) {
      noteEl.textContent = "Bàn đang trống. Thêm một bình cao làm tâm điểm trước, rồi mới đến mấy quả thấp.";
      return;
    }
    var tally = {};
    scene.items.forEach(function (it) {
      var g = OBJECTS[it.obj].group;
      tally[g] = (tally[g] || 0) + 1;
    });
    var parts = [];
    if (tally.vessel) parts.push(tally.vessel + " bình/lọ");
    if (tally.fruit) parts.push(tally.fruit + " quả");
    noteEl.textContent = "Bàn có " + scene.items.length + " vật (" + parts.join(", ") +
      "). Kéo vật để xếp, giữ Shift + phím mũi tên để đẩy từng nấc.";
  }

  function setShape(key) {
    if (!COMPOSITIONS[key]) return;
    scene.key = key;
    var comp = COMPOSITIONS[key];
    if (noteEl) noteEl.textContent = comp.note;
    var host = $("sp-shapes");
    if (host) {
      host.querySelectorAll("[data-shape]").forEach(function (btn) {
        var active = btn.dataset.shape === key;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      });
    }
    touchArrange();
    syncControls();
    draw();
  }

  function startSpin() {
    if (rafId) return;
    var last = performance.now();
    var step = function (now) {
      if (!scene.spin) { rafId = 0; return; }
      scene.yaw = (scene.yaw + ((now - last) / 1000) * 26 + 540) % 360 - 180;
      last = now;
      syncControls();
      draw();
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
  }

  function bindRange(id, apply) {
    var input = $(id);
    if (!input) return;
    input.addEventListener("input", function () {
      apply(Number(input.value));
      syncControls();
      draw();
    });
  }

  function bindToggle(id, key, afterChange) {
    var btn = $(id);
    if (!btn) return;
    btn.addEventListener("click", function () {
      scene[key] = !scene[key];
      btn.classList.toggle("is-active", scene[key]);
      btn.setAttribute("aria-pressed", String(scene[key]));
      if (afterChange) afterChange();
      updateCoach();
      draw();
    });
  }

  function resizeCanvas() {
    if (!canvas) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.max(320, Math.round(canvas.clientWidth || 720));
    var h = Math.round(w * 0.66);
    viewW = w;
    viewH = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function initStage() {
    canvas = $("sp-canvas");
    if (!canvas) return;
    ctx = canvas.getContext("2d");

    canvas.addEventListener("pointerdown", function (event) {
      if (event.button !== 0) return;
      var rect = canvas.getBoundingClientRect();
      var mx = event.clientX - rect.left, my = event.clientY - rect.top;
      var cam = buildCamera();
      var hit = scene.key === "arrange" ? itemAtScreen(cam, mx, my) : null;
      if (hit) {
        var gp = groundPoint(cam, mx, my);
        scene.selected = hit.id;
        drag = {
          mode: "move", id: hit.id,
          off: gp ? [hit.x - gp[0], hit.z - gp[2]] : [0, 0]
        };
        canvas.classList.add("is-grabbing");
        syncItemPanel();
      } else {
        drag = { mode: "orbit", x: event.clientX, y: event.clientY, yaw: scene.yaw, pitch: scene.pitch };
        canvas.classList.add("is-grabbing");
      }
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch (err) {
        /* trình duyệt không nhận con trỏ giả thì bỏ qua, kéo vẫn chạy trên canvas */
      }
    });
    canvas.addEventListener("pointermove", function (event) {
      if (!drag) {
        if (event.pointerType === "mouse") {
          var box = canvas.getBoundingClientRect();
          var over = scene.key === "arrange" &&
            !!itemAtScreen(buildCamera(), event.clientX - box.left, event.clientY - box.top);
          canvas.classList.toggle("is-over-item", over);
        }
        return;
      }
      if (drag.mode === "move") {
        var rect = canvas.getBoundingClientRect();
        var gp = groundPoint(buildCamera(), event.clientX - rect.left, event.clientY - rect.top);
        if (!gp) return;
        var it = scene.items.filter(function (o) { return o.id === drag.id; })[0];
        if (!it) return;
        it.x = clamp(gp[0] + drag.off[0], -2.4, 2.4);
        it.z = clamp(gp[2] + drag.off[1], -2.4, 2.4);
        touchArrange();
        syncControls();
        draw();
        return;
      }
      scene.yaw = ((drag.yaw + (event.clientX - drag.x) * 0.55 + 540) % 360) - 180;
      scene.pitch = clamp(drag.pitch + (event.clientY - drag.y) * 0.4, 2, 84);
      syncControls();
      draw();
    });
    var endDrag = function () {
      if (!drag) return;
      drag = null;
      canvas.classList.remove("is-grabbing");
    };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("lostpointercapture", endDrag);
    canvas.addEventListener("pointerleave", function () { canvas.classList.remove("is-over-item"); });

    canvas.addEventListener("wheel", function (event) {
      event.preventDefault();
      scene.zoom = clamp(scene.zoom * (event.deltaY > 0 ? 0.94 : 1.06), 0.6, 1.8);
      syncControls();
      draw();
    }, { passive: false });

    canvas.addEventListener("keydown", function (event) {
      if (event.shiftKey && scene.key === "arrange" && selectedItem()) {
        var cam = buildCamera();
        var step = { ArrowUp: groundDir(cam.f), ArrowDown: groundDir(cam.f), ArrowLeft: groundDir(cam.r), ArrowRight: groundDir(cam.r) }[event.key];
        if (step) {
          event.preventDefault();
          var sign = event.key === "ArrowUp" || event.key === "ArrowRight" ? 1 : -1;
          var it = selectedItem();
          it.x = clamp(it.x + step[0] * 0.16 * sign, -2.4, 2.4);
          it.z = clamp(it.z + step[2] * 0.16 * sign, -2.4, 2.4);
          touchArrange();
          syncControls();
          draw();
          return;
        }
      }
      var map = {
        ArrowLeft: function () { scene.yaw = ((scene.yaw - 6 + 540) % 360) - 180; },
        ArrowRight: function () { scene.yaw = ((scene.yaw + 6 + 540) % 360) - 180; },
        ArrowUp: function () { scene.pitch = clamp(scene.pitch + 4, 2, 84); },
        ArrowDown: function () { scene.pitch = clamp(scene.pitch - 4, 2, 84); },
        "+": function () { scene.zoom = clamp(scene.zoom * 1.06, 0.6, 1.8); },
        "-": function () { scene.zoom = clamp(scene.zoom * 0.94, 0.6, 1.8); },
        Delete: function () { if (scene.key === "arrange" && selectedItem()) { removeItem(scene.selected); syncItemPanel(); } },
        Backspace: function () { if (scene.key === "arrange" && selectedItem()) { removeItem(scene.selected); syncItemPanel(); } },
        Escape: function () { scene.selected = 0; syncItemPanel(); }
      };
      var run = map[event.key];
      if (!run) return;
      event.preventDefault();
      run();
      syncControls();
      draw();
    });

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
  }

  function initControls() {
    var shapes = $("sp-shapes");
    if (shapes) {
      buildShapePills(shapes);
      shapes.addEventListener("click", function (event) {
        var btn = event.target.closest("[data-shape]");
        if (btn) setShape(btn.dataset.shape);
      });
    }

    var palette = $("sp-palette");
    if (palette) {
      buildPalette(palette);
      palette.addEventListener("click", function (event) {
        var btn = event.target.closest("[data-obj]");
        if (!btn) return;
        if (scene.key !== "arrange") setShape("arrange");
        if (!addItem(btn.dataset.obj)) return;
        syncControls();
        draw();
      });
    }

    bindRange("sp-size", function (v) {
      var it = selectedItem();
      if (!it) return;
      it.s = clamp(v / 100, 0.6, 1.7);
      it.h = OBJECTS[it.obj].h * it.s;
      it.foot = OBJECTS[it.obj].foot * it.s;
      touchArrange();
    });
    bindRange("sp-rot", function (v) {
      var it = selectedItem();
      if (!it) return;
      it.rot = v;
      touchArrange();
    });

    [["sp-dup", function () {
      var it = selectedItem();
      if (!it) return;
      var off = Math.max(0.45, it.foot * 1.7);
      var nx = it.x + off;
      if (nx > 2.4) nx = it.x - off;
      var clone = {
        id: uidSeq++, obj: it.obj, x: clamp(nx, -2.4, 2.4), z: it.z,
        s: it.s, rot: it.rot, h: it.h, foot: it.foot
      };
      scene.items.push(clone);
      scene.selected = clone.id;
      touchArrange();
    }], ["sp-del", function () {
      if (!selectedItem()) return;
      removeItem(scene.selected);
    }], ["sp-clear", function () {
      scene.items = [];
      scene.selected = 0;
      touchArrange();
    }], ["sp-sample", function () {
      scene.items = SAMPLE_ITEMS.map(function (s) {
        return { id: uidSeq++, obj: s.obj, x: s.x, z: s.z, s: s.s, rot: s.rot, h: OBJECTS[s.obj].h, foot: OBJECTS[s.obj].foot };
      });
      scene.selected = scene.items[0].id;
      touchArrange();
      setShape("arrange");
    }]].forEach(function (pair) {
      var btn = $(pair[0]);
      if (!btn) return;
      btn.addEventListener("click", function () {
        pair[1]();
        syncItemPanel();
        syncControls();
        draw();
      });
    });

    var views = $("sp-views");
    if (views) {
      buildViewPills(views);
      views.addEventListener("click", function (event) {
        var btn = event.target.closest("[data-view]");
        if (!btn) return;
        var preset = VIEWS.filter(function (v) { return v.id === btn.dataset.view; })[0];
        if (!preset) return;
        scene.spin = false;
        var spinBtn = $("sp-spin");
        if (spinBtn) { spinBtn.classList.remove("is-active"); spinBtn.setAttribute("aria-pressed", "false"); }
        scene.yaw = preset.yaw;
        scene.pitch = preset.pitch;
        views.querySelectorAll("[data-view]").forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
        });
        syncControls();
        draw();
      });
    }

    bindRange("sp-yaw", function (v) { scene.yaw = v; });    bindRange("sp-pitch", function (v) { scene.pitch = v; });
    bindRange("sp-zoom", function (v) { scene.zoom = v / 100; });
    bindRange("sp-dist", function (v) { scene.dist = v; });
    bindRange("sp-light-az", function (v) { scene.lightAz = v; });
    bindRange("sp-light-el", function (v) { scene.lightEl = v; });

    bindToggle("sp-shadow", "shadow");
    bindToggle("sp-edges", "edges");
    bindToggle("sp-axes", "axes");
    bindToggle("sp-gray", "gray");
    bindToggle("sp-spin", "spin", function () { if (scene.spin) startSpin(); });

    [["sp-turn-l", -15], ["sp-turn-r", 15], ["sp-tilt-up", 6], ["sp-tilt-down", -6]].forEach(function (pair) {
      var btn = $(pair[0]);
      if (!btn) return;
      btn.addEventListener("click", function () {
        if (pair[0].indexOf("turn") === 0) {
          scene.yaw = ((scene.yaw + pair[1] + 540) % 360) - 180;
        } else {
          scene.pitch = clamp(scene.pitch + pair[1], 2, 84);
        }
        syncControls();
        draw();
      });
    });

    var reset = $("sp-reset");
    if (reset) {
      reset.addEventListener("click", function () {
        scene.yaw = 34; scene.pitch = 18; scene.dist = 4.6; scene.zoom = 1;
        scene.lightAz = 315; scene.lightEl = 42;
        syncControls();
        draw();
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    readoutEl = $("sp-readout");
    noteEl = $("sp-note");
    coachEl = $("sp-coach");
    initStage();
    initControls();
    if (noteEl) noteEl.textContent = COMPOSITIONS[scene.key].note;
    syncControls();
    draw();
  });
})();
