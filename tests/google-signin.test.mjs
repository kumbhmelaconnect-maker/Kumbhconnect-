// Google Sign-In regression tests (static + unit). Run: node tests/google-signin.test.mjs
// NOTE: these prove logic and configuration only. They can NOT prove Google Sign-In works on a device -
// that needs a release build installed on a phone with the signing certificate registered in Firebase.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const { GoogleFlow } = createRequire(import.meta.url)('../kc-auth.js');
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let n = 0; const ok = (m) => { n++; console.log('PASS  ' + m); };

// ---------- unit: native sign-in flow ----------
const mk = (impl) => { const calls = []; return { calls, signInWithGoogle: (o) => { calls.push(o); return impl(o, calls.length); } }; };
const noCred = () => Promise.reject({ code: 'auth/unknown', message: 'No credentials available' });

{ const P = mk(() => Promise.resolve({ credential: { idToken: 'T' } }));
  const r = await GoogleFlow.nativeSignIn(P);
  assert.equal(r.credential.idToken, 'T'); assert.equal(P.calls.length, 1); assert.equal(P.calls[0], undefined);
  ok('Credential Manager success: one call, default options'); }

{ const P = mk((o) => o && o.useCredentialManager === false ? Promise.resolve({ credential: { idToken: 'LEGACY' } }) : noCred());
  const r = await GoogleFlow.nativeSignIn(P);
  assert.equal(r.credential.idToken, 'LEGACY'); assert.equal(P.calls.length, 2); assert.deepEqual(P.calls[1], { useCredentialManager: false });
  ok('Credential Manager failure falls back to classic account chooser'); }

{ const P = mk(() => Promise.reject({ code: 'auth/unknown', message: 'activity is cancelled by the user.' }));
  await assert.rejects(GoogleFlow.nativeSignIn(P), (e) => GoogleFlow.isCancel(e));
  assert.equal(P.calls.length, 1); ok('user cancel does NOT trigger fallback and rejects cleanly'); }

{ const P = mk((o) => o ? Promise.reject({ code: 'auth/unknown', message: '12501: ' }) : noCred());
  await assert.rejects(GoogleFlow.nativeSignIn(P), (e) => GoogleFlow.isCancel(e));
  assert.equal(P.calls.length, 2); ok('cancel in the classic chooser (12501) is recognised as cancel'); }

{ const P = mk((o) => o ? Promise.reject({ code: 'auth/unknown', message: '10: DEVELOPER_ERROR' }) : noCred());
  await assert.rejects(GoogleFlow.nativeSignIn(P), (e) => /DEVELOPER_ERROR/.test(e.message));
  assert.equal(P.calls.length, 2); ok('both methods failing surfaces the last (real) error'); }

{ const P = mk((o) => o ? Promise.reject({ message: '10: ' }) : noCred());
  await assert.rejects(GoogleFlow.nativeSignIn(P), (e) => e.message === '10: ' && e.firstError === 'No credentials available');
  ok('first (Credential Manager) error is preserved'); }

{ const P = mk(() => new Promise(() => {}));
  await assert.rejects(GoogleFlow.nativeSignIn(P, 50), (e) => e.code === 'kca/timeout');
  assert.equal(P.calls.length, 1); ok('a hung native call times out (no endless spinner), no second chooser'); }

assert.equal(GoogleFlow.isCancel({ message: 'x' }), false); assert.equal(GoogleFlow.isCancel(null), false);
ok('isCancel does not misfire');

// ---------- static: configuration ----------
const cap = read('capacitor.config.ts'), pkg = JSON.parse(read('package.json')), lock = JSON.parse(read('package-lock.json'));
const wf = read('.github/workflows/android-build.yml'), pro = read('scripts/android/proguard-rules.pro'), kc = read('kc-auth.js'), html = read('index.html');

assert.match(cap, /skipNativeAuth:\s*true/); assert.match(cap, /providers:\s*\['google\.com'\]/);
assert.doesNotMatch(cap, /facebook/i); ok('capacitor.config: skipNativeAuth + google.com only, no Facebook');
assert.ok(pkg.dependencies['@capacitor-firebase/authentication']); assert.ok(pkg.dependencies['@capacitor-firebase/app-check']);
ok('native Firebase Authentication plugin is a dependency (registered by cap sync)');

assert.ok(/rgcfaIncludeGoogle[\s\S]{0,40}true/.test(wf)); assert.ok(/rgcfaIncludeFacebook[\s\S]{0,40}false/.test(wf));
assert.ok(!/^\s*rgcfaIncludeFacebook\s*=\s*true\s*$/m.test(wf) && !/setflag\(t, "rgcfaIncludeFacebook", "true"\)/.test(wf));
assert.ok(!/implementation\s+['"]com\.facebook/.test(wf));
ok('workflow includes Google deps and never the Facebook SDK');
assert.match(wf, /ANDROID_MIN_SDK:\s*"24"/); assert.match(wf, /ANDROID_TARGET_SDK:\s*"36"/); assert.match(wf, /APP_ID:\s*in\.kumbhconnect\.nashik/);
ok('minSdk 24, targetSdk 36, package id unchanged');
assert.doesNotMatch(pro, /-dontwarn\s+com\.facebook\.\*\*/); assert.doesNotMatch(pro, /^-ignorewarnings/m); ok('no broad R8 warning suppression');
assert.match(pro, /-keep class io\.capawesome\.capacitorjs\.plugins\.firebase\.authentication\.\*\*/);
ok('R8 keeps the auth plugin (incl. name-based activity callbacks for the classic chooser)');

const wv = /APP_VERSION:\s*"([\d.]+)"/.exec(wf)[1], wc = /APP_VERSION_CODE:\s*"(\d+)"/.exec(wf)[1];
assert.equal(pkg.version, wv); assert.equal(lock.version, wv); assert.equal(lock.packages[''].version, wv);
// Release pin: update these two values with every new release.
assert.equal(wv, '1.8.4', 'versionName must be 1.8.4'); assert.equal(wc, '43', 'versionCode must be 43'); ok('version ' + wv + ' / code ' + wc + ' consistent in package.json, lock and workflow');

// ---------- static: app code ----------
assert.match(kc, /signInWithCredential\(/); assert.match(kc, /nativeGoogleSignIn\(P\)/);
assert.equal((kc.match(/on\('kca-google-login'/g) || []).length, 1); assert.equal((kc.match(/on\('kca-google-register'/g) || []).length, 1);
assert.equal((html.match(/id="kca-google-login"/g) || []).length, 1); assert.equal((html.match(/id="kca-google-register"/g) || []).length, 1);
ok('single click handler per Google button, credential exchange via Firebase JS SDK');
assert.match(kc, /finally\s*\{\s*setGoogleBusy\(false\)/); ok('Google buttons are always re-enabled (finally)');
assert.match(kc, /signInWithEmailAndPassword/); assert.match(kc, /sendEmailVerification|sendPasswordResetEmail/);
ok('email/password, verification and reset code paths still present');
assert.doesNotMatch(kc, /facebook/i); ok('no Facebook login code');

for (const f of ['kc-auth.js', 'kc-native.js', 'firebase-config.js']) execFileSync(process.execPath, ['--check', f], { cwd: new URL('..', import.meta.url).pathname });
ok('JavaScript syntax valid (kc-auth, kc-native, firebase-config)');
console.log('\n' + n + ' passed, 0 failed');
