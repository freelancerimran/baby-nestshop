import { Truck, ShieldCheck, Heart, RefreshCw, Star, Baby, Gift, Sparkles, Clock, BadgeCheck, Leaf, Package } from 'lucide-react';

const MAP = { truck: Truck, shield: ShieldCheck, heart: Heart, refresh: RefreshCw, star: Star, baby: Baby, gift: Gift, sparkles: Sparkles, clock: Clock, badge: BadgeCheck, leaf: Leaf, package: Package };
export const ICON_OPTIONS = Object.keys(MAP).map((k) => ({ value: k, label: k }));
export function FeatureIcon({ name, size = 22 }: { name: string; size?: number }) {
  const C = MAP[name as keyof typeof MAP] ?? Sparkles;
  return <C size={size} />;
}
