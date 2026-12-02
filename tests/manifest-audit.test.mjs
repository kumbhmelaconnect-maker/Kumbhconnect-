// Unit tests for scripts/android/audit-manifest.mjs using hand-written FIXTURES.
// These are NOT real merged manifests. The real one is produced and audited in GitHub Actions (NOT RUN here).
import assert from 'node:assert/strict';
import { audit, parsePermissions } from '../scripts/android/audit-manifest.mjs';
let n = 0; const ok = (m) => { n++; console.log('PASS  ' + m); };
const P = (...names) => names.map((x) => `<uses-permission android:name="android.permission.${x}"/>`).join('\n');
const base = ['INTERNET', 'ACCESS_NETWORK_STATE', 'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'POST_NOTIFICATIONS', 'RECEIVE_BOOT_COMPLETED', 'WAKE_LOCK'];

assert.equal(audit(P(...base)).ok, true); ok('expected permission set passes');
assert.deepEqual(audit(P(...base.filter((x) => x !== 'ACCESS_FINE_LOCATION'))).missing, ['ACCESS_FINE_LOCATION']); ok('missing ACCESS_FINE_LOCATION detected');
assert.equal(audit(P(...base.filter((x) => x !== 'POST_NOTIFICATIONS')), { notif: false }).ok, true); ok('POST_NOTIFICATIONS not required when notifications are off');
assert.deepEqual(audit(P(...base, 'RECORD_AUDIO')).forbidden, ['RECORD_AUDIO']); ok('forbidden RECORD_AUDIO detected');
assert.deepEqual(audit(P(...base, 'ACCESS_BACKGROUND_LOCATION')).forbidden, ['ACCESS_BACKGROUND_LOCATION']); ok('background location flagged');
assert.deepEqual(audit(P(...base, 'WAKE_LOCK')).duplicates, ['android.permission.WAKE_LOCK']); ok('duplicate declaration detected');
assert.equal(audit(P(...base) + '\n<uses-permission android:name="android.permission.WAKE_LOCK" tools:node="remove"/>').ok, false); ok('leftover tools:node or duplicate flagged');
const r = audit(P(...base, 'CAMERA', 'SCHEDULE_EXACT_ALARM')); assert.equal(r.ok, true); assert.deepEqual(r.review.sort(), ['CAMERA', 'SCHEDULE_EXACT_ALARM']); ok('unexpected-but-not-forbidden permissions are REVIEW, not silently accepted or removed');
assert.deepEqual(parsePermissions("uses-permission: name='android.permission.INTERNET'\nuses-permission: name='android.permission.WAKE_LOCK'").names.length, 2); ok('aapt2 badging format parsed');
console.log(`\n${n} passed, 0 failed`);
