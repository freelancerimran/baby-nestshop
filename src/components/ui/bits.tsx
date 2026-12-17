import { cn } from '@/lib/utils';

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <label className={cn('inline-flex cursor-pointer items-center gap-2.5', disabled && 'opacity-50')}>
      <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
        className={cn('relative h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-brand-600' : 'bg-ink-300')}>
        <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </button>
      {label && <span className="text-sm font-medium text-ink-800">{label}</span>}
    </label>
  );
}

const TONES: Record<string, string> = {
  gray: 'bg-ink-100 text-ink-700', green: 'bg-sage-100 text-sage-700', red: 'bg-red-100 text-red-700', amber: 'bg-sun-100 text-amber-800',
  blue: 'bg-sky-100 text-sky-800', rose: 'bg-brand-100 text-brand-800', violet: 'bg-violet-100 text-violet-800',
};
export const Badge = ({ tone = 'gray', children, className }: { tone?: keyof typeof TONES | string; children: React.ReactNode; className?: string }) => (
  <span className={cn('badge', TONES[tone] || TONES.gray, className)}>{children}</span>
);

const ORDER_TONE: Record<string, string> = {
  PENDING: 'amber', CONFIRMED: 'blue', PROCESSING: 'violet', SHIPPED: 'rose', DELIVERED: 'green', CANCELLED: 'red', RETURNED: 'gray',
};
const PAY_TONE: Record<string, string> = { UNPAID: 'gray', PENDING_VERIFICATION: 'amber', PAID: 'green', FAILED: 'red', REFUNDED: 'gray' };
export const OrderStatusBadge = ({ s }: { s: string }) => <Badge tone={ORDER_TONE[s]}>{s.charAt(0) + s.slice(1).toLowerCase()}</Badge>;
export const PayStatusBadge = ({ s }: { s: string }) => (
  <Badge tone={PAY_TONE[s]}>{s === 'PENDING_VERIFICATION' ? 'Verify payment' : s.charAt(0) + s.slice(1).toLowerCase()}</Badge>
);

export const Empty = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <div className="flex flex-col items-center justify-center gap-1 px-6 py-14 text-center">
    <p className="font-semibold text-ink-800">{title}</p>
    {children && <div className="text-sm text-ink-500">{children}</div>}
  </div>
);
