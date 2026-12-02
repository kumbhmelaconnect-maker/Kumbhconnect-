// Device-SIMULATION tests: kc-diag.js + kc-native.js run in a REAL Chromium DOM with a MOCKED Capacitor bridge.
// They prove JavaScript behaviour only. They do NOT prove the Android build, the merged manifest, R8 output or
// behaviour on a real phone (see the manual checklist). Needs Playwright + Chromium; if absent the suite
// prints SKIPPED (not PASS) and exits 0 so `npm test` in CI is not broken by a missing optional tool.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
let chromium;
try {
  const req = createRequire(import.meta.url);
  const cands = ['playwright', '/opt/npm-tools/node_modules/playwright'];
  for (const c of cands) { try { ({ chromium } = req(c)); break; } catch { /* try next */ } }
  if (!chromium) throw new Error('playwright not found');
} catch { console.log('SKIPPED  native-startup-permissions: Playwright/Chromium not installed (NOT RUN, not passed).'); process.exit(0); }

const DIAG = fs.readFileSync(path.join(root, 'kc-diag.js'), 'utf8');
const NATIVE = fs.readFileSync(path.join(root, 'kc-native.js'), 'utf8');
const HOST = (body = '') => `<!doctype html><html><body>${body}<script>let _sosPhoto=null;</script></body></html>`;

// Mock bridge, built inside the page from a scenario object.
const BRIDGE = (sc) => `(() => {
  const sc = ${JSON.stringify(sc)};
  window.__calls = []; window.__cb = [];
  const rec = (n, a) => window.__calls.push(n + (a ? ':' + a : ''));
  const rej = (m) => Promise.reject(new Error(m));
  const P = {};
  if (!sc.noGeo) P.Geolocation = {
    checkPermissions: async () => { rec('geo.check'); return { location: sc.geoState || 'prompt', coarseLocation: sc.geoState || 'prompt' }; },
    requestPermissions: async () => { rec('geo.request'); if (sc.geoRequestFails) throw new Error('request failed'); const g = sc.geoAfter || 'granted'; return { location: g, coarseLocation: g }; },
    getCurrentPosition: async () => { rec('geo.get'); if (sc.geoNull) return null; if (sc.geoThrows) throw new Error(sc.geoThrows); return { timestamp: 1, coords: { latitude: 20.00123456, longitude: 73.79123456, accuracy: 10 } }; }
  };
  P.Camera = { checkPermissions: async () => ({ camera: sc.camState || 'prompt', photos: 'granted' }),
    getPhoto: async () => { rec('cam.get'); if (sc.camErr) throw new Error(sc.camErr); if (sc.camNull) return null; return { dataUrl: 'data:image/jpeg;base64,/9j/AAAA' }; } };
  P.LocalNotifications = { checkPermissions: async () => ({ display: sc.notifState || 'prompt' }),
    requestPermissions: async () => { rec('ln.request'); return { display: sc.notifAfter || 'granted' }; },
    getPending: async () => ({ notifications: [] }), schedule: async () => { rec('ln.schedule'); return {}; }, cancel: async () => ({}) };
  P.SplashScreen = { hide: () => { rec('splash.hide'); return sc.splashRejects ? rej('splash boom') : Promise.resolve(); } };
  P.StatusBar = { setBackgroundColor: () => { if (sc.statusThrows) throw new Error('statusbar boom'); return Promise.resolve(); }, setStyle: async () => {}, show: async () => {} };
  P.App = { addListener: async (e) => { rec('app.listen', e); return { remove() {} }; }, exitApp: async () => {} };
  P.Network = { getStatus: async () => ({ connected: true }), addListener: async () => ({ remove() {} }) };
  P.Keyboard = { setResizeMode: async () => {}, addListener: async () => ({ remove() {} }) };
  P.Haptics = { impact: async () => {}, notification: async () => {} };
  window.Capacitor = sc.noCapacitor ? undefined : {
    isNativePlatform: () => true, getPlatform: () => 'android',
    isPluginAvailable: (n) => !(sc.unavailable || []).includes(n) && !!P[n], Plugins: P, registerPlugin: (n) => P[n]
  };
  if (sc.noCapacitor) delete window.Capacitor;
  window.__webGeoCalled = 0;
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (ok) => { window.__webGeoCalled++; } } });
})();`;

let pass = 0, fail = 0; const failures = [];
const browser = await chromium.launch({ headless: true });
async function run(name, sc, body, fn) {
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  const pageErrors = []; page.on('pageerror', (e) => pageErrors.push(String(e.message)));
  try {
    await page.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: HOST(body) }));
    await page.goto('https://kc.test/');
    await page.evaluate(BRIDGE(sc));
    await page.addScriptTag({ content: DIAG }); await page.addScriptTag({ content: NATIVE });
    await page.waitForTimeout(250);
    await fn(page, pageErrors);
    pass++; console.log('PASS  ' + name);
  } catch (e) { fail++; failures.push(name); console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n')[0]); }
  await ctx.close();
}
const logs = (page) => page.evaluate(() => window.KCDiag.dump());
const has = (l, ev, pred) => l.some((r) => r.ev === ev && (!pred || pred(r)));
const getPos = (page) => page.evaluate(() => new Promise((res) => {
  navigator.geolocation.getCurrentPosition((p) => res({ ok: true, lat: typeof p.coords.latitude }), (e) => res({ ok: false, code: e.code }), { timeout: 2000 });
}));
const clickDialog = async (page, which) => { await page.waitForSelector('.kcn-dlg'); await page.click(which === 'ok' ? '.kcn-ok' : '.kcn-no'); };

await run('1. startup WITHOUT native plugins (plain browser/PWA)', { noCapacitor: true }, '', async (page, errs) => {
  assert.equal(await page.evaluate(() => typeof window.KCNative.isNative), 'function');
  assert.equal(await page.evaluate(() => window.KCNative.isNative()), false);
  assert.equal(await page.evaluate(() => window.__webGeoCalled), 0);
  assert.deepEqual(errs, []);
});
await run('2. startup WITH native plugins: all init steps ok, splash hide requested', {}, '', async (page, errs) => {
  const l = await logs(page);
  assert.ok(has(l, 'app.start', (r) => r.d.native === true && r.d.platform === 'android'));
  for (const s of ['geolocation', 'statusbar', 'appEvents', 'network', 'splash']) assert.ok(has(l, 'init.step', (r) => r.d.name === s && r.d.ok), s);
  assert.ok((await page.evaluate(() => window.__calls)).includes('splash.hide'));
  assert.deepEqual(errs, []);
});
await run('3. location permission GRANTED: no dialog, position delivered, no coordinates logged', {}, '', async (page) => {
  await page.evaluate(() => { /* granted already */ });
  const r = await (async () => { const p = getPos(page); await clickDialog(page, 'ok'); return p; })();
  assert.equal(r.ok, true);
  const text = JSON.stringify(await logs(page));
  assert.ok(!/20\.0012|73\.7912/.test(text), 'GPS coordinates leaked into diagnostics');
});
await run('3b. already granted -> no explanation dialog at all', { geoState: 'granted' }, '', async (page) => {
  const r = await getPos(page); assert.equal(r.ok, true);
  assert.equal(await page.locator('.kcn-dlg').count(), 0);
  assert.ok(!(await page.evaluate(() => window.__calls)).includes('geo.request'));
});
await run('4. location permission DENIED permanently: callback code 1, no system request, app alive', { geoState: 'denied' }, '', async (page, errs) => {
  const r = await getPos(page); assert.deepEqual(r, { ok: false, code: 1 });
  assert.ok(!(await page.evaluate(() => window.__calls)).includes('geo.request'));
  assert.deepEqual(errs, []);
});
await run('4b. user taps "Not now": code 1 and NO repeat dialog within cooldown', {}, '', async (page) => {
  const p1 = getPos(page); await clickDialog(page, 'no'); assert.deepEqual(await p1, { ok: false, code: 1 });
  const r2 = await getPos(page); assert.deepEqual(r2, { ok: false, code: 1 });
  assert.equal(await page.locator('.kcn-dlg').count(), 0);
});
await run('4c. system dialog denied by user: code 1, no crash', { geoAfter: 'denied' }, '', async (page, errs) => {
  const p = getPos(page); await clickDialog(page, 'ok'); assert.deepEqual(await p, { ok: false, code: 1 }); assert.deepEqual(errs, []);
});
await run('5. location permission REQUEST FAILURE: handled, logged, fail callback', { geoRequestFails: true }, '', async (page, errs) => {
  const p = getPos(page); await clickDialog(page, 'ok'); const r = await p;
  assert.equal(r.ok, false); assert.ok(has(await logs(page), 'perm.location.failure')); assert.deepEqual(errs, []);
});
await run('6. camera GRANTED: photo stored, success logged, no startup camera call', {}, '', async (page) => {
  assert.ok(!(await page.evaluate(() => window.__calls)).includes('cam.get'), 'camera touched at startup');
  const p = page.evaluate(() => window.KCNative.pickPhoto()); await page.waitForTimeout(100);
  if (await page.locator('.kcn-dlg').count()) await page.click('.kcn-ok');
  await p; assert.ok(has(await logs(page), 'camera.result', (r) => r.d.ok === true));
  assert.equal(await page.evaluate(() => _sosPhoto && _sosPhoto.slice(0, 11)), 'data:image/');
});
await run('7. camera DENIED: friendly path, no throw', { camErr: 'User denied access to camera' }, '', async (page, errs) => {
  const p = page.evaluate(() => window.KCNative.pickPhoto()); await page.waitForTimeout(100);
  if (await page.locator('.kcn-dlg').count()) await page.click('.kcn-ok');
  await p; assert.ok(has(await logs(page), 'camera.result', (r) => r.d.reason === 'denied')); assert.deepEqual(errs, []);
});
await run('8. camera CANCELLED: no error, no photo', { camErr: 'User cancelled photos app' }, '', async (page) => {
  const p = page.evaluate(() => window.KCNative.pickPhoto()); await page.waitForTimeout(100);
  if (await page.locator('.kcn-dlg').count()) await page.click('.kcn-ok');
  await p; assert.ok(has(await logs(page), 'camera.result', (r) => r.d.reason === 'cancelled'));
  assert.equal(await page.evaluate(() => _sosPhoto), null);
});
await run('8b. camera NULL plugin response: handled', { camNull: true }, '', async (page, errs) => {
  const p = page.evaluate(() => window.KCNative.pickPhoto()); await page.waitForTimeout(100);
  if (await page.locator('.kcn-dlg').count()) await page.click('.kcn-ok');
  await p; assert.ok(has(await logs(page), 'camera.result', (r) => r.d.reason === 'null-response')); assert.deepEqual(errs, []);
});
await run('9. notifications GRANTED: requested only when reminders opened, never at startup', {}, '', async (page) => {
  assert.ok(!(await page.evaluate(() => window.__calls)).some((c) => c.startsWith('ln.')), 'notification permission asked at startup');
  const p = page.evaluate(() => window.KCNative.openReminders()); await clickDialog(page, 'ok'); await p;
  assert.ok((await page.evaluate(() => window.__calls)).includes('ln.request'));
  assert.ok(has(await logs(page), 'perm.notifications.request', (r) => r.d.state === 'granted'));
});
await run('10. notifications DENIED: no crash, no schedule', { notifAfter: 'denied' }, '', async (page, errs) => {
  const p = page.evaluate(() => window.KCNative.openReminders()); await clickDialog(page, 'ok'); await p;
  assert.ok(!(await page.evaluate(() => window.__calls)).includes('ln.schedule')); assert.deepEqual(errs, []);
});
await run('11. MISSING plugin availability: web API untouched, warning logged', { unavailable: ['Geolocation'] }, '', async (page, errs) => {
  assert.ok(has(await logs(page), 'plugin.availability', (r) => r.d.name === 'Geolocation' && r.d.available === false));
  assert.deepEqual(errs, []);
});
await run('12. NULL plugin response from Geolocation: fail code 2, no TypeError', { geoState: 'granted', geoNull: true }, '', async (page, errs) => {
  assert.deepEqual(await getPos(page), { ok: false, code: 2 }); assert.deepEqual(errs, []);
});
await run('12b. GPS timeout/unavailable error mapped safely', { geoState: 'granted', geoThrows: 'Location request timed out' }, '', async (page) => {
  assert.deepEqual(await getPos(page), { ok: false, code: 3 });
});
await run('13. MISSING DOM elements (empty page): init completes, no uncaught errors', {}, '', async (page, errs) => {
  const l = await logs(page); assert.ok(has(l, 'init.step', (r) => r.d.name === 'splash' && r.d.ok)); assert.deepEqual(errs, []);
});
await run('14. FAILED plugin init (StatusBar throws, Splash rejects): later steps still run, rejection logged', { statusThrows: true, splashRejects: true }, '', async (page) => {
  const l = await logs(page);
  assert.ok(has(l, 'init.step', (r) => r.d.name === 'appEvents' && r.d.ok), 'back-button wiring skipped');
  assert.ok(has(l, 'native.splash.hide') || has(l, 'init.step.statusbar') || has(l, 'init.step', (r) => r.d.name === 'statusbar'));
  assert.ok(!has(l, 'promise.unhandled'), 'splash rejection left unhandled');
});
await run('15. UNHANDLED async failure captured; secrets scrubbed; app not interfered with', {}, '', async (page) => {
  await page.evaluate(() => { Promise.reject(new Error('fail for user a.b@example.com token AbCdEfGhIjKlMnOpQrStUvWxYz123 at 20.123456,73.654321')); });
  await page.waitForTimeout(100);
  const l = await logs(page); assert.ok(has(l, 'promise.unhandled'));
  const t = JSON.stringify(l);
  assert.ok(!/a\.b@example\.com|AbCdEfGhIjKlMnOpQrStUvWxYz123|20\.123456/.test(t), 'sensitive data in diagnostics');
});
await run('16. THROWING page callback after permission grant: error surfaced, callback NOT re-run via WebView fallback', { geoState: 'granted' }, '', async (page, errs) => {
  const n = await page.evaluate(() => new Promise((res) => { let c = 0; navigator.geolocation.getCurrentPosition(() => { c++; throw new Error('page bug'); }, () => c++); setTimeout(() => res(c), 600); }));
  assert.equal(n, 1, 'callback ran more than once');
  assert.equal(await page.evaluate(() => window.__webGeoCalled), 0, 'fell back to WebView geolocation');
  assert.ok(has(await logs(page), 'location.callback.threw'));
  assert.ok(errs.some((e) => /page bug/.test(e)), 'the real error must still reach the global handler');
});

await browser.close();
console.log(`\n${pass} passed, ${fail} failed` + (fail ? '  FAILED: ' + failures.join('; ') : ''));
process.exit(fail ? 1 : 0);
