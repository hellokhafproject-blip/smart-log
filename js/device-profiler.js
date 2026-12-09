/**
 * js/device-profiler.js
 * Global Adaptive Runtime Engine (4-Tier Device Profiler & Input Mode Detector).
 * Mendeteksi profil perangkat secara real-time tanpa mengorbankan animasi/gestur UI.
 */
(function (global) {
  'use strict';

  var TIER_CONFIGS = {
    1: {
      tier: 1,
      label: 'Entry Mobile',
      maxWorkers: 2,
      aiAnalysisDim: 640,
      maxPreviewPx: 1280,
      thumbCacheMax: 60,
      highResCacheMax: 3,
      maxCompareSlots: 2,
      domPageSize: 30,
      canvasExportScale: 1.5
    },
    2: {
      tier: 2,
      label: 'Flagship Mobile / Tablet',
      maxWorkers: 4,
      aiAnalysisDim: 896,
      maxPreviewPx: 1800,
      thumbCacheMax: 120,
      highResCacheMax: 5,
      maxCompareSlots: 3,
      domPageSize: 60,
      canvasExportScale: 2.0
    },
    3: {
      tier: 3,
      label: 'Laptop / iPad Pro',
      maxWorkers: 6,
      aiAnalysisDim: 1024,
      maxPreviewPx: 2560,
      thumbCacheMax: 180,
      highResCacheMax: 8,
      maxCompareSlots: 4,
      domPageSize: 100,
      canvasExportScale: 2.5
    },
    4: {
      tier: 4,
      label: '2K/4K Workstation',
      maxWorkers: 8,
      aiAnalysisDim: 1280,
      maxPreviewPx: 3200,
      thumbCacheMax: 250,
      highResCacheMax: 12,
      maxCompareSlots: 4,
      domPageSize: 150,
      canvasExportScale: 3.0
    }
  };

  function safeMatchMedia(query) {
    try {
      return typeof global.matchMedia === 'function' ? global.matchMedia(query) : null;
    } catch (_) {
      return null;
    }
  }

  function detectInputMode() {
    var nav = global.navigator || {};
    var mCoarse = safeMatchMedia('(pointer: coarse)');
    var mFine = safeMatchMedia('(pointer: fine)');
    var mAnyFine = safeMatchMedia('(any-pointer: fine)');
    var mAnyCoarse = safeMatchMedia('(any-pointer: coarse)');

    var coarse = !!(mCoarse && mCoarse.matches);
    var fine = !!(mFine && mFine.matches);
    var anyFine = !!(mAnyFine && mAnyFine.matches);
    var anyCoarse = !!(mAnyCoarse && mAnyCoarse.matches);
    var hasTouch = ('ontouchstart' in global) || (Number(nav.maxTouchPoints) > 0);

    if ((coarse && anyFine) || (fine && anyCoarse) || (hasTouch && fine)) {
      return 'hybrid';
    }
    if (coarse || hasTouch) {
      return 'touch';
    }
    return 'mouse';
  }

  function detectDeviceProfile() {
    var nav = global.navigator || {};
    var mem = Number(nav.deviceMemory) || 0;
    var cores = Math.max(1, Number(nav.hardwareConcurrency) || 4);
    var vw = Number(global.innerWidth) || (global.screen && Number(global.screen.width)) || 1280;
    var vh = Number(global.innerHeight) || (global.screen && Number(global.screen.height)) || 720;
    var dpr = Number(global.devicePixelRatio) || 1;
    var inputMode = detectInputMode();

    var tier = 3;
    if ((mem > 0 && mem <= 3) || (cores <= 4 && vw < 768)) {
      tier = 1;
    } else if ((mem > 0 && mem <= 6) || vw < 1024) {
      tier = 2;
    } else if (vw >= 1920) {
      tier = 4;
    } else {
      tier = 3;
    }

    var base = TIER_CONFIGS[tier];
    var maxWorkers = base.maxWorkers;
    if (tier === 3) {
      maxWorkers = Math.max(2, Math.min(6, cores));
    } else if (tier === 4) {
      maxWorkers = Math.max(2, Math.min(8, cores));
    }

    return {
      tier: tier,
      label: base.label,
      maxWorkers: maxWorkers,
      aiAnalysisDim: base.aiAnalysisDim,
      maxPreviewPx: base.maxPreviewPx,
      thumbCacheMax: base.thumbCacheMax,
      highResCacheMax: base.highResCacheMax,
      maxCompareSlots: base.maxCompareSlots,
      domPageSize: base.domPageSize,
      canvasExportScale: base.canvasExportScale,
      inputMode: inputMode,
      metrics: {
        deviceMemory: mem || null,
        hardwareConcurrency: cores,
        viewportWidth: vw,
        viewportHeight: vh,
        devicePixelRatio: dpr
      }
    };
  }

  var currentProfile = null;
  var listeners = [];

  function applyDeviceAttributes(profile) {
    var p = profile || detectDeviceProfile();
    currentProfile = p;
    global.__SL_DEVICE_PROFILE = p;
    if (global.document && global.document.documentElement) {
      var htmlEl = global.document.documentElement;
      htmlEl.setAttribute('data-device-tier', String(p.tier));
      htmlEl.setAttribute('data-input-mode', p.inputMode);
    }
    return p;
  }

  function getDeviceProfile() {
    if (!currentProfile) {
      return applyDeviceAttributes(detectDeviceProfile());
    }
    return currentProfile;
  }

  function refreshDeviceProfile() {
    var prevTier = currentProfile ? currentProfile.tier : null;
    var prevMode = currentProfile ? currentProfile.inputMode : null;
    var next = applyDeviceAttributes(detectDeviceProfile());
    if (prevTier !== next.tier || prevMode !== next.inputMode) {
      for (var i = 0; i < listeners.length; i++) {
        try {
          listeners[i](next);
        } catch (_) {}
      }
    }
    return next;
  }

  function onProfileChange(fn) {
    if (typeof fn === 'function') {
      listeners.push(fn);
    }
    return function unsubscribe() {
      var idx = listeners.indexOf(fn);
      if (idx !== -1) listeners.splice(idx, 1);
    };
  }

  var resizeTimer = null;
  function scheduleRefresh() {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(refreshDeviceProfile, 120);
  }

  applyDeviceAttributes(detectDeviceProfile());

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('resize', scheduleRefresh, { passive: true });
    global.addEventListener('orientationchange', scheduleRefresh, { passive: true });
  }

  ['(pointer: coarse)', '(any-pointer: fine)'].forEach(function (q) {
    var mq = safeMatchMedia(q);
    if (!mq) return;
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', scheduleRefresh);
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(scheduleRefresh);
    }
  });

  global.SmartLogDeviceProfiler = {
    TIER_CONFIGS: TIER_CONFIGS,
    detectInputMode: detectInputMode,
    detectDeviceProfile: detectDeviceProfile,
    getDeviceProfile: getDeviceProfile,
    applyDeviceAttributes: applyDeviceAttributes,
    refreshDeviceProfile: refreshDeviceProfile,
    onProfileChange: onProfileChange
  };
})(typeof window !== 'undefined' ? window : globalThis);