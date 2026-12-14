// The shot editor (Dec 14 2026; Candy: "more like TikTok or CapCut"). One
// shot at a time, full screen: the shot plays at the top with its words where
// they will be, a strip under it with two white ends to drag (cut the start,
// cut the end), then Delete, Reshoot and Words.
//
// It opens after every shot, so a shot is fixed before the next is filmed,
// and again after the last one with a row of every shot. Shared by
// /smallbusiness and /realtors: the filming screens own the clips and say
// what the big button does.
import { useEffect, useMemo, useRef, useState } from 'react'
import { clipInfo, type ClipInfo } from '@/lib/shops/video/clipinfo'
import { drawShotWords, readyTextFont } from '@/lib/shops/video/compose'
import { VIDEO_H, VIDEO_W } from '@/lib/shops/video/layout'
import { CUT_STEP, MIN_SHOT_SECONDS, NO_CUT, keptSeconds, moveCut, placeFor, type Cut, type Words } from '@/lib/shops/video/edit'
import type { TextStyleKey } from '@/lib/shops/video/styles'
import './edit.css'

export type EditShot = {
  /** what the shot is for: "The hook", "Kitchen" */
  label: string
  /** what is said, shown under the shot */
  say: string
  /** the words printed on the video for this shot */
  words: string
}

export type ShotEditorProps = {
  unit: 'shot' | 'take'
  shots: EditShot[]
  clips: (Blob | null)[]
  cuts: Cut[]
  words: Words
  style: TextStyleKey
  /** the shot on screen */
  at: number
  /** show the row of every shot (after the last shot, or when asked for) */
  strip: boolean
  /** the shot on screen was filmed a moment ago */
  fresh?: boolean
  primary: { label: string; onClick: () => void }
  onPick: (i: number) => void
  onCut: (i: number, cut: Cut, done: boolean) => void
  onDelete: (i: number) => void
  onReshoot: (i: number) => void
  onWords: () => void
  onPlay?: (i: number) => void
  onBack?: () => void
}

const secs = (n: number) => `${n.toFixed(1)} sec`

export function ShotEditor(p: ShotEditorProps) {
  const { shots, clips, cuts, at, unit } = p
  const Unit = unit === 'take' ? 'Take' : 'Shot'
  const clip = clips[at] ?? null
  const cut = cuts[at] ?? NO_CUT
  const [infos, setInfos] = useState<(ClipInfo | null)[]>(() => clips.map(() => null))
  const [playing, setPlaying] = useState(false)
  const [head, setHead] = useState(0)
  const video = useRef<HTMLVideoElement | null>(null)
  const over = useRef<HTMLCanvasElement | null>(null)
  const bar = useRef<HTMLDivElement | null>(null)
  const grab = useRef<{ side: 'start' | 'end'; px: number; from: Cut; width: number; last: Cut } | null>(null)

  // each clip's length and picture, as they become known
  useEffect(() => {
    let gone = false
    setInfos((old) => clips.map((c, i) => (c ? old[i] ?? null : null)))
    clips.forEach((c, i) => {
      if (!c) return
      void clipInfo(c).then((info) => { if (!gone) setInfos((old) => { const n = clips.map((_, k) => old[k] ?? null); n[i] = clips[i] === c ? info : n[i]!; return n }) })
    })
    return () => { gone = true }
  }, [clips])

  const url = useMemo(() => (clip ? URL.createObjectURL(clip) : null), [clip])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  useEffect(() => { setPlaying(false); setHead(0) }, [url])

  const total = clip ? infos[at]?.seconds ?? null : null
  const kept = total ? keptSeconds(total, cut) : null
  const canCut = !!total && total >= MIN_SHOT_SECONDS + CUT_STEP
  const stopAt = total && cut.end > 0 ? total - cut.end : Infinity

  // the words, drawn by the same function the finished video uses
  useEffect(() => {
    const c = over.current
    if (!c) return
    let gone = false
    const draw = () => {
      if (gone) return
      const ctx = c.getContext('2d')
      if (!ctx) return
      ctx.clearRect(0, 0, VIDEO_W, VIDEO_H)
      if (!p.words.off && clip) drawShotWords(ctx, shots[at]?.words ?? '', p.style, placeFor(p.words, at))
    }
    draw()
    void readyTextFont(p.style).then(draw)
    return () => { gone = true }
  }, [at, clip, p.words, p.style, shots])

  // play only what is kept
  useEffect(() => {
    if (!playing) return
    let raf = 0
    const tick = () => {
      const v = video.current
      if (!v) return
      if (total) setHead(v.currentTime / total)
      if (v.ended || v.currentTime >= stopAt) { v.pause(); try { v.currentTime = cut.start } catch { /* noop */ } setPlaying(false); return }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, stopAt, cut.start, total])

  function togglePlay() {
    const v = video.current
    if (!v) return
    if (playing) { v.pause(); setPlaying(false); return }
    try { if (v.currentTime < cut.start || v.currentTime >= stopAt - 0.05 || v.ended) v.currentTime = cut.start } catch { /* plays from where it is */ }
    void v.play().then(() => { setPlaying(true); p.onPlay?.(at) }).catch(() => setPlaying(false))
  }

  // drag a white end: the picture follows the end being moved
  const show = (t: number) => { const v = video.current; if (!v) return; try { v.pause(); v.currentTime = Math.max(0, t) } catch { /* noop */ } setPlaying(false) }
  const down = (side: 'start' | 'end') => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!canCut || !bar.current) return
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* it still drags */ }
    grab.current = { side, px: e.clientX, from: cut, width: bar.current.getBoundingClientRect().width || 1, last: cut }
  }
  const move = (e: React.PointerEvent<HTMLButtonElement>) => {
    const g = grab.current
    if (!g || !total) return
    const d = ((e.clientX - g.px) / g.width) * total
    const next = g.side === 'start' ? moveCut(g.from, total, 'start', g.from.start + d) : moveCut(g.from, total, 'end', g.from.end - d)
    if (next.start === g.last.start && next.end === g.last.end) return
    g.last = next
    p.onCut(at, next, false)
    show(g.side === 'start' ? next.start : total - next.end - 0.05)
  }
  const up = () => {
    const g = grab.current
    grab.current = null
    if (g && (g.last.start !== g.from.start || g.last.end !== g.from.end)) p.onCut(at, g.last, true)
  }
  // the keyboard moves an end half a second
  const key = (side: 'start' | 'end') => (e: React.KeyboardEvent) => {
    if (!canCut || !total || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
    e.preventDefault()
    const d = (e.key === 'ArrowRight' ? CUT_STEP : -CUT_STEP) * (side === 'start' ? 1 : -1)
    p.onCut(at, moveCut(cut, total, side, cut[side] + d), true)
  }

  const a = total ? (cut.start / total) * 100 : 0
  const b = total ? (cut.end / total) * 100 : 0
  const thumb = infos[at]?.thumb ?? null
  const shot = shots[at]

  return (
    <div className="se">
      <div className="se-top">
        {p.onBack ? (
          <button type="button" className="se-round" aria-label="Back" onClick={p.onBack}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
          </button>
        ) : null}
        <div className="se-title">
          <span className="k">{Unit} {at + 1} of {shots.length}{shot?.label ? ` · ${shot.label}` : ''}{p.fresh && clip ? ' · just filmed' : ''}</span>
          <span className="h">{p.strip ? `Tap a ${unit} to edit it` : 'Edit it now, or keep going'}</span>
        </div>
      </div>

      <div className="se-stage">
        <div className="se-frame">
          {clip && url ? (
            <>
              <video key={url} ref={video} src={url} playsInline preload="auto" onLoadedMetadata={(e) => { try { e.currentTarget.currentTime = Math.max(0.05, cut.start) } catch { /* the first frame is only a preview */ } }} onEnded={() => setPlaying(false)} />
              <canvas ref={over} width={VIDEO_W} height={VIDEO_H} aria-hidden />
            </>
          ) : (
            <div className="se-empty">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
              <b>{Unit} {at + 1} is not filmed</b>
              <span>Your other {unit}s are safe.</span>
            </div>
          )}
        </div>
      </div>

      <div className="se-play">
        <button type="button" className="se-go" aria-label={playing ? `Pause this ${unit}` : `Play this ${unit}`} disabled={!clip} onClick={togglePlay}>
          {playing
            ? <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
            : <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M8 5v14l11-7z" /></svg>}
        </button>
        <span className="say">{shot?.say ? `“${shot.say}”` : ''}</span>
        <span className="len">{clip && total && kept !== null ? `${kept.toFixed(1)} of ${secs(total)}` : ''}</span>
      </div>

      <div ref={bar} className={`se-bar${clip ? '' : ' off'}`}>
        <div className="se-film" aria-hidden style={thumb ? { backgroundImage: `url(${thumb})` } : undefined} />
        {clip && canCut && (
          <>
            <div className="se-dim" aria-hidden style={{ left: 0, width: `${a}%` }} />
            <div className="se-dim" aria-hidden style={{ right: 0, width: `${b}%` }} />
            <div className="se-keep" aria-hidden style={{ left: `${a}%`, right: `${b}%` }} />
            {playing && <div className="se-head" aria-hidden style={{ left: `${Math.min(100, head * 100)}%` }} />}
            <button type="button" className="se-end a" style={{ left: `${a}%` }} aria-label={`Cut the start: ${secs(cut.start)} cut. Drag, or use the arrow keys.`} onPointerDown={down('start')} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key('start')}><i /></button>
            <button type="button" className="se-end b" style={{ right: `${b}%` }} aria-label={`Cut the end: ${secs(cut.end)} cut. Drag, or use the arrow keys.`} onPointerDown={down('end')} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key('end')}><i /></button>
          </>
        )}
      </div>
      <p className="se-hint">{!clip ? `Film this ${unit} to finish your video.` : canCut ? 'Drag the white ends to cut the start or the end.' : total ? `This ${unit} is too short to cut.` : infos[at] ? `This phone can’t cut this ${unit}. You can still film it again.` : 'One moment…'}</p>

      {p.strip && (
        <div className="se-strip" role="group" aria-label={`Your ${unit}s`}>
          {shots.map((s, i) => {
            const info = infos[i]
            const has = !!clips[i]
            const len = has && info?.seconds ? secs(keptSeconds(info.seconds, cuts[i] ?? NO_CUT)) : has ? '' : 'Film it'
            return (
              <button key={i} type="button" className={`${i === at ? 'on' : ''}${has ? '' : ' gap'}`} aria-pressed={i === at} aria-label={`${Unit} ${i + 1}${s.label ? `, ${s.label}` : ''}${has ? '' : ', not filmed'}`} style={has && info?.thumb ? { backgroundImage: `linear-gradient(rgba(18,16,20,.25), rgba(18,16,20,.6)), url(${info.thumb})` } : undefined} onClick={() => p.onPick(i)}>
                <b>{i + 1}</b><span>{len}</span>
              </button>
            )
          })}
        </div>
      )}

      <div className="se-tools">
        <button type="button" disabled={!clip} onClick={() => p.onDelete(at)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" /></svg>
          Delete
        </button>
        <button type="button" disabled={!clip} onClick={() => p.onReshoot(at)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
          Reshoot
        </button>
        <button type="button" disabled={!clip} onClick={p.onWords}>
          <span className="aa" aria-hidden>Aa</span>
          Words
        </button>
      </div>

      <button type="button" className="se-main" onClick={p.primary.onClick}>{p.primary.label}</button>
    </div>
  )
}
