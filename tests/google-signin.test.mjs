
// Google Sign-In regression tests (static + unit).
// Run: node tests/google-signin.test.mjs
//
// NOTE:
// These tests prove logic and configuration only.
// They cannot prove Google Sign-In works on a real device.
// Device testing requires a release build installed on a phone
// with the correct signing certificate registered in Firebase.

import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const { GoogleFlow } = createRequire(import.meta.url)('../kc-auth.js');

const read = (file) =>
  readFileSync(new URL('../' + file, import.meta.url), 'utf8');

let n = 0;

const ok = (message) => {
  n++;
  console.log('PASS  ' + message);
};

// ---------- unit: native sign-in flow ----------

const mk = (impl) => {
  const calls = [];

  return {
    calls,
    signInWithGoogle: (options) => {
      calls.push(options);
      return impl(options, calls.length);
    }
  };
};

const noCred = () =>
  Promise.reject({
    code: 'auth/unknown',
    message: 'No credentials available'
  });

// Credential Manager success

{
  const P = mk(() =>
    Promise.resolve({
      credential: { idToken: 'T' }
    })
  );

  const result = await GoogleFlow.nativeSignIn(P);

  assert.equal(result.credential.idToken, 'T');
  assert.equal(P.calls.length, 1);
  assert.equal(P.calls[0], undefined);

  ok('Credential Manager success: one call, default options');
}

// Credential Manager failure -> classic chooser fallback

{
  const P = mk((options) =>
    options && options.useCredentialManager === false
      ? Promise.resolve({
          credential: { idToken: 'LEGACY' }
        })
      : noCred()
  );

  const result = await GoogleFlow.nativeSignIn(P);

  assert.equal(result.credential.idToken, 'LEGACY');
  assert.equal(P.calls.length, 2);

  assert.deepEqual(P.calls[1], {
    useCredentialManager: false
  });

  ok('Credential Manager failure falls back to classic account chooser');
}

// User cancellation should not trigger fallback

{
  const P = mk(() =>
    Promise.reject({
      code: 'auth/unknown',
      message: 'activity is cancelled by the user.'
    })
  );

  await assert.rejects(
    GoogleFlow.nativeSignIn(P),
    (error) => GoogleFlow.isCancel(error)
  );

  assert.equal(P.calls.length, 1);

  ok('user cancel does NOT trigger fallback and rejects cleanly');
}

// Classic chooser cancellation

{
  const P = mk((options) =>
    options
      ? Promise.reject({
          code: 'auth/unknown',
          message: '12501: '
        })
      : noCred()
  );

  await assert.rejects(
    GoogleFlow.nativeSignIn(P),
    (error) => GoogleFlow.isCancel(error)
  );

  assert.equal(P.calls.length, 2);

  ok('cancel in the classic chooser (12501) is recognised as cancel');
}

// Both methods fail with DEVELOPER_ERROR

{
  const P = mk((options) =>
    options
      ? Promise.reject({
          code: 'auth/unknown',
          message: '10: DEVELOPER_ERROR'
        })
      : noCred()
  );

  await assert.rejects(
    GoogleFlow.nativeSignIn(P),
    (error) => /DEVELOPER_ERROR/.test(error.message)
  );

  assert.equal(P.calls.length, 2);

  ok('both methods failing surfaces the last (real) error');
}

// Preserve first Credential Manager error

{
  const P = mk((options) =>
    options
      ? Promise.reject({
          message: '10: '
        })
      : noCred()
  );

  await assert.rejects(
    GoogleFlow.nativeSignIn(P),
    (error) =>
      error.message === '10: ' &&
      error.firstError === 'No credentials available'
  );

  ok('first Credential Manager error is preserved');
}

// Timeout handling

{
  const P = mk(() => new Promise(() => {}));

  await assert.rejects(
    GoogleFlow.nativeSignIn(P, 50),
    (error) => error.code === 'kca/timeout'
  );

  assert.equal(P.calls.length, 1);

  ok('a hung native call times out without endless spinner or second chooser');
}

// Cancellation detection

assert.equal(
  GoogleFlow.isCancel({ message: 'x' }),
  false
);

assert.equal(
  GoogleFlow.isCancel(null),
  false
);

ok('isCancel does not misfire');

// ---------- static: configuration ----------

const cap = read('capacitor.config.ts');

const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));

const wf = read('.github/workflows/android-build.yml');
const pro = read('scripts/android/proguard-rules.pro');
const kc = read('kc-auth.js');
const html = read('index.html');

// Capacitor configuration

assert.match(cap, /skipNativeAuth:\s*true/);
assert.match(cap, /providers:\s*\['google\.com'\]/);
assert.doesNotMatch(cap, /facebook/i);

ok('capacitor.config: skipNativeAuth + google.com only, no Facebook');

// Firebase dependencies

assert.ok(
  pkg.dependencies['@capacitor-firebase/authentication'],
  'Firebase Authentication dependency missing from package.json'
);

assert.ok(
  pkg.dependencies['@capacitor-firebase/app-check'],
  'Firebase App Check dependency missing from package.json'
);

ok('native Firebase Authentication and App Check plugins are dependencies');

// Workflow Google dependencies

assert.ok(
  /rgcfaIncludeGoogle[\s\S]{0,40}true/.test(wf),
  'Google Firebase dependency flag is not enabled'
);

assert.ok(
  /rgcfaIncludeFacebook[\s\S]{0,40}false/.test(wf),
  'Facebook Firebase dependency flag is not disabled'
);

assert.ok(
  !/^\s*rgcfaIncludeFacebook\s*=\s*true\s*$/m.test(wf) &&
  !/setflag\(t, "rgcfaIncludeFacebook", "true"\)/.test(wf),
  'Facebook dependency must not be enabled'
);

assert.ok(
  !/implementation\s+['"]com\.facebook/.test(wf),
  'Facebook SDK dependency found in workflow'
);

ok('workflow includes Google dependencies and excludes Facebook SDK');

// Android build configuration

assert.match(wf, /ANDROID_MIN_SDK:\s*"24"/);
assert.match(wf, /ANDROID_TARGET_SDK:\s*"36"/);
assert.match(wf, /APP_ID:\s*in\.kumbhconnect\.nashik/);

ok('minSdk 24, targetSdk 36 and package ID unchanged');

// R8 / ProGuard configuration

assert.doesNotMatch(
  pro,
  /-dontwarn\s+com\.facebook\.\*\*/
);

assert.doesNotMatch(
  pro,
  /^-ignorewarnings/m
);

ok('no broad R8 warning suppression');

assert.match(
  pro,
  /-keep class io\.capawesome\.capacitorjs\.plugins\.firebase\.authentication\.\*\*/
);

ok('R8 keeps Firebase Authentication plugin classes');

// ---------- version consistency ----------

// Expected release values
const EXPECTED_VERSION = '1.8.3';
const EXPECTED_VERSION_CODE = '42';

// Read version values from workflow
const versionMatch = /APP_VERSION:\s*"([\d.]+)"/.exec(wf);
const codeMatch = /APP_VERSION_CODE:\s*"(\d+)"/.exec(wf);

assert.ok(
  versionMatch,
  'APP_VERSION is missing from android-build.yml'
);

assert.ok(
  codeMatch,
  'APP_VERSION_CODE is missing from android-build.yml'
);

const workflowVersion = versionMatch[1];
const workflowVersionCode = codeMatch[1];

// Check package.json
assert.equal(
  pkg.version,
  workflowVersion,
  `package.json version mismatch: expected ${workflowVersion}, found ${pkg.version}`
);

// Check package-lock.json root version
assert.equal(
  lock.version,
  workflowVersion,
  `package-lock.json root version mismatch: expected ${workflowVersion}, found ${lock.version}`
);

// Check package-lock.json packages root version
assert.ok(
  lock.packages && lock.packages[''],
  'package-lock.json packages[""] entry is missing'
);

assert.equal(
  lock.packages[''].version,
  workflowVersion,
  `package-lock.json packages[""] version mismatch: expected ${workflowVersion}, found ${lock.packages[''].version}`
);

// Validate semantic version format
assert.match(
  workflowVersion,
  /^\d+\.\d+\.\d+$/,
  'Invalid APP_VERSION format'
);

// Validate release version
assert.equal(
  workflowVersion,
  EXPECTED_VERSION,
  `Expected release version ${EXPECTED_VERSION}`
);

assert.equal(
  Number(workflowVersionCode),
  Number(EXPECTED_VERSION_CODE),
  `Expected versionCode ${EXPECTED_VERSION_CODE}`
);

ok(
  `version ${workflowVersion} / code ${workflowVersionCode} consistent in package.json, package-lock.json and workflow`
);

// ---------- static: app code ----------

assert.match(kc, /signInWithCredential\(/);
assert.match(kc, /nativeGoogleSignIn\(P\)/);

assert.equal(
  (kc.match(/on\('kca-google-login'/g) || []).length,
  1
);

assert.equal(
  (kc.match(/on\('kca-google-register'/g) || []).length,
  1
);

assert.equal(
  (html.match(/id="kca-google-login"/g) || []).length,
  1
);

assert.equal(
  (html.match(/id="kca-google-register"/g) || []).length,
  1
);

ok('single click handler per Google button, credential exchange via Firebase JS SDK');

// Buttons always re-enabled

assert.match(
  kc,
  /finally\s*\{\s*setGoogleBusy\(false\)/
);

ok('Google buttons are always re-enabled through finally');

// Email authentication paths

assert.match(kc, /signInWithEmailAndPassword/);

assert.match(
  kc,
  /sendEmailVerification|sendPasswordResetEmail/
);

ok('email/password, verification and reset code paths still present');

// No Facebook login code

assert.doesNotMatch(kc, /facebook/i);

ok('no Facebook login code');

// JavaScript syntax validation

for (const file of [
  'kc-auth.js',
  'kc-native.js',
  'firebase-config.js'
]) {
  execFileSync(
    process.execPath,
    ['--check', file],
    {
      cwd: new URL('..', import.meta.url).pathname
    }
  );
}

ok('JavaScript syntax valid: kc-auth.js, kc-native.js, firebase-config.js');

// ---------- final result ----------

console.log(`\n${n} passed, 0 failed`);
