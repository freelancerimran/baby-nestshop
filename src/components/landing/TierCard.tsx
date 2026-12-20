'use client';
import { Gift, Truck } from 'lucide-react';
import { cn, money } from '@/lib/utils';
import { tierSavings } from '@/lib/landing/pricing';
import { itemsListTotal } from '@/lib/landing/combo';
import type { TierDTO } from '@/lib/landing/types';

/** Combo card matching the reference: radio · thumbnail · label · price/strike, badge pill over the top-right border. Shared by /lp and the admin preview. */
export function TierCard({ tier, selected, onSelect, disabled }: {
  tier: TierDTO; selected: boolean; onSelect: () => void; disabled?: boolean;
}) {
  const totalQty = tier.items.reduce((n, i) => n + i.qty, 0) || tier.qty;
  const s = tierSavings(tier, itemsListTotal(tier.items), totalQty);
  const thumb = tier.thumbnailUrl || (tier.isCombo ? tier.items[0]?.image : '') || '';
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        'relative flex w-full items-center gap-3 rounded-2xl border-2 bg-white px-3 py-3 text-left transition sm:px-4',
        selected
          ? 'border-[color:var(--lp-accent)] bg-[color:var(--lp-soft)] shadow-[0_8px_22px_-12px_var(--lp-accent)]'
          : 'border-[color:var(--lp-line)] hover:border-[color:var(--lp-accent)]',
        disabled && 'cursor-not-allowed opacity-50',
      )}
    >
      {tier.badgeText && (
        <span className="absolute -top-3 right-3 rounded-md bg-[color:var(--lp-mint)] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[color:var(--lp-accent)] shadow-sm">
          {tier.badgeText}
        </span>
      )}
      <span className={cn('flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2', selected ? 'border-[color:var(--lp-accent)]' : 'border-ink-300')}>
        {selected && <span className="h-2 w-2 rounded-full bg-[color:var(--lp-accent)]" />}
      </span>
      {thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumb} alt="" className="h-12 w-12 shrink-0 rounded-lg bg-ink-50 object-cover" />
      ) : (
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-ink-50 text-sm font-bold text-ink-500 tnum">{tier.qty}×</span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold leading-snug text-ink-900">{tier.label}</span>
        {tier.isCombo ? (
          <span className="block text-xs leading-snug text-ink-500">{tier.items.map((i) => `${i.qty > 1 ? `${i.qty}× ` : ''}${i.name}`).join(' + ')}</span>
        ) : null}
        {tier.perUnitLabel ? (
          <span className="block text-xs text-ink-500">{tier.perUnitLabel}</span>
        ) : !tier.isCombo && tier.qty > 1 ? (
          <span className="block text-xs text-ink-500 tnum">{money(s.perUnit)} each</span>
        ) : null}
        {(tier.freeShipping || tier.giftText) && (
          <span className="mt-1 flex flex-wrap gap-1.5">
            {tier.freeShipping && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"><Truck size={11} /> Free delivery</span>}
            {tier.giftText && <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700"><Gift size={11} /> {tier.giftText}</span>}
          </span>
        )}
      </span>
      <span className="shrink-0 text-right tnum">
        <span className="block text-base font-bold text-[color:var(--lp-accent)]">{money(tier.price)}</span>
        {s.savings > 0 && <span className="block text-xs text-ink-400 line-through">{money(s.compare)}</span>}
      </span>
    </button>
  );
}
