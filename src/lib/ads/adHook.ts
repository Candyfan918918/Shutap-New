// Message match for ChatGPT ads (Candy, Dec 9 2026: ad visitors churned at
// 100%, so the page an ad opens must say what the ad said). Each ad carries
// utm_content; a visitor from that ad sees the ad's own question as the first
// line on the page, and the answer the page gives to it, before the demo.
// Everyone else, and search engines, see the page's usual first screen.
//
// Rules: every answer is something the product does today; no answer
// promises views, followers, customers or sales (the question can ask about
// them, as the ad did); keep these in step with the ads in Ads Manager.
import { useEffect, useState } from 'react'
import { trackEvent } from '@/lib/tracking'

export type AdHook = {
  /** the ad's shared headline, shown small above the question */
  eye?: string
  /** the question, as the ad asked it: plain part, then the bold part */
  lead: string
  bold: string
  /** what the page answers, in one sentence */
  answer: string
}

const SB_EYE = 'Business videos get no views?'

/** /smallbusiness ads (campaign "Small business · more views"). */
export const SB_AD_HOOKS: Record<string, AdHook> = {
  sb_ideas: { eye: SB_EYE, lead: 'Out of', bold: 'post ideas?', answer: 'Say one thing that happened at work today. Shutap drafts three funny skits about it.' },
  sb_time: { eye: SB_EYE, lead: 'Too busy running', bold: 'your business?', answer: 'One line about your day, one finished video. Shutap shows you every shot to film.' },
  sb_team: { eye: SB_EYE, lead: 'No creative team', bold: 'at your business?', answer: 'Shutap drafts the skit. You or your team film it on your phone.' },
  sb_awkward: { eye: SB_EYE, lead: 'Awkward filming', bold: 'your business?', answer: 'Your line is on screen while you film, one short shot at a time.' },
}

/** /realtors ads (campaign "Realtors · listing videos"). */
export const RV_AD_HOOKS: Record<string, AdHook> = {
  re_views: { lead: 'More views on', bold: 'listing videos?', answer: 'Paste your listing link. Shutap drafts a funny hook, the script and every shot.' },
  re_viral: { lead: 'Want a', bold: 'viral listing video?', answer: 'Funny, real and shot by shot. Paste your listing link to start.' },
  re_scroll: { lead: 'Buyers scroll past', bold: 'your listing?', answer: 'Stop them with a funny line about the real house, drafted from your listing.' },
  re_openhouse: { lead: 'Open house', bold: 'this weekend?', answer: 'Get the invite video: the lines and every shot, on screen while you film.' },
}

const KEY = 'shutap_ad_content'

function readAd(hooks: Record<string, AdHook>): { key: string; fromUrl: boolean } | null {
  if (typeof window === 'undefined') return null
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('utm_content')?.toLowerCase().trim() ?? ''
    if (fromUrl && hooks[fromUrl]) {
      try { sessionStorage.setItem(KEY, fromUrl) } catch { /* noop */ }
      return { key: fromUrl, fromUrl: true }
    }
    let kept = ''
    try { kept = sessionStorage.getItem(KEY) ?? '' } catch { /* noop */ }
    return kept && hooks[kept] ? { key: kept, fromUrl: false } : null
  } catch { return null }
}

/** The ad this visit came from (utm_content), kept for the visit so going
 *  back to the first screen still shows it. For the phone flows only: they
 *  mount in the browser, so the question is there on their first paint. */
export function useAdHook(hooks: Record<string, AdHook>, product: string): AdHook | null {
  const [ad] = useState(() => readAd(hooks))
  useEffect(() => {
    if (ad?.fromUrl) void trackEvent('ad_hook_shown', { product, utm_content: ad.key })
  }, [ad, product])
  return ad ? hooks[ad.key] : null
}
