// Shutap for Realtors, the video product (Dec 5 2026, slice 3): film the
// shots and get the finished video, on the agent's own phone. A video is 3,
// 5 or up to 8 shots (a tour is one per room and a closing shot).
//
//   ask     "Before you film": the shot list of the script the agent chose,
//           what to get ready for this video, then "Turn on camera and mic"
//   film    the camera, full screen, one shot at a time: the line on top,
//           how to say it, what to film, tips for this room and camera,
//           record (it stops itself at the shot's seconds), redo, flip
//
// The full rundown (Dec 5 2026, Candy: "build the rundown") is read aloud:
// its takes are short paragraphs, so the line becomes a teleprompter that
// scrolls at reading pace from the moment record is tapped, with Slower and
// Faster remembered on the phone.
//
// The script is shown exactly as the agent chose it on the step before
// (Candy, Dec 5 2026): this screen adds instruction around the lines and
// never changes a word of them.
//   make    the video being put together while the agent watches
//   ready   the video, "Save to your phone" (Candy, Dec 5 2026)
//   clips   the phone cannot put it together: the shots to save one by one
//
// Each shot is kept on this phone the moment it is filmed (clips.ts), so a
// phone call or a closed tab does not lose the work: coming back to the same
// script brings the shots back. Nothing is uploaded here. Built beside the
// small-business filming screen (which stays as it is) on the same camera
// styles and the same video joiner.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { trackEvent } from '@/lib/tracking'
import { canCompose, canFilm, composeVideo, pickMime, type ComposeResult } from '@/lib/shops/video/compose'
import { DEFAULT_TEXT_STYLE, TEXT_STYLES, textStyle, type TextStyleKey } from '@/lib/shops/video/styles'
import { fileName, give } from '@/pages/smallbusiness/Film'
import { dropClips, keepClip, keptClips } from '@/lib/realtors/video/clips'
import { facingFor, filmedSoFar, prompterFor, type Facing } from '@/lib/realtors/video/film'
import { PROMPTER_SPEEDS, filmPlan, needsPrompter, prompterSeconds, shotGuide } from '@/lib/realtors/video/guide'
import type { ScriptShot } from '@/lib/realtors/video/script'
import { unitFor, type ShootKey, type VideoCamera, type VideoTone } from '@/lib/realtors/video/shoots'

type Phase = 'ask' | 'help' | 'film' | 'make' | 'ready' | 'clips'
const ev = (name: string, props: Record<string, unknown> = {}) => { void trackEvent(name, { product: 'realtors', surface: 'video', ...props }) }
const STYLE_KEY = 'shutap_rv_style'
const TIPS_KEY = 'shutap_rv_tips'
const PACE_KEY = 'shutap_rv_pace'
const PACE_NAMES = ['Slower', 'Normal', 'Faster'] as const

export type MadeVideo = ComposeResult & { style: TextStyleKey; facing: Facing; shots: number }
export type RealtorFilmProps = {
  /** names the shots kept on this phone: the same script, the same name */
  clipKey: string
  /** for the saved file's name */
  title: string
  /** the script, exactly as the agent chose it */
  shots: ScriptShot[]
  camera: VideoCamera
  /** the tone and the video picked: the instruction follows them */
  tone: VideoTone
  shoot?: ShootKey
  /** the end card: the address and the line under it; on a paid plan also
   *  who to call, the agent's last line and their headshot or logo */
  end: { name: string; place: string; lines?: string[]; cta?: string; photo?: string | null; seconds?: number; plain?: boolean }
  /** shown under the finished video: what the end card is on this plan, and what to add when posting */
  readyNote?: ReactNode
  /** the agent saved or shared the finished video */
  onSaved?: (how: string) => void
  /** the "— shutap.com" mark on every frame (the Free plan) */
  marked: boolean
  /** the video was made: a later slice counts it and keeps it for 30 days */
  onMade?: (v: MadeVideo) => void
  onDone: () => void
  /** leave the camera and go back to the script */
  onBack: () => void
}

export function RealtorFilm({ clipKey, title, shots, camera, tone, shoot, end, marked, readyNote, onMade, onSaved, onDone, onBack }: RealtorFilmProps) {
  const total = shots.length
  const [phase, setPhase] = useState<Phase>('ask')
  const [facing, setFacing] = useState<Facing>(facingFor(shots[0]?.move ?? '', camera))
  const [clips, setClips] = useState<Blob[]>([])
  const [back, setBack] = useState(0)
  const [recording, setRecording] = useState(false)
  const [left, setLeft] = useState(0)
  const [note, setNote] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<{ blob: Blob; ext: 'mp4' | 'webm'; url: string } | null>(null)
  const [saved, setSaved] = useState(false)
  // the look of the words: remembered on this phone for next time
  const [style, setStyle] = useState<TextStyleKey>(() => { try { return textStyle(localStorage.getItem(STYLE_KEY)).key } catch { return DEFAULT_TEXT_STYLE } })
  const pickStyle = (k: TextStyleKey) => { setStyle(k); try { localStorage.setItem(STYLE_KEY, k) } catch { /* noop */ } ev('rv_text_style', { style: k }) }
  const live = useRef<HTMLVideoElement | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const timer = useRef<number | null>(null)
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const host = useRef<HTMLDivElement | null>(null)
  const count = useRef(0)
  count.current = clips.length
  const allIn = clips.length >= total
  const at = Math.min(clips.length, total - 1)
  const shot = shots[at]!
  const per = shot.seconds
  const say = prompterFor(shot)
  const guide = shotGuide(shot, at, total, { camera, tone, shoot }, facing)
  const plan = filmPlan(shots, { camera, tone, shoot })
  // the tips can be put away; the choice is remembered on this phone
  const [tips, setTips] = useState<boolean>(() => { try { return localStorage.getItem(TIPS_KEY) !== 'off' } catch { return true } })
  // the rundown's takes are paragraphs: the line scrolls as a teleprompter
  const unit = unitFor(shoot)
  const Unit = unit === 'take' ? 'Take' : 'Shot'
  const prompter = !allIn && needsPrompter(shot.line)
  const [pace, setPace] = useState<number>(() => { try { const v = localStorage.getItem(PACE_KEY); return v === '0' ? 0 : v === '2' ? 2 : 1 } catch { return 1 } })
  const pickPace = (i: number) => { setPace(i); try { localStorage.setItem(PACE_KEY, String(i)) } catch { /* noop */ } ev('rv_pace', { pace: PACE_NAMES[i]!.toLowerCase() }) }
  const roll = prompterSeconds(shot.line, per, PROMPTER_SPEEDS[pace])
  const scroller = useRef<HTMLDivElement | null>(null)
  const words = useRef<HTMLParagraphElement | null>(null)
  const [travel, setTravel] = useState(0)
  const toggleTips = () => { const next = !tips; setTips(next); try { localStorage.setItem(TIPS_KEY, next ? 'on' : 'off') } catch { /* noop */ } ev('rv_tips', { on: next }) }

  // the shots filmed before a phone call or a closed tab come back
  useEffect(() => {
    let gone = false
    void keptClips(clipKey, total).then((kept) => {
      const had = filmedSoFar(kept)
      if (gone || !had.length) return
      setClips((c) => (c.length ? c : had))
      setBack(had.length)
      ev('rv_shots_back', { n: had.length, of: total })
    })
    return () => { gone = true }
  }, [clipKey, total])

  const stopCamera = useCallback(() => {
    if (timer.current) { window.clearInterval(timer.current); timer.current = null }
    try { if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop() } catch { /* noop */ }
    for (const t of stream.current?.getTracks() ?? []) t.stop()
    stream.current = null
  }, [])
  useEffect(() => () => { stopCamera(); if (result) URL.revokeObjectURL(result.url) }, [stopCamera]) // eslint-disable-line react-hooks/exhaustive-deps

  const problem = (what: string, detail?: string) => { ev('rv_film_problem', { what, ...(detail ? { detail: detail.slice(0, 200) } : {}) }) }

  async function openCamera(want: Facing): Promise<boolean> {
    if (!canFilm()) { setNote('This browser can’t film. Open Shutap in Safari or Chrome on your phone.'); problem('cannot_record'); return false }
    for (const t of stream.current?.getTracks() ?? []) t.stop()
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: want === 'front' ? 'user' : 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true })
      stream.current = s
      if (live.current) { live.current.srcObject = s; await live.current.play().catch(() => {}) }
      return true
    } catch (e) {
      const name = (e as Error)?.name ?? ''
      if (name === 'NotFoundError' || name === 'OverconstrainedError') { setNote('We couldn’t find a camera on this device.'); problem('no_camera', name) } else { problem('camera_blocked', name) }
      return false
    }
  }

  async function turnOn() {
    setNote(null)
    setPhase('film')
    // the <video> must be on the page before the stream is attached
    await new Promise((r) => setTimeout(r, 0))
    const want = facingFor(shots[Math.min(count.current, total - 1)]?.move ?? '', camera)
    setFacing(want)
    const ok = await openCamera(want)
    ev('rv_camera', { ok, facing: want, shots: total })
    if (!ok) setPhase('help')
  }

  async function flip() {
    if (recording) return
    const next: Facing = facing === 'front' ? 'back' : 'front'
    setFacing(next)
    ev('rv_flip', { to: next })
    if (!(await openCamera(next))) setPhase('help')
  }

  // "Me and the property": the camera turns to the side the next shot needs
  useEffect(() => {
    if (phase !== 'film' || recording || allIn || !stream.current) return
    const want = facingFor(shot.move, camera)
    if (want === facing) return
    setFacing(want)
    void openCamera(want).then((ok) => { if (!ok) setPhase('help') })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, phase])

  function record() {
    if (allIn || !stream.current) return
    if (recording) { recorder.current?.stop(); return }
    const format = pickMime()
    if (!format) { setNote('This browser can’t record.'); return }
    const chunks: Blob[] = []
    let r: MediaRecorder
    try { r = new MediaRecorder(stream.current, { mimeType: format.mime, videoBitsPerSecond: 5_000_000 }) } catch { setNote('This browser can’t record.'); problem('cannot_record', format.mime); return }
    recorder.current = r
    const n = clips.length
    r.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data) }
    r.onstop = () => {
      if (timer.current) { window.clearInterval(timer.current); timer.current = null }
      setRecording(false)
      const blob = new Blob(chunks, { type: format.mime.split(';')[0] })
      if (!blob.size) { setNote('That shot didn’t record. Try it again.'); return }
      setClips((c) => [...c.slice(0, n), blob].slice(0, total))
      setBack(0)
      ev('rv_shot', { n: n + 1, of: total, bytes: blob.size })
      // kept on this phone at once; a phone that will not keep it still films
      void keepClip(clipKey, n, blob).then((ok) => { if (!ok) problem('not_kept', String(n + 1)) })
    }
    setNote(null)
    // the teleprompter starts from the top and travels the text's own height
    if (scroller.current && words.current) { scroller.current.scrollTop = 0; setTravel(Math.max(0, words.current.scrollHeight - scroller.current.clientHeight)) }
    setRecording(true)
    const stopAt = Date.now() + per * 1000
    setLeft(Math.ceil(per))
    timer.current = window.setInterval(() => {
      const s = Math.max(0, (stopAt - Date.now()) / 1000)
      setLeft(Math.ceil(s))
      if (s <= 0) { try { r.stop() } catch { /* noop */ } }
    }, 100)
    r.start()
  }

  function redo() {
    if (recording || !clips.length) return
    const n = clips.length - 1
    setClips((c) => c.slice(0, -1))
    setBack(0)
    void dropClips(clipKey, n)
    ev('rv_redo', { n: n + 1 })
  }

  async function make(look: TextStyleKey = style) {
    if (!allIn) return
    if (!canCompose()) { stopCamera(); setPhase('clips'); problem('cannot_compose'); return }
    stopCamera()
    setPhase('make')
    setProgress(0)
    await new Promise((r) => setTimeout(r, 0))
    try {
      const out = await composeVideo({
        clips,
        // no hook: every shot carries its own words; the end card is the listing
        texts: { hook: '', shots: shots.map((s) => s.text), name: end.name, place: end.place, code: end.cta ?? '', logo: end.photo ?? null, style: look, marked, ...(end.lines?.length ? { lines: end.lines } : {}), ...(end.seconds ? { endSeconds: end.seconds } : {}), ...(end.plain ? { plain: true } : {}) },
        canvas: canvas.current!, host: host.current!, onProgress: setProgress,
      })
      const url = URL.createObjectURL(out.blob)
      setResult({ blob: out.blob, ext: out.ext, url })
      setPhase('ready')
      ev('rv_video_ready', { style: look, shots: total, seconds: out.seconds, ext: out.ext, audio: out.audio, ...out.notes, errors: out.notes.errors.join('; ').slice(0, 160) })
      onMade?.({ ...out, style: look, facing, shots: total })
    } catch (e) {
      problem('compose_failed', e instanceof Error ? e.message : String(e))
      setPhase('clips')
    }
  }

  async function save() {
    if (!result) return
    const how = await give(result.blob, fileName(title, result.ext))
    if (how === 'cancelled') return
    setSaved(true)
    ev('rv_video_saved', { how, shots: total })
    onSaved?.(how)
  }

  async function saveClip(i: number) {
    const blob = clips[i]
    if (!blob) return
    await give(blob, fileName(title, blob.type.includes('mp4') ? 'mp4' : 'webm', i + 1))
    problem('clips_saved', String(i + 1))
  }

  /** Done. Once the video is saved the shots kept on this phone are no
   *  longer needed; left unsaved, they stay for a week in case. */
  function finish() {
    if (saved || phase === 'clips') void dropClips(clipKey)
    onDone()
  }

  if (phase === 'ask' || phase === 'help') {
    return (
      <div className="sb-screen">
        <div className="sb-head">{phase === 'help' ? <><h1 className="sb-h1">Your camera <b>is off</b></h1><p className="sb-sub">Your script is saved. Turn the camera and mic on, then try again.</p></> : <><h1 className="sb-h1">Before <b>you film</b></h1><p className="sb-sub">{plan.summary}</p></>}</div>
        <div className={`sb-mid${phase === 'ask' ? ' top rv-plan' : ''}`}>
          {phase === 'ask' ? (
            <>
              {back > 0 && <p className="rv-warn" role="status">{back} of your {total} {unit}s are still here from before. You carry on from {unit} {Math.min(back + 1, total)}.</p>}
              <div className="sb-card" style={{ cursor: 'default' }}>
                <b>Get ready</b>
                <ul className="rv-list">{plan.prep.map((p) => <li key={p}>{p}</li>)}</ul>
              </div>
              <div className="sb-card" style={{ cursor: 'default' }}>
                <b>Your {unit}s, in order</b>
                <ol className="rv-shots">{plan.shots.map((s) => <li key={s.n}><span className="n">{s.n}</span><span className="w"><b>{s.room} · {s.seconds} sec</b>{s.move}</span></li>)}</ol>
              </div>
              <p className="sb-note">Your lines stay exactly as you chose them. Each {unit} is kept on this phone as you film it. Your phone will ask for the camera and the mic: tap Allow both times.</p>
            </>
          ) : (
            <>
              <div className="sb-card" style={{ cursor: 'default' }}><p className="src">IPHONE</p><span style={{ color: '#1d1a22', fontSize: 15 }}>Open Settings, find Safari, and set Camera and Microphone to Allow.</span></div>
              <div className="sb-card" style={{ cursor: 'default' }}><p className="src">ANDROID</p><span style={{ color: '#1d1a22', fontSize: 15 }}>Tap the icon beside the web address, then Permissions, and allow Camera and Microphone.</span></div>
            </>
          )}
          {note && <p className="sb-err">{note}</p>}
        </div>
        <div className="sb-foot">
          <button type="button" className="sb-btn" onClick={() => void turnOn()}>{phase === 'help' ? 'Try again' : 'Turn on camera and mic'}</button>
          {phase === 'ask' ? <button type="button" className="sb-quiet" onClick={() => setPhase('help')}>My phone didn’t ask</button> : <button type="button" className="sb-quiet" onClick={onBack}>Film it later</button>}
        </div>
      </div>
    )
  }

  if (phase === 'film') {
    return (
      <div className="sb-full rv-full">
        <video ref={live} muted playsInline autoPlay style={{ transform: facing === 'front' ? 'scaleX(-1)' : undefined }} />
        <div className="sb-full-top">
          <button type="button" className="sb-glass sb-round" aria-label="Back to your script" disabled={recording} onClick={() => { stopCamera(); onBack() }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <div className="sb-glass sb-brief">
            <p className="n">{allIn ? `All ${total} ${unit}s are in` : `${Unit} ${at + 1} of ${total} · ${shot.room} · ${per} sec`}</p>
            {/* every shot is in: the camera stays on, full screen, and the agent picks the look of the words (Candy, Dec 5 2026: the same screen as small business) */}
            {allIn && <p className="act rv-pick">Pick how the words look, then tap “Make my video”.</p>}
            {/* the line the agent says, or the words on screen when nobody speaks */}
            {!allIn && !prompter && <p className="say"><span>{say.label}</span>{say.words}</p>}
            {/* a paragraph is read, not remembered: it scrolls at reading pace from the moment record is tapped, exactly as written */}
            {prompter && (
              <>
                <p className="rv-read">Read</p>
                <div ref={scroller} className={`rv-prompter${recording ? ' rolling' : ''}`}>
                  <p ref={words} style={recording ? { transform: `translateY(-${travel}px)`, transition: `transform ${roll}s linear 0.8s` } : undefined}>{say.words}</p>
                </div>
                {!recording && <div className="rv-pace" role="group" aria-label="Teleprompter pace">{PACE_NAMES.map((n, i) => <button key={n} type="button" aria-pressed={i === pace} onClick={() => pickPace(i)}>{n}</button>)}</div>}
              </>
            )}
            {!allIn && !(prompter && recording) && <p className="rv-how">{guide.how}</p>}
            {!allIn && !(prompter && recording) && <p className="act">{shot.move}</p>}
            {/* tips for this room, this camera and these seconds: put away while recording, so only the line is left to read */}
            {!allIn && !recording && tips && <ul className="rv-tips">{guide.tips.map((t) => <li key={t}>{t}</li>)}</ul>}
            {!allIn && !recording && <button type="button" className="rv-tips-toggle" onClick={toggleTips}>{tips ? 'Hide tips' : 'Show tips'}</button>}
          </div>
          <button type="button" className="sb-glass sb-round" aria-label={facing === 'front' ? 'Flip to back camera' : 'Flip to front camera'} disabled={recording} onClick={() => void flip()}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 9a8 8 0 0 1 14-3l2 2" /><path d="M20 4v4h-4" /><path d="M20 15a8 8 0 0 1-14 3l-2-2" /><path d="M4 20v-4h4" /></svg>
          </button>
        </div>
        <div className="sb-full-bottom">
          {note && <p className="sb-glass sb-status" role="alert">{note}</p>}
          <p className={`sb-glass sb-status${recording ? ' rec' : ''}`}>{recording ? `Recording · ${left}s` : allIn ? 'Ready to make your video' : `Tap to record · up to ${Math.ceil(per)}s · Don’t film people, family photos or the neighbors’ houses.`}</p>
          <div className="sb-rec-row">
            <div className="sb-glass rv-dots" role="img" aria-label={`${clips.length} of ${total} ${unit}s filmed`}>{shots.map((_, k) => <span key={k} className={k < clips.length ? 'on' : k === clips.length ? 'now' : ''} />)}</div>
            <div className="sb-rec-wrap">
              <button type="button" className={`sb-rec${recording ? ' on' : ''}`} aria-label={recording ? 'Stop recording' : 'Start recording'} disabled={allIn} onClick={record} />
              {recording && <svg className="sb-count" viewBox="0 0 76 76" aria-hidden><circle cx="38" cy="38" r="35" style={{ animationDuration: `${per}s` }} /></svg>}
            </div>
            <button type="button" className="sb-glass sb-redo" disabled={recording || !clips.length} onClick={redo}>Redo</button>
          </div>
          {allIn && <div className="sb-styles" role="group" aria-label="Text style">{TEXT_STYLES.map((t) => <button key={t.key} type="button" className={t.key === style ? 'on' : ''} aria-pressed={t.key === style} onClick={() => pickStyle(t.key)}>{t.name}</button>)}</div>}
          {allIn ? <button type="button" className="sb-btn" disabled={recording} onClick={() => void make()}>Make my video</button> : <p className="sb-glass sb-status quiet">{clips.length ? `${total - clips.length} more to film` : `Film all ${total} ${unit}s first`}</p>}
        </div>
      </div>
    )
  }

  if (phase === 'make') {
    return (
      <div className="sb-screen">
        <div className="sb-head"><h1 className="sb-h1">Making <b>your video</b></h1><p className="sb-sub">Keep this screen open. It takes as long as the video.</p></div>
        <div className="sb-mid top"><div className="sb-cam"><canvas ref={canvas} /></div><div ref={host} aria-hidden style={{ position: 'relative', height: 0, overflow: 'hidden' }} /></div>
        <div className="sb-foot"><div className="sb-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}><span style={{ width: `${Math.round(progress * 100)}%` }} /></div></div>
      </div>
    )
  }

  if (phase === 'ready' && result) {
    return (
      <div className="sb-screen">
        <div className="sb-head"><h1 className="sb-h1">Your video <b>is ready</b></h1></div>
        <div className="sb-mid top"><div className="sb-cam"><video src={result.url} controls playsInline loop preload="auto" onLoadedMetadata={(e) => { try { e.currentTarget.currentTime = 0.05 } catch { /* the first frame is only a preview */ } }} /></div>{readyNote}</div>
        <div className="sb-foot">
          <div className="sb-styles light" role="group" aria-label="Text style: tap one to make the video again in that look">{TEXT_STYLES.map((t) => <button key={t.key} type="button" className={t.key === style ? 'on' : ''} aria-pressed={t.key === style} onClick={() => { if (t.key === style) return; pickStyle(t.key); if (result) URL.revokeObjectURL(result.url); setResult(null); setSaved(false); void make(t.key) }}>{t.name}</button>)}</div>
          <button type="button" className="sb-btn" style={{ fontSize: 16 }} onClick={() => void save()}>{saved ? 'Saved ✓ · save again' : 'Save to your phone'}</button>
          <button type="button" className="sb-quiet" onClick={finish}>{saved ? 'Done' : 'Not now'}</button>
        </div>
      </div>
    )
  }

  return (
    <div className="sb-screen">
      <div className="sb-head"><h1 className="sb-h1">Your {total} {unit}s <b>are saved here</b></h1><p className="sb-sub">This phone couldn’t put them together with the words. Save the {unit}s and post them as they are, or try again on another phone.</p></div>
      <div className="sb-mid top">{clips.map((_, i) => <button key={i} type="button" className="sb-white" onClick={() => void saveClip(i)}>Save {unit} {i + 1} · {shots[i]?.room}</button>)}</div>
      <div className="sb-foot"><button type="button" className="sb-quiet" onClick={finish}>Done</button></div>
    </div>
  )
}
