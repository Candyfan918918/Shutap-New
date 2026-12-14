// Words on the video (Dec 14 2026; Candy: "let user adjust size and position
// for the text box"). The shot's own picture with its words on it: drag the
// words to move them, pull the round handle to make them bigger or smaller,
// pick a look, or turn them off. The words are drawn by the same function the
// finished video uses, in the true 9 by 16 frame, so this screen is what the
// video gets. Shared by /smallbusiness and /realtors.
import { useEffect, useMemo, useRef, useState } from 'react'
import { drawShotWords, readyTextFont, type WordsBox } from '@/lib/shops/video/compose'
import { VIDEO_H, VIDEO_W } from '@/lib/shops/video/layout'
import { clampPlace, placeFor, placeWords, shareWords, type Cut, type Place, type Words } from '@/lib/shops/video/edit'
import { TEXT_STYLES, type TextStyleKey } from '@/lib/shops/video/styles'
import type { WordsWhy } from './useShotEdit'
import './edit.css'

export type WordsEditorProps = {
  unit: 'shot' | 'take'
  clip: Blob | null
  cut: Cut
  /** the words printed on this shot */
  line: string
  /** which shot, and how many there are */
  at: number
  of: number
  style: TextStyleKey
  words: Words
  onStyle: (k: TextStyleKey) => void
  /** `why` is given when a change is finished */
  onWords: (next: Words, why?: WordsWhy) => void
  onDone: () => void
}

export function WordsEditor(p: WordsEditorProps) {
  const { clip, words, at } = p
  const place = placeFor(words, at)
  const frame = useRef<HTMLDivElement | null>(null)
  const over = useRef<HTMLCanvasElement | null>(null)
  const grab = useRef<{ mode: 'move' | 'size'; px: number; py: number; from: Place; w: number; h: number; moved: boolean } | null>(null)
  const [box, setBox] = useState<WordsBox | null>(null)
  const url = useMemo(() => (clip ? URL.createObjectURL(clip) : null), [clip])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])

  useEffect(() => {
    const c = over.current
    if (!c) return
    let gone = false
    const draw = () => {
      if (gone) return
      const ctx = c.getContext('2d')
      if (!ctx) return
      ctx.clearRect(0, 0, VIDEO_W, VIDEO_H)
      setBox(words.off ? null : drawShotWords(ctx, p.line, p.style, place))
    }
    draw()
    void readyTextFont(p.style).then(draw)
    return () => { gone = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words.off, place.x, place.y, place.scale, p.style, p.line])

  const start = (mode: 'move' | 'size') => (e: React.PointerEvent<HTMLElement>) => {
    if (words.off || !frame.current) return
    e.stopPropagation()
    const r = frame.current.getBoundingClientRect()
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* it still drags */ }
    grab.current = { mode, px: e.clientX, py: e.clientY, from: place, w: r.width || 1, h: r.height || 1, moved: false }
  }
  const move = (e: React.PointerEvent<HTMLElement>) => {
    const g = grab.current
    if (!g) return
    const dx = e.clientX - g.px, dy = e.clientY - g.py
    if (Math.abs(dx) + Math.abs(dy) < 2) return
    g.moved = true
    const next = g.mode === 'move'
      ? { ...g.from, x: g.from.x + dx / g.w, y: g.from.y + dy / g.h }
      : { ...g.from, scale: g.from.scale * (1 + (dx + dy) / (g.w * 0.6)) }
    p.onWords(placeWords(words, at, clampPlace(next)))
  }
  const end = () => {
    const g = grab.current
    grab.current = null
    if (g?.moved) p.onWords(words, g.mode)
  }
  // the keyboard: arrows move the words, plus and minus resize them
  const key = (e: React.KeyboardEvent) => {
    if (words.off) return
    const step = 0.02
    const next = e.key === 'ArrowLeft' ? { ...place, x: place.x - step } : e.key === 'ArrowRight' ? { ...place, x: place.x + step } : e.key === 'ArrowUp' ? { ...place, y: place.y - step } : e.key === 'ArrowDown' ? { ...place, y: place.y + step } : e.key === '+' || e.key === '=' ? { ...place, scale: place.scale + 0.1 } : e.key === '-' ? { ...place, scale: place.scale - 0.1 } : null
    if (!next) return
    e.preventDefault()
    p.onWords(placeWords(words, at, clampPlace(next)), e.key === '+' || e.key === '=' || e.key === '-' ? 'size' : 'move')
  }

  const pct = (n: number, of: number) => `${(n / of) * 100}%`

  return (
    <div className="se we">
      <div className="se-top">
        <button type="button" className="se-round" aria-label="Back to your shots" onClick={p.onDone}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <div className="se-title">
          <span className="k">Words on the video</span>
          <span className="h">{words.off ? 'No words on this video. Your end card stays.' : 'Drag the words to move them. Pull the round handle to resize.'}</span>
        </div>
      </div>

      <div className="se-stage">
        <div ref={frame} className="se-frame we-frame">
          {url && <video key={url} src={url} muted playsInline preload="auto" onLoadedMetadata={(e) => { try { e.currentTarget.currentTime = Math.max(0.1, p.cut.start + 0.1) } catch { /* the first frame will do */ } }} />}
          {/* where TikTok and Instagram put their own buttons and the caption: soft shapes of them, never in the video (Candy, Dec 14 2026: not boxes that read as placeholders) */}
          <div className="we-zone side" aria-hidden>
            <svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>
            <svg viewBox="0 0 24 24"><path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" /></svg>
            <svg viewBox="0 0 24 24"><path d="M13 5l8 7-8 7v-4.2C8 14.8 5 16.3 3 19c.6-5.2 3.6-9.4 10-10z" /></svg>
            <svg viewBox="0 0 24 24"><path d="M7 3h10a1 1 0 0 1 1 1v17l-6-4-6 4V4a1 1 0 0 1 1-1z" /></svg>
          </div>
          <div className="we-zone foot" aria-hidden><i /><span><b /><b /></span></div>
          <canvas ref={over} width={VIDEO_W} height={VIDEO_H} aria-hidden />
          {!words.off && box && (
            <>
              <button type="button" className="we-box" aria-label="The words. Drag to move them, or use the arrow keys. Plus and minus resize them." style={{ left: pct(box.x - 10, VIDEO_W), top: pct(box.y - 10, VIDEO_H), width: pct(box.w + 20, VIDEO_W), height: pct(box.h + 20, VIDEO_H) }} onPointerDown={start('move')} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onKeyDown={key} />
              <button type="button" className="we-size" aria-label="Pull to resize the words" style={{ left: pct(Math.min(VIDEO_W - 30, box.x + box.w + 10), VIDEO_W), top: pct(Math.min(VIDEO_H - 30, box.y + box.h + 10), VIDEO_H) }} onPointerDown={start('size')} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onKeyDown={key}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 5l14 14M5 5h6M5 5v6M19 19h-6M19 19v-6" /></svg>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="we-chips" role="group" aria-label="Text style">
        {TEXT_STYLES.map((t) => {
          const on = !words.off && t.key === p.style
          return <button key={t.key} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => { if (words.off) p.onWords({ ...words, off: false }, 'on'); if (t.key !== p.style) p.onStyle(t.key) }}>{t.name}</button>
        })}
        <button type="button" className={words.off ? 'on' : ''} aria-pressed={words.off} onClick={() => { if (!words.off) p.onWords({ ...words, off: true }, 'off') }}>No words</button>
      </div>

      {p.of > 1 && !words.off && (
        <button type="button" className="we-same" aria-pressed={words.same} onClick={() => p.onWords(shareWords(words, !words.same, at), 'scope')}>
          <span>Same place on every {p.unit}</span>
          <b className={words.same ? 'on' : ''}>{words.same ? 'On' : `This ${p.unit} only`}</b>
        </button>
      )}

      <button type="button" className="se-main" onClick={p.onDone}>Done</button>
    </div>
  )
}
