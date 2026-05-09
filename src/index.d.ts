export interface SendResult {
  message_id: string;
  send_channel: 'sms' | 'whatsapp' | 'email' | 'voice';
}

export interface VerifyResult {
  message_id: string;
  verify_code: string;
  verified: boolean;
}

export type MessageStatus =
  | 'plan'
  | 'target_valid' | 'target_invalid'
  | 'sent' | 'sent_failed' | 'sent_fail'
  | 'delivered' | 'delivered_failed'
  | 'verified' | 'verified_failed' | 'verified_timeout';

export interface MessageStatusEvent {
  kind: 'message_status';
  message_id: string;
  to: string;
  server: string;
  channel: string;
  timestamp: number;
  custom_args: Record<string, unknown>;
  status: MessageStatus;
  is_terminal: boolean;
  current_send_channel?: string;
  template_key?: string;
  business_id?: string;
  msg_time?: number;
  billing: { cost: number; currency: string } | null;
  error_code: number;
  error_message?: string;
  raw: unknown;
}

export interface NotificationEvent {
  kind: 'notification';
  server: string;
  timestamp: number;
  event: 'insufficient_verification_rate' | 'insufficient_balance' | 'template_audit_result' | string;
  data: Record<string, unknown>;
  raw: unknown;
}

export interface UplinkEvent {
  kind: 'uplink';
  server: string;
  timestamp: number;
  message_id: string;
  business_id: string;
  event: 'uplink_message' | string;
  data: { from: string; to: string; body: string; message_sid: string; account_sid: string };
  raw: unknown;
}

export interface SystemEvent {
  kind: 'system_event';
  server: string;
  timestamp: number;
  event: 'account_login' | 'key_manage' | 'template_manage' | 'msg_history' | 'api_call' | string;
  data: Record<string, unknown>;
  raw: unknown;
}

export type CallbackEvent = MessageStatusEvent | NotificationEvent | UplinkEvent | SystemEvent;

export class EngagelabError extends Error {
  code: number;
  httpStatus: number;
  retryable: boolean;
}
export class WebhookSignatureError extends Error {}

export const TERMINAL_STATUSES: Set<MessageStatus>;

export class OTPClient {
  constructor(devKey: string, devSecret: string, opts?: { timeout?: number });
  send(to: string, templateId: string, params?: Record<string, string>, language?: string): Promise<SendResult>;
  sendCustom(to: string | string[], templateId: string, params?: Record<string, string>): Promise<SendResult>;
  verify(messageId: string, code: string): Promise<VerifyResult>;
}

export class WebhookVerifier {
  constructor(opts: { username: string; secret: string; toleranceSeconds?: number });
  verify(headerValue: string, now?: number): true;
  parseEvents(body: string | object): CallbackEvent[];
  middleware(
    handler: (events: CallbackEvent[], req: any) => Promise<void> | void
  ): (req: any, res: any) => Promise<void>;
}
