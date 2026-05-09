/**
 * Example 2: Custom message — caller supplies the code
 *
 * Usage:
 *   ENGAGELAB_DEV_KEY=xxx ENGAGELAB_DEV_SECRET=yyy \
 *   node examples/02-send-custom.js
 *
 * Use this mode when you want full control of the code:
 * generate it, store it, validate it yourself. EngageLab is just the carrier.
 *
 * Single-recipient and bulk are both shown.
 */
'use strict';

const crypto = require('crypto');
const { OTPClient, EngagelabError } = require('../src/index.js');

const otp = new OTPClient(
  process.env.ENGAGELAB_DEV_KEY,
  process.env.ENGAGELAB_DEV_SECRET
);

// Generate a 6-digit code from a cryptographic source.
function generateCode() {
  return String(crypto.randomInt(100000, 1000000));
}

async function main() {
  // ── Single recipient ─────────────────────────────────────────────────────
  const code = generateCode();
  console.log('Generated code (store this server-side):', code);

  try {
    const r = await otp.sendCustom('+6591234567', 'your-custom-template-id', {
      code,
      name: 'Alice',
    });
    console.log('Sent to single recipient:', r.message_id);
  } catch (err) {
    if (err instanceof EngagelabError) {
      console.error(`Send failed: ${err.code} — ${err.message}`);
      return;
    }
    throw err;
  }

  // ── Bulk: same code (uncommon, usually for QA) or different codes ───────
  // Note: when `to` is an array, every recipient receives the same params.
  // For per-recipient codes, loop and call sendCustom() per recipient.
  await otp.sendCustom(
    ['+6591111111', '+6592222222'],
    'your-custom-template-id',
    { code: generateCode(), name: 'broadcast' }
  );
  console.log('Bulk send accepted.');
}

main().catch(console.error);
