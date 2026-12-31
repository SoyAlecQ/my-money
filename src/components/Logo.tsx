export function Logo({ className = 'size-9' }: { className?: string }) {
  return <img src="/logo.svg" alt="My Money" className={`rounded-2xl ${className}`} width={64} height={64} />;
}
