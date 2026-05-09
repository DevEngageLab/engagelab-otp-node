/**
 * Example 1: Platform-generated OTP — send and verify
 *
 * Usage:
 *   ENGAGELAB_DEV_KEY=xxx ENGAGELAB_DEV_SECRET=yyy \
 *   node examples/01-send-and-verify.js
 *
 * Use this mode when you want EngageLab to generate the verification code,
 * pick the channel based on the template's strategy, and store the code
 * server-side. You only need to call verify() with what the user typed.
 */
'use strict';

const { OTPClient, EngagelabError } = require('../src/index.js');

const otp = new OTPClient(
  process.env.ENGAGELAB_DEV_KEY,
  process.env.ENGAGELAB_DEV_SECRET
);

async function main() {
  // ── Step 1: Send the OTP ─────────────────────────────────────────────────
  let messageId;
  try {
    const result = await otp.send(
      '+6591234567',
      'your-template-id',
      { name: 'Alice' },   // optional template variables
      'en'                 // language
    );
    messageId = result.message_id;
    console.log('OTP sent. message_id =', messageId, '· initial channel =', result.send_channel);
  } catch (err) {
    if (err instanceof EngagelabError) {
      console.error(`Send failed: code=${err.code}, http=${err.httpStatus}, retryable=${err.retryable}`);
      console.error(`Message: ${err.message}`);
      return;
    }
    throw err;
  }

  // ── Step 2: User enters the code; you call verify() ─────────────────────
  // In a real app this would come from your frontend. We hard-code for the demo.
  const userTypedCode = '123456';

  try {
    const check = await otp.verify(messageId, userTypedCode);
    if (check.verified) {
      console.log('✓ Code is correct, user authenticated');
    } else {
      console.log('✗ Code is wrong. Allow the user to try again (up to your retry limit).');
    }
  } catch (err) {
    if (err instanceof EngagelabError && err.code === 3003) {
      console.log('Code has expired or was already used. Send a new OTP.');
    } else {
      throw err;
    }
  }
}

main().catch(console.error);
