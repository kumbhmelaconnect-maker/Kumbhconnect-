// Audits the FINAL merged Android manifest (or `aapt2 dump badging` output) for permission problems.
// Usage: node scripts/android/audit-manifest.mjs <merged-AndroidManifest.xml | badging.txt> [--notif=1]
// Exit 1 on: missing required permission, forbidden permission, duplicate declaration, leftover tools:node.
// Everything else unexpected is printed as REVIEW (never silently added or removed).
import fs from 'node:fs';

export const REQUIRED = ['INTERNET', 'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION'];
export const REQUIRED_WITH_NOTIF = ['POST_NOTIFICATIONS'];
// KumbhConnect has no feature that needs these; their presence in the merged manifest is a defect.
export const FORBIDDEN = [
  'ACCESS_BACKGROUND_LOCATION', 'READ_PHONE_STATE', 'READ_PHONE_NUMBERS', 'READ_CONTACTS', 'WRITE_CONTACTS',
  'READ_SMS', 'RECEIVE_SMS', 'SEND_SMS', 'CALL_PHONE', 'READ_CALL_LOG', 'RECORD_AUDIO', 'SYSTEM_ALERT_WINDOW',
  'MANAGE_EXTERNAL_STORAGE', 'FOREGROUND_SERVICE_LOCATION', 'REQUEST_INSTALL_PACKAGES', 'QUERY_ALL_PACKAGES'
];
export const EXPECTED = new Set([
  ...REQUIRED, ...REQUIRED_WITH_NOTIF, 'ACCESS_NETWORK_STATE', 'RECEIVE_BOOT_COMPLETED', 'WAKE_LOCK', 'VIBRATE',
  'FOREGROUND_SERVICE', 'DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'
]);

export function parsePermissions(text) {
  const names = [];
  let tools = 0;
  for (const m of text.matchAll(/<uses-permission(?:-sdk-23)?\b[^>]*>/g)) {
    const n = /android:name\s*=\s*"([^"]+)"/.exec(m[0]);
    if (n) names.push(n[1]);
    if (/tools:node\s*=/.test(m[0])) tools++;
  }
  for (const m of text.matchAll(/^uses-permission(?:-sdk-23)?:\s*name='([^']+)'/gm)) names.push(m[1]);
  return { names, tools };
}
export function audit(text, { notif = true } = {}) {
  const { names, tools } = parsePermissions(text);
  const short = (n) => n.replace(/^android\.permission\./, '').replace(/^.*\.(?=[A-Z_]+$)/, '');
  const seen = new Map(); const dup = [];
  for (const n of names) { seen.set(n, (seen.get(n) || 0) + 1); }
  for (const [n, c] of seen) if (c > 1) dup.push(n);
  const have = new Set([...seen.keys()].map(short));
  const need = [...REQUIRED, ...(notif ? REQUIRED_WITH_NOTIF : [])];
  const missing = need.filter((p) => !have.has(p));
  const forbidden = [...have].filter((p) => FORBIDDEN.includes(p));
  const review = [...have].filter((p) => !EXPECTED.has(p) && !FORBIDDEN.includes(p));
  return { permissions: [...seen.keys()].sort(), missing, forbidden, duplicates: dup, leftoverToolsNode: tools, review,
    ok: !missing.length && !forbidden.length && !dup.length && tools === 0 };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const file = process.argv[2];
  if (!file || !fs.existsSync(file)) { console.error('usage: audit-manifest.mjs <file>'); process.exit(2); }
  const notif = !process.argv.includes('--notif=0');
  const r = audit(fs.readFileSync(file, 'utf8'), { notif });
  console.log('Permissions in', file); r.permissions.forEach((p) => console.log('  ' + p));
  if (r.review.length) console.log('::warning::REVIEW (not in the expected list; decide deliberately, do not blindly add/remove): ' + r.review.join(', '));
  if (r.missing.length) console.log('::error::MISSING required: ' + r.missing.join(', '));
  if (r.forbidden.length) console.log('::error::FORBIDDEN present: ' + r.forbidden.join(', '));
  if (r.duplicates.length) console.log('::error::DUPLICATE declarations: ' + r.duplicates.join(', '));
  if (r.leftoverToolsNode) console.log('::error::tools:node attribute left in final manifest: ' + r.leftoverToolsNode);
  console.log(r.ok ? 'MANIFEST AUDIT: PASS' : 'MANIFEST AUDIT: FAIL');
  process.exit(r.ok ? 0 : 1);
}
