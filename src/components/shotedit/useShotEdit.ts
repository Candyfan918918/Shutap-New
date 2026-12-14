// The edits an owner or agent makes to a video before it is put together
// (Dec 14 2026): each shot's cut, and the look, place and size of the words.
// Shared by the small-business and realtor filming screens, which keep the
// clips themselves. The look and the shared place are remembered on the phone.
import { useCallback, useState } from 'react'
import { DEFAULT_TEXT_STYLE, textStyle, type TextStyleKey } from '@/lib/shops/video/styles'
import { NO_CUT, readWords, type Cut, type Words } from '@/lib/shops/video/edit'

export type WordsWhy = 'move' | 'size' | 'off' | 'on' | 'scope'
type Ev = (name: string, props?: Record<string, unknown>) => void

export function useShotEdit(total: number, o: { prefix: 'sb' | 'rv'; styleKey: string; wordsKey: string; ev: Ev }) {
  const [cuts, setCuts] = useState<Cut[]>(() => Array.from({ length: total }, () => NO_CUT))
  const [words, setWords] = useState<Words>(() => { try { return readWords(localStorage.getItem(o.wordsKey)) } catch { return readWords(null) } })
  const [style, setStyle] = useState<TextStyleKey>(() => { try { return textStyle(localStorage.getItem(o.styleKey)).key } catch { return DEFAULT_TEXT_STYLE } })

  const cutShot = useCallback((i: number, cut: Cut, done: boolean) => {
    setCuts((c) => { const n = Array.from({ length: total }, (_, k) => c[k] ?? NO_CUT); n[i] = cut; return n })
    if (done) o.ev(`${o.prefix}_shot_cut`, { n: i + 1, start: cut.start, end: cut.end })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total])
  const uncut = useCallback((i: number) => { setCuts((c) => { const n = Array.from({ length: total }, (_, k) => c[k] ?? NO_CUT); n[i] = NO_CUT; return n }) }, [total])

  const pickStyle = (k: TextStyleKey) => { setStyle(k); try { localStorage.setItem(o.styleKey, k) } catch { /* noop */ } o.ev(`${o.prefix}_text_style`, { style: k }) }

  /** `why` is given once the change is finished (a finger lifted, a button
   *  tapped): that is when it is remembered and counted. */
  const changeWords = (next: Words, why?: WordsWhy) => {
    setWords(next)
    if (!why) return
    try { localStorage.setItem(o.wordsKey, JSON.stringify({ off: next.off, all: next.all })) } catch { /* noop */ }
    o.ev(`${o.prefix}_words_${why}`, { same: next.same, x: Math.round(next.all.x * 100), y: Math.round(next.all.y * 100), scale: Math.round(next.all.scale * 100) })
  }

  return { cuts, cutShot, uncut, words, changeWords, style, pickStyle }
}
