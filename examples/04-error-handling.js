/**
 * Example 4: Error handling and retry
 *
 * Demonstrates:
 *   - retryable vs non-retryable failures
 *   - exponential backoff for transient errors
 *   - how to reason about each error category
 */
'use strict';

const { OTPClient, EngagelabError } = require('../src/index.js');

const otp = new OTPClient(
  process.env.ENGAGELAB_DEV_KEY,
  process.env.ENGAGELAB_DEV_SECRET
);

/**
 * Send with retry — exponential backoff, max attempts capped.
 */
async function sendWithRetry(to, templateId, params, maxAttempts = 3) {
  let lastErr;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await otp.send(to, templateId, params);
    } catch (err) {
      lastErr = err;
      if (!(err instanceof EngagelabError) || !err.retryable) {
        // Non-retryable: fail fast
        throw err;
      }
      const backoffMs = 500 * Math.pow(2, attempt - 1);  // 500, 1000, 2000
      console.warn(`Attempt ${attempt} failed (code=${err.code}). Retrying in ${backoffMs}ms…`);
      await new Promise(r => setTimeout(r, backoffMs));
    }
  }
  throw lastErr;
}

/**
 * Categorize errors so the calling code knows what to do.
 */
function classify(err) {
  if (!(err instanceof EngagelabError)) return 'unknown';
  switch (err.code) {
    case 2001: case 2002: case 2004:
      return 'auth';                 // bad credentials → check ENGAGELAB_DEV_KEY/SECRET
    case 3001: case 3002:
      return 'bad_request';          // your code is wrong
    case 3003:
      return 'expired';              // OTP expired or already verified
    case 3004:
      return 'rate_limited';         // back off and retry later
    case 4001:
      return 'template_not_found';   // template ID is wrong or not approved
    case 5011: case 5020:
      return 'invalid_recipient';    // do not retry; mark phone as invalid
    case 5012: case 5018:
      return 'unreachable';          // user offline / handset problem
    case 5013: case 5019:
      return 'blocked';              // blacklisted or unsubscribed; do not retry
    case 5014: case 5015:
      return 'content_blocked';      // template content rejected by carrier
    case 1000: case 5001: case 5016:
      return 'transient';            // retry with backoff
    default:
      return 'unknown';
  }
}

async function main() {
  try {
    const result = await sendWithRetry('+6591234567', 'your-template-id', { name: 'Alice' });
    console.log('Sent:', result.message_id);
  } catch (err) {
    const category = classify(err);
    console.error(`Send failed [${category}]: ${err.message}`);

    // Tell the user something useful based on the category
    switch (category) {
      case 'auth':
        console.error('→ Check your API credentials in env vars.');
        break;
      case 'invalid_recipient':
        console.error('→ Recipient is invalid. Ask the user to check their number.');
        break;
      case 'rate_limited':
        console.error('→ Same template+recipient sent too recently. Tell user to wait.');
        break;
      case 'unreachable':
        console.error('→ Recipient handset offline. Suggest trying again later.');
        break;
      case 'blocked':
        console.error('→ Recipient is blacklisted or unsubscribed. Do not retry.');
        break;
    }
  }
}

main();
