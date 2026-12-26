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

  function part(mesh, pos, color) {
    var minX = Infinity, minY = Infinity, minZ = Infinity;
    var maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    mesh.verts.forEach(function (v) {
      minX = Math.min(minX, v[0]); maxX = Math.max(maxX, v[0]);
      minY = Math.min(minY, v[1]); maxY = Math.max(maxY, v[1]);
      minZ = Math.min(minZ, v[2]); maxZ = Math.max(maxZ, v[2]);
    });
    return {
      mesh: mesh,
      pos: pos,
      color: color,
      pivot: [(minX + maxX) / 2 + pos[0], (minY + maxY) / 2 + pos[1], (minZ + maxZ) / 2 + pos[2]],
      baseRadius: Math.max(maxX - minX, maxZ - minZ) / 2,
      height: maxY - minY
    };
  }

  var G = GROUND_Y;
  var COMPOSITIONS = {
    cube: {
      label: "Khối lập phương",
      note: "Ba mặt nhìn thấy có độ dài cạnh ngắn dần theo phối cảnh. Kẻ trục đứng ở giữa trước, rồi mới mở rộng sang hai bên.",
      parts: [part(boxMesh(1.7, 1.7, 1.7), [0, G + 0.85, 0], "#EBDFC8")]
    },
    box: {
      label: "Khối hộp chữ nhật",
      note: "So sánh tỉ lệ cao – rộng – sâu bằng cách kéo các cạnh song song về điểm tụ, đừng vẽ ba mặt bằng nhau.",
      parts: [part(boxMesh(2.2, 1.3, 1.6), [0, G + 0.65, 0], "#E6D6BC")]
    },
    sphere: {
      label: "Khối cầu",
      note: "Vẽ đường tròn bao, hai trục elip rồi chia múi sáng tối. Giới hạn sáng tối dịch về phía nguồn sáng.",
      parts: [part(sphereMesh(0.95, 30, 16), [0, G + 0.95, 0], "#EADCC4")]
    },
    cylinder: {
      label: "Khối trụ",
      note: "Hai đáy là elip: đáy gần cong hơn đáy xa. Kiểm tra trục đứng luôn vuông góc mặt bàn.",
      parts: [part(cylinderMesh(0.8, 2, 30), [0, G + 1, 0], "#E7D9C0")]
    },
    cone: {
      label: "Khối nón",
      note: "Đỉnh nón nằm trên trục đi qua tâm đáy. Đáy elip gần người vẽ cần cong rõ hơn phần xa.",
      parts: [part(coneMesh(0.85, 1.9, 30), [0, G + 0.95, 0], "#EADCC6")]
    },
    pyramid: {
      label: "Khối chóp tam giác đều",
      note: "Xác định tâm đáy trước, từ đó dựng chiều cao. Các cạnh bên hội tụ về cùng một đỉnh.",
      parts: [part(pyramidMesh(1.9, 1.8), [0, G + 0.9, 0], "#E5D5BB")]
    },
    still2a: {
      label: "Tĩnh vật: hộp + cầu",
      note: "So sánh chiều cao hai vật bằng thước kẻ ảo, chú ý vật nào che khuất vật nào ở góc nhìn đang chọn.",
      parts: [
        part(boxMesh(1.45, 1.45, 1.45), [-0.85, G + 0.72, 0.15], "#EBDFC8"),
        part(sphereMesh(0.8, 30, 16), [0.85, G + 0.8, -0.4], "#DFCDB2")
      ]
    },
    still2b: {
      label: "Tĩnh vật: trụ + cầu",
      note: "Trụ cao – cầu thấp là cặp so sánh kinh điển. Tìm điểm chạm chung rồi mới vẽ bóng đổ nối liền hai vật.",
      parts: [
        part(cylinderMesh(0.7, 1.9, 30), [-0.75, G + 0.95, -0.2], "#E7D9C0"),
        part(sphereMesh(0.85, 30, 16), [0.9, G + 0.85, 0.35], "#EADCC4")
      ]
    },
    still3: {
      label: "Tĩnh vật: ba khối",
      note: "Dựng khung bao chung cho cả nhóm trước khi chia từng vật. Giữ tương quan: vật gần đậm và sắc nét hơn.",
      parts: [
        part(boxMesh(1.5, 1.15, 1.35), [-1.05, G + 0.58, 0.3], "#EBDFC8"),
        part(cylinderMesh(0.52, 1.85, 26), [0.1, G + 0.93, -0.45], "#E4D4BA"),
        part(coneMesh(0.6, 1.5, 26), [1.12, G + 0.75, 0.35], "#EADCC6")
      ]
    }
  };

  /* ---------- Máy ảnh & phép chiếu ---------- */

  var canvas, ctx, readoutEl, noteEl;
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
    var k = (viewH * 1.25 * scene.zoom) / v[2];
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

  function shade(color, k) {
    var rgb = hexRgb(color);
    if (scene.gray) {
      var lum = clamp((0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) * k, 0, 255);
      return "rgb(" + Math.round(lum) + "," + Math.round(lum * 0.99) + "," + Math.round(lum * 0.96) + ")";
    }
    return "rgb(" + Math.round(clamp(rgb[0] * k, 0, 255)) + "," +
      Math.round(clamp(rgb[1] * k * 0.99, 0, 255)) + "," +
      Math.round(clamp(rgb[2] * k * 0.95, 0, 255)) + ")";
  }

  function faceNormal(verts, face) {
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

  function drawBackdrop() {
    var g = ctx.createLinearGradient(0, 0, 0, viewH);
    g.addColorStop(0, "#1b2338");
    g.addColorStop(1, "#38405c");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  function drawTable(cam) {
    var half = 3.4;
    var corners = [
      [-half, GROUND_Y, -half], [half, GROUND_Y, -half],
      [half, GROUND_Y, half], [-half, GROUND_Y, half]
    ].map(function (p) { return toView(cam, p); });
    var poly = projectPoly(corners);
    if (!poly) return;
    polyPath(poly);
    var g = ctx.createLinearGradient(0, viewH * 0.45, 0, viewH);
    g.addColorStop(0, "#cdb994");
    g.addColorStop(1, "#a98f66");
    ctx.fillStyle = g;
    ctx.fill();

    ctx.strokeStyle = "rgba(92, 70, 44, 0.22)";
    ctx.lineWidth = 1;
    for (var i = -3; i <= 3; i++) {
      var seg = projectSegment(cam, [i, GROUND_Y + 0.002, -half], [i, GROUND_Y + 0.002, half]);
      if (seg) { ctx.beginPath(); ctx.moveTo(seg[0][0], seg[0][1]); ctx.lineTo(seg[1][0], seg[1][1]); ctx.stroke(); }
      seg = projectSegment(cam, [-half, GROUND_Y + 0.002, i], [half, GROUND_Y + 0.002, i]);
      if (seg) { ctx.beginPath(); ctx.moveTo(seg[0][0], seg[0][1]); ctx.lineTo(seg[1][0], seg[1][1]); ctx.stroke(); }
    }
  }

  function drawShadows(cam, parts, light) {
    parts.forEach(function (partObj) {
      var flat = shadowPoints(partObj, light)
        .map(function (p) { return toView(cam, p); })
        .filter(function (v) { return v[2] > NEAR; })
        .map(projectPoint);
      if (flat.length < 3) return;
      var poly = convexHull(flat);
      if (poly.length < 3) return;
      polyPath(poly);
      ctx.fillStyle = "rgba(24, 18, 12, " + (0.1 + 0.28 * (1 - Math.min(1, scene.lightEl / 80))).toFixed(3) + ")";
      ctx.fill();
    });
  }

  function collectFaces(cam, parts, light) {
    var faces = [];
    parts.forEach(function (partObj) {
      var world = partObj.mesh.verts.map(function (v) { return add(v, partObj.pos); });
      var view = world.map(function (v) { return toView(cam, v); });
      partObj.mesh.faces.forEach(function (face) {
        var n = faceNormal(world, face);
        if (length(n) < 1e-6) return;
        n = normalize(n);
        var c = centroidOf(world, face);
        if (dot(n, sub(c, partObj.pivot)) < 0) n = mul(n, -1);
        if (dot(n, normalize(sub(cam.eye, c))) <= 0.015) return;
        var pts = face.map(function (idx) { return view[idx]; });
        var poly = projectPoly(pts);
        if (!poly) return;
        var depth = pts.reduce(function (s, v) { return s + v[2]; }, 0) / pts.length;
        var intensity = 0.2 + 0.92 * Math.max(0, dot(n, light));
        faces.push({ poly: poly, depth: depth, color: partObj.color, k: intensity });
      });
    });
    faces.sort(function (a, b) { return b.depth - a.depth; });
    return faces;
  }

  function drawFaces(faces) {
    faces.forEach(function (f) {
      polyPath(f.poly);
      ctx.fillStyle = shade(f.color, f.k);
      ctx.fill();
      if (scene.edges) {
        ctx.strokeStyle = "rgba(32, 24, 16, " + (0.16 + 0.24 * (1 - Math.min(1, f.k))).toFixed(3) + ")";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    });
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
    drawBackdrop();
    drawTable(cam);
    if (scene.shadow) drawShadows(cam, comp.parts, light);
    drawFaces(collectFaces(cam, comp.parts, light));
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
    initStage();
    initControls();
    if (noteEl) noteEl.textContent = COMPOSITIONS[scene.key].note;
    syncControls();
    draw();
  });
})();
