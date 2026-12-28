(function () {
  var STORAGE_KEY = "artcanvas.musicPrefs.v2";
  var ALLOWED_ROLES = { visitor: true, student: true, teacher: true };
  var DEFAULT_ART = "assets/themes/vn-to-ngoc-van-hoa-hue.jpg";

  var PLAYLIST = [
    {
      id: "DJlkioj_I-M",
      title: "Merry Christmas Mr. Lawrence",
      artist: "Ryuichi Sakamoto (TPYE)",
      mood: "Piano & Dàn nhạc • Sâu lắng"
    },
    {
      id: "4VR-6AS0-l4",
      title: "Nuvole Bianche",
      artist: "Ludovico Einaudi",
      mood: "Piano Đương đại • Nhẹ nhàng"
    },
    {
      id: "_IJf1SwEyuM",
      title: "Birds Waltz",
      artist: "Maxime Verdoni",
      mood: "Waltz Piano • Bay bổng"
    },
    {
      id: "-8X_aMT5z0A",
      title: "Una Mattina",
      artist: "Ludovico Einaudi",
      mood: "Piano Tối giản • Trong trẻo"
    },
    {
      id: "TK1Ij_-mank",
      title: "One Summer's Day",
      artist: "Joe Hisaishi",
      mood: "Nhạc phim Ghibli • Hoài niệm"
    }
  ];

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
  var PIANO_PHRASE = [
    { idx: 4, len: 1.6, grace: 3 },
    { idx: 5, len: 1.9, pad: true },
    { idx: 6, len: 1.3 },
    { idx: 5, len: 1.5 },
    { idx: 3, len: 2.1, grace: 2, pad: true },
    { idx: 4, len: 1.4 },
    { idx: 2, len: 1.8 },
    { idx: 0, len: 2.3, bass: true },
    { idx: 2, len: 1.3 },
    { idx: 3, len: 1.7, grace: 4 },
    { idx: 5, len: 2.0, pad: true },
    { idx: 7, len: 1.8 },
    { idx: 6, len: 1.4 },
    { idx: 5, len: 1.9, bass: true },
    { idx: 3, len: 1.6 },
    { idx: 2, len: 2.4, pad: true }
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
    activeThumbId: "",
    statusNote: "",
    isPlayingNow: false,
    userPausedManually: false,
    currentRole: detectInitialRole()
  };

  function detectInitialRole() {
    if (typeof window.__ARTCANVAS_SHELL_ROLE === "string") {
      return window.__ARTCANVAS_SHELL_ROLE;
    }
    return document.body ? (document.body.getAttribute("data-role") || "visitor") : "visitor";
  }

  function findTrackById(id) {
    for (var i = 0; i < PLAYLIST.length; i += 1) {
      if (PLAYLIST[i].id === id) return PLAYLIST[i];
    }
    return null;
  }

  function getCurrentTrack() {
    return findTrackById(prefs.videoId) || PLAYLIST[0];
  }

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
      // Ignore private mode / storage quota restrictions
    }
  }

  function clampVolume(v) {
    var n = Number(v);
    if (!Number.isFinite(n)) return 55;
    return Math.max(0, Math.min(100, Math.round(n)));
  }

  function loadPrefs() {
    var raw = safeGetStorage(STORAGE_KEY);
    var base = {
      playing: false,
      volume: 55,
      muted: false,
      expanded: false,
      mode: "youtube",
      videoId: PLAYLIST[0].id
    };
    if (!raw) return base;
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return base;
      var track = findTrackById(parsed.videoId) || PLAYLIST[0];
      return {
        playing: Boolean(parsed.playing),
        volume: clampVolume(parsed.volume),
        muted: Boolean(parsed.muted),
        expanded: Boolean(parsed.expanded),
        mode: parsed.mode === "synth" ? "synth" : "youtube",
        videoId: track.id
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
    try {
      var frame = document.getElementById("atelier-app-frame");
      if (frame && frame.contentWindow && typeof frame.contentWindow.showToast === "function") {
        frame.contentWindow.showToast(msg, type || "info");
        return;
      }
    } catch (_) {}
    if (typeof window.showToast === "function") {
      window.showToast(msg, type || "info");
    }
  }

  function refreshTrackThumbnail() {
    if (!runtime.dockEl) return;
    var discImg = runtime.dockEl.querySelector("#atelier-music-disc-img");
    if (!discImg) return;
    if (prefs.mode !== "youtube" || (typeof navigator !== "undefined" && navigator.onLine === false)) {
      if (discImg.getAttribute("src") !== DEFAULT_ART) discImg.src = DEFAULT_ART;
      return;
    }
    var track = getCurrentTrack();
    if (!prefs.playing && !prefs.expanded && runtime.activeThumbId !== track.id) return;
    var url = "https://i.ytimg.com/vi/" + track.id + "/hqdefault.jpg";
    if (discImg.getAttribute("src") !== url) {
      discImg.onerror = function () {
        discImg.onerror = null;
        discImg.src = DEFAULT_ART;
      };
      discImg.src = url;
      runtime.activeThumbId = track.id;
    }
  }

  function setStatus(note) {
    runtime.statusNote = note || "";
    updateUI();
  }

  // ---- Offline Web Audio Piano Ngũ Cung Fallback ----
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

  function pluckNote(freq, durationSec, gainAmount, delaySec) {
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

  function playPadBreath(freq, durationSec) {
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
    lfo.frequency.setValueAtTime(4.2, t0);
    lfoGain.gain.setValueAtTime(2.2, t0);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(0.10, t0 + 0.45);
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
    var step = PIANO_PHRASE[runtime.synthStep % PIANO_PHRASE.length];
    runtime.synthStep = (runtime.synthStep + 1) % PIANO_PHRASE.length;

    var freq = PENTATONIC_SCALE[step.idx];
    if (typeof step.grace === "number") {
      pluckNote(PENTATONIC_SCALE[step.grace], 0.9, 0.28, 0);
      pluckNote(freq, 2.3, 0.52, 0.08);
    } else {
      pluckNote(freq, 2.4, 0.54, 0);
    }
    if (step.bass) {
      pluckNote(PENTATONIC_SCALE[0] * 0.5, 3.0, 0.34, 0.02);
    }
    if (step.pad) {
      playPadBreath(freq, 2.6);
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
      runtime.statusNote = "Đang hòa tấu Piano Ngũ Cung (Ngoại tuyến)";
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
        setStatus("Chạm vào trang để phát tiếp nhạc nền");
      });
    } else {
      launchLoop();
    }
    return true;
  }

  // ---- YouTube IFrame Player API (Strict Single-Track Loop) ----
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
      } catch (e) {}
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
    } catch (e) {}
  }

  function fallbackToSynth(reasonMsg) {
    stopYouTubeTimers();
    runtime.ytLoading = false;
    runtime.activeEngine = "synth";
    runtime.statusNote = reasonMsg || "Tự chuyển sang Piano Ngũ Cung";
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
    var track = getCurrentTrack();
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
      playlist: track.id
    };
    if (window.location && window.location.protocol && window.location.protocol.indexOf("http") === 0) {
      vars.origin = window.location.origin;
    }

    try {
      runtime.ytPlayer = new window.YT.Player(host, {
        width: "260",
        height: "146",
        videoId: track.id,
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
              runtime.statusNote = "Đang phát lặp lại • " + getCurrentTrack().title;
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
              // Strictly repeat the exact same chosen track — NEVER auto-advance
              if (prefs.playing && prefs.mode === "youtube") {
                try {
                  runtime.ytPlayer.seekTo(0, true);
                  runtime.ytPlayer.playVideo();
                } catch (e) {
                  tryPlayYouTube();
                }
              }
            }
          },
          onError: function () {
            if (prefs.mode === "youtube") {
              fallbackToSynth("Video YouTube tạm gián đoạn — chuyển sang Piano Ngũ Cung");
            }
          }
        }
      });
    } catch (e) {
      fallbackToSynth("Không thể khởi tạo trình phát YouTube — dùng Piano Ngũ Cung");
    }
  }

  function tryPlayYouTube() {
    if (!runtime.ytPlayer || !runtime.ytReady) return;
    syncYouTubeVolume();
    try {
      runtime.ytPlayer.playVideo();
    } catch (e) {
      fallbackToSynth("Không phát được YouTube — tự chuyển Piano Ngũ Cung");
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
          setStatus("Nhấn ▶ để phát nhạc nền");
        }
      } catch (e) {}
    }, 1100);
  }

  function ensureYouTubeApiAndPlay() {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      fallbackToSynth("Không có mạng — đang hòa tấu Piano Ngũ Cung");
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
        fallbackToSynth("YouTube phản hồi chậm — chuyển sang Piano Ngũ Cung");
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
        fallbackToSynth("Không tải được YouTube — đang hòa tấu Piano Ngũ Cung");
      };
      document.head.appendChild(tag);
    }
  }

  // ---- Controls & Public API ----
  function startPlayback(customStatus) {
    runtime.userPausedManually = false;
    prefs.playing = true;
    savePrefs();
    if (customStatus) runtime.statusNote = customStatus;
    if (prefs.mode === "synth") {
      startSynth();
    } else {
      ensureYouTubeApiAndPlay();
      refreshTrackThumbnail();
    }
    updateUI();
  }

  function autoStartForGallery(opts) {
    var fromEntryClick = Boolean(opts && opts.fromEntryClick);
    if (!ALLOWED_ROLES[runtime.currentRole]) return false;
    // Nếu nhạc đang phát sẵn (chuyển từ trang khác sang) thì giữ phát liên tục, không bật lại từ đầu
    if (runtime.isPlayingNow || (prefs.playing && !runtime.needsGestureResume)) {
      return true;
    }
    // Nếu khách đã chủ động bấm dừng trong lúc đang ở trong phòng thì tôn trọng, không ép bật lại
    if (runtime.userPausedManually && !fromEntryClick) {
      return false;
    }
    runtime.userPausedManually = false;
    startPlayback("Đang bật nhạc nền triển lãm · Bấm ⏸ để dừng");
    return true;
  }

  function notifyUserGesture() {
    if (!prefs.playing || !runtime.needsGestureResume) return false;
    runtime.needsGestureResume = false;
    if (prefs.mode === "synth") {
      startSynth();
    } else if (runtime.ytPlayer && runtime.ytReady) {
      tryPlayYouTube();
    } else {
      ensureYouTubeApiAndPlay();
    }
    return true;
  }

  function pausePlayback() {
    runtime.userPausedManually = true;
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

  function selectTrack(id, autoplay) {
    var track = findTrackById(id);
    if (!track) return false;
    var shouldPlay = typeof autoplay === "boolean" ? autoplay : true;
    prefs.videoId = track.id;
    prefs.mode = "youtube";
    prefs.playing = shouldPlay;
    runtime.activeThumbId = "";
    savePrefs();
    stopSynth();

    if (shouldPlay) {
      if (runtime.ytPlayer && runtime.ytReady && typeof runtime.ytPlayer.loadVideoById === "function") {
        try {
          runtime.activeEngine = "youtube";
          runtime.ytPlayer.loadVideoById(track.id);
          syncYouTubeVolume();
        } catch (e) {
          ensureYouTubeApiAndPlay();
        }
      } else {
        ensureYouTubeApiAndPlay();
      }
      refreshTrackThumbnail();
    } else if (runtime.ytPlayer && runtime.ytReady && typeof runtime.ytPlayer.cueVideoById === "function") {
      try {
        runtime.ytPlayer.cueVideoById(track.id);
      } catch (e) {}
    }

    setStatus((shouldPlay ? "Đang chọn lặp: " : "Đã chọn: ") + track.title);
    return true;
  }

  function stepTrack(delta) {
    var currentIndex = 0;
    for (var i = 0; i < PLAYLIST.length; i += 1) {
      if (PLAYLIST[i].id === prefs.videoId) {
        currentIndex = i;
        break;
      }
    }
    var nextIndex = (currentIndex + delta + PLAYLIST.length) % PLAYLIST.length;
    return selectTrack(PLAYLIST[nextIndex].id, true);
  }

  function prevTrack() {
    return stepTrack(-1);
  }

  function nextTrack() {
    return stepTrack(1);
  }

  function setMode(mode) {
    var next = mode === "synth" ? "synth" : "youtube";
    if (prefs.mode === next && runtime.activeEngine === next && !prefs.playing) {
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
        setStatus("Chế độ Piano Ngũ Cung (Offline)");
      }
    } else {
      stopSynth();
      runtime.isPlayingNow = false;
      if (prefs.playing) {
        ensureYouTubeApiAndPlay();
        refreshTrackThumbnail();
      } else {
        setStatus("Playlist 5 bản nhạc • Sẵn sàng");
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
    refreshTrackThumbnail();
    updateUI();
  }

  function setContextRole(role) {
    runtime.currentRole = role || "";
    if (!runtime.dockEl) return;
    if (runtime.currentRole === "admin") {
      runtime.dockEl.hidden = true;
      if (runtime.isPlayingNow || prefs.playing) {
        pausePlayback();
      }
      return;
    }
    runtime.dockEl.hidden = !ALLOWED_ROLES[runtime.currentRole];
  }

  // ---- UI Rendering & Sync ----
  function renderPlaylistRows() {
    var activeId = getCurrentTrack().id;
    return PLAYLIST.map(function (t, idx) {
      var active = t.id === activeId;
      var num = (idx < 9 ? "0" : "") + (idx + 1);
      return [
        '<button type="button" class="atelier-music-track' + (active ? " is-active" : "") + '" data-track-id="' + escapeHtml(t.id) + '" role="option" aria-selected="' + (active ? "true" : "false") + '">',
        '  <span class="atelier-music-track-num">' + num + '</span>',
        '  <span class="atelier-music-track-info">',
        '    <span class="atelier-music-track-title">' + escapeHtml(t.title) + '</span>',
        '    <span class="atelier-music-track-artist">' + escapeHtml(t.artist + " • " + t.mood) + '</span>',
        '  </span>',
        '  <span class="atelier-music-track-state">' + (active ? (runtime.isPlayingNow ? "♫ Lặp" : "Đang chọn") : "▶") + '</span>',
        '</button>'
      ].join("");
    }).join("");
  }

  function renderDock() {
    if (document.getElementById("atelier-music-dock")) {
      runtime.dockEl = document.getElementById("atelier-music-dock");
      return;
    }
    var dock = document.createElement("aside");
    dock.id = "atelier-music-dock";
    dock.className = "atelier-music-dock";
    dock.setAttribute("aria-label", "Playlist nhạc nền phòng tranh");

    dock.innerHTML = [
      '<div class="atelier-music-panel is-collapsed" id="atelier-music-panel" role="region" aria-label="Bảng chọn nhạc nền 5 bài">',
      '  <div class="atelier-music-panel-head">',
      '    <div>',
      '      <p class="atelier-music-kicker">PLAYLIST PHÒNG TRANH · 5 BẢN NHẠC</p>',
      '      <h4 class="atelier-music-title" id="atelier-music-title"></h4>',
      '      <p class="atelier-music-artist" id="atelier-music-artist"></p>',
      '      <span class="atelier-music-loop-badge">🔁 Lặp lại 1 bài · Không tự chuyển</span>',
      '    </div>',
      '    <button type="button" class="atelier-music-close" id="atelier-music-close" title="Thu gọn trình phát" aria-label="Thu gọn trình phát">▾</button>',
      '  </div>',
      '  <div class="atelier-music-modes" role="tablist" aria-label="Nguồn phát nhạc">',
      '    <button type="button" class="atelier-music-mode-btn" data-music-mode="youtube" id="atelier-mode-youtube">Playlist YouTube</button>',
      '    <button type="button" class="atelier-music-mode-btn" data-music-mode="synth" id="atelier-mode-synth">Piano Offline</button>',
      '  </div>',
      '  <div class="atelier-music-stage-wrap" id="atelier-music-stage-wrap">',
      '    <div class="atelier-music-stage" id="atelier-yt-host"></div>',
      '    <p class="atelier-music-stage-hint" id="atelier-music-stage-hint">Chọn một bản nhạc bên dưới — bài đã chọn sẽ phát lặp liên tục khi bạn chuyển trang.</p>',
      '  </div>',
      '  <div class="atelier-music-synth-card" id="atelier-music-synth-card" hidden>',
      '    <div class="atelier-music-wave" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>',
      '    <div>',
      '      <strong>Piano Ngũ Cung Tổng Hợp</strong>',
      '      <p>Âm thanh nhẹ bằng Web Audio API — phát liên tục ngay cả khi mất mạng.</p>',
      '    </div>',
      '  </div>',
      '  <div class="atelier-music-controls-row">',
      '    <button type="button" class="atelier-music-icon-btn" id="atelier-music-prev" title="Chủ động chuyển bài trước" aria-label="Bài trước">⏮</button>',
      '    <button type="button" class="atelier-music-icon-btn is-primary" id="atelier-music-panel-play" title="Phát hoặc tạm dừng" aria-label="Phát hoặc tạm dừng">▶</button>',
      '    <button type="button" class="atelier-music-icon-btn" id="atelier-music-next" title="Chủ động chuyển bài kế tiếp" aria-label="Bài kế tiếp">⏭</button>',
      '    <button type="button" class="atelier-music-icon-btn" id="atelier-music-mute" aria-label="Bật hoặc tắt tiếng">🔊</button>',
      '    <input type="range" class="atelier-music-slider" id="atelier-music-volume" min="0" max="100" step="1" aria-label="Âm lượng nhạc nền">',
      '    <span class="atelier-music-vol-label" id="atelier-music-vol-label">55%</span>',
      '  </div>',
      '  <div class="atelier-music-playlist" id="atelier-music-list" role="listbox" aria-label="Danh sách 5 bản nhạc nền">',
      renderPlaylistRows(),
      '  </div>',
      '  <div class="atelier-music-foot">',
      '    <span class="atelier-music-status" id="atelier-music-status">Sẵn sàng</span>',
      '    <a class="atelier-music-ext-link" id="atelier-music-ext-link" target="_blank" rel="noopener noreferrer">Mở YouTube ↗</a>',
      '  </div>',
      '</div>',
      '<div class="atelier-music-pill" id="atelier-music-pill">',
      '  <button type="button" class="atelier-music-disc-btn" id="atelier-music-play-pill" aria-label="Phát hoặc tạm dừng nhạc nền">',
      '    <img src="' + DEFAULT_ART + '" alt="Đĩa nhạc phòng tranh" id="atelier-music-disc-img" class="atelier-music-disc-img">',
      '    <span class="atelier-music-play-badge" id="atelier-music-play-badge" aria-hidden="true">▶</span>',
      '  </button>',
      '  <button type="button" class="atelier-music-pill-meta" id="atelier-music-expand" aria-expanded="false" aria-controls="atelier-music-panel">',
      '    <span class="atelier-music-pill-name" id="atelier-music-pill-name"></span>',
      '    <span class="atelier-music-pill-sub" id="atelier-music-pill-sub"></span>',
      '  </button>',
      '</div>'
    ].join("\n");

    document.body.appendChild(dock);
    runtime.dockEl = dock;
    bindDockEvents(dock);
    setContextRole(runtime.currentRole);
    updateUI();
  }

  function bindDockEvents(dock) {
    dock.querySelector("#atelier-music-play-pill").addEventListener("click", function () {
      togglePlay();
    });
    dock.querySelector("#atelier-music-panel-play").addEventListener("click", function () {
      togglePlay();
    });
    dock.querySelector("#atelier-music-prev").addEventListener("click", function () {
      prevTrack();
    });
    dock.querySelector("#atelier-music-next").addEventListener("click", function () {
      nextTrack();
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
    dock.querySelector("#atelier-music-list").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-track-id]");
      if (!btn) return;
      selectTrack(btn.getAttribute("data-track-id"), true);
    });

    var handleFirstGesture = function () {
      notifyUserGesture();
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
    var listEl = dock.querySelector("#atelier-music-list");

    var track = getCurrentTrack();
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

    pillName.textContent = effectiveMode === "synth" ? "Piano Ngũ Cung (Offline)" : track.title;
    titleEl.textContent = effectiveMode === "synth" ? "Hòa tấu Piano Ngũ Cung" : track.title;
    artistEl.textContent = effectiveMode === "synth" ? "ArtCanvas Web Audio Studio" : track.artist;

    if (runtime.needsGestureResume) {
      pillSub.textContent = "Nhấn ▶ để phát nhạc nền";
    } else if (active) {
      pillSub.textContent = effectiveMode === "synth"
        ? "Đang hòa tấu lặp lại..."
        : "🔁 Đang lặp · Chọn để đổi bài";
    } else if (runtime.ytLoading) {
      pillSub.textContent = "Đang kết nối YouTube...";
    } else {
      pillSub.textContent = "Playlist 5 bài • Nhấn chọn để nghe";
    }

    statusEl.textContent = runtime.statusNote || (active ? ("Đang lặp: " + track.title) : "Sẵn sàng • Không tự chuyển bài");

    dock.querySelectorAll("[data-music-mode]").forEach(function (btn) {
      var m = btn.getAttribute("data-music-mode");
      btn.classList.toggle("is-active", m === effectiveMode);
      btn.setAttribute("aria-selected", m === effectiveMode ? "true" : "false");
    });

    if (listEl) {
      listEl.innerHTML = renderPlaylistRows();
    }

    var isSynth = effectiveMode === "synth";
    stageWrap.hidden = isSynth;
    synthCard.hidden = !isSynth;
    if (stageHint) {
      stageHint.hidden = Boolean(runtime.ytReady);
    }

    extLink.href = "https://www.youtube.com/watch?v=" + encodeURIComponent(track.id);
  }

  function init() {
    renderDock();
    var pendingGalleryAuto = Boolean(window.__ARTCANVAS_PENDING_GALLERY_MUSIC);
    if (pendingGalleryAuto) {
      window.__ARTCANVAS_PENDING_GALLERY_MUSIC = false;
    }
    if (pendingGalleryAuto && ALLOWED_ROLES[runtime.currentRole]) {
      autoStartForGallery({ fromEntryClick: true });
      return;
    }
    if (prefs.playing && ALLOWED_ROLES[runtime.currentRole]) {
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
    PLAYLIST: PLAYLIST.slice(),
    DEFAULT_VIDEO_ID: PLAYLIST[0].id,
    getState: function () {
      return Object.assign({}, prefs, {
        track: getCurrentTrack(),
        currentRole: runtime.currentRole,
        activeEngine: runtime.activeEngine,
        isPlayingNow: runtime.isPlayingNow,
        needsGestureResume: runtime.needsGestureResume,
        ytReady: runtime.ytReady
      });
    },
    play: startPlayback,
    autoStartForGallery: autoStartForGallery,
    notifyUserGesture: notifyUserGesture,
    pause: pausePlayback,
    togglePlay: togglePlay,
    selectTrack: selectTrack,
    prevTrack: prevTrack,
    nextTrack: nextTrack,
    setMode: setMode,
    setVolume: setVolume,
    toggleMute: toggleMute,
    toggleExpand: toggleExpand,
    setContextRole: setContextRole
  };
})();
