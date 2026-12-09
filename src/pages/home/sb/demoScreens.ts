// The six product screens drawn on the homepage ("Your business, funnier"),
// lifted out so the small-business page can show them too.
// One source: a change to a homepage phone shows up in the walkthrough too.
import { SB_HOME_HTML } from './sbHomeMarkup'

/** The `<div …>…</div>` that opens at `start`, with its nested divs. */
function divAt(html: string, start: number): string {
  const re = /<div\b|<\/div>/g
  re.lastIndex = start
  let depth = 0
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[0] === '</div>' ? -1 : 1
    if (depth === 0) return html.slice(start, m.index + 6)
  }
  return ''
}

/** Dec 9 2026: every demo clip carries a still frame, so a clip that hasn't
 *  started yet shows its first picture, never an empty box. */
const STILLS: Record<string, string> = {
  '/home/sb/barista-clean.mp4': '/home/sb/barista-clean-poster.jpg',
  '/home/sb/barista-smile.mp4': '/home/sb/barista-smile-poster.jpg',
}
export function withStills(html: string): string {
  return html.replace(/<video ([^>]*?)src="([^"]+)"/g, (m, before: string, src: string) =>
    STILLS[src] && !before.includes('poster=') ? `<video ${before}poster="${STILLS[src]}" src="${src}"` : m)
}

function screens(html: string): string[] {
  const row = html.indexOf('class="x-sbrow"')
  if (row < 0) return []
  const out: string[] = []
  const open = '<div class="x-dev">'
  for (let i = html.indexOf(open, row); i >= 0 && out.length < 6; i = html.indexOf(open, i + open.length)) {
    // videos start when their screen is the one showing, not all at once on load
    const one = divAt(html, i).replace(/<video /g, '<video preload="none" ').replace(/ autoplay=""/g, '')
      // the filming clip is the first thing the walkthrough shows, so it gets a still to paint at once;
      // the clip itself waits until it plays (Dec 9 2026: on a phone it held the page back)
      .replace('preload="none" src="/home/sb/barista-clean.mp4"', 'preload="none" poster="/home/sb/barista-clean-poster.jpg" src="/home/sb/barista-clean.mp4"')
    if (one) out.push(withStills(one))
  }
  return out
}

/** The six the homepage draws, in the order an owner meets them: confirm the
 *  business, say what happened, pick a skit, change lines, film, save. */
export const SB_DEMO_SCREENS: string[] = screens(SB_HOME_HTML)

/** What each screen is, in the order an owner meets them. */
export const SB_DEMO_STEPS = ['Confirm your business', 'Say what happened today', 'Pick today’s skit', 'Change any line', 'Film it, shot by shot', 'Save it and post it'] as const
