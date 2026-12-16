// What the shot editor needs to know about a filmed clip: how long it is and
// one small picture of it. Browser only; worked out once per clip and one
// clip at a time (a phone holds only so many videos open at once). Every
// part fails soft: a phone that will not say still films and makes the video.
import { videoSeconds } from './compose'
import { coverCrop } from './layout'

export type ClipInfo = { seconds: number | null; thumb: string | null }

const KNOWN = new WeakMap<Blob, Promise<ClipInfo>>()
let line: Promise<unknown> = Promise.resolve()

function wait(el: HTMLMediaElement, name: string, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    const t = setTimeout(() => { off(); resolve(false) }, ms)
    const yes = () => { off(); resolve(true) }
    const no = () => { off(); resolve(false) }
    const off = () => { clearTimeout(t); el.removeEventListener(name, yes); el.removeEventListener('error', no) }
    el.addEventListener(name, yes, { once: true })
    el.addEventListener('error', no, { once: true })
  })
}

async function thumbOf(blob: Blob): Promise<string | null> {
  const v = document.createElement('video')
  const url = URL.createObjectURL(blob)
  try {
    v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'
    v.src = url
    if (v.readyState < 2 && !(await wait(v, 'loadeddata', 5000))) {
      // an iPhone loads no picture until the clip is played: a silent moment of it
      await v.play().catch(() => {})
      v.pause()
      if (v.readyState < 2) return null
    }
    try { v.currentTime = 0.1; await wait(v, 'seeked', 1500) } catch { /* the first frame will do */ }
    const W = 108, H = 192
    const c = document.createElement('canvas')
    c.width = W; c.height = H
    const x = c.getContext('2d')
    const crop = coverCrop(v.videoWidth, v.videoHeight)
    if (!x || !crop.sw || !crop.sh) return null
    x.drawImage(v, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, W, H)
    return c.toDataURL('image/jpeg', 0.6)
  } catch { return null } finally { v.removeAttribute('src'); try { v.load() } catch { /* noop */ } URL.revokeObjectURL(url) }
}

/** The length and a small picture of a filmed clip. */
export function clipInfo(blob: Blob): Promise<ClipInfo> {
  let p = KNOWN.get(blob)
  if (!p) {
    p = line.then(async () => ({ seconds: await videoSeconds(blob).catch(() => null), thumb: await thumbOf(blob) }))
    line = p.catch(() => {})
    KNOWN.set(blob, p)
  }
  return p
}

/** The length the shot editor already worked out for this clip, if it did.
 *  The video joiner asks for it when the phone won't tell it the length
 *  again (Dec 16 2026: trims shown in the editor were dropped from the video). */
export async function knownSeconds(blob: Blob): Promise<number | null> {
  const p = KNOWN.get(blob)
  if (!p) return null
  try { return (await p).seconds } catch { return null }
}
