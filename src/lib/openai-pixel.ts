// OpenAI Ads measurement pixel (ChatGPT ads, Candy Dec 9 2026): lets Ads
// Manager count sign-ups that came from a ChatGPT ad. Loads on shutap.com only
// (not previews), so it can read the ad's click reference from the landing
// URL, and sends one event: registration_completed, when a new account is
// made. Nothing a person types is passed to it. Pixel ID is public by design
// (it sits in the page for every visitor), so it is not a secret.
// Docs: https://developers.openai.com/ads/measurement-pixel
import { isProdHost } from './env'

const PIXEL_ID = 'Am9aVNQB22fcKA5paervYf'
const SRC = 'https://bzrcdn.openai.com/sdk/oaiq.min.js'

type Oaiq = ((...args: unknown[]) => void) & { q?: unknown[][] }
declare global { interface Window { oaiq?: Oaiq } }

let started = false

/** Load the pixel once (the vendor's own loader, inlined). Safe to call often. */
export function initOpenAIPixel(): void {
  if (started || typeof window === 'undefined' || !isProdHost()) return
  started = true
  try {
    if (!window.oaiq) {
      const q: Oaiq = function (...args: unknown[]) { q.q!.push(args) }
      q.q = []
      window.oaiq = q
      const j = document.createElement('script')
      j.async = true
      j.src = SRC
      const f = document.getElementsByTagName('script')[0]
      if (f?.parentNode) f.parentNode.insertBefore(j, f)
      else document.head.appendChild(j)
    }
    window.oaiq('init', { pixelId: PIXEL_ID })
  } catch { /* never break the page for measurement */ }
}

/** A new account was made: Ads Manager's "Sign up" conversion. */
export function pixelSignUp(): void {
  try {
    initOpenAIPixel()
    window.oaiq?.('measure', 'registration_completed', { type: 'customer_action' })
  } catch { /* noop */ }
}
