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
    spin: false
  };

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

  /* Lưới dựng sẵn: đỉnh toạ độ world, pháp tuyến mặt & đỉnh để tô mượt.
     finish: "faceted" (khối phẳng), "smooth" (trụ/nón), "sphere" (tô giải tích). */
  function part(mesh, pos, color, spec, finish) {
    var world = mesh.verts.map(function (v) { return add(v, pos); });
    var minX = Infinity, minY = Infinity, minZ = Infinity;
    var maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    world.forEach(function (v) {
      minX = Math.min(minX, v[0]); maxX = Math.max(maxX, v[0]);
      minY = Math.min(minY, v[1]); maxY = Math.max(maxY, v[1]);
      minZ = Math.min(minZ, v[2]); maxZ = Math.max(maxZ, v[2]);
    });
    var pivot = [(minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2];

    var faceNormals = [], faceCentroids = [], vertNormals = world.map(function () { return [0, 0, 0]; });
    mesh.faces.forEach(function (face, fi) {
      var n = faceNormalAt(world, face);
      var c = centroidOf(world, face);
      faceCentroids.push(c);
      if (length(n) < 1e-6) { faceNormals.push(null); return; }
      n = normalize(n);
      if (dot(n, sub(c, pivot)) < 0) n = mul(n, -1);
      faceNormals.push(n);
      face.forEach(function (i) { vertNormals[i] = add(vertNormals[i], n); });
    });
    vertNormals = vertNormals.map(normalize);

    return {
      mesh: mesh,
      pos: pos,
      color: color,
      finish: finish || "faceted",
      spec: spec == null ? 0.14 : spec,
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
    }
  };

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
      var c = projectPoint(toView(cam, [partObj.pos[0], GROUND_Y + 0.012, partObj.pos[2]]));
      var edge = projectPoint(toView(cam, [partObj.pos[0] + partObj.baseRadius, GROUND_Y + 0.012, partObj.pos[2]]));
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
      var center = [partObj.pos[0], GROUND_Y, partObj.pos[2]];
      var axis = projectSegment(cam, center, [partObj.pos[0], GROUND_Y + partObj.height, partObj.pos[2]]);
      if (axis) { ctx.beginPath(); ctx.moveTo(axis[0][0], axis[0][1]); ctx.lineTo(axis[1][0], axis[1][1]); ctx.stroke(); }

      var ring = [], r = partObj.baseRadius * 1.02;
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

  function draw() {
    if (!ctx) return;
    var comp = COMPOSITIONS[scene.key];
    var cam = buildCamera();
    var light = lightVector();
    drawBackdrop(cam, light);
    drawTable(cam, light);
    if (scene.shadow) drawShadows(cam, comp.parts, light);
    var built = collectFaces(cam, comp.parts, light);
    drawFaces(built.faces);
    drawOutlines(built.outlines, built.creases);
    if (scene.axes) drawAxes(cam, comp.parts);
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
    readoutEl.textContent = "Xoay " + Math.round(scene.yaw) + "° · cao độ máy " + Math.round(scene.pitch) +
      "° · zoom " + Math.round(scene.zoom * 100) + "% · sáng " + hand + ", " + side +
      ", nâng " + Math.round(scene.lightEl) + "° · bóng dài " + ratio.toFixed(1) + "× chiều cao vật.";
  }

  var BOX_NORMALS = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];

  function updateCoach() {
    if (!coachEl) return;
    var cam = buildCamera();
    var L = lightVector();
    var horiz = Math.sqrt(L[0] * L[0] + L[2] * L[2]) || 1;
    var h = [L[0] / horiz, 0, L[2] / horiz];
    var dim = 1, bright = -1, brightNormal = h, seen = 0;
    BOX_NORMALS.forEach(function (n) {
      if (dot(n, cam.f) >= 0) return;
      var v = Math.max(0, dot(h, n));
      seen += 1;
      if (v < dim) dim = v;
      if (v > bright) { bright = v; brightNormal = n; }
    });
    var spread = seen > 1 ? bright - dim : 0;
    var rel = ((Math.round(scene.yaw) % 90) + 90) % 90;
    var off = Math.min(rel, 90 - rel);
    var fixes = [], good = [];

    if (off < 10) fixes.push("Góc nhìn gần chính diện: hai mặt khối chồng nhau, hình dễ dẹt — xoay về 3/4.");
    else if (off < 26) fixes.push("Góc nghiêng " + Math.round(off) + "° mới mở một mặt khối — xoay tiếp để thấy hai mặt.");
    else good.push("Đang ở góc 3/4 tốt: hai mặt khối hiện cùng lúc nên hình có chiều sâu.");

    if (scene.pitch < 8) fixes.push("Cao độ dưới 8° làm elip đáy gần như thẳng, khó ước lòng bình — nâng lên 18–22°.");
    else if (scene.pitch > 50) fixes.push("Nhìn từ trên cao: elip đáy mở rộng, khối thiên về mặt bằng thay vì dựng đứng.");
    else good.push("Elip đáy mở khoảng " + Math.round(Math.sin(rad(scene.pitch)) * 100) + "% — đủ để kẻ trục đứng và tâm đáy.");

    if (seen < 2) good.push("Đèn nâng " + Math.round(scene.lightEl) + "° nên bóng đổ dài ~" +
      (1 / Math.tan(rad(clamp(scene.lightEl, 8, 80)))).toFixed(1) + "× chiều cao khối.");
    else if (spread < 0.35) fixes.push("Sáng phủ đều, các mặt chưa tách bậc — kéo Hướng nguồn sáng lệch ~40° ra khỏi trục nhìn.");
    else {
      var sideName = dot(brightNormal, cam.r) < 0 ? "trái" : "phải";
      good.push("Diện sáng nhất ở " + sideName + ", sáng hơn diện tối " + Math.round(spread * 100) + "% — kẻ ranh giới sáng–tối trước khi tán đậm.");
      if (scene.lightEl > 60) fixes.push("Đèn cao " + Math.round(scene.lightEl) + "° nên bóng ngắn — hạ xuống ~15° để đọc hướng bóng.");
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
      drag = { x: event.clientX, y: event.clientY, yaw: scene.yaw, pitch: scene.pitch };
      canvas.setPointerCapture(event.pointerId);
      canvas.classList.add("is-grabbing");
    });
    canvas.addEventListener("pointermove", function (event) {
      if (!drag) return;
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

    canvas.addEventListener("wheel", function (event) {
      event.preventDefault();
      scene.zoom = clamp(scene.zoom * (event.deltaY > 0 ? 0.94 : 1.06), 0.6, 1.8);
      syncControls();
      draw();
    }, { passive: false });

    canvas.addEventListener("keydown", function (event) {
      var map = {
        ArrowLeft: function () { scene.yaw = ((scene.yaw - 6 + 540) % 360) - 180; },
        ArrowRight: function () { scene.yaw = ((scene.yaw + 6 + 540) % 360) - 180; },
        ArrowUp: function () { scene.pitch = clamp(scene.pitch + 4, 2, 84); },
        ArrowDown: function () { scene.pitch = clamp(scene.pitch - 4, 2, 84); },
        "+": function () { scene.zoom = clamp(scene.zoom * 1.06, 0.6, 1.8); },
        "-": function () { scene.zoom = clamp(scene.zoom * 0.94, 0.6, 1.8); }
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

    bindRange("sp-yaw", function (v) { scene.yaw = v; });
    bindRange("sp-pitch", function (v) { scene.pitch = v; });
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
