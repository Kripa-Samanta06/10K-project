import { Resend } from 'resend';
import { getResendStatus, getWhatsAppStatus } from './env';
import { redactContact } from './format';
import { createSupabaseAdminClient } from './supabase/admin';

export interface NotificationResult {
  status: 'sent' | 'not_configured' | 'failed' | 'skipped_no_consent';
  providerMessageId?: string;
  error?: string;
  missing?: string[];
}

async function logNotification(params: {
  channel: 'email' | 'whatsapp' | 'sms';
  templateKey: string;
  recipient: string;
  relatedTable: string;
  relatedId: string;
  result: NotificationResult;
}) {
  const admin = createSupabaseAdminClient();
  if (!admin) return;
  try {
    await admin.from('notification_log').insert({
      channel: params.channel,
      template_key: params.templateKey,
      recipient_redacted: redactContact(params.recipient),
      related_table: params.relatedTable,
      related_id: params.relatedId,
      provider_message_id: params.result.providerMessageId ?? null,
      status:
        params.result.status === 'not_configured'
          ? 'failed'
          : params.result.status,
      error_message: params.result.error ?? (params.result.missing?.join(', ') || null)
    });
  } catch {
    // Non-blocking audit log error
  }
}

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  text: string;
  templateKey: string;
  relatedTable: string;
  relatedId: string;
}): Promise<NotificationResult> {
  const envStatus = getResendStatus();
  if (!envStatus.configured) {
    const result: NotificationResult = {
      status: 'not_configured',
      missing: envStatus.missing,
      error: `Missing env vars: ${envStatus.missing.join(', ')}`
    };
    await logNotification({
      channel: 'email',
      templateKey: params.templateKey,
      recipient: params.to,
      relatedTable: params.relatedTable,
      relatedId: params.relatedId,
      result
    });
    return result;
  }

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const from = process.env.EMAIL_FROM ?? '';
    const response = await resend.emails.send({
      from,
      to: [params.to],
      subject: params.subject,
      text: params.text
    });

    if (response.error) {
      const result: NotificationResult = { status: 'failed', error: response.error.message };
      await logNotification({
        channel: 'email',
        templateKey: params.templateKey,
        recipient: params.to,
        relatedTable: params.relatedTable,
        relatedId: params.relatedId,
        result
      });
      return result;
    }

    const result: NotificationResult = {
      status: 'sent',
      providerMessageId: response.data?.id
    };
    await logNotification({
      channel: 'email',
      templateKey: params.templateKey,
      recipient: params.to,
      relatedTable: params.relatedTable,
      relatedId: params.relatedId,
      result
    });
    return result;
  } catch (err) {
    const result: NotificationResult = {
      status: 'failed',
      error: err instanceof Error ? err.message : 'Email request failed'
    };
    await logNotification({
      channel: 'email',
      templateKey: params.templateKey,
      recipient: params.to,
      relatedTable: params.relatedTable,
      relatedId: params.relatedId,
      result
    });
    return result;
  }
}

export async function sendWhatsAppTemplate(params: {
  toE164: string;
  templateName: string;
  languageCode: string;
  bodyParameters: string[];
  hasConsent: boolean;
  relatedTable: string;
  relatedId: string;
}): Promise<NotificationResult> {
  if (!params.hasConsent) {
    const result: NotificationResult = { status: 'skipped_no_consent' };
    await logNotification({
      channel: 'whatsapp',
      templateKey: params.templateName,
      recipient: params.toE164,
      relatedTable: params.relatedTable,
      relatedId: params.relatedId,
      result
    });
    return result;
  }

  const envStatus = getWhatsAppStatus();
  if (!envStatus.configured) {
    const result: NotificationResult = {
      status: 'not_configured',
      missing: envStatus.missing,
      error: `Missing env vars: ${envStatus.missing.join(', ')}`
    };
    await logNotification({
      channel: 'whatsapp',
      templateKey: params.templateName,
      recipient: params.toE164,
      relatedTable: params.relatedTable,
      relatedId: params.relatedId,
      result
    });
    return result;
  }

  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID ?? '';
  const token = process.env.WHATSAPP_ACCESS_TOKEN ?? '';
  const recipientDigits = params.toE164.replace(/\D/g, '');

  try {
    const res = await fetch(
      `https://graph.facebook.com/v22.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: recipientDigits,
          type: 'template',
          template: {
            name: params.templateName,
            language: { code: params.languageCode },
            components: [
              {
                type: 'body',
                parameters: params.bodyParameters.map((text) => ({ type: 'text', text }))
              }
            ]
          }
        })
      }
    );

    const payload = (await res.json()) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      const result: NotificationResult = {
        status: 'failed',
        error: payload.error?.message || `HTTP ${res.status}`
      };
      await logNotification({
        channel: 'whatsapp',
        templateKey: params.templateName,
        recipient: params.toE164,
        relatedTable: params.relatedTable,
        relatedId: params.relatedId,
        result
      });
      return result;
    }

    const result: NotificationResult = {
      status: 'sent',
      providerMessageId: payload.messages?.[0]?.id
    };
    await logNotification({
      channel: 'whatsapp',
      templateKey: params.templateName,
      recipient: params.toE164,
      relatedTable: params.relatedTable,
      relatedId: params.relatedId,
      result
    });
    return result;
  } catch (err) {
    const result: NotificationResult = {
      status: 'failed',
      error: err instanceof Error ? err.message : 'WhatsApp API error'
    };
    await logNotification({
      channel: 'whatsapp',
      templateKey: params.templateName,
      recipient: params.toE164,
      relatedTable: params.relatedTable,
      relatedId: params.relatedId,
      result
    });
    return result;
  }
}
