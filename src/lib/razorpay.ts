import crypto from 'node:crypto';

export function timingSafeHexEquals(expectedHex: string, actualHex: string): boolean {
  if (!expectedHex || !actualHex) return false;
  try {
    const a = Buffer.from(expectedHex.toLowerCase(), 'utf8');
    const b = Buffer.from(actualHex.toLowerCase(), 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function computeCheckoutSignature(orderId: string, paymentId: string, keySecret: string): string {
  return crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

export function verifyRazorpayCheckoutSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  keySecret: string;
}): boolean {
  const expected = computeCheckoutSignature(params.orderId, params.paymentId, params.keySecret);
  return timingSafeHexEquals(expected, params.signature);
}

export function computeWebhookSignature(rawBody: string, webhookSecret: string): string {
  return crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody, 'utf8')
    .digest('hex');
}

export function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signature: string;
  webhookSecret: string;
}): boolean {
  const expected = computeWebhookSignature(params.rawBody, params.webhookSecret);
  return timingSafeHexEquals(expected, params.signature);
}

export function getIndianFinancialYear(date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1; // 1..12
  if (month >= 4) {
    return `${year}-${String((year + 1) % 100).padStart(2, '0')}`;
  }
  return `${year - 1}-${String(year % 100).padStart(2, '0')}`;
}

export function hashPayload(rawBody: string): string {
  return crypto.createHash('sha256').update(rawBody, 'utf8').digest('hex');
}
