/* ================================================================
 * KumbhConnect — kc-diag.js (v1.7.7 diagnostics)
 * Production-safe structured logging + global error capture.
 *
 * - Loaded FIRST in index.html so errors from every later script are captured.
 * - Passive: never calls preventDefault(), never changes app behaviour.
 * - Privacy: never records passwords, tokens, e-mail, phone numbers, UIDs or GPS
 *   coordinates. Keys that look sensitive are dropped and strings are scrubbed.
 * - Output: one JSON line per event on console (Android Logcat tag "Capacitor/Console",
 *   filter on "KCDIAG") plus a small in-memory ring buffer (KCDiag.dump()).
 * - Nothing is uploaded anywhere.
 * ================================================================ */
(function (root) {
  'use strict';
  if (root.KCDiag && root.KCDiag.__v) return;

  var MAX_BUF = 200, MAX_ERR = 40, MAX_STR = 240;
  var buf = [], errCount = 0, t0 = Date.now();
  var SENSITIVE_KEY = /pass(word)?|token|secret|credential|auth(orization)?|phone|mobile|e-?mail|uid|lat(itude)?$|lng$|lon(gitude)?$|coords?|position|address|otp|cookie|key$/i;

  function scrub(s) {
    return String(s)
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
      .replace(/\b[A-Za-z0-9_-]{24,}\b/g, '[redacted]')                 // tokens / long ids
      .replace(/-?\d{1,3}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}/g, '[coords]') // lat,lng pairs
      .replace(/(\+?\d[\s-]?){10,}/g, '[number]')                        // phone-like digit runs
      .slice(0, MAX_STR);
  }
  function clean(v, depth) {
    if (v == null || typeof v === 'boolean' || typeof v === 'number') return v;
    if (typeof v === 'string') return scrub(v);
    if (depth > 2) return '[deep]';
    if (Array.isArray(v)) return v.slice(0, 10).map(function (x) { return clean(x, depth + 1); });
    if (typeof v === 'object') {
      var o = {};
      Object.keys(v).slice(0, 20).forEach(function (k) {
        o[k] = SENSITIVE_KEY.test(k) ? '[omitted]' : clean(v[k], depth + 1);
      });
      return o;
    }
    return typeof v;
  }
  function errInfo(e) {
    if (e == null) return { message: 'null/undefined rejection' };
    if (typeof e === 'string') return { message: scrub(e) };
    return {
      name: scrub(e.name || typeof e), code: e.code != null ? scrub(e.code) : undefined,
      message: scrub(e.message || e),
      stack: e.stack ? scrub(String(e.stack).split('\n').slice(0, 4).join(' | ')) : undefined
    };
  }

  function log(event, data, level) {
    var rec;
    try {
      rec = { t: Date.now() - t0, lvl: level || 'info', ev: String(event), d: data === undefined ? undefined : clean(data, 0) };
      buf.push(rec); if (buf.length > MAX_BUF) buf.shift();
      var line = 'KCDIAG ' + JSON.stringify(rec);
      var c = root.console;
      if (c) (level === 'error' ? c.error : level === 'warn' ? c.warn : c.log).call(c, line);
    } catch (e) { /* diagnostics must never throw into the app */ }
    return rec;
  }
  function error(event, err, extra) {
    var d = errInfo(err); if (extra) d.ctx = extra;
    return log(event, d, 'error');
  }

  // ---- global handlers (passive) -------------------------------------
  try {
    root.addEventListener('error', function (ev) {
      if (errCount++ >= MAX_ERR) return;
      if (ev && ev.target && ev.target !== root && ev.target.tagName) {          // resource load failure (script/img/css)
        var src = ev.target.src || ev.target.href || '';
        log('resource.error', { tag: ev.target.tagName, src: String(src).split('?')[0].slice(-80) }, 'warn');
        return;
      }
      error('js.uncaught', ev && (ev.error || ev.message), { file: String((ev && ev.filename) || '').split('/').pop(), line: ev && ev.lineno, col: ev && ev.colno });
    }, true);
    root.addEventListener('unhandledrejection', function (ev) {
      if (errCount++ >= MAX_ERR) return;
      error('promise.unhandled', ev && ev.reason);
    });
  } catch (e) { /* no-op */ }

  // ---- helpers used by other scripts ---------------------------------
  // Run fn; on throw log (never hide) and return fallback.
  function guard(label, fn, fallback) {
    try { return fn(); } catch (e) { error('guard.' + label, e); return fallback; }
  }
  // Attach a rejection logger to anything promise-like; returns the same value.
  function watch(label, p) {
    try { if (p && typeof p.then === 'function') p.then(null, function (e) { error('async.' + label, e); }); } catch (e) { /* no-op */ }
    return p;
  }

  var C = root.Capacitor, native = false, platform = 'web';
  try { native = !!(C && typeof C.isNativePlatform === 'function' && C.isNativePlatform()); platform = (C && typeof C.getPlatform === 'function' && C.getPlatform()) || 'web'; } catch (e) { /* no-op */ }

  root.KCDiag = {
    __v: 1, log: log, error: error, guard: guard, watch: watch,
    dump: function () { return buf.slice(); },
    dumpText: function () { return buf.map(function (r) { return JSON.stringify(r); }).join('\n'); }
  };

  log('app.start', {
    version: '1.7.7', capacitorPresent: !!C, native: native, platform: platform,
    online: typeof navigator !== 'undefined' ? navigator.onLine : null,
    sdkFirebase: typeof root.firebase !== 'undefined'
  });

  // Offline/CDN failure on first paint: tell the user instead of leaving a blank screen.
  function checkCriticalGlobals() {
    var missing = [];
    if (typeof root.firebase === 'undefined') missing.push('firebase');
    if (typeof root.L === 'undefined') missing.push('leaflet');
    log('startup.globals', { missing: missing, domReady: document.readyState }, missing.length ? 'warn' : 'info');
    if (missing.indexOf('firebase') !== -1 && document.body && !document.getElementById('kc-diag-offline')) {
      var d = document.createElement('div');
      d.id = 'kc-diag-offline'; d.setAttribute('role', 'alert');
      d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;background:#7a1f00;color:#fff;padding:12px 14px;border-radius:12px;font:15px/1.4 sans-serif';
      d.textContent = 'KumbhConnect could not load required online components. Check your internet connection, then reopen the app. / इंटरनेट तपासा आणि अ‍ॅप पुन्हा उघडा.';
      document.body.appendChild(d);
    }
  }
  try {
    if (document.readyState === 'complete') checkCriticalGlobals();
    else root.addEventListener('load', checkCriticalGlobals);
  } catch (e) { /* no-op */ }
})(typeof window !== 'undefined' ? window : globalThis);
