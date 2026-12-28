/* ============================================================
   ArtCanvas — js/museum-visitors.js (v2)
   Hệ thống 12 Khách tham quan 3D bằng Model GLB có khung xương
   (Three.js r147 · GLTFLoader + SkeletonUtils · Asset CC0 1.0 Quaternius)
   - Đa dạng độ tuổi & trang phục bảo tàng lịch sự (vest, đầm cổ điển,
     người cao tuổi tóc bạc, cô giáo & nhóm 3 học sinh đồng phục)
   - Hành vi chân thực: đi chậm, dừng ngắm tranh, trò chuyện theo cặp,
     ngồi nghỉ trên ghế gỗ óc chó (Man_Sitting / Female_Sitting),
     3 khách đứng ngắm Nàng Mona Lisa phía ngoài hàng rào dây nhung đỏ
   - Tránh va chạm tường, vách 3 khu, cột, ghế, cọc chắn, khách khác,
     camera người dùng & tự né khỏi đường nhìn khi xem cận cảnh
   ============================================================ */

"use strict";

(function () {
  var MANIFEST_URL = "assets/models/visitors/manifest.json";
  var MONA_ROPE_BOX = { minX: -2.95, maxX: 2.95, minZ: -2.25, maxZ: 1.48 };

  /* Các điểm dừng ngắm tranh, ghế ngồi & vị trí trò chuyện chuẩn trong 3 khu */
  var GALLERY_STOPS = {
    mona: [
      { x: -1.95, z: 2.28, lookX: 0, lookZ: -0.90 },
      { x:  1.88, z: 2.34, lookX: 0, lookZ: -0.90 },
      { x:  2.72, z: 3.28, lookX: 0, lookZ: -0.90 },
      { x: -2.65, z: 3.20, lookX: 0, lookZ: -0.90 }
    ],
    world: [
      { x: -4.25, z: -9.6, lookX: -4.25, lookZ: -12.90 }, // Tiếng Thét
      { x:  0.00, z: -9.3, lookX:  0.00, lookZ: -12.90 }, // Thần Vệ Nữ
      { x:  4.25, z: -9.6, lookX:  4.25, lookZ: -12.90 }, // Đêm đầy sao
      { x:  0.00, z: -5.2, lookX:  0.00, lookZ:  -1.50 }, // Guernica
      { x: -3.50, z: -9.0, lookX: -6.50, lookZ:  -9.00 }, // Sóng lừng
      { x:  3.50, z: -9.0, lookX:  6.50, lookZ:  -9.00 }  // Hoa súng
    ],
    vn: [
      { x: -14.3, z: -8.4, lookX: -17.90, lookZ: -8.4 },  // Bác Hồ ở chiến khu Việt Bắc
      { x: -14.3, z: -2.8, lookX: -17.90, lookZ: -2.8 },  // Kết nạp Đảng ở Điện Biên Phủ
      { x: -14.3, z:  2.8, lookX: -17.90, lookZ:  2.8 },  // Gióng
      { x: -14.3, z:  8.4, lookX: -17.90, lookZ:  8.4 },  // Ra đảo
      { x: -14.7, z: -9.7, lookX: -14.7,  lookZ: -12.9 }, // Thiếu nữ bên hoa huệ
      { x: -10.3, z: -9.7, lookX: -10.3,  lookZ: -12.9 }  // Em Thúy
    ],
    student: [
      { x: 14.4, z: -8.2,  lookX: 17.90, lookZ: -8.2 },
      { x: 14.4, z: -2.75, lookX: 17.90, lookZ: -2.75 },
      { x: 14.4, z:  2.75, lookX: 17.90, lookZ:  2.75 },
      { x: 14.4, z:  8.2,  lookX: 17.90, lookZ:  8.2 },
      { x: 10.3, z: -9.6,  lookX: 10.3,  lookZ: -12.9 }
    ],
    benches: [
      // Tọa độ TÂM ghế gỗ óc chó thực tế trong gallery-3d.js (mặt ghế cao y=0.53m, nửa chiều rộng mặt ngồi = 0.45m)
      // 0: Ghế Khu Việt Nam (x=-12.5, z=0) hướng nhìn về 4 Bảo vật Quốc gia (-X)
      { centerX: -12.50, centerZ: 0.45,  seatTopY: 0.53, halfDepth: 0.45, rotY: -Math.PI / 2 },
      // 1: Ghế phải Sảnh Trung tâm (x=+4.05, z=5.1) hướng nhìn vào sảnh chính (-X)
      { centerX:  4.05,  centerZ: 5.05,  seatTopY: 0.53, halfDepth: 0.45, rotY: -Math.PI / 2 },
      // 2: Ghế trái Sảnh Trung tâm (x=-4.05, z=5.1) hướng nhìn sang phải (+X)
      { centerX: -4.05,  centerZ: 5.20,  seatTopY: 0.53, halfDepth: 0.45, rotY:  Math.PI / 2 },
      // 3: Ghế Khu Học sinh (x=+12.5, z=0) hướng nhìn về tường Đông (+X)
      { centerX:  12.50, centerZ: -0.35, seatTopY: 0.53, halfDepth: 0.45, rotY:  Math.PI / 2 }
    ],
    chatSpots: [
      { x: -3.15, z: -7.10 },
      { x:  3.45, z:  7.85 },
      { x: -9.85, z:  4.50 },
      { x:  9.85, z: -4.50 }
    ]
  };

  function wingOfX(x) {
    if (x < -6.8) return "vn";
    if (x > 6.8) return "student";
    return "world";
  }

  function findClip(clips, patterns) {
    if (!clips || !clips.length) return null;
    for (var p = 0; p < patterns.length; p += 1) {
      var rx = patterns[p];
      for (var i = 0; i < clips.length; i += 1) {
        if (rx.test(clips[i].name || "")) return clips[i];
      }
    }
    return null;
  }

  function normalizeAngle(a) {
    return Math.atan2(Math.sin(a), Math.cos(a));
  }

  function applyMuseumMaterials(model, spec) {
    var palette = (spec && spec.palette) || {};
    model.traverse(function (obj) {
      if (!obj.isMesh || !obj.material) return;
      // Tránh SkinnedMesh bị ẩn nhầm khi xương di chuyển gần rìa khung hình
      obj.frustumCulled = false;
      obj.castShadow = false; // Dùng bóng tiếp xúc Contact AO nướng sẵn dưới chân để giữ 60 FPS
      obj.receiveShadow = true;

      var mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      var cloned = mats.map(function (orig) {
        var mat = orig.clone();
        var name = mat.name || "";

        if (palette[name]) {
          mat.color = new THREE.Color(palette[name]).convertSRGBToLinear();
        }
        if (mat.map) {
          mat.map.encoding = THREE.sRGBEncoding;
        }

        // Tinh chỉnh độ nhám PBR tự nhiên dưới ánh đèn rọi 3000K buổi tối
        if (/skin/i.test(name)) {
          mat.roughness = 0.72;
          mat.metalness = 0.0;
        } else if (/hair|eyebrow/i.test(name)) {
          mat.roughness = 0.82;
          mat.metalness = 0.04;
        } else if (/eye/i.test(name)) {
          mat.roughness = 0.30;
          mat.metalness = 0.05;
        } else if (/gold/i.test(name)) {
          mat.roughness = 0.32;
          mat.metalness = 0.75;
        } else if (/shoe|black|grey|red_dark/i.test(name)) {
          mat.roughness = 0.48;
          mat.metalness = 0.10;
        } else {
          // Vải áo, vest, váy, quần đồng phục mịn không bóng nhựa
          mat.roughness = 0.88;
          mat.metalness = 0.02;
        }
        if ("envMapIntensity" in mat) {
          mat.envMapIntensity = 0.72;
        }
        mat.needsUpdate = true;
        return mat;
      });
      obj.material = Array.isArray(obj.material) ? cloned : cloned[0];
    });
  }

  function createVisitorSystem(options) {
    var scene = options.scene;
    var resolveCollision = options.resolveCollision;
    var shadowTex = options.shadowTex;
    var getCameraState = options.getCameraState;
    var getArtworks = options.getArtworks;

    var group = new THREE.Group();
    group.name = "ArtCanvasMuseumVisitors";
    scene.add(group);

    var agents = [];
    var loadedCount = 0;
    var statusInfo = {
      ready: false,
      loadedCount: 0,
      manifestModels: 0,
      message: "Đang nạp khách tham quan 3D GLB có khung xương…"
    };
    var qualityMode = options.quality || "high";

    var contactMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false
    });

    function buildWaypoints(sx, sz, tx, tz) {
      var list = [];
      var w1 = wingOfX(sx);
      var w2 = wingOfX(tx);
      var gateZ = 2.6;
      if (w1 !== w2) {
        if (Math.abs(sz - gateZ) > 3.0) {
          list.push({ x: w1 === "vn" ? -10.2 : (w1 === "student" ? 10.2 : (sx < 0 ? -4.2 : 4.2)), z: gateZ });
        }
        if (w1 === "vn" && w2 === "student") {
          list.push({ x: -4.2, z: gateZ }, { x: 4.2, z: gateZ });
        } else if (w1 === "student" && w2 === "vn") {
          list.push({ x: 4.2, z: gateZ }, { x: -4.2, z: gateZ });
        } else {
          list.push({ x: (w1 === "vn" || w2 === "vn") ? -5.0 : 5.0, z: gateZ });
        }
      } else if (w1 === "world" && ((sz > 1.2 && tz < -2.1) || (sz < -2.1 && tz > 1.2)) && Math.abs(sx) < 2.9 && Math.abs(tx) < 2.9) {
        list.push({ x: sx >= 0 ? 4.0 : -4.0, z: -0.4 });
      }
      list.push({ x: tx, z: tz });
      return list;
    }

    function keepOutsideMonaRope(nx, nz) {
      if (nx > MONA_ROPE_BOX.minX && nx < MONA_ROPE_BOX.maxX && nz > MONA_ROPE_BOX.minZ && nz < MONA_ROPE_BOX.maxZ) {
        var dS = Math.abs(MONA_ROPE_BOX.maxZ - nz);
        var dN = Math.abs(nz - MONA_ROPE_BOX.minZ);
        var dL = Math.abs(nx - MONA_ROPE_BOX.minX);
        var dR = Math.abs(MONA_ROPE_BOX.maxX - nx);
        var m = Math.min(dS, dN, dL, dR);
        if (m === dS) nz = MONA_ROPE_BOX.maxZ;
        else if (m === dN) nz = MONA_ROPE_BOX.minZ;
        else if (m === dL) nx = MONA_ROPE_BOX.minX;
        else nx = MONA_ROPE_BOX.maxX;
      }
      return resolveCollision(nx, nz);
    }

    function playAction(agent, kind) {
      if (!agent.mixer || !agent.actions) return;
      var next = agent.actions[kind] || agent.actions.idle || agent.actions.fallback;
      if (!next || next === agent.currentAction) return;
      var speedScale = kind === "walk" ? 0.72 : (kind === "talk" ? 0.56 : 0.85);
      next.reset().setEffectiveTimeScale(speedScale).setEffectiveWeight(1).play();
      if (agent.currentAction) {
        agent.currentAction.crossFadeTo(next, 0.42, true);
      }
      agent.currentAction = next;
    }

    function spawnAgent(gltfScene, clips, spec, idx) {
      var root = new THREE.Group();
      var model = (THREE.SkeletonUtils && THREE.SkeletonUtils.clone)
        ? THREE.SkeletonUtils.clone(gltfScene)
        : gltfScene.clone(true);

      applyMuseumMaterials(model, spec);

      var mixer = clips && clips.length ? new THREE.AnimationMixer(model) : null;
      var actions = null;
      if (mixer) {
        var idleClip = findClip(clips, [/Idle_Neutral$/i, /Man_Idle$/i, /Female_Idle$/i, /Idle$/i, /Standing$/i]) || clips[0];
        var walkClip = findClip(clips, [/\|Walk$/i, /Man_Walk$/i, /Female_Walk$/i, /walk/i]) || idleClip;
        var rawSitClip = findClip(clips, [/Sitting$/i, /SitIdle$/i, /sit/i]) || idleClip;
        // Cắt riêng đoạn đã ngồi ổn định (bỏ frame 0 đứng dậy) để nhân vật ngồi yên tự nhiên không đứng xuyên ghế
        var sitClip = rawSitClip;
        if (rawSitClip && /Sitting$/i.test(rawSitClip.name || "") && THREE.AnimationUtils && typeof THREE.AnimationUtils.subclip === "function") {
          try {
            var trimmed = THREE.AnimationUtils.subclip(rawSitClip, rawSitClip.name + "_Seated", 18, 194, 24);
            if (trimmed && trimmed.duration > 0.5) sitClip = trimmed;
          } catch (_) {}
        }
        var talkClip = findClip(clips, [/Interact$/i, /Wave$/i, /talk/i]) || idleClip;
        actions = {
          idle: idleClip ? mixer.clipAction(idleClip) : null,
          walk: walkClip ? mixer.clipAction(walkClip) : null,
          sit:  sitClip  ? mixer.clipAction(sitClip)  : null,
          talk: talkClip ? mixer.clipAction(talkClip) : null,
          fallback: clips[0] ? mixer.clipAction(clips[0]) : null
        };
        if (actions.sit) {
          actions.sit.setLoop(THREE.LoopPingPong, Infinity);
        }
      }

      // Đưa nhân vật vào tư thế đứng Idle chuẩn rồi mới đo chiều cao thật (tránh lệch do T-pose)
      if (mixer && actions && actions.idle) {
        actions.idle.reset().play();
        mixer.update(0.05);
      }
      model.updateMatrixWorld(true);
      var box = new THREE.Box3().setFromObject(model);
      var size = new THREE.Vector3();
      box.getSize(size);
      var targetH = Number(spec.heightMeters) || (spec.role === "student" ? 1.82 : 2.06);
      if (size.y > 0.05) {
        var s = targetH / size.y;
        model.scale.multiplyScalar(s);
        model.updateMatrixWorld(true);
        box.setFromObject(model);
      }
      // Đặt bàn chân chạm chính xác mặt sàn y = 0
      model.position.y -= box.min.y;
      var baseModelY = model.position.y;

      root.add(model);

      // Bóng tiếp xúc mềm dưới bàn chân (nướng sẵn, 0ms shadowMap)
      var shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.96), contactMat);
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.y = 0.012;
      root.add(shadowDisc);

      var behavior = spec.behavior || "stroll";
      var startPos = { x: -3.2 + (idx % 4) * 2.1, z: 7.2 };
      var lookAt = { x: 0, z: -0.9 };
      var benchRef = null;
      var seatIndex = typeof spec.seatIndex === "number" ? spec.seatIndex : idx;
      var monaSlotIndex = typeof spec.monaIndex === "number" ? spec.monaIndex : idx;
      var studentSlot = typeof spec.studentSlot === "number" ? spec.studentSlot : ((idx % 3) - 1);

      if (behavior === "mona") {
        var ms = GALLERY_STOPS.mona[monaSlotIndex % GALLERY_STOPS.mona.length];
        startPos = { x: ms.x, z: ms.z };
        lookAt = { x: ms.lookX, z: ms.lookZ };
      } else if (behavior === "sit") {
        benchRef = GALLERY_STOPS.benches[seatIndex % GALLERY_STOPS.benches.length];
        startPos = { x: benchRef.centerX, z: benchRef.centerZ };
      } else if (behavior === "tour_teacher") {
        startPos = { x: -14.1, z: -2.8 };
        lookAt = { x: -17.9, z: -2.8 };
      } else if (behavior === "tour_student") {
        startPos = {
          x: -12.4 + Math.abs(studentSlot) * 0.30,
          z: -2.8 + studentSlot * 1.28
        };
        lookAt = { x: -17.9, z: -2.8 };
      } else if (behavior === "pair_a" || behavior === "pair_b") {
        var cs = GALLERY_STOPS.chatSpots[0];
        var side = behavior === "pair_a" ? -0.66 : 0.66;
        startPos = { x: cs.x + side, z: cs.z + (behavior === "pair_a" ? 0.08 : -0.08) };
        lookAt = { x: cs.x - side, z: cs.z - (behavior === "pair_a" ? 0.08 : -0.08) };
      } else if (spec.startStop && GALLERY_STOPS[spec.startStop]) {
        var arr = GALLERY_STOPS[spec.startStop];
        var pick = arr[(spec.startStopIndex || 0) % arr.length];
        startPos = { x: pick.x, z: pick.z };
        lookAt = { x: pick.lookX, z: pick.lookZ };
      } else {
        var pool = GALLERY_STOPS.world.concat(GALLERY_STOPS.vn, GALLERY_STOPS.student);
        var st = pool[idx % pool.length];
        startPos = { x: st.x, z: st.z };
        lookAt = { x: st.lookX, z: st.lookZ };
      }

      if (behavior !== "sit") {
        startPos = keepOutsideMonaRope(startPos.x, startPos.z);
      }

      var initYaw = benchRef ? benchRef.rotY : Math.atan2(lookAt.x - startPos.x, lookAt.z - startPos.z);
      root.position.set(startPos.x, 0, startPos.z);
      root.rotation.y = initYaw;
      group.add(root);

      var agent = {
        id: spec.id || ("visitor-" + (idx + 1)),
        role: spec.role || "adult",
        behavior: behavior,
        studentSlot: studentSlot,
        pairId: spec.pairId || null,
        root: root,
        model: model,
        baseModelY: baseModelY,
        shadowDisc: shadowDisc,
        mixer: mixer,
        actions: actions,
        currentAction: actions ? actions.idle : null,
        x: startPos.x,
        z: startPos.z,
        yaw: initYaw,
        targetYaw: initYaw,
        speed: spec.role === "student" ? 0.84 : 0.76,
        state: behavior === "sit" ? "sitting" : "admiring",
        timer: 10 + ((idx * 3.7) % 12),
        gestureTimer: 2.5 + ((idx * 1.9) % 5),
        gestureActive: false,
        waypoints: [],
        lookAt: lookAt,
        benchRef: benchRef,
        tourIndex: 1
      };

      if (behavior === "sit" && benchRef) {
        // Bật trực tiếp tư thế ngồi tĩnh (không crossfade từ tư thế đứng) và căn chính xác theo vị trí xương hông & đầu gối!
        if (actions && actions.idle) actions.idle.stop();
        if (actions && actions.sit) {
          actions.sit.reset().setEffectiveTimeScale(0.35).setEffectiveWeight(1).play();
          agent.currentAction = actions.sit;
        }
        if (mixer) mixer.update(0.25);

        // Đo vị trí xương thực tế trong hệ tọa độ cục bộ của root (+Z hướng về phía trước, +Y hướng lên)
        root.position.set(0, 0, 0);
        root.rotation.set(0, 0, 0);
        root.updateMatrixWorld(true);

        var boneHip = null;
        var boneKneeL = null;
        var boneKneeR = null;
        var boneFootL = null;
        var boneUpperLegL = null;
        model.traverse(function (o) {
          if (!o.name) return;
          if (/^Hips$/i.test(o.name)) boneHip = o;
          else if (/^UpperLeg\.L$/i.test(o.name)) boneUpperLegL = o;
          else if (/^LowerLeg\.L$/i.test(o.name)) boneKneeL = o;
          else if (/^LowerLeg\.R$/i.test(o.name)) boneKneeR = o;
          else if (/^Foot\.L$/i.test(o.name)) boneFootL = o;
        });

        var vTmp = new THREE.Vector3();
        var hipY = 0.56;
        var hipZ = -0.18;
        var kneeY = 0.54;
        var kneeZ = 0.14;
        var footY = 0.02;

        if (boneUpperLegL || boneHip) {
          (boneUpperLegL || boneHip).getWorldPosition(vTmp);
          hipY = vTmp.y;
          hipZ = vTmp.z;
        }
        if (boneKneeL) {
          boneKneeL.getWorldPosition(vTmp);
          kneeY = vTmp.y;
          kneeZ = vTmp.z;
        }
        if (boneKneeR) {
          boneKneeR.getWorldPosition(vTmp);
          kneeY = (kneeY + vTmp.y) * 0.5;
          kneeZ = Math.max(kneeZ, vTmp.z);
        }
        if (boneFootL) {
          boneFootL.getWorldPosition(vTmp);
          footY = vTmp.y;
        }

        // 1) Nâng phần hông & đùi nằm gọn PHÍA TRÊN mặt ghế gỗ óc chó (y = 0.53m), tuyệt đối không xuyên mặt ghế
        var thighUnderY = Math.min(hipY, kneeY) - 0.095;
        var extraY = typeof spec.seatOffsetY === "number" ? spec.seatOffsetY : 0.02;
        var liftY = (benchRef.seatTopY + extraY) - thighUnderY;
        if (footY + liftY < 0.01) {
          liftY = 0.01 - footY;
        }
        model.position.y += liftY;

        // 2) Đẩy nhân vật ra đúng mép trước của ghế dựa trên cả hipZ lẫn kneeZ:
        //    - Đầu gối & cẳng chân nằm HOÀN TOÀN PHÍA NGOÀI mép gỗ trước (halfDepth + clearance)
        //    - Xương hông/mông (forwardFromCenter + hipZ) vẫn tựa vững trên mặt gỗ ghế
        var kneeClearance = typeof spec.kneeClearance === "number" ? spec.kneeClearance : 0.14;
        var forwardFromCenter = (benchRef.halfDepth + kneeClearance) - kneeZ;
        var maxFwd = (benchRef.halfDepth - 0.10) - hipZ;
        var minFwd = (-benchRef.halfDepth + 0.16) - hipZ;
        forwardFromCenter = Math.max(minFwd, Math.min(maxFwd, forwardFromCenter));

        var fwdX = Math.sin(benchRef.rotY);
        var fwdZ = Math.cos(benchRef.rotY);
        agent.x = benchRef.centerX + fwdX * forwardFromCenter;
        agent.z = benchRef.centerZ + fwdZ * forwardFromCenter;
        root.position.set(agent.x, 0, agent.z);
        root.rotation.set(0, benchRef.rotY, 0);

        // Bóng tiếp xúc dưới đôi bàn chân đặt phía trước mép ghế
        shadowDisc.position.set(0, 0.012, kneeZ + 0.04);
      } else {
        // Lệch pha animation ngẫu nhiên để các khách không nhún thở đồng loạt giống nhau
        if (mixer) mixer.update((idx * 0.43) % 2.4);
      }

      agents.push(agent);
    }

    function pickNextGalleryStop(agent) {
      var tourStops = [
        GALLERY_STOPS.vn[0],
        GALLERY_STOPS.vn[1],
        GALLERY_STOPS.vn[2],
        GALLERY_STOPS.vn[3],
        GALLERY_STOPS.world[1],
        GALLERY_STOPS.student[1]
      ];
      var chosen;
      if (agent.behavior === "tour_teacher") {
        agent.tourIndex = (agent.tourIndex + 1) % tourStops.length;
        chosen = tourStops[agent.tourIndex];
      } else if (agent.behavior === "mona") {
        // Khách đứng ngắm Mona Lisa chủ yếu ở quanh Mona Lisa, thỉnh thoảng bước nhẹ đổi góc nhìn
        chosen = GALLERY_STOPS.mona[Math.floor(Math.random() * GALLERY_STOPS.mona.length)];
      } else {
        var all = GALLERY_STOPS.world.concat(GALLERY_STOPS.vn, GALLERY_STOPS.student);
        chosen = all[Math.floor(Math.random() * all.length)];
      }
      agent.lookAt = { x: chosen.lookX, z: chosen.lookZ };
      agent.waypoints = buildWaypoints(agent.x, agent.z, chosen.x, chosen.z);
      agent.state = "walking";
      playAction(agent, "walk");
    }

    async function loadFromManifest() {
      if (typeof THREE.GLTFLoader !== "function") {
        statusInfo.message = "Chưa nạp GLTFLoader.";
        return statusInfo;
      }
      var manifest;
      try {
        var res = await fetch(MANIFEST_URL + "?v=" + Date.now(), { cache: "no-store" });
        if (!res.ok) {
          statusInfo.message = "Chưa có manifest khách tham quan.";
          return statusInfo;
        }
        manifest = await res.json();
      } catch (_) {
        statusInfo.message = "Không đọc được manifest khách tham quan.";
        return statusInfo;
      }

      var entries = (manifest && Array.isArray(manifest.models) ? manifest.models : []).filter(function (m) {
        return m && m.enabled === true && m.file;
      });
      statusInfo.manifestModels = entries.length;

      if (!entries.length) {
        statusInfo.ready = true;
        statusInfo.message = "Chưa bật model GLB nào trong assets/models/visitors/manifest.json.";
        return statusInfo;
      }

      var loader = new THREE.GLTFLoader();
      if (typeof THREE.DRACOLoader === "function") {
        var draco = new THREE.DRACOLoader();
        draco.setDecoderPath(manifest.dracoDecoderPath || "https://www.gstatic.com/draco/versioned/decoders/1.5.6/");
        loader.setDRACOLoader(draco);
      }

      var cache = {};
      for (var i = 0; i < Math.min(12, entries.length); i += 1) {
        var spec = entries[i];
        var path = "assets/models/visitors/" + spec.file;
        try {
          var gltf = cache[path];
          if (!gltf) {
            gltf = await new Promise(function (resolve, reject) {
              loader.load(path, resolve, undefined, reject);
            });
            cache[path] = gltf;
          }
          spawnAgent(gltf.scene, gltf.animations || [], spec, i);
          loadedCount += 1;
        } catch (err) {
          // Bỏ qua nếu thiếu tệp, tuyệt đối không dùng hình khối thô
        }
      }

      setQuality(qualityMode);
      statusInfo.ready = true;
      statusInfo.loadedCount = loadedCount;
      statusInfo.visibleCount = agents.filter(function (a) { return a.root.visible; }).length;
      statusInfo.message = loadedCount > 0
        ? ("Đã nạp " + loadedCount + " khách tham quan 3D GLB có khung xương (CC0 1.0 · Quaternius).")
        : "Không tải được tệp GLB trong assets/models/visitors/.";
      if (typeof options.onStatusChange === "function") options.onStatusChange(statusInfo);
      return statusInfo;
    }

    function setQuality(mode) {
      qualityMode = mode === "low" ? "low" : "high";
      // Ở chế độ Thấp: giữ 6 khách đại diện (2 trước Mona Lisa, cô giáo + 2 học sinh, 1 người ngồi ghế) để ưu tiên FPS di động
      var lowKeepIds = {
        "mona-visitor-1": true,
        "mona-visitor-2": true,
        "tour-teacher": true,
        "tour-student-1": true,
        "tour-student-2": true,
        "bench-sitter-1": true
      };
      var vis = 0;
      agents.forEach(function (ag) {
        ag.root.visible = qualityMode === "high" ? true : Boolean(lowKeepIds[ag.id]);
        if (ag.root.visible) vis += 1;
      });
      statusInfo.visibleCount = vis;
      if (typeof options.onStatusChange === "function") options.onStatusChange(statusInfo);
    }

    function update(dt) {
      if (!agents.length) return;
      var cam = getCameraState ? getCameraState() : null;
      var artworks = getArtworks ? getArtworks() : [];
      var lightboxOpen = Boolean(cam && cam.lightboxOpen);

      var teacher = null;
      for (var ti = 0; ti < agents.length; ti += 1) {
        if (agents[ti].behavior === "tour_teacher") { teacher = agents[ti]; break; }
      }

      for (var i = 0; i < agents.length; i += 1) {
        var ag = agents[i];
        if (!ag.root.visible) continue;
        if (ag.mixer) ag.mixer.update(lightboxOpen ? dt * 0.12 : dt);
        if (lightboxOpen) continue;

        if (ag.behavior === "sit") {
          ag.root.position.set(ag.x, 0, ag.z);
          ag.root.rotation.y = ag.yaw;
          continue;
        }

        // Nhóm 3 học sinh bám theo cô giáo thành vòng cung tôn trọng tranh
        if (ag.behavior === "tour_student" && teacher) {
          var sSlot = ag.studentSlot;
          var behindX = -Math.sin(teacher.yaw) * 1.48;
          var behindZ = -Math.cos(teacher.yaw) * 1.48;
          var sideX = Math.cos(teacher.yaw) * (sSlot * 1.24);
          var sideZ = -Math.sin(teacher.yaw) * (sSlot * 1.24);
          var desiredX = teacher.x + behindX + sideX;
          var desiredZ = teacher.z + behindZ + sideZ;
          var dToSlot = Math.hypot(desiredX - ag.x, desiredZ - ag.z);
          if (dToSlot > 0.55 && ag.waypoints.length === 0) {
            ag.waypoints = buildWaypoints(ag.x, ag.z, desiredX, desiredZ);
            ag.state = "walking";
            playAction(ag, "walk");
          }
          if (teacher.lookAt) ag.lookAt = teacher.lookAt;
        }

        // 1) Tránh camera người dùng & tự né đường nhìn khi người dùng tiến sát ngắm tranh
        var avoidX = 0;
        var avoidZ = 0;
        if (cam && cam.phase === "exploring") {
          var dCamX = ag.x - cam.x;
          var dCamZ = ag.z - cam.z;
          var dCam = Math.hypot(dCamX, dCamZ) || 0.001;
          if (dCam < 1.55) {
            var push = (1.55 - dCam) * 2.4;
            avoidX += (dCamX / dCam) * push;
            avoidZ += (dCamZ / dCam) * push;
          }
          // Nếu người dùng đứng ngắm cận cảnh tranh (< 4.5m), khách nằm trong hình nón nhìn sẽ bước dạt sang bên
          for (var ai = 0; ai < artworks.length; ai += 1) {
            var sl = artworks[ai].slot;
            var camArtDist = Math.hypot(cam.x - sl.x, cam.z - sl.z);
            if (camArtDist < 4.6) {
              var agArtDist = Math.hypot(ag.x - sl.x, ag.z - sl.z);
              if (agArtDist < camArtDist + 0.55 && agArtDist < 4.0) {
                var relX = ag.x - sl.x;
                var relZ = ag.z - sl.z;
                var lateral = relX * sl.nz - relZ * sl.nx;
                if (Math.abs(lateral) < 1.65) {
                  var sideSign = lateral >= 0 ? 1 : -1;
                  avoidX += sl.nz * sideSign * 1.85;
                  avoidZ += -sl.nx * sideSign * 1.85;
                }
              }
            }
          }
        }

        // 2) Tách khoảng cách giữa các khách để tuyệt đối không xuyên qua nhau
        for (var j = 0; j < agents.length; j += 1) {
          if (i === j || !agents[j].root.visible) continue;
          var other = agents[j];
          var ox = ag.x - other.x;
          var oz = ag.z - other.z;
          var od = Math.hypot(ox, oz) || 0.001;
          if (od < 1.08) {
            var sep = (1.08 - od) * 2.1;
            avoidX += (ox / od) * sep;
            avoidZ += (oz / od) * sep;
          }
        }

        // 3) Di chuyển theo waypoint hoặc dừng ngắm tranh / trò chuyện tự nhiên
        if (ag.state === "walking" && ag.waypoints.length) {
          var wp = ag.waypoints[0];
          var vx = wp.x - ag.x;
          var vz = wp.z - ag.z;
          var dist = Math.hypot(vx, vz);
          if (dist < 0.25) {
            ag.waypoints.shift();
            if (!ag.waypoints.length) {
              ag.state = "admiring";
              ag.timer = ag.behavior === "tour_teacher" ? (15 + Math.random() * 8) : (12 + Math.random() * 12);
              playAction(ag, "idle");
            }
          } else {
            var moveX = (vx / dist) * ag.speed + avoidX * 0.45;
            var moveZ = (vz / dist) * ag.speed + avoidZ * 0.45;
            var nextP = keepOutsideMonaRope(ag.x + moveX * dt, ag.z + moveZ * dt);
            ag.x = nextP.x;
            ag.z = nextP.z;
            ag.targetYaw = Math.atan2(moveX, moveZ);
          }
        } else {
          if (Math.hypot(avoidX, avoidZ) > 0.14) {
            var nudged = keepOutsideMonaRope(ag.x + avoidX * dt, ag.z + avoidZ * dt);
            ag.x = nudged.x;
            ag.z = nudged.z;
            playAction(ag, "walk");
          } else if (ag.currentAction === (ag.actions && ag.actions.walk)) {
            playAction(ag, "idle");
          }

          if (ag.lookAt) {
            ag.targetYaw = Math.atan2(ag.lookAt.x - ag.x, ag.lookAt.z - ag.z);
          }

          // Thỉnh thoảng cử chỉ nhẹ khi cô giáo thuyết minh hoặc cặp đôi trò chuyện (luân phiên Idle <-> Interact tự nhiên)
          if (ag.behavior === "tour_teacher" || ag.behavior === "pair_a" || ag.behavior === "pair_b") {
            ag.gestureTimer -= dt;
            if (ag.gestureTimer <= 0) {
              ag.gestureActive = !ag.gestureActive;
              playAction(ag, ag.gestureActive ? "talk" : "idle");
              ag.gestureTimer = ag.gestureActive ? (2.2 + Math.random() * 1.4) : (4.2 + Math.random() * 4.5);
            }
          }

          ag.timer -= dt;
          if (ag.timer <= 0 && ag.behavior !== "tour_student" && ag.behavior !== "pair_a" && ag.behavior !== "pair_b") {
            pickNextGalleryStop(ag);
          }
        }

        ag.yaw += normalizeAngle(ag.targetYaw - ag.yaw) * Math.min(1, 5.0 * dt);
        ag.root.position.set(ag.x, 0, ag.z);
        ag.root.rotation.y = ag.yaw;
      }
    }

    return {
      load: loadFromManifest,
      update: update,
      setQuality: setQuality,
      getStatus: function () { return statusInfo; },
      getAgents: function () {
        return agents.map(function (a) {
          return { id: a.id, role: a.role, behavior: a.behavior, x: Number(a.x.toFixed(2)), z: Number(a.z.toFixed(2)), visible: a.root.visible, state: a.state };
        });
      }
    };
  }

  window.ArtMuseumVisitors = {
    create: createVisitorSystem
  };
})();
