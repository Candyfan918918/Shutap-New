// Start-button wording test on /smallbusiness and /realtors (Candy, Dec 9
// 2026: ad visitors watched the demo and never tapped). Each button on the
// page carries its own wording, and every tap is logged with the button's
// place and words, so PostHog shows which wording gets tapped. Rules: no
// "no filming", no "script" for realtors; realtor wordings say funny.
export type CtaProduct = 'smallbusiness' | 'realtors'

/** The words on each start button, by where it sits on the phone page. */
export const CTA_AT: Record<CtaProduct, Record<string, string>> = {
  smallbusiness: {
    top: 'Make my first video',
    how: 'Get 3 funny video ideas',
    pocket: 'Try it free for my business',
    faq: 'Make my first video',
  },
  realtors: {
    top: 'Make my first video',
    why: 'Make my listing video funny',
    how: 'Get a funny listing video',
    funny: 'Make my listing video funny',
    about: 'Get a funny listing video',
  },
}

export const ctaWords = (p: CtaProduct, where: string): string => CTA_AT[p][where] ?? 'Make my first video'
