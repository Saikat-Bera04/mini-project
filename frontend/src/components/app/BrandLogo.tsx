/** Campus Portal mark: mortarboard over an open book. Same artwork as /public/logo.svg and the favicon (app/icon.svg). */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <rect width="64" height="64" rx="16" fill="#030712" />
      <path
        d="M12 38.5c6.5-2.6 13.2-2.1 20 2 6.8-4.1 13.5-4.6 20-2V51c-6.5-2.6-13.2-2.1-20 2-6.8-4.1-13.5-4.6-20-2z"
        fill="#ffffff"
      />
      <path d="M32 40.5V53" stroke="#030712" strokeWidth="1.6" />
      <path d="M32 11 54 21.5 32 32 10 21.5z" fill="#dceeb1" />
      <path d="M20 26.3v6.2c0 2.9 5.4 5 12 5s12-2.1 12-5v-6.2L32 32z" fill="#dceeb1" opacity=".78" />
      <path d="M50 23.4v9.4" stroke="#dceeb1" strokeWidth="2" strokeLinecap="round" />
      <circle cx="50" cy="34.4" r="2.2" fill="#dceeb1" />
    </svg>
  );
}
