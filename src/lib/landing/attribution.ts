import { z } from 'zod';

/** Attribution captured on the landing page and stored on the order (Order.attribution). Prices never come from here. */
const s = (max: number) => z.string().trim().max(max).optional();

export const attributionSchema = z
  .object({
    token: s(64),
    sessionKey: s(64),
    utm_source: s(120),
    utm_medium: s(120),
    utm_campaign: s(200),
    utm_content: s(200),
    utm_term: s(200),
    fbclid: s(500),
    landingUrl: s(500),
  })
  .strip();

export type LandingAttribution = z.output<typeof attributionSchema>;

export const landingHandoffSchema = z.object({
  landingPageId: z.string().trim().min(1).max(40),
  tierId: z.string().trim().min(1).max(40),
  attribution: attributionSchema.optional(),
});

export type LandingHandoff = z.output<typeof landingHandoffSchema>;

/** Keeps only non-empty values so the JSON column stays small. */
export function compactAttribution(a: LandingAttribution | undefined): Record<string, string> | undefined {
  if (!a) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(a)) if (typeof v === 'string' && v) out[k] = v;
  return Object.keys(out).length ? out : undefined;
}
