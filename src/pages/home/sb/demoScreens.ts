// The six product screens drawn on the homepage ("Your business, funnier"),
// lifted out so the small-business first screen can play them one at a time.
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

function screens(html: string): string[] {
  const row = html.indexOf('class="x-sbrow"')
  if (row < 0) return []
  const out: string[] = []
  const open = '<div class="x-dev">'
  for (let i = html.indexOf(open, row); i >= 0 && out.length < 6; i = html.indexOf(open, i + open.length)) {
    // videos start when their screen is the one showing, not all at once on load
    const one = divAt(html, i).replace(/<video /g, '<video preload="none" ').replace(/ autoplay=""/g, '')
    if (one) out.push(one)
  }
  return out
}

/** The end of every video: the owner's logo, name and place on their logo's
 *  colour, with the code word if they chose one. Drawn for the "puts it
 *  together" screen so it does not repeat the "is ready" screen's picture. The
 *  business is made up. */
const END_CARD = '<div class="x-lcam" style="background:linear-gradient(160deg,#2f6b52 0%,#1f4a39 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:28px;text-align:center">'
  + '<span style="width:132px;height:132px;border-radius:999px;background:#fff;box-shadow:0 0 0 8px rgba(255,255,255,.22);display:grid;place-items:center;font:700 50px/1 Sora,sans-serif;letter-spacing:-.03em;color:#2f6b52">LF</span>'
  + '<span style="margin-top:14px;font:700 40px/1.1 Sora,sans-serif;letter-spacing:-.02em;color:#fff">Little Fern</span>'
  + '<span style="font:500 20px/1.35 Inter,sans-serif;color:rgba(255,255,255,.86)">Café · Palo Alto, California</span>'
  + '<span style="margin-top:18px;padding:12px 22px;border-radius:999px;background:rgba(255,255,255,.16);font:600 19px/1.2 Inter,sans-serif;color:#fff">Say “just tea” at the counter</span>'
  + '</div>'

/** Screen 5 shows the end card being added, not the same clip as screen 6. */
function withEndCard(all: string[]): string[] {
  return all.map((html, i) => i === 4 ? html.replace(/<div class="x-lcam">[\s\S]*?<\/div>\s*(?=<div class="x-lbar">)/, END_CARD + '\n') : html)
}

export const SB_DEMO_SCREENS: string[] = withEndCard(screens(SB_HOME_HTML))

/** What each screen is, in the order an owner meets them. */
export const SB_DEMO_STEPS = ['Find your business', 'Pick today’s skit', 'Change any line', 'Film it, shot by shot', 'Shutap puts it together', 'Save it and post it'] as const
