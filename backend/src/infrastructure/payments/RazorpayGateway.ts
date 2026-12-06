import crypto from 'node:crypto';
import { PaymentError } from '../../core/errors/AppError';
import Razorpay from 'razorpay';
import type {
  CreateOrderInput,
  CreateOrderResult,
  IPaymentGateway,
} from './IPaymentGateway';

export class RazorpayGateway implements IPaymentGateway {
  private readonly client: Razorpay;

  constructor(
    readonly keyId: string,
    private readonly keySecret: string,
    private readonly webhookSecret: string,
  ) {
    this.client = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
  }

  async createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
    let order: { id: string; amount: number | string; currency: string };
    try {
      order = await this.client.orders.create({
        amount: input.amountPaise,
        currency: input.currency,
        receipt: input.receipt,
        notes: input.notes,
      });
    } catch (err) {
      // The Razorpay SDK rejects with a plain object ({ statusCode, error: { description } }), not an Error
      const e = err as { statusCode?: number; error?: { description?: string } };
      if (e?.statusCode === 401) {
        throw new PaymentError(
          'Online payment is not set up: Razorpay rejected the API keys. Ask the office to update RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET.',
          'PAYMENT_GATEWAY_AUTH',
        );
      }
      throw new PaymentError(
        `Razorpay could not create the order${e?.error?.description ? `: ${e.error.description}` : ''}`,
        'PAYMENT_GATEWAY_ERROR',
      );
    }
    return {
      orderId: order.id,
      amountPaise: Number(order.amount),
      currency: order.currency,
    };
  }

  verifyPaymentSignature(orderId: string, paymentId: string, signature: string): boolean {
    if (!orderId || !paymentId || !signature) return false;
    const expected = crypto
      .createHmac('sha256', this.keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    return this.timingSafeEqualHex(expected, signature);
  }

  verifyWebhookSignature(rawBody: Buffer | string, signature: string): boolean {
    if (!signature) return false;
    const expected = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(rawBody)
      .digest('hex');
    return this.timingSafeEqualHex(expected, signature);
  }

  private timingSafeEqualHex(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }
}
