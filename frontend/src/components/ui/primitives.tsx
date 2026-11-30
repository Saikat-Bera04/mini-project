'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'icon';
  size?: 'default' | 'sm';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'default', type = 'button', ...props }, ref) => {
    const base =
      'inline-flex items-center justify-center gap-2 font-medium transition-transform active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/30 cursor-pointer';

    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'rounded-[50px] bg-black text-white dark:bg-white dark:text-black min-h-[44px] px-5 py-2.5 text-[15px] tracking-[-0.1px]',
      secondary:
        'rounded-[50px] bg-[var(--canvas)] text-[var(--ink)] border border-[var(--hairline)] min-h-[44px] px-5 py-2 text-[15px] tracking-[-0.1px] hover:bg-[var(--surface-soft)]',
      ghost:
        'rounded-full bg-transparent text-[var(--ink)] px-3 py-2 text-[15px] hover:bg-[var(--surface-soft)]',
      icon: 'rounded-full bg-[var(--surface-soft)] text-[var(--ink)] w-10 h-10 md:w-10 md:h-10 min-w-[40px] min-h-[40px] hover:opacity-80',
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      default: '',
      sm: variant === 'icon' ? 'w-9 h-9 min-w-[36px] min-h-[36px]' : 'min-h-[36px] px-4 py-1.5 text-[14px]',
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(base, variants[variant], sizes[size], className)}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'w-full rounded-[8px] border border-[var(--hairline)] bg-[var(--canvas)] px-3.5 py-2.5 text-[15px] text-[var(--ink)] placeholder:text-[var(--ink)]/50 min-h-[44px] focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/25 disabled:opacity-50',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'w-full rounded-[8px] border border-[var(--hairline)] bg-[var(--canvas)] px-3.5 py-2.5 text-[15px] text-[var(--ink)] min-h-[44px] focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/25 disabled:opacity-50',
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = 'Select';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full rounded-[8px] border border-[var(--hairline)] bg-[var(--canvas)] px-3.5 py-2.5 text-[15px] text-[var(--ink)] placeholder:text-[var(--ink)]/50 min-h-[96px] focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/25 disabled:opacity-50',
      className,
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

const CARD_COLORS = {
  canvas: 'bg-[var(--canvas)] text-[var(--ink)]',
  soft: 'bg-[var(--surface-soft)] text-[var(--ink)]',
  lime: 'bg-[var(--block-lime)] text-[var(--ink)]',
  lilac: 'bg-[var(--block-lilac)] text-[var(--ink)]',
  cream: 'bg-[var(--block-cream)] text-[var(--ink)]',
  mint: 'bg-[var(--block-mint)] text-[var(--ink)]',
  pink: 'bg-[var(--block-pink)] text-[var(--ink)]',
  coral: 'bg-[var(--block-coral)] text-[var(--ink)]',
} as const;

export function Card({
  className,
  color = 'cream',
  children,
}: {
  className?: string;
  color?: keyof typeof CARD_COLORS;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'rounded-[24px] border border-[var(--hairline)] p-6',
        CARD_COLORS[color],
        className,
      )}
    >
      {children}
    </div>
  );
}
