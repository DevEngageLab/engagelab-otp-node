/**
 * Example 3: Receive webhook callbacks (Express)
 *
 * Setup:
 *   npm install express
 *   ENGAGELAB_WEBHOOK_USERNAME=u ENGAGELAB_WEBHOOK_SECRET=s \
 *   node examples/03-webhook-express.js
 *
 * EngageLab signs each callback with X-CALLBACK-ID (HMAC-SHA256).
 * The middleware verifies the signature, parses the body, and hands
 * you typed events. You only write business logic.
 *
 * Whitelist these IPs in your firewall:
 *   119.8.170.74, 114.119.180.30
 */
'use strict';

const express = require('express');
const { WebhookVerifier } = require('../src/index.js');

const app = express();
app.use(express.json());

const verifier = new WebhookVerifier({
  username: process.env.ENGAGELAB_WEBHOOK_USERNAME,
  secret:   process.env.ENGAGELAB_WEBHOOK_SECRET,
});

// In-memory state; replace with Redis / DB in production
const messageState = new Map();

app.post('/webhook/engagelab', verifier.middleware(async (events) => {
  for (const e of events) {
    switch (e.kind) {
      case 'message_status':
        await handleMessageStatus(e);
        break;
      case 'notification':
        await handleNotification(e);
        break;
      case 'uplink':
        console.log(`Inbound reply from ${e.data.from}: ${e.data.body}`);
        break;
      case 'system_event':
        console.log(`System event: ${e.event}`);
        break;
    }
  }
}));

async function handleMessageStatus(e) {
  console.log(`[${e.message_id}] ${e.status} on ${e.current_send_channel || e.channel}`);

  // Critical: do NOT prompt the user to retry while the system is mid-flight.
  if (!e.is_terminal) {
    messageState.set(e.message_id, { status: e.status, terminal: false });
    return;
  }

  // Terminal events
  switch (e.status) {
    case 'delivered':
      console.log(`  → user received the message via ${e.current_send_channel}`);
      break;
    case 'verified':
      console.log(`  → user successfully entered the code`);
      break;
    case 'delivered_failed':
    case 'sent_failed':
    case 'sent_fail':
      console.log(`  → final failure (code=${e.error_code}): ${e.error_message || 'no detail'}`);
      // notifyUserToTryAgain(e.message_id);
      break;
    case 'verified_timeout':
      console.log(`  → user did not enter the code in time`);
      break;
    case 'target_invalid':
      console.log(`  → recipient unreachable: ${e.to}`);
      break;
  }

  messageState.set(e.message_id, { status: e.status, terminal: true });
}

async function handleNotification(e) {
  if (e.event === 'insufficient_balance') {
    const balance = e.data.remain_balance;
    console.warn(`⚠ Account balance low: ${balance} (alert at ${e.data.balance_threshold})`);
    // pageOpsTeam();
  }
  if (e.event === 'template_audit_result') {
    console.log(`Template audit:`, e.data);
  }
}

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Webhook listening on http://localhost:${port}/webhook/engagelab`);
});
