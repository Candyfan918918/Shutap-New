// Button wording test on /smallbusiness and /realtors (Candy, Dec 9 2026:
// ad visitors watched the demo and never tapped). Each visitor is put in one
// group, kept in this browser, and sees that group's wording on every
// "start" button of the page. Every start event carries the group, so
// PostHog can compare taps per wording. Rules: no "no filming", no
// "script" for realtors; realtor wordings always say funny.
import { useEffect, useState } from 'react'
import { trackEvent } from '@/lib/tracking'

export type CtaProduct = 'smallbusiness' | 'realtors'
export type CtaVariant = 'A' | 'B' | 'C'

export const CTA_WORDS: Record<CtaProduct, Record<CtaVariant, string>> = {
  smallbusiness: { A: 'Make my first video', B: 'Get 3 funny video ideas', C: 'Try it free for my business' },
  realtors: { A: 'Make my first video', B: 'Make my listing video funny', C: 'Get a funny listing video' },
}

const KEY = (p: CtaProduct) => `shutap_cta_${p}`

function pick(p: CtaProduct): { v: CtaVariant; fresh: boolean } {
  try {
    const kept = localStorage.getItem(KEY(p))
    if (kept === 'A' || kept === 'B' || kept === 'C') return { v: kept, fresh: false }
  } catch { /* noop */ }
  const v = (['A', 'B', 'C'] as const)[Math.floor(Math.random() * 3)]
  try { localStorage.setItem(KEY(p), v) } catch { /* noop */ }
  return { v, fresh: true }
}

/** The visitor's group and its wording. Before the browser has run (the
 *  server's first screen) everyone sees A. */
export function useCta(p: CtaProduct): { variant: CtaVariant; label: string } {
  const [v, setV] = useState<CtaVariant>('A')
  useEffect(() => {
    const { v: got, fresh } = pick(p)
    setV(got)
    if (fresh) void trackEvent('cta_variant_assigned', { product: p, cta_variant: got })
  }, [p])
  return { variant: v, label: CTA_WORDS[p][v] }
}
