(function () {
  var STORAGE_KEY = "artcanvas.musicPrefs.v1";
  var DEFAULT_ART = "assets/themes/vn-to-ngoc-van-hoa-hue.jpg";
  var DEFAULT_TRACK = {
    videoId: "FhPmHEGzyvU",
    title: "Nhạc Cổ Tranh Thư Giãn — Hòa Tấu Đàn Tranh Sáo Trúc",
    artist: "Hoa Ngữ Chill Vibes"
  };

  var VALID_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
  var PENTATONIC_SCALE = [
    293.66, // D4
    329.63, // E4
    369.99, // F#4
    440.00, // A4
    493.88, // B4
    587.33, // D5
    659.25, // E5
    739.99, // F#5
    880.00  // A5
  ];
  var GUZHENG_PHRASE = [
    { idx: 4, len: 1.6, grace: 3 },
    { idx: 5, len: 1.9, flute: true },
    { idx: 6, len: 1.3 },
    { idx: 5, len: 1.5 },
    { idx: 3, len: 2.1, grace: 2, flute: true },
    { idx: 4, len: 1.4 },
    { idx: 2, len: 1.8 },
    { idx: 0, len: 2.3, bass: true },
    { idx: 2, len: 1.3 },
    { idx: 3, len: 1.7, grace: 4 },
    { idx: 5, len: 2.0, flute: true },
    { idx: 7, len: 1.8 },
    { idx: 6, len: 1.4 },
    { idx: 5, len: 1.9, bass: true },
    { idx: 3, len: 1.6 },
    { idx: 2, len: 2.4, flute: true }
  ];

  var prefs = loadPrefs();
  var runtime = {
    dockEl: null,
    ytPlayer: null,
    ytReady: false,
    ytLoading: false,
    ytLoadTimer: null,
    ytResumeCheckTimer: null,
    ytApiCallbacksQueued: false,
    needsGestureResume: false,
    synthCtx: null,
    synthMaster: null,
    synthTimer: null,
    synthStep: 0,
    activeEngine: "youtube",
    statusNote: "",
    isPlayingNow: false
  };

  function safeGetStorage(key) {
    try {
      return window.localStorage ? window.localStorage.getItem(key) : null;
    } catch (e) {
      return null;
    }
  }

  function safeSetStorage(key, value) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    } catch (e) {
      // Ignore quota / privacy mode storage restrictions
    }
  }

  function clampVolume(v) {
    var n = Number(v);
    if (!Number.isFinite(n)) return 55;
    return Math.max(0, Math.min(100, Math.round(n)));
  }

  function parseYouTubeId(raw) {
    if (!raw) return "";
    var trimmed = String(raw).trim();
    if (VALID_VIDEO_ID.test(trimmed)) return trimmed;
    try {
      var u = new URL(trimmed);
      var host = u.hostname.replace(/^www\./i, "").toLowerCase();
      var candidate = "";
      if (host === "youtu.be") {
        candidate = u.pathname.split("/").filter(Boolean)[0] || "";
      } else if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
        candidate = u.searchParams.get("v") || "";
        if (!candidate) {
          var parts = u.pathname.split("/").filter(Boolean);
          if (parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live") {
            candidate = parts[1] || "";
          }
        }
      }
      if (VALID_VIDEO_ID.test(candidate)) return candidate;
    } catch (e) {
      return "";
    }
    return "";
  }

  function loadPrefs() {
    var raw = safeGetStorage(STORAGE_KEY);
    var base = {
      playing: false,
      volume: 55,
      muted: false,
      expanded: false,
      mode: "youtube", // "youtube" | "synth"
      videoId: DEFAULT_TRACK.videoId,
      title: DEFAULT_TRACK.title,
      artist: DEFAULT_TRACK.artist
    };
    if (!raw) return base;
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return base;
      var id = parseYouTubeId(parsed.videoId) || DEFAULT_TRACK.videoId;
      return {
        playing: Boolean(parsed.playing),
        volume: clampVolume(parsed.volume),
        muted: Boolean(parsed.muted),
        expanded: Boolean(parsed.expanded),
        mode: parsed.mode === "synth" ? "synth" : "youtube",
        videoId: id,
        title: typeof parsed.title === "string" && parsed.title.trim()
          ? parsed.title.trim().slice(0, 120)
          : (id === DEFAULT_TRACK.videoId ? DEFAULT_TRACK.title : "Nhạc nền YouTube (" + id + ")"),
        artist: typeof parsed.artist === "string" && parsed.artist.trim()
          ? parsed.artist.trim().slice(0, 80)
          : (id === DEFAULT_TRACK.videoId ? DEFAULT_TRACK.artist : "YouTube")
      };
    } catch (e) {
      return base;
    }
  }

  function savePrefs() {
    safeSetStorage(STORAGE_KEY, JSON.stringify(prefs));
  }

  function escapeHtml(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function notify(msg, type) {
    if (typeof window.showToast === "function") {
      window.showToast(msg, type || "info");
    }
  }

  function resolveArtUrl(videoId) {
    if (runtime.activeThumbLoaded && VALID_VIDEO_ID.test(videoId)) {
      return "https://i.ytimg.com/vi/" + videoId + "/hqdefault.jpg";
    }
    return DEFAULT_ART;
  }

  function refreshTrackThumbnail() {
    if (!runtime.dockEl || prefs.mode !== "youtube" || !prefs.playing) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    var url = "https://i.ytimg.com/vi/" + prefs.videoId + "/hqdefault.jpg";
    var discImg = runtime.dockEl.querySelector("#atelier-music-disc-img");
    if (discImg && discImg.getAttribute("src") !== url) {
      discImg.onerror = function () {
        discImg.onerror = null;
        discImg.src = DEFAULT_ART;
      };
      discImg.src = url;
      runtime.activeThumbLoaded = true;
    }
  }

  function setStatus(note) {
    runtime.statusNote = note || "";
    updateUI();
  }

  // ---- Offline Pentatonic Guzheng (Cổ Tranh Ngũ Cung) Synth ----
  function ensureSynthAudio() {
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!runtime.synthCtx) {
      runtime.synthCtx = new AudioCtx();
      runtime.synthMaster = runtime.synthCtx.createGain();
      runtime.synthMaster.gain.value = prefs.muted ? 0 : (prefs.volume / 100) * 0.28;
      runtime.synthMaster.connect(runtime.synthCtx.destination);
    }
    return runtime.synthCtx;
  }

  function syncSynthGain() {
    if (!runtime.synthCtx || !runtime.synthMaster) return;
    var target = prefs.muted || !runtime.isPlayingNow ? 0 : (prefs.volume / 100) * 0.28;
    try {
      runtime.synthMaster.gain.setTargetAtTime(target, runtime.synthCtx.currentTime, 0.06);
    } catch (e) {
      runtime.synthMaster.gain.value = target;
    }
  }

  function pluckString(freq, durationSec, gainAmount, delaySec) {
    var ctx = runtime.synthCtx;
    if (!ctx || !runtime.synthMaster) return;
    var t0 = ctx.currentTime + (delaySec || 0);

    var osc1 = ctx.createOscillator();
    var osc2 = ctx.createOscillator();
    var filter = ctx.createBiquadFilter();
    var env = ctx.createGain();

    osc1.type = "triangle";
    osc1.frequency.setValueAtTime(freq, t0);
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(freq * 2, t0);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.min(3400, freq * 5.2), t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.4), t0 + durationSec);

    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gainAmount, t0 + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

    var harmonicGain = ctx.createGain();
    harmonicGain.gain.value = 0.22;

    osc1.connect(filter);
    osc2.connect(harmonicGain);
    harmonicGain.connect(filter);
    filter.connect(env);
    env.connect(runtime.synthMaster);

    osc1.start(t0);
    osc2.start(t0);
    osc1.stop(t0 + durationSec + 0.04);
    osc2.stop(t0 + durationSec + 0.04);
  }

  function playFluteBreath(freq, durationSec) {
    var ctx = runtime.synthCtx;
    if (!ctx || !runtime.synthMaster) return;
    var t0 = ctx.currentTime;
    var osc = ctx.createOscillator();
    var lfo = ctx.createOscillator();
    var lfoGain = ctx.createGain();
    var env = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t0);
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(4.6, t0);
    lfoGain.gain.setValueAtTime(2.6, t0);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(0.11, t0 + 0.45);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

    osc.connect(env);
    env.connect(runtime.synthMaster);
    osc.start(t0);
    lfo.start(t0);
    osc.stop(t0 + durationSec + 0.05);
    lfo.stop(t0 + durationSec + 0.05);
  }

  function scheduleNextSynthStep() {
    if (!runtime.isPlayingNow || runtime.activeEngine !== "synth") return;
    var step = GUZHENG_PHRASE[runtime.synthStep % GUZHENG_PHRASE.length];
    runtime.synthStep = (runtime.synthStep + 1) % GUZHENG_PHRASE.length;

    var freq = PENTATONIC_SCALE[step.idx];
    if (typeof step.grace === "number") {
      pluckString(PENTATONIC_SCALE[step.grace], 0.9, 0.28, 0);
      pluckString(freq, 2.3, 0.52, 0.08);
    } else {
      pluckString(freq, 2.4, 0.54, 0);
    }
    if (step.bass) {
      pluckString(PENTATONIC_SCALE[0] * 0.5, 3.0, 0.34, 0.02);
    }
    if (step.flute) {
      playFluteBreath(freq, 2.6);
    }

    var delayMs = Math.round(step.len * 430);
    runtime.synthTimer = window.setTimeout(scheduleNextSynthStep, delayMs);
  }

  function stopSynth() {
    if (runtime.synthTimer) {
      window.clearTimeout(runtime.synthTimer);
      runtime.synthTimer = null;
    }
    syncSynthGain();
  }

  function startSynth() {
    stopYouTubeTimers();
    pauseYouTubeInternal();
    runtime.activeEngine = "synth";
    var ctx = ensureSynthAudio();
    if (!ctx) {
      runtime.isPlayingNow = false;
      setStatus("Trình duyệt không hỗ trợ Web Audio");
      return false;
    }
    var launchLoop = function () {
      runtime.needsGestureResume = false;
      runtime.isPlayingNow = true;
      runtime.statusNote = "Đang hòa tấu Cổ Tranh Ngũ Cung (Ngoại tuyến)";
      syncSynthGain();
      if (!runtime.synthTimer) {
        scheduleNextSynthStep();
      }
      updateUI();
    };
    if (ctx.state === "suspended") {
      ctx.resume().then(launchLoop).catch(function () {
        runtime.needsGestureResume = true;
        runtime.isPlayingNow = false;
        setStatus("Chạm vào trang để phát tiếp Cổ Tranh");
      });
    } else {
      launchLoop();
    }
    return true;
  }

  // ---- YouTube IFrame Player API ----
  function stopYouTubeTimers() {
    if (runtime.ytLoadTimer) {
      window.clearTimeout(runtime.ytLoadTimer);
      runtime.ytLoadTimer = null;
    }
    if (runtime.ytResumeCheckTimer) {
      window.clearTimeout(runtime.ytResumeCheckTimer);
      runtime.ytResumeCheckTimer = null;
    }
  }

  function pauseYouTubeInternal() {
    if (runtime.ytPlayer && runtime.ytReady && typeof runtime.ytPlayer.pauseVideo === "function") {
      try {
        runtime.ytPlayer.pauseVideo();
      } catch (e) {
        // Ignore teardown errors
      }
    }
  }

  function syncYouTubeVolume() {
    if (!runtime.ytPlayer || !runtime.ytReady) return;
    try {
      if (prefs.muted) {
        runtime.ytPlayer.mute();
      } else {
        runtime.ytPlayer.unMute();
      }
      runtime.ytPlayer.setVolume(prefs.volume);
    } catch (e) {
      // Ignore YT sync error
    }
  }

  function fallbackToSynth(reasonMsg) {
    stopYouTubeTimers();
    runtime.ytLoading = false;
    runtime.activeEngine = "synth";
    runtime.statusNote = reasonMsg || "Tự chuyển sang Cổ Tranh Ngũ Cung";
    if (prefs.playing) {
      startSynth();
    } else {
      updateUI();
    }
    notify(runtime.statusNote, "warning");
  }

  function mountYouTubePlayer() {
    var host = runtime.dockEl && runtime.dockEl.querySelector("#atelier-yt-host");
    if (!host || !window.YT || typeof window.YT.Player !== "function") return;
    runtime.activeEngine = "youtube";
    if (runtime.ytPlayer) {
      syncYouTubeVolume();
      if (prefs.playing) {
        tryPlayYouTube();
      }
      return;
    }

    var vars = {
      autoplay: prefs.playing ? 1 : 0,
      controls: 1,
      modestbranding: 1,
      rel: 0,
      playsinline: 1,
      loop: 1,
      playlist: prefs.videoId
    };
    if (window.location && window.location.protocol && window.location.protocol.indexOf("http") === 0) {
      vars.origin = window.location.origin;
    }

    try {
      runtime.ytPlayer = new window.YT.Player(host, {
        width: "260",
        height: "146",
        videoId: prefs.videoId,
        playerVars: vars,
        events: {
          onReady: function () {
            stopYouTubeTimers();
            runtime.ytLoading = false;
            runtime.ytReady = true;
            syncYouTubeVolume();
            if (prefs.playing && prefs.mode === "youtube") {
              tryPlayYouTube();
            } else {
              updateUI();
            }
          },
          onStateChange: function (evt) {
            if (!window.YT || !window.YT.PlayerState) return;
            var state = evt.data;
            if (state === window.YT.PlayerState.PLAYING) {
              runtime.activeEngine = "youtube";
              runtime.needsGestureResume = false;
              runtime.isPlayingNow = true;
              prefs.playing = true;
              runtime.statusNote = "Đang phát từ YouTube";
              savePrefs();
              refreshTrackThumbnail();
              updateUI();
            } else if (state === window.YT.PlayerState.PAUSED) {
              if (prefs.mode === "youtube" && runtime.activeEngine === "youtube") {
                runtime.isPlayingNow = false;
                runtime.statusNote = "Đã tạm dừng";
                updateUI();
              }
            } else if (state === window.YT.PlayerState.ENDED) {
              if (prefs.playing && prefs.mode === "youtube") {
                tryPlayYouTube();
              }
            }
          },
          onError: function () {
            if (prefs.mode === "youtube") {
              fallbackToSynth("Video YouTube bị chặn — tự chuyển Cổ Tranh Ngũ Cung");
            }
          }
        }
      });
    } catch (e) {
      fallbackToSynth("Không thể khởi tạo trình phát YouTube — dùng Cổ Tranh Ngũ Cung");
    }
  }

  function tryPlayYouTube() {
    if (!runtime.ytPlayer || !runtime.ytReady) return;
    syncYouTubeVolume();
    try {
      runtime.ytPlayer.playVideo();
    } catch (e) {
      fallbackToSynth("Không phát được YouTube — tự chuyển Cổ Tranh Ngũ Cung");
      return;
    }
    if (runtime.ytResumeCheckTimer) {
      window.clearTimeout(runtime.ytResumeCheckTimer);
    }
    runtime.ytResumeCheckTimer = window.setTimeout(function () {
      if (!runtime.ytPlayer || prefs.mode !== "youtube" || !prefs.playing) return;
      try {
        var st = runtime.ytPlayer.getPlayerState();
        var PS = window.YT && window.YT.PlayerState;
        if (PS && st !== PS.PLAYING && st !== PS.BUFFERING) {
          runtime.needsGestureResume = true;
          runtime.isPlayingNow = false;
          setStatus("Nhấn ▶ để phát tiếp nhạc nền");
        }
      } catch (e) {
        // Ignore state probe failure
      }
    }, 1100);
  }

  function ensureYouTubeApiAndPlay() {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      fallbackToSynth("Không có mạng — đang hòa tấu Cổ Tranh Ngũ Cung");
      return;
    }
    if (window.YT && typeof window.YT.Player === "function") {
      mountYouTubePlayer();
      return;
    }
    if (runtime.ytLoading) return;

    runtime.ytLoading = true;
    setStatus("Đang kết nối trình phát YouTube...");

    runtime.ytLoadTimer = window.setTimeout(function () {
      if (!runtime.ytReady && prefs.mode === "youtube" && prefs.playing) {
        fallbackToSynth("YouTube phản hồi chậm — chuyển sang Cổ Tranh Ngũ Cung");
      }
    }, 8000);

    if (!runtime.ytApiCallbacksQueued) {
      runtime.ytApiCallbacksQueued = true;
      var prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () {
        if (typeof prevReady === "function") {
          try { prevReady(); } catch (e) {}
        }
        runtime.ytLoading = false;
        if (prefs.mode === "youtube") {
          mountYouTubePlayer();
        }
      };
    }

    if (!document.querySelector('script[data-artcanvas-yt-api="1"]')) {
      var tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      tag.async = true;
      tag.setAttribute("data-artcanvas-yt-api", "1");
      tag.onerror = function () {
        fallbackToSynth("Không tải được YouTube — đang hòa tấu Cổ Tranh Ngũ Cung");
      };
      document.head.appendChild(tag);
    }
  }

  // ---- Controls & Public API ----
  function startPlayback() {
    prefs.playing = true;
    savePrefs();
    if (prefs.mode === "synth") {
      startSynth();
    } else {
      ensureYouTubeApiAndPlay();
      refreshTrackThumbnail();
    }
    updateUI();
  }

  function pausePlayback() {
    prefs.playing = false;
    runtime.isPlayingNow = false;
    runtime.needsGestureResume = false;
    savePrefs();
    stopYouTubeTimers();
    pauseYouTubeInternal();
    stopSynth();
    setStatus("Đã tạm dừng");
  }

  function togglePlay() {
    if (runtime.isPlayingNow || (prefs.playing && !runtime.needsGestureResume)) {
      pausePlayback();
    } else {
      startPlayback();
    }
  }

  function setMode(mode) {
    var next = mode === "synth" ? "synth" : "youtube";
    if (prefs.mode === next && !prefs.playing) {
      updateUI();
      return;
    }
    prefs.mode = next;
    runtime.activeEngine = next;
    savePrefs();
    if (next === "synth") {
      pauseYouTubeInternal();
      stopYouTubeTimers();
      if (prefs.playing) {
        startSynth();
      } else {
        runtime.isPlayingNow = false;
        setStatus("Chế độ Cổ Tranh Ngũ Cung (Ngoại tuyến)");
      }
    } else {
      stopSynth();
      runtime.isPlayingNow = false;
      if (prefs.playing) {
        ensureYouTubeApiAndPlay();
        refreshTrackThumbnail();
      } else {
        setStatus("Chế độ YouTube Cổ Tranh");
      }
    }
    updateUI();
  }

  function setVolume(vol) {
    prefs.volume = clampVolume(vol);
    if (prefs.volume > 0 && prefs.muted) {
      prefs.muted = false;
    }
    savePrefs();
    syncSynthGain();
    syncYouTubeVolume();
    updateUI();
  }

  function toggleMute() {
    prefs.muted = !prefs.muted;
    savePrefs();
    syncSynthGain();
    syncYouTubeVolume();
    updateUI();
  }

  function toggleExpand(forceState) {
    prefs.expanded = typeof forceState === "boolean" ? forceState : !prefs.expanded;
    savePrefs();
    if (prefs.expanded && prefs.mode === "youtube" && !runtime.ytPlayer && typeof navigator !== "undefined" && navigator.onLine !== false) {
      // Pre-load player cleanly only when user explicitly opens panel in YouTube mode
      ensureYouTubeApiAndPlayOnExpand();
    }
    updateUI();
  }

  function ensureYouTubeApiAndPlayOnExpand() {
    if (runtime.ytPlayer || runtime.ytLoading || prefs.mode !== "youtube") return;
    if (prefs.playing) {
      ensureYouTubeApiAndPlay();
    }
  }

  function fetchTrackMetadata(videoId) {
    if (typeof fetch !== "function" || (typeof navigator !== "undefined" && navigator.onLine === false)) {
      return;
    }
    var targetUrl = "https://www.youtube.com/oembed?url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + videoId) + "&format=json";
    fetch(targetUrl)
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        if (!data || prefs.videoId !== videoId) return;
        if (data.title) prefs.title = String(data.title).slice(0, 120);
        if (data.author_name) prefs.artist = String(data.author_name).slice(0, 80);
        savePrefs();
        updateUI();
      })
      .catch(function () {
        // Ignore optional metadata lookup errors offline
      });
  }

  function setVideoUrl(rawUrl) {
    var id = parseYouTubeId(rawUrl);
    if (!id) {
      notify("Liên kết YouTube chưa hợp lệ (ví dụ: https://youtu.be/FhPmHEGzyvU).", "warning");
      return false;
    }
    prefs.videoId = id;
    prefs.mode = "youtube";
    runtime.activeThumbLoaded = false;
    if (id === DEFAULT_TRACK.videoId) {
      prefs.title = DEFAULT_TRACK.title;
      prefs.artist = DEFAULT_TRACK.artist;
    } else {
      prefs.title = "Nhạc nền YouTube (" + id + ")";
      prefs.artist = "Đang tải tên bài...";
      fetchTrackMetadata(id);
    }
    prefs.playing = true;
    savePrefs();
    stopSynth();

    if (runtime.ytPlayer && runtime.ytReady && typeof runtime.ytPlayer.loadVideoById === "function") {
      try {
        runtime.ytPlayer.loadVideoById(id);
        syncYouTubeVolume();
      } catch (e) {
        ensureYouTubeApiAndPlay();
      }
    } else {
      ensureYouTubeApiAndPlay();
    }
    refreshTrackThumbnail();
    updateUI();
    notify("Đã đổi nhạc nền YouTube.", "success");
    return true;
  }

  // ---- UI Rendering & Sync ----
  function renderDock() {
    if (document.getElementById("atelier-music-dock")) {
      runtime.dockEl = document.getElementById("atelier-music-dock");
      return;
    }
    var dock = document.createElement("aside");
    dock.id = "atelier-music-dock";
    dock.className = "atelier-music-dock";
    dock.setAttribute("aria-label", "Trình phát nhạc nền phòng tranh");

    dock.innerHTML = [
      '<div class="atelier-music-panel is-collapsed" id="atelier-music-panel" role="region" aria-label="Bảng điều khiển nhạc nền">',
      '  <div class="atelier-music-panel-head">',
      '    <div>',
      '      <p class="atelier-music-kicker">KHÔNG GIAN ÂM NHẠC PHÒNG TRANH</p>',
      '      <h4 class="atelier-music-title" id="atelier-music-title"></h4>',
      '      <p class="atelier-music-artist" id="atelier-music-artist"></p>',
      '    </div>',
      '    <button type="button" class="atelier-music-close" id="atelier-music-close" title="Thu gọn trình phát" aria-label="Thu gọn trình phát">▾</button>',
      '  </div>',
      '  <div class="atelier-music-modes" role="tablist" aria-label="Nguồn phát nhạc">',
      '    <button type="button" class="atelier-music-mode-btn" data-music-mode="youtube" id="atelier-mode-youtube">YouTube Cổ Tranh</button>',
      '    <button type="button" class="atelier-music-mode-btn" data-music-mode="synth" id="atelier-mode-synth">Ngũ Cung (Offline)</button>',
      '  </div>',
      '  <div class="atelier-music-stage-wrap" id="atelier-music-stage-wrap">',
      '    <div class="atelier-music-stage" id="atelier-yt-host"></div>',
      '    <p class="atelier-music-stage-hint" id="atelier-music-stage-hint">Nhấn ▶ để phát hòa tấu Cổ Tranh từ YouTube.</p>',
      '  </div>',
      '  <div class="atelier-music-synth-card" id="atelier-music-synth-card" hidden>',
      '    <div class="atelier-music-wave" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>',
      '    <div>',
      '      <strong>Đàn Tranh & Sáo Trúc Ngũ Cung</strong>',
      '      <p>Âm thanh tổng hợp nhẹ bằng Web Audio API — phát mượt ngay cả khi mất mạng.</p>',
      '    </div>',
      '  </div>',
      '  <div class="atelier-music-controls-row">',
      '    <button type="button" class="atelier-music-icon-btn" id="atelier-music-panel-play" aria-label="Phát hoặc tạm dừng">▶</button>',
      '    <button type="button" class="atelier-music-icon-btn" id="atelier-music-mute" aria-label="Bật hoặc tắt tiếng">🔊</button>',
      '    <input type="range" class="atelier-music-slider" id="atelier-music-volume" min="0" max="100" step="1" aria-label="Âm lượng nhạc nền">',
      '    <span class="atelier-music-vol-label" id="atelier-music-vol-label">55%</span>',
      '  </div>',
      '  <form class="atelier-music-url-form" id="atelier-music-url-form">',
      '    <input type="text" class="atelier-music-url-input" id="atelier-music-url-input" placeholder="Dán link YouTube mới..." aria-label="Liên kết nhạc YouTube">',
      '    <button type="submit" class="atelier-music-url-btn">Đổi bài</button>',
      '  </form>',
      '  <div class="atelier-music-foot">',
      '    <span class="atelier-music-status" id="atelier-music-status">Sẵn sàng</span>',
      '    <div class="atelier-music-foot-links">',
      '      <button type="button" class="atelier-music-reset-btn" id="atelier-music-reset">Mặc định</button>',
      '      <a class="atelier-music-ext-link" id="atelier-music-ext-link" target="_blank" rel="noopener noreferrer">Mở YouTube ↗</a>',
      '    </div>',
      '  </div>',
      '</div>',
      '<div class="atelier-music-pill" id="atelier-music-pill">',
      '  <button type="button" class="atelier-music-disc-btn" id="atelier-music-play-pill" aria-label="Phát hoặc tạm dừng nhạc nền">',
      '    <img src="' + DEFAULT_ART + '" alt="Đĩa nhạc phòng tranh" id="atelier-music-disc-img" class="atelier-music-disc-img">',
      '    <span class="atelier-music-play-badge" id="atelier-music-play-badge" aria-hidden="true">▶</span>',
      '  </button>',
      '  <button type="button" class="atelier-music-pill-meta" id="atelier-music-expand" aria-expanded="false" aria-controls="atelier-music-panel">',
      '    <span class="atelier-music-pill-name" id="atelier-music-pill-name">Nhạc Cổ Tranh Thư Giãn</span>',
      '    <span class="atelier-music-pill-sub" id="atelier-music-pill-sub">Nhấn ▶ để nghe nhạc phòng tranh</span>',
      '  </button>',
      '</div>'
    ].join("\n");

    document.body.appendChild(dock);
    runtime.dockEl = dock;
    bindDockEvents(dock);
    updateUI();
  }

  function bindDockEvents(dock) {
    dock.querySelector("#atelier-music-play-pill").addEventListener("click", function () {
      togglePlay();
    });
    dock.querySelector("#atelier-music-panel-play").addEventListener("click", function () {
      togglePlay();
    });
    dock.querySelector("#atelier-music-expand").addEventListener("click", function () {
      toggleExpand();
    });
    dock.querySelector("#atelier-music-close").addEventListener("click", function () {
      toggleExpand(false);
    });
    dock.querySelector("#atelier-music-mute").addEventListener("click", function () {
      toggleMute();
    });
    dock.querySelector("#atelier-music-volume").addEventListener("input", function (e) {
      setVolume(e.target.value);
    });
    dock.querySelectorAll("[data-music-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setMode(btn.getAttribute("data-music-mode"));
      });
    });
    dock.querySelector("#atelier-music-url-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var input = dock.querySelector("#atelier-music-url-input");
      if (setVideoUrl(input.value)) {
        input.value = "";
      }
    });
    dock.querySelector("#atelier-music-reset").addEventListener("click", function () {
      setVideoUrl("https://youtu.be/" + DEFAULT_TRACK.videoId);
    });

    // Resume interrupted WebAudio / YouTube playback seamlessly on first user interaction
    var handleFirstGesture = function () {
      if (!prefs.playing || !runtime.needsGestureResume) return;
      runtime.needsGestureResume = false;
      if (prefs.mode === "synth") {
        startSynth();
      } else {
        tryPlayYouTube();
      }
    };
    document.addEventListener("pointerdown", handleFirstGesture, { passive: true });
    document.addEventListener("keydown", handleFirstGesture, { passive: true });
  }

  function updateUI() {
    var dock = runtime.dockEl;
    if (!dock) return;

    var panel = dock.querySelector("#atelier-music-panel");
    var expandBtn = dock.querySelector("#atelier-music-expand");
    var playBadge = dock.querySelector("#atelier-music-play-badge");
    var panelPlay = dock.querySelector("#atelier-music-panel-play");
    var muteBtn = dock.querySelector("#atelier-music-mute");
    var volInput = dock.querySelector("#atelier-music-volume");
    var volLabel = dock.querySelector("#atelier-music-vol-label");
    var pillName = dock.querySelector("#atelier-music-pill-name");
    var pillSub = dock.querySelector("#atelier-music-pill-sub");
    var titleEl = dock.querySelector("#atelier-music-title");
    var artistEl = dock.querySelector("#atelier-music-artist");
    var statusEl = dock.querySelector("#atelier-music-status");
    var stageWrap = dock.querySelector("#atelier-music-stage-wrap");
    var stageHint = dock.querySelector("#atelier-music-stage-hint");
    var synthCard = dock.querySelector("#atelier-music-synth-card");
    var extLink = dock.querySelector("#atelier-music-ext-link");

    var active = runtime.isPlayingNow;
    dock.classList.toggle("is-playing", active);
    dock.classList.toggle("is-expanded", prefs.expanded);
    panel.classList.toggle("is-collapsed", !prefs.expanded);
    expandBtn.setAttribute("aria-expanded", prefs.expanded ? "true" : "false");

    playBadge.textContent = active ? "⏸" : "▶";
    panelPlay.textContent = active ? "⏸" : "▶";
    muteBtn.textContent = prefs.muted || prefs.volume === 0 ? "🔇" : "🔊";
    volInput.value = String(prefs.volume);
    volLabel.textContent = (prefs.muted ? 0 : prefs.volume) + "%";

    var effectiveMode = prefs.mode === "synth" || (runtime.isPlayingNow && runtime.activeEngine === "synth")
      ? "synth"
      : "youtube";
    var shortTitle = effectiveMode === "synth"
      ? "Cổ Tranh Ngũ Cung (Ngoại tuyến)"
      : prefs.title.split("—")[0].trim();

    pillName.textContent = shortTitle;
    titleEl.textContent = effectiveMode === "synth" ? "Hòa tấu Đàn Tranh & Sáo Trúc" : prefs.title;
    artistEl.textContent = effectiveMode === "synth" ? "ArtCanvas Web Audio Studio" : prefs.artist;

    if (runtime.needsGestureResume) {
      pillSub.textContent = "Nhấn ▶ để phát tiếp nhạc nền";
    } else if (active) {
      pillSub.textContent = effectiveMode === "synth" ? "Đang hòa tấu ngũ cung..." : "Đang phát • Cổ Tranh YouTube";
    } else if (runtime.ytLoading) {
      pillSub.textContent = "Đang kết nối YouTube...";
    } else {
      pillSub.textContent = "Nhạc nền nhẹ • Nhấn ▶ để phát";
    }

    statusEl.textContent = runtime.statusNote || (active ? "Đang phát" : "Sẵn sàng");

    dock.querySelectorAll("[data-music-mode]").forEach(function (btn) {
      var m = btn.getAttribute("data-music-mode");
      btn.classList.toggle("is-active", m === effectiveMode);
      btn.setAttribute("aria-selected", m === effectiveMode ? "true" : "false");
    });

    var isSynth = effectiveMode === "synth";
    stageWrap.hidden = isSynth;
    synthCard.hidden = !isSynth;
    if (stageHint) {
      stageHint.hidden = Boolean(runtime.ytReady);
    }

    extLink.href = "https://www.youtube.com/watch?v=" + encodeURIComponent(prefs.videoId);
  }

  function init() {
    renderDock();
    if (prefs.playing) {
      if (prefs.mode === "synth") {
        startSynth();
      } else {
        ensureYouTubeApiAndPlay();
        refreshTrackThumbnail();
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.ArtMusic = {
    DEFAULT_VIDEO_ID: DEFAULT_TRACK.videoId,
    getState: function () {
      return Object.assign({}, prefs, {
        activeEngine: runtime.activeEngine,
        isPlayingNow: runtime.isPlayingNow,
        needsGestureResume: runtime.needsGestureResume,
        ytReady: runtime.ytReady
      });
    },
    parseYouTubeId: parseYouTubeId,
    play: startPlayback,
    pause: pausePlayback,
    togglePlay: togglePlay,
    setMode: setMode,
    setVolume: setVolume,
    toggleMute: toggleMute,
    toggleExpand: toggleExpand,
    setVideoUrl: setVideoUrl
  };
})();
