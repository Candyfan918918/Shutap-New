// Shutap for Realtors, the video product (Dec 5 2026, slice 3): film the
// shots and get the finished video, on the agent's own phone. A video is 3,
// 5 or up to 8 shots (a tour is one per room and a closing shot).
//
//   ask     "Before you film": the shot list of the script the agent chose,
//           what to get ready for this video, then "Turn on camera and mic"
//   film    the camera, full screen, one shot at a time: the line on top,
//           how to say it, what to film, tips for this room and camera,
//           record (it stops itself at the shot's seconds), flip
//   edit    the shot editor (Dec 14 2026), shared with small business: it
//           opens after every shot, and after the last one with a row of all
//           of them. Play a shot, drag its ends to cut it, delete it or film
//           it again
//   words   move, resize, restyle or turn off the words on the video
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
import type { TextStyleKey } from '@/lib/shops/video/styles'
import { NO_CUT, firstMissing } from '@/lib/shops/video/edit'
import { ShotEditor } from '@/components/shotedit/ShotEditor'
import { WordsEditor } from '@/components/shotedit/WordsEditor'
import { ReadyExtras } from '@/components/shotedit/ReadyExtras'
import { useShotEdit } from '@/components/shotedit/useShotEdit'
import { LineSheet } from '@/components/quick/LineSheet'
import { fileName, give } from '@/pages/smallbusiness/Film'
import { dropClip, dropClips, keepClip, keepFinal, keptClips, keptFinal } from '@/lib/realtors/video/clips'
import { facingFor, prompterFor, type Facing } from '@/lib/realtors/video/film'
import { PROMPTER_SPEEDS, filmPlan, needsPrompter, prompterSeconds, shotGuide } from '@/lib/realtors/video/guide'
import type { ScriptShot } from '@/lib/realtors/video/script'
import { unitFor, type ShootKey, type VideoCamera, type VideoTone } from '@/lib/realtors/video/shoots'

type Phase = 'ask' | 'help' | 'film' | 'edit' | 'words' | 'make' | 'ready' | 'clips'
const ev = (name: string, props: Record<string, unknown> = {}) => { void trackEvent(name, { product: 'realtors', surface: 'video', ...props }) }
const STYLE_KEY = 'shutap_rv_style'
const WORDS_KEY = 'shutap_rv_words'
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
  /** "Shoot now" (Dec 16 2026): the camera opens itself, and what "Before you film" says sits over the first shot until it is put away */
  quick?: boolean
  /** sign in to save (a guest's "Shoot now" video): the save button asks for it instead of saving */
  saveGate?: { label: string; onAsk: () => void } | null
  /** a guest's "Shoot now" video: the finished video is kept on the phone, and comes back after a sign-in that left the page */
  guest?: boolean
  /** "Change this line" on the camera ("Shoot now", Dec 16 2026): a new
   *  version or the agent's own words for one shot. `keep` gives null once the
   *  shots passed in carry the new line, or a sentence saying why not. */
  changeLine?: RealtorChangeLine | null
}

export type RealtorChangeLine = {
  another: (shot: number, tried: string[]) => Promise<{ options: string[] } | { note: string }>
  keep: (shot: number, words: { line?: string; text?: string }, how: 'edit' | 'funnier') => Promise<string | null>
}

export function RealtorFilm({ clipKey, title, shots, camera, tone, shoot, end, marked, readyNote, onMade, onSaved, onDone, onBack, quick = false, saveGate = null, guest = false, changeLine = null }: RealtorFilmProps) {
  const total = shots.length
  const [phase, setPhase] = useState<Phase>('ask')
  const [facing, setFacing] = useState<Facing>(facingFor(shots[0]?.move ?? '', camera))
  // one place per shot: a deleted shot leaves a gap to film again
  const [clips, setClips] = useState<(Blob | null)[]>(() => Array.from({ length: total }, () => null))
  // the shot the camera is filming (a reshoot names it), and the one in the editor
  const [target, setTarget] = useState<number | null>(null)
  const [sel, setSel] = useState(0)
  const [fresh, setFresh] = useState(false)
  const [allShots, setAllShots] = useState(false)
  const [back, setBack] = useState(0)
  const [recording, setRecording] = useState(false)
  const [left, setLeft] = useState(0)
  const [note, setNote] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<{ blob: Blob; ext: 'mp4' | 'webm'; url: string } | null>(null)
  const [saved, setSaved] = useState(false)
  // each shot's cut, and the look, place and size of the words (the look and the place are remembered on this phone)
  const edit = useShotEdit(total, { prefix: 'rv', styleKey: STYLE_KEY, wordsKey: WORDS_KEY, ev })
  const { style } = edit
  const live = useRef<HTMLVideoElement | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const timer = useRef<number | null>(null)
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const host = useRef<HTMLDivElement | null>(null)
  const missing = firstMissing(clips)
  const allIn = missing < 0
  const filmed = clips.filter(Boolean).length
  const at = Math.min(total - 1, Math.max(0, target ?? missing))
  const next = useRef(0)
  next.current = at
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
  const prompter = needsPrompter(shot.line)
  const [pace, setPace] = useState<number>(() => { try { const v = localStorage.getItem(PACE_KEY); return v === '0' ? 0 : v === '2' ? 2 : 1 } catch { return 1 } })
  const pickPace = (i: number) => { setPace(i); try { localStorage.setItem(PACE_KEY, String(i)) } catch { /* noop */ } ev('rv_pace', { pace: PACE_NAMES[i]!.toLowerCase() }) }
  const roll = prompterSeconds(shot.line, per, PROMPTER_SPEEDS[pace])
  const scroller = useRef<HTMLDivElement | null>(null)
  const words = useRef<HTMLParagraphElement | null>(null)
  const [travel, setTravel] = useState(0)
  // "Shoot now": the get-ready list shows over the first shot until "Got it"
  const [prep, setPrep] = useState<boolean>(quick)
  const autoOn = useRef(false)
  // "Change this line": the sheet, and the shot whose line changed (its old take, if any, no longer matches)
  const [lineOpen, setLineOpen] = useState(false)
  const clipsNow = useRef(clips)
  clipsNow.current = clips
  const lastKey = useRef(clipKey)
  const changedShot = useRef<number | null>(null)
  useEffect(() => {
    // a changed line changes the name the shots are kept under: the other shots go with it
    if (lastKey.current === clipKey) return
    const was = changedShot.current
    lastKey.current = clipKey
    changedShot.current = null
    clipsNow.current.forEach((b, k) => { if (b && k !== was) void keepClip(clipKey, k, b) })
  }, [clipKey])
  const toggleTips = () => { const next = !tips; setTips(next); try { localStorage.setItem(TIPS_KEY, next ? 'on' : 'off') } catch { /* noop */ } ev('rv_tips', { on: next }) }

  // the shots filmed before a phone call or a closed tab come back
  useEffect(() => {
    let gone = false
    void keptClips(clipKey, total).then((kept) => {
      // every kept shot comes back in its own place, gaps and all
      const had = kept.filter(Boolean).length
      if (gone) return
      // back from signing in (Google and Apple leave the page): the finished video, on "Your video is ready"
      if (guest) {
        void keptFinal(clipKey).then((f) => {
          if (gone || !f) { if (!gone && !had && !autoOn.current) { autoOn.current = true; void turnOn() } return }
          const m = f.meta as { ext?: 'mp4' | 'webm'; seconds?: number; audio?: boolean; style?: TextStyleKey; facing?: Facing; notes?: ComposeResult['notes'] }
          const ext = m.ext === 'webm' ? 'webm' : 'mp4'
          setClips(Array.from({ length: total }, (_, i) => kept[i] ?? null))
          setResult({ blob: f.blob, ext, url: URL.createObjectURL(f.blob) })
          setPhase('ready')
          ev('rv_final_back', { shots: total })
          onMade?.({ blob: f.blob, ext, seconds: m.seconds ?? 0, audio: !!m.audio, notes: m.notes ?? ({} as ComposeResult['notes']), style: m.style ?? style, facing: m.facing ?? facing, shots: total } as MadeVideo)
        })
        if (!had) return
      } else if (!had && quick && !autoOn.current) { autoOn.current = true; void turnOn() }
      if (!had) return
      setClips((c) => (c.some(Boolean) ? c : Array.from({ length: total }, (_, i) => kept[i] ?? null)))
      setBack(had)
      ev('rv_shots_back', { n: had, of: total })
    })
    return () => { gone = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    // every shot came back from before: nothing to film, straight to the editor
    if (allIn) { openEditor(0, 'back'); return }
    setPhase('film')
    // the <video> must be on the page before the stream is attached
    await new Promise((r) => setTimeout(r, 0))
    const want = facingFor(shots[next.current]?.move ?? '', camera)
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

  /** Open the camera on shot `i` (the next one, or one being filmed again). */
  async function goFilm(i: number) {
    setNote(null)
    setTarget(i)
    setPhase('film')
    // the <video> must be on the page before the stream is attached
    await new Promise((r) => setTimeout(r, 0))
    const want = facingFor(shots[i]?.move ?? '', camera)
    if (stream.current && want === facing) { if (live.current) { live.current.srcObject = stream.current; await live.current.play().catch(() => {}) } return }
    setFacing(want)
    if (!(await openCamera(want))) setPhase('help')
  }

  function openEditor(i: number, how: 'shot' | 'button' | 'ready' | 'back') {
    setSel(i)
    setFresh(how === 'shot')
    setAllShots(how !== 'shot')
    setPhase('edit')
    ev('rv_edit_open', { n: i + 1, of: total, from: how })
  }

  function deleteShot(i: number) {
    setClips((c) => c.map((b, k) => (k === i ? null : b)))
    edit.uncut(i)
    setFresh(false)
    void dropClip(clipKey, i)
    ev('rv_shot_delete', { n: i + 1, of: total })
  }

  function reshoot(i: number) {
    setClips((c) => c.map((b, k) => (k === i ? null : b)))
    edit.uncut(i)
    void dropClip(clipKey, i)
    ev('rv_shot_reshoot', { n: i + 1, of: total })
    void goFilm(i)
  }

  // "Me and the property": the camera turns to the side the next shot needs
  useEffect(() => {
    if (phase !== 'film' || recording || !stream.current) return
    const want = facingFor(shot.move, camera)
    if (want === facing) return
    setFacing(want)
    void openCamera(want).then((ok) => { if (!ok) setPhase('help') })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, phase])

  function record() {
    if (!stream.current) return
    if (recording) { recorder.current?.stop(); return }
    const format = pickMime()
    if (!format) { setNote('This browser can’t record.'); return }
    const chunks: Blob[] = []
    let r: MediaRecorder
    try { r = new MediaRecorder(stream.current, { mimeType: format.mime, videoBitsPerSecond: 5_000_000 }) } catch { setNote('This browser can’t record.'); problem('cannot_record', format.mime); return }
    recorder.current = r
    const n = at
    r.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data) }
    r.onstop = () => {
      if (timer.current) { window.clearInterval(timer.current); timer.current = null }
      setRecording(false)
      const blob = new Blob(chunks, { type: format.mime.split(';')[0] })
      if (!blob.size) { setNote('That shot didn’t record. Try it again.'); return }
      setClips((c) => c.map((b, k) => (k === n ? blob : b)))
      edit.uncut(n)
      setTarget(null)
      setBack(0)
      ev('rv_shot', { n: n + 1, of: total, bytes: blob.size })
      // kept on this phone at once; a phone that will not keep it still films
      void keepClip(clipKey, n, blob).then((ok) => { if (!ok) problem('not_kept', String(n + 1)) })
      // the last shot is in: the camera can rest while the shots are edited
      if (clips.every((b, k) => b || k === n)) stopCamera()
      // every shot opens in the editor before the next is filmed
      openEditor(n, 'shot')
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

  async function make() {
    if (!allIn) return
    const look = style
    if (result) { URL.revokeObjectURL(result.url); setResult(null); setSaved(false) }
    if (!canCompose()) { stopCamera(); setPhase('clips'); problem('cannot_compose'); return }
    stopCamera()
    setPhase('make')
    setProgress(0)
    await new Promise((r) => setTimeout(r, 0))
    try {
      const out = await composeVideo({
        clips: clips as Blob[], cuts: edit.cuts,
        // no hook: every shot carries its own words; the end card is the listing
        texts: { hook: '', shots: shots.map((s) => s.text), name: end.name, place: end.place, code: end.cta ?? '', logo: end.photo ?? null, style: look, words: edit.words, marked, ...(end.lines?.length ? { lines: end.lines } : {}), ...(end.seconds ? { endSeconds: end.seconds } : {}), ...(end.plain ? { plain: true } : {}) },
        canvas: canvas.current!, host: host.current!, onProgress: setProgress,
      })
      const url = URL.createObjectURL(out.blob)
      setResult({ blob: out.blob, ext: out.ext, url })
      setPhase('ready')
      ev('rv_video_ready', { style: look, words_off: edit.words.off, cuts: edit.cuts.filter((c) => c.start || c.end).length, shots: total, seconds: out.seconds, ext: out.ext, audio: out.audio, ...out.notes, errors: out.notes.errors.join('; ').slice(0, 160) })
      onMade?.({ ...out, style: look, facing, shots: total })
      // a guest's "Shoot now" video: kept on the phone, so signing in with Google or Apple comes back to this screen
      if (guest) void keepFinal(clipKey, out.blob, { ext: out.ext, seconds: out.seconds, audio: out.audio, style: look, facing, notes: out.notes })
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
              {back > 0 && <p className="rv-warn" role="status">{back} of your {total} {unit}s are still here from before. {allIn ? `You can edit them or make your video.` : `You carry on from ${unit} ${missing + 1}.`}</p>}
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
          <button type="button" className="sb-btn" onClick={() => void turnOn()}>{phase === 'help' ? 'Try again' : allIn ? `Edit your ${unit}s` : 'Turn on camera and mic'}</button>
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
            <p className="n">{`${Unit} ${at + 1} of ${total} · ${shot.room} · ${per} sec`}</p>
            {/* the line the agent says, or the words on screen when nobody speaks */}
            {!prompter && <p className="say"><span>{say.label}</span>{say.words}</p>}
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
            {quick && changeLine && !recording && <button type="button" className="ql-ask" onClick={() => { setLineOpen(true); ev('rv_line_sheet', { shot: at + 1, how: 'open' }) }}>Change this line</button>}
            {!(prompter && recording) && <p className="rv-how">{guide.how}</p>}
            {!(prompter && recording) && <p className="act">{shot.move}</p>}
            {/* tips for this room, this camera and these seconds: put away while recording, so only the line is left to read */}
            {/* "Shoot now": what "Before you film" would have said, over the first shot, until it is put away */}
            {!recording && prep && !filmed && <><p className="rv-read">Before you film</p><ul className="rv-tips">{plan.prep.map((t) => <li key={t}>{t}</li>)}</ul><button type="button" className="rv-tips-toggle" onClick={() => { setPrep(false); ev('rv_prep_ok') }}>Got it</button></>}
            {!recording && !(prep && !filmed) && tips && <ul className="rv-tips">{guide.tips.map((t) => <li key={t}>{t}</li>)}</ul>}
            {!recording && !(prep && !filmed) && <button type="button" className="rv-tips-toggle" onClick={toggleTips}>{tips ? 'Hide tips' : 'Show tips'}</button>}
          </div>
          <button type="button" className="sb-glass sb-round" aria-label={facing === 'front' ? 'Flip to back camera' : 'Flip to front camera'} disabled={recording} onClick={() => void flip()}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 9a8 8 0 0 1 14-3l2 2" /><path d="M20 4v4h-4" /><path d="M20 15a8 8 0 0 1-14 3l-2-2" /><path d="M4 20v-4h4" /></svg>
          </button>
        </div>
        <div className="sb-full-bottom">
          {note && <p className="sb-glass sb-status" role="alert">{note}</p>}
          <p className={`sb-glass sb-status${recording ? ' rec' : ''}`}>{recording ? `Recording · ${left}s` : `Tap to record · up to ${Math.ceil(per)}s · Don’t film people, family photos or the neighbors’ houses.`}</p>
          <div className="sb-rec-row">
            <div className="sb-glass rv-dots" role="img" aria-label={`${filmed} of ${total} ${unit}s filmed`}>{shots.map((_, k) => <span key={k} className={clips[k] ? 'on' : k === at ? 'now' : ''} />)}</div>
            <div className="sb-rec-wrap">
              <button type="button" className={`sb-rec${recording ? ' on' : ''}`} aria-label={recording ? 'Stop recording' : 'Start recording'} onClick={record} />
              {recording && <svg className="sb-count" viewBox="0 0 76 76" aria-hidden><circle cx="38" cy="38" r="35" style={{ animationDuration: `${per}s` }} /></svg>}
            </div>
            {/* the shots filmed so far, to play, cut, delete or film again */}
            <button type="button" className="sb-glass sb-redo" disabled={recording || !filmed} onClick={() => { const last = clips.map((b, k) => (b ? k : -1)).filter((k) => k >= 0).pop() ?? 0; openEditor(last, 'button') }}>Edit {unit}s</button>
          </div>
          <p className="sb-glass sb-status quiet">{filmed ? `${total - filmed} more to film` : `Each ${unit} opens to edit after you film it`}</p>
        </div>
        {lineOpen && changeLine && (() => {
          // with nobody speaking, or no spoken line, the words on screen are the line
          const field: 'line' | 'text' = camera === 'text' || !shot.line.trim() ? 'text' : 'line'
          const i = at
          return (
            <LineSheet
              title={`${Unit} ${i + 1}`}
              parts={[{ key: field, label: field === 'line' ? 'Your line' : 'Words on screen', text: shot[field] }]}
              againLabel={tone === 'funny' ? 'Try a funnier line' : 'Try another way'}
              another={(_k, tried) => changeLine.another(i, tried)}
              keep={async (_k, text, how) => {
                // named before the new shots arrive: the key they are kept under changes with them
                changedShot.current = i
                const why = await changeLine.keep(i, field === 'line' ? { line: text } : { text }, how)
                if (why) { changedShot.current = null; return why }
                setClips((c) => c.map((b, k) => (k === i ? null : b))); void dropClip(clipKey, i)
                return why
              }}
              onClose={() => setLineOpen(false)}
              onEvent={(how) => { if (how !== 'try') ev('rv_line_sheet', { shot: i + 1, how }) }}
            />
          )
        })()}
      </div>
    )
  }

  if (phase === 'edit') {
    const has = !!clips[sel]
    const primary = !has
      ? { label: `Film ${unit} ${sel + 1}`, onClick: () => void goFilm(sel) }
      : allIn
        ? { label: 'Make my video', onClick: () => void make() }
        : { label: `Keep it. Film ${unit} ${missing + 1}`, onClick: () => void goFilm(missing) }
    return (
      <ShotEditor
        unit={unit} at={sel} strip={allIn || allShots} fresh={fresh}
        shots={shots.map((s) => ({ label: s.room, say: s.line, words: s.text }))}
        clips={clips} cuts={edit.cuts} words={edit.words} style={style} primary={primary}
        onPick={(i) => { setSel(i); setFresh(false); ev('rv_edit_pick', { n: i + 1 }) }}
        onCut={edit.cutShot} onDelete={deleteShot} onReshoot={reshoot}
        onWords={() => { setPhase('words'); ev('rv_words_open', { n: sel + 1 }) }}
        onPlay={(i) => ev('rv_shot_play', { n: i + 1 })}
        onBack={result ? () => setPhase('ready') : !allIn ? () => void goFilm(missing) : undefined}
      />
    )
  }

  if (phase === 'words') {
    return (
      <WordsEditor
        unit={unit} clip={clips[sel] ?? null} cut={edit.cuts[sel] ?? NO_CUT} line={shots[sel]?.text ?? ''} at={sel} of={total}
        style={style} words={edit.words} onStyle={edit.pickStyle} onWords={edit.changeWords} onDone={() => setPhase('edit')}
      />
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
          {saveGate
            ? <button type="button" className="sb-btn" style={{ fontSize: 16 }} onClick={saveGate.onAsk}>{saveGate.label}</button>
            : <button type="button" className="sb-btn" style={{ fontSize: 16 }} onClick={() => void save()}>{saved ? 'Saved ✓ · save again' : 'Save to your phone'}</button>}
          <ReadyExtras unit={unit} onEdit={() => openEditor(Math.min(sel, total - 1), 'ready')} onWords={() => { setAllShots(true); setFresh(false); setPhase('words'); ev('rv_words_open', { n: sel + 1, from: 'ready' }) }} />
          <button type="button" className="sb-quiet" onClick={finish}>{saved ? 'Done' : 'Not now'}</button>
        </div>
      </div>
    )
  }

  return (
    <div className="sb-screen">
      <div className="sb-head"><h1 className="sb-h1">Your {total} {unit}s <b>are saved here</b></h1><p className="sb-sub">This phone couldn’t put them together with the words. Save the {unit}s and post them as they are, or try again on another phone.</p></div>
      <div className="sb-mid top">{clips.map((b, i) => (b ? <button key={i} type="button" className="sb-white" onClick={() => void saveClip(i)}>Save {unit} {i + 1} · {shots[i]?.room}</button> : null))}</div>
      <div className="sb-foot"><button type="button" className="sb-quiet" onClick={finish}>Done</button></div>
    </div>
  )
}
