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

/** "Anything fun happen today?": the screen the whole product starts from, which
 *  the homepage does not draw. Built on the same phone frame as the others (the
 *  frame of the skit screen, with its content swapped), in the real screen's
 *  words. The story is the made-up one the other screens carry on from. */
function dayScreen(frame: string): string {
  const at = frame.indexOf('<h3 class="x-lh1">')
  if (at < 0) return ''
  const mic = '<svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/></svg>'
  const bars = [10, 22, 30, 16, 28, 20, 12].map((h) => `<i style="display:block;width:6px;height:${h}px;border-radius:999px;background:#c2185b"></i>`).join('')
  return frame.slice(0, at).replace(/aria-label="[^"]*"/, 'aria-label="Anything fun happen today? The mic is on and the words said appear on screen"')
    + '<h3 class="x-lh1">Anything fun <b>happen today?</b></h3><p class="x-lsub">Crazy customer? Weird order? Those are our favorite.</p>'
    + '<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center">'
    + `<span style="position:relative;width:184px;height:184px;border-radius:999px;background:rgba(255,255,255,.6);display:grid;place-items:center"><span style="width:152px;height:152px;border-radius:999px;background:#fff;display:grid;place-items:center"><span style="width:120px;height:120px;border-radius:999px;background:#c2185b;box-shadow:0 14px 30px rgba(194,24,91,.35);outline:6px solid rgba(224,69,127,.35);display:grid;place-items:center">${mic}</span></span></span>`
    + `<span style="display:flex;align-items:center;gap:5px;height:34px">${bars}</span>`
    + '<span style="font:600 18px Inter,sans-serif;color:#1d1a22">I hear you… tap when you’re done</span>'
    + '<span style="align-self:stretch;background:#fff;border-radius:22px;padding:18px 20px;font:500 17px/1.45 Inter,sans-serif;color:#1d1a22;text-align:left;box-shadow:0 2px 10px rgba(142,16,67,.08)">“A customer asked if the matcha latte has coffee in it. Again.”</span>'
    + '</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:24px;flex-shrink:0"><span style="background:#fff;border-radius:999px;padding:17px 0;text-align:center;font:600 17px Inter,sans-serif;color:#1d1a22;box-shadow:0 2px 10px rgba(142,16,67,.08)">Type it</span><span style="background:#fff;border-radius:999px;padding:17px 0;text-align:center;font:600 17px Inter,sans-serif;color:#1d1a22;box-shadow:0 2px 10px rgba(142,16,67,.08)">Surprise me</span></div>'
    + '</div></div></div></div>'
}

/** The six shown, in the order an owner meets them: confirm the business, say
 *  what happened, pick a skit, change lines, film, save. The homepage's
 *  "Making your video" screen is left out: it is the same picture as "is ready". */
function demo(all: string[]): string[] {
  if (all.length < 6) return all
  const day = dayScreen(all[1])
  return [all[0], day || all[1], all[1], all[2], all[3], all[5]]
}

export const SB_DEMO_SCREENS: string[] = demo(screens(SB_HOME_HTML))

/** What each screen is, in the order an owner meets them. */
export const SB_DEMO_STEPS = ['Confirm your business', 'Say what happened today', 'Pick today’s skit', 'Change any line', 'Film it, shot by shot', 'Save it and post it'] as const

/** What the walkthrough opens on: a finished video filling the phone, a real
 *  face saying the hook with the words on screen, so the first thing an owner
 *  sees is the thing they would make. The steps follow it. */
export const SB_DEMO_VIDEO = '<div class="x-dev"><div class="x-lp x-rc" role="img" aria-label="An example video: a café owner asks the camera a question, with the words on screen"><div class="x-lp-in" style="background:#1d1a22">'
  + '<video src="/home/sb/barista-clean.mp4" poster="/home/sb/barista-clean-poster.jpg" preload="auto" muted="" loop="" playsinline="" aria-hidden="true"></video>'
  + '<span style="position:absolute;left:26px;right:26px;bottom:150px;text-align:center;font:400 44px/1.1 Anton,Sora,sans-serif;text-transform:uppercase;letter-spacing:.01em;color:#fff;text-shadow:0 3px 0 rgba(0,0,0,.55),0 0 18px rgba(0,0,0,.5)">Is this matcha half-coffee on weekends?</span>'
  + '<span style="position:absolute;left:22px;top:26px;padding:9px 16px;border-radius:999px;background:rgba(255,255,255,.92);font:700 17px Inter,sans-serif;color:#8e1043">Example video</span>'
  + '</div></div></div>'
