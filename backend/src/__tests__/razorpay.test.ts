import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { DomainEventBus } from '../core/BaseService';
import { FixedClock } from '../core/Clock';
import { AuditLogger } from '../infrastructure/audit/AuditLogger';
import { RazorpayGateway } from '../infrastructure/payments/RazorpayGateway';
import { PdfService } from '../infrastructure/pdf/PdfService';
import type { PaymentRepository } from '../modules/payments/payments.repository';
import { PaymentService } from '../modules/payments/payments.service';

describe('RazorpayGateway & Webhook Idempotency', () => {
  const keySecret = 'test_key_secret';
  const webhookSecret = 'test_webhook_secret';
  const gateway = new RazorpayGateway('rzp_test_1', keySecret, webhookSecret);

  it('verifies valid and rejects tampered payment signatures', () => {
    const orderId = 'order_123';
    const paymentId = 'pay_456';
    const validSig = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    expect(gateway.verifyPaymentSignature(orderId, paymentId, validSig)).toBe(true);
    expect(gateway.verifyPaymentSignature(orderId, paymentId, 'tampered_sig')).toBe(false);
  });

  it('verifies valid and rejects tampered webhook signatures', () => {
    const rawBody = Buffer.from(JSON.stringify({ event: 'payment.captured' }));
    const validSig = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    expect(gateway.verifyWebhookSignature(rawBody, validSig)).toBe(true);
    expect(gateway.verifyWebhookSignature(rawBody, 'wrong_sig')).toBe(false);
  });

  it('processes a duplicate webhook event only once', async () => {
    const seenEvents = new Set<string>();
    const markPaidAtomic = vi.fn().mockResolvedValue({
      id: 'p1',
      receiptNumber: 'RCPT-2026-000001',
      amountPaise: 50000,
      invoice: { studentId: 'stu-1' },
    });

    const repo = {
      recordWebhookEvent: vi.fn(async (eventId: string) => {
        if (seenEvents.has(eventId)) return false;
        seenEvents.add(eventId);
        return true;
      }),
      findPaymentByOrderId: vi.fn().mockResolvedValue({
        id: 'p1',
        invoice: { studentId: 'stu-1' },
      }),
      markPaidAtomic,
    } as unknown as PaymentRepository;

    const service = new PaymentService(
      new FixedClock(new Date('2026-10-01T10:00:00Z')),
      {} as AuditLogger,
      new DomainEventBus(),
      repo,
      gateway,
      new PdfService(),
    );

    const payload = Buffer.from(
      JSON.stringify({
        event: 'payment.captured',
        payload: { payment: { entity: { id: 'pay_1', order_id: 'ord_1', method: 'upi' } } },
      }),
    );
    const sig = crypto.createHmac('sha256', webhookSecret).update(payload).digest('hex');

    const first = await service.handleWebhook(payload, sig, 'evt_unique_1');
    const second = await service.handleWebhook(payload, sig, 'evt_unique_1');

    expect(first).toEqual({ processed: true });
    expect(second).toEqual({ processed: true, duplicate: true });
    expect(markPaidAtomic).toHaveBeenCalledTimes(1);
  });
});
