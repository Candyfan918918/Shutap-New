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

export const SB_DEMO_SCREENS: string[] = screens(SB_HOME_HTML)

/** What each screen is, in the order an owner meets them. */
export const SB_DEMO_STEPS = ['Find your business', 'Pick today’s skit', 'Change any line', 'Film it, shot by shot', 'Shutap puts it together', 'Save it and post it'] as const
