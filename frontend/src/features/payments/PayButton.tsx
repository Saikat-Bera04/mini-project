'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CreditCard } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function PayButton({
  invoiceId,
  feeName,
  studentName,
  disabled,
}: {
  invoiceId: string;
  feeName: string;
  studentName?: string;
  disabled?: boolean;
}) {
  const queryClient = useQueryClient();

  const payMutation = useMutation({
    mutationFn: async () => {
      const order = await apiClient.post<{
        orderId: string;
        amount: number;
        currency: string;
        keyId: string;
      }>('/api/payments/orders', { invoiceId });

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error('Razorpay Checkout failed to load');
      }

      return new Promise<void>((resolve, reject) => {
        const rzp = new window.Razorpay!({
          key: order.keyId,
          amount: order.amount,
          currency: order.currency,
          name: 'Campus Portal',
          description: feeName,
          order_id: order.orderId,
          prefill: { name: studentName ?? '' },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              await apiClient.post('/api/payments/verify', response);
              resolve();
            } catch (err) {
              reject(err);
            }
          },
          modal: {
            ondismiss: () => reject(new Error('Payment cancelled')),
          },
        });
        rzp.open();
      });
    },
    onSuccess: () => {
      toast.success('Payment verified and receipt issued!');
      queryClient.invalidateQueries({ queryKey: ['my-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : (err as Error).message);
    },
  });

  return (
    <Button
      size="sm"
      disabled={disabled || payMutation.isPending}
      onClick={() => payMutation.mutate()}
    >
      <CreditCard className="h-4 w-4" />
      {payMutation.isPending ? 'Processing…' : 'Pay now'}
    </Button>
  );
}
