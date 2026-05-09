'use strict';

const crypto = require('crypto');
const assert = require('assert');
const { WebhookVerifier, OTPClient, WebhookSignatureError } = require('../src/index.js');

console.log('Running tests...');

// 1. Constructor guards
assert.throws(() => new OTPClient('', ''), /required/);
assert.throws(() => new WebhookVerifier({}), /required/);
console.log('  ✓ constructor guards');

// 2. Signature happy path
const username = 'tester', secret = 'shhh';
const verifier = new WebhookVerifier({ username, secret, toleranceSeconds: 600 });

const ts    = Math.floor(Date.now() / 1000);
const nonce = 'abc123';
const sig   = crypto.createHmac('sha256', secret).update(`${ts}${nonce}${username}`).digest('hex');
const header = `timestamp=${ts};nonce=${nonce};username=${username};signature=${sig}`;
assert.strictEqual(verifier.verify(header), true);
console.log('  ✓ valid signature passes');

// 3. Tampered signature
assert.throws(() => verifier.verify(header.slice(0, -2) + '00'), WebhookSignatureError);
console.log('  ✓ tampered signature rejected');

// 4. Stale timestamp
const oldTs = ts - 9999;
const oldSig = crypto.createHmac('sha256', secret).update(`${oldTs}${nonce}${username}`).digest('hex');
assert.throws(() => verifier.verify(`timestamp=${oldTs};nonce=${nonce};username=${username};signature=${oldSig}`), WebhookSignatureError);
console.log('  ✓ stale timestamp rejected');

// 5. Username mismatch
const wrongUserSig = crypto.createHmac('sha256', secret).update(`${ts}${nonce}other`).digest('hex');
assert.throws(() => verifier.verify(`timestamp=${ts};nonce=${nonce};username=other;signature=${wrongUserSig}`), WebhookSignatureError);
console.log('  ✓ username mismatch rejected');

// 6. Event parsing — message status
const msgEvents = verifier.parseEvents({
  total: 1,
  rows: [{
    message_id: '123', to: '+6598765432', server: 'sms', channel: 'sms',
    itime: 1701234567,
    custom_args: { user_id: 'u1' },
    status: {
      message_status: 'delivered',
      status_data: { current_send_channel: 'whatsapp', business_id: 'biz' },
      error_code: 0,
    },
  }],
});
assert.strictEqual(msgEvents.length, 1);
assert.strictEqual(msgEvents[0].kind, 'message_status');
assert.strictEqual(msgEvents[0].is_terminal, true);
assert.strictEqual(msgEvents[0].current_send_channel, 'whatsapp');
console.log('  ✓ message_status event parsed');

// 7. Event parsing — notification
const notifEvents = verifier.parseEvents({
  total: 1,
  rows: [{
    server: 'otp', itime: 1712458844,
    notification: {
      event: 'insufficient_balance',
      notification_data: { remain_balance: -0.005, balance_threshold: 2 },
    },
  }],
});
assert.strictEqual(notifEvents[0].kind, 'notification');
assert.strictEqual(notifEvents[0].event, 'insufficient_balance');
console.log('  ✓ notification event parsed');

// 8. is_terminal correctness
assert.strictEqual(verifier.parseEvents({ rows: [{ status: { message_status: 'sent' } }] })[0].is_terminal, false);
assert.strictEqual(verifier.parseEvents({ rows: [{ status: { message_status: 'plan' } }] })[0].is_terminal, false);
assert.strictEqual(verifier.parseEvents({ rows: [{ status: { message_status: 'verified_timeout' } }] })[0].is_terminal, true);
console.log('  ✓ is_terminal derivation correct');

console.log('\nAll tests passed.');
