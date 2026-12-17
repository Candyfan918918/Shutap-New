// Shutap for small business (Nov 21 2026): film the three shots and get the
// finished video, on the owner's own phone.
//
//   ask     "Turn on camera and mic": what each is for, what the phone will
//           ask, and what to do if it didn't ask
//   film    the camera, full screen, one shot at a time; the instruction,
//           flip and record (it stops itself at the shot's length) sit over
//           it on see-through panels
//   edit    the shot editor (Dec 14 2026): it opens after every shot, and
//           after the last one with a row of all three. Play a shot, drag
//           its ends to cut it, delete it or film it again
//   words   move, resize, restyle or turn off the words on the video
//   make    the video being put together while the owner watches
//   ready   the video, "Save to your phone", and the ways back in to edit
//   clips   the phone cannot put it together: the three clips to save
//
// The clips stay on this phone; nothing is uploaded here.
import { shotSays } from '@/lib/shops/skit'
import { useCallback, useEffect, useRef, useState } from 'react'
import { trackEvent } from '@/lib/tracking'
import { markMyVideo, noteFilmProblem, recordMyVideo, videoStored, videoUploadLink, type ShopVideo } from '@/lib/shops.functions'
import { supabase } from '@/integrations/supabase/client'
import { cameraTip, defaultFacing, type Camera, type Facing, type Length } from '@/lib/shops/shop'
import { canCompose, canFilm, composeVideo, pickMime, type VideoTexts } from '@/lib/shops/video/compose'
import { shotSeconds } from '@/lib/shops/video/layout'
import { NO_CUT, firstMissing } from '@/lib/shops/video/edit'
import { ShotEditor } from '@/components/shotedit/ShotEditor'
import { WordsEditor } from '@/components/shotedit/WordsEditor'
import { ReadyExtras } from '@/components/shotedit/ReadyExtras'
import { useShotEdit } from '@/components/shotedit/useShotEdit'
import { LineSheet, type LinePart } from '@/components/quick/LineSheet'
import { dropClip, dropClips, keepClip, keepFinal, keptClips, keptFinal } from '@/lib/realtors/video/clips'

type Phase = 'ask' | 'help' | 'film' | 'edit' | 'words' | 'make' | 'ready' | 'clips'
const ev = (name: string, props: Record<string, unknown> = {}) => { void trackEvent(name, { product: 'smallbusiness', ...props }) }

export type FilmProps = {
  /** the saved skit this video is made from; null for a guest's "Shoot now" skit, until they sign in and it is kept */
  setId: string | null
  title: string
  /** what to film, one per shot */
  actions: string[]
  /** everything on the video but the look and place of the words, which are picked here */
  texts: Omit<VideoTexts, 'style' | 'words'>
  camera: Camera
  length: Length
  onDone: (video: ShopVideo | null) => void
  /** leave the camera and go back to the lines */
  onBack: () => void
  /** "Shoot now" (Dec 16 2026): the camera opens itself, with no "Turn on camera and mic" screen first */
  quick?: boolean
  /** sign in to save (a guest's "Shoot now" video): the save button asks for it instead of saving */
  saveGate?: { label: string; onAsk: () => void } | null
  /** keep each shot on this phone under this name as it is filmed, so a sign-in that leaves the page (Google, Apple) does not lose them */
  clipsKey?: string | null
  /** "Change this line" on the camera ("Shoot now", Dec 16 2026): a new
   *  version or the owner's own words for the hook or a shot. `keep` gives null
   *  once the texts passed in carry the new line, or a sentence saying why not. */
  changeLine?: ShopChangeLine | null
}

export type ShopLineKey = 'hook' | 'shot1' | 'shot2' | 'shot3'
export type ShopChangeLine = {
  another: (key: ShopLineKey, tried: string[]) => Promise<{ options: string[] } | { note: string }>
  keep: (key: ShopLineKey, text: string, how: 'edit' | 'funnier') => Promise<string | null>
}

/** Where each shot sits in the skit, so an owner knows what the shot is for. */
const SHOT_ROLE = ['The hook', 'The middle', 'The punchline'] as const

export function fileName(title: string, ext: string, n?: number): string {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'video'
  return `shutap-${slug}${n ? `-shot-${n}` : ''}.${ext}`
}

/** Hand a file to the phone: the share sheet where there is one (it is how
 *  an iPhone saves a video to Photos), a download otherwise. */
export async function give(blob: Blob, name: string): Promise<'shared' | 'saved' | 'cancelled'> {
  const file = new File([blob], name, { type: blob.type })
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean }
  if (nav.canShare?.({ files: [file] }) && typeof nav.share === 'function') {
    try { await nav.share({ files: [file] }); return 'shared' } catch (e) { if ((e as Error)?.name === 'AbortError') return 'cancelled' }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
  return 'saved'
}

export function Film({ setId, title, actions, texts, camera, length, onDone, onBack, quick = false, saveGate = null, clipsKey = null, changeLine = null }: FilmProps) {
  const [phase, setPhase] = useState<Phase>('ask')
  const [facing, setFacing] = useState<Facing>(defaultFacing(camera))
  // one place per shot: a deleted shot leaves a gap to film again
  const [clips, setClips] = useState<(Blob | null)[]>([null, null, null])
  // the shot the camera is filming (a reshoot names it), and the one in the editor
  const [target, setTarget] = useState<number | null>(null)
  const [sel, setSel] = useState(0)
  const [fresh, setFresh] = useState(false)
  const [allShots, setAllShots] = useState(false)
  const [recording, setRecording] = useState(false)
  const [left, setLeft] = useState(0)
  const [note, setNote] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<{ blob: Blob; ext: 'mp4' | 'webm'; url: string } | null>(null)
  const [video, setVideo] = useState<ShopVideo | null>(null)
  const [saved, setSaved] = useState(false)
  // each shot's cut, and the look, place and size of the words (the look and the place are remembered on this phone)
  const edit = useShotEdit(3, { prefix: 'sb', styleKey: 'shutap_sb_style', wordsKey: 'shutap_sb_words', ev })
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
  const shot = Math.min(2, Math.max(0, target ?? missing))
  // this shot's own length: a 7-second video is 2, 3, 2
  const per = shotSeconds(length, shot)
  // "Change this line": the sheet, and the shot whose line changed (its old take, if any, no longer matches)
  const [lineOpen, setLineOpen] = useState(false)
  const clipsNow = useRef(clips)
  clipsNow.current = clips
  const lastKey = useRef(clipsKey)
  const changedShot = useRef<number | null>(null)
  useEffect(() => {
    // a guest's changed line is signed again, which renames where the shots are kept: the other shots go with it
    if (lastKey.current === clipsKey) return
    const was = changedShot.current
    lastKey.current = clipsKey
    changedShot.current = null
    if (clipsKey) clipsNow.current.forEach((b, k) => { if (b && k !== was) void keepClip(clipsKey, k, b) })
  }, [clipsKey])

  const stopCamera = useCallback(() => {
    if (timer.current) { window.clearInterval(timer.current); timer.current = null }
    try { if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop() } catch { /* noop */ }
    for (const t of stream.current?.getTracks() ?? []) t.stop()
    stream.current = null
  }, [])
  useEffect(() => () => { stopCamera(); if (result) URL.revokeObjectURL(result.url) }, [stopCamera]) // eslint-disable-line react-hooks/exhaustive-deps

  const problem = (what: 'camera_blocked' | 'no_camera' | 'cannot_record' | 'cannot_compose' | 'compose_failed' | 'clips_saved' | 'not_stored', detail?: string) => { void noteFilmProblem({ data: { what, ...(detail ? { detail: detail.slice(0, 200) } : {}) } }).catch(() => {}) }

  // "Shoot now": shots kept on this phone come back (after a sign-in that left the page); with none, the camera opens itself
  // the camera opens once, even when React runs this twice (it does while developing: the first run is thrown away)
  const autoOn = useRef(false)
  const openOnce = () => { if (quick && !autoOn.current) { autoOn.current = true; void turnOn() } }
  useEffect(() => {
    if (!clipsKey) { openOnce(); return }
    let gone = false
    const key = clipsKey
    void Promise.all([keptClips(key, 3), keptFinal(key)]).then(([kept, fin]) => {
      if (gone) return
      const had = kept.filter(Boolean).length
      // back from signing in (Google and Apple leave the page): the finished video, on "Your video is ready"
      if (fin) {
        const m = fin.meta as { ext?: 'mp4' | 'webm'; seconds?: number; audio?: boolean }
        const ext = m.ext === 'webm' ? 'webm' : 'mp4'
        setClips([kept[0] ?? null, kept[1] ?? null, kept[2] ?? null])
        setResult({ blob: fin.blob, ext, url: URL.createObjectURL(fin.blob) })
        lastOut.current = { blob: fin.blob, ext, seconds: m.seconds ?? 0, audio: !!m.audio }
        setPhase('ready')
        ev('sb_final_back')
        if (setIdRef.current) void keepVideo(setIdRef.current, lastOut.current)
        return
      }
      if (!had) { openOnce(); return }
      setClips((c) => (c.some(Boolean) ? c : [kept[0] ?? null, kept[1] ?? null, kept[2] ?? null]))
      ev('sb_shots_back', { n: had })
      // every shot is here: straight to the editor, where "Make my video" is
      if (had === 3) { setSel(0); setFresh(false); setAllShots(true); setPhase('edit') }
    })
    return () => { gone = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // the video made before signing in is counted and kept once the skit is saved under the account
  const setIdRef = useRef(setId)
  setIdRef.current = setId
  const lastOut = useRef<{ blob: Blob; ext: 'mp4' | 'webm'; seconds: number; audio: boolean } | null>(null)
  // the same finished video is counted once, whichever of sign-in and coming back from the phone finishes first
  const recordedOut = useRef<object | null>(null)
  async function keepVideo(id: string, out: { blob: Blob; ext: 'mp4' | 'webm'; seconds: number; audio: boolean }) {
    if (recordedOut.current === out) return
    recordedOut.current = out
    const rec = await recordMyVideo({ data: { set_id: id, seconds: Math.min(120, out.seconds), ext: out.ext, audio: out.audio, facing } }).catch(() => null)
    if (!rec?.ok) return
    setVideo(rec.video)
    // keep it in My creations for 30 days: straight from this phone to
    // private storage, in the background; saving to the phone never waits
    void (async () => {
      try {
        const link = await videoUploadLink({ data: { video_id: rec.video.id, ext: out.ext } })
        if (!link.ok) throw new Error('no link')
        const up = await supabase.storage.from('shop-videos').uploadToSignedUrl(link.path, link.token, out.blob, { contentType: out.blob.type || `video/${out.ext}`, upsert: true })
        if (up.error) throw new Error(up.error.message)
        await videoStored({ data: { video_id: rec.video.id, ext: out.ext, bytes: out.blob.size } })
      } catch (e) { problem('not_stored', e instanceof Error ? e.message : String(e)) }
    })()
  }
  useEffect(() => {
    if (setId && lastOut.current && !video) void keepVideo(setId, lastOut.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setId])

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
    const ok = await openCamera(facing)
    ev('sb_camera', { ok, facing })
    if (!ok) setPhase('help')
    else if (target === null && missing >= 0) setTarget(missing)
  }

  async function flip() {
    if (recording) return
    const next: Facing = facing === 'front' ? 'back' : 'front'
    setFacing(next)
    ev('sb_flip', { to: next })
    if (!(await openCamera(next))) setPhase('help')
  }

  /** Open the camera on shot `i` (the next one, or one being filmed again). */
  async function goFilm(i: number) {
    setNote(null)
    setTarget(i)
    setPhase('film')
    // the <video> must be on the page before the stream is attached
    await new Promise((r) => setTimeout(r, 0))
    if (stream.current) { if (live.current) { live.current.srcObject = stream.current; await live.current.play().catch(() => {}) } return }
    if (!(await openCamera(facing))) setPhase('help')
  }

  function openEditor(i: number, how: 'shot' | 'button' | 'ready') {
    setSel(i)
    setFresh(how === 'shot')
    setAllShots(how !== 'shot')
    setPhase('edit')
    ev('sb_edit_open', { n: i + 1, from: how })
  }

  function deleteShot(i: number) {
    if (clipsKey) void dropClip(clipsKey, i)
    setClips((c) => c.map((b, k) => (k === i ? null : b)))
    edit.uncut(i)
    setFresh(false)
    ev('sb_shot_delete', { n: i + 1 })
  }

  function reshoot(i: number) {
    if (clipsKey) void dropClip(clipsKey, i)
    setClips((c) => c.map((b, k) => (k === i ? null : b)))
    edit.uncut(i)
    ev('sb_shot_reshoot', { n: i + 1 })
    void goFilm(i)
  }

  function record() {
    if (!stream.current) return
    if (recording) { recorder.current?.stop(); return }
    const format = pickMime()
    if (!format) { setNote('This browser can’t record.'); return }
    const chunks: Blob[] = []
    const n = shot
    let r: MediaRecorder
    try { r = new MediaRecorder(stream.current, { mimeType: format.mime, videoBitsPerSecond: 5_000_000 }) } catch { setNote('This browser can’t record.'); problem('cannot_record', format.mime); return }
    recorder.current = r
    r.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data) }
    r.onstop = () => {
      if (timer.current) { window.clearInterval(timer.current); timer.current = null }
      setRecording(false)
      const blob = new Blob(chunks, { type: format.mime.split(';')[0] })
      if (!blob.size) { setNote('That shot didn’t record. Try it again.'); return }
      setClips((c) => c.map((b, k) => (k === n ? blob : b)))
      if (clipsKey) void keepClip(clipsKey, n, blob)
      edit.uncut(n)
      setTarget(null)
      ev('sb_shot', { n: n + 1, bytes: blob.size })
      // the last shot is in: the camera can rest while the shots are edited
      if (clips.every((b, k) => b || k === n)) stopCamera()
      // every shot opens in the editor before the next is filmed
      openEditor(n, 'shot')
    }
    setNote(null)
    setRecording(true)
    const end = Date.now() + per * 1000
    setLeft(Math.ceil(per))
    timer.current = window.setInterval(() => {
      const s = Math.max(0, (end - Date.now()) / 1000)
      setLeft(Math.ceil(s))
      if (s <= 0) { try { r.stop() } catch { /* noop */ } }
    }, 100)
    r.start()
  }

  async function make() {
    if (!allIn) return
    const look = style
    const shots = clips as Blob[]
    if (result) { URL.revokeObjectURL(result.url); setResult(null); setSaved(false) }
    if (!canCompose()) { stopCamera(); setPhase('clips'); problem('cannot_compose'); return }
    stopCamera()
    setPhase('make')
    setProgress(0)
    await new Promise((r) => setTimeout(r, 0))
    try {
      const out = await composeVideo({ clips: shots, cuts: edit.cuts, texts: { ...texts, style: look, words: edit.words }, canvas: canvas.current!, host: host.current!, onProgress: setProgress })
      const url = URL.createObjectURL(out.blob)
      setResult({ blob: out.blob, ext: out.ext, url })
      setPhase('ready')
      ev('sb_video_ready', { style: look, words_off: edit.words.off, cuts: edit.cuts.filter((c) => c.start || c.end).length, seconds: out.seconds, ext: out.ext, audio: out.audio, ...out.notes, errors: out.notes.errors.join('; ').slice(0, 160) })
      lastOut.current = { blob: out.blob, ext: out.ext, seconds: out.seconds, audio: out.audio }
      // a guest's "Shoot now" video: kept on the phone, so signing in with Google or Apple comes back to this screen
      if (clipsKey && !setId) void keepFinal(clipsKey, out.blob, { ext: out.ext, seconds: out.seconds, audio: out.audio })
      // a guest's video waits until they sign in to save it (the effect above keeps it then)
      if (setId) await keepVideo(setId, lastOut.current)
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
    ev('sb_video_saved', { how })
    if (video) void markMyVideo({ data: { video_id: video.id, how } }).catch(() => {})
  }

  async function saveClip(i: number) {
    const blob = clips[i]
    if (!blob) return
    await give(blob, fileName(title, blob.type.includes('mp4') ? 'mp4' : 'webm', i + 1))
    problem('clips_saved', String(i + 1))
  }

  if (phase === 'ask' || phase === 'help') {
    return (
      <div className="sb-screen">
        <div className="sb-head">{phase === 'help' ? <><h1 className="sb-h1">Your camera <b>is off</b></h1><p className="sb-sub">Your skit is saved. Turn the camera and mic on, then try again.</p></> : <><h1 className="sb-h1">Turn on <b>camera and mic</b></h1><p className="sb-sub">Your phone will ask twice. Tap Allow both times.</p></>}</div>
        <div className="sb-mid">
          {phase === 'ask' ? (
            <>
              <div className="sb-card" style={{ cursor: 'default' }}><b>Camera</b><span>To film your 3 shots</span></div>
              <div className="sb-card" style={{ cursor: 'default' }}><b>Microphone</b><span>To record your voice</span></div>
              <p className="sb-note">You film right here. No other app needed.</p>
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
          {phase === 'ask' ? <button type="button" className="sb-quiet" onClick={() => setPhase('help')}>My phone didn’t ask</button> : <button type="button" className="sb-quiet" onClick={() => onDone(null)}>Film it later</button>}
        </div>
      </div>
    )
  }

  if (phase === 'film') {
    // Full screen (Candy, Nov 21 2026): the camera fills the phone and
    // everything else sits over it on see-through panels.
    return (
      <div className="sb-full">
        <video ref={live} muted playsInline autoPlay style={{ transform: facing === 'front' ? 'scaleX(-1)' : undefined }} />
        <div className="sb-full-top">
          <button type="button" className="sb-glass sb-round" aria-label="Back to your lines" disabled={recording} onClick={() => { stopCamera(); onBack() }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <div className="sb-glass sb-brief">
            <p className="n"><span>Shot {shot + 1} of 3</span><i>{SHOT_ROLE[shot]}</i></p>
            {/* the guide: what to film, then every word to say, in the owner's own lines under the names the lines screen gives them. What is said and what is printed on the video are the same words. */}
            <ol className="sb-guide">
              <li><b>1</b><div><span>Film this</span><p>{actions[shot]}</p></div></li>
              <li className="words"><b>2</b><div><span>Say exactly this</span>{shotSays(shot, texts).map((p) => <p key={p.label}>{p.text}</p>)}</div></li>
            </ol>
            {quick && changeLine && !recording && <button type="button" className="ql-ask" onClick={() => { setLineOpen(true); ev('sb_line_sheet', { shot: shot + 1, how: 'open' }) }}>Change this line</button>}
            {!recording && <p className="tip">{cameraTip(camera, facing)}</p>}
          </div>
          <button type="button" className="sb-glass sb-round" aria-label={facing === 'front' ? 'Flip to back camera' : 'Flip to front camera'} disabled={recording} onClick={() => void flip()}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 9a8 8 0 0 1 14-3l2 2" /><path d="M20 4v4h-4" /><path d="M20 15a8 8 0 0 1-14 3l-2-2" /><path d="M4 20v-4h4" /></svg>
          </button>
        </div>
        <div className="sb-full-bottom">
          {note && <p className="sb-glass sb-status" role="alert">{note}</p>}
          <p className={`sb-glass sb-status${recording ? ' rec' : ''}`}>{recording ? `Recording · ${left}s · tap the button to stop` : 'Tap the red button, say it, tap again to stop'}</p>
          {!recording && <p className="sb-fine">Up to {Math.ceil(per)} seconds a shot · Don’t film real customers.</p>}
          <div className="sb-rec-row">
            <div className="sb-thumbs sb-glass">{[0, 1, 2].map((k) => <span key={k} className={clips[k] ? 'on' : ''}>{clips[k] ? '✓' : k + 1}</span>)}</div>
            <div className="sb-rec-wrap">
              <button type="button" className={`sb-rec${recording ? ' on' : ''}`} aria-label={recording ? 'Stop recording' : 'Start recording'} onClick={record} />
              {/* the countdown: a thin pale-pink ring on the record button's own rim, no bigger than the button */}
              {recording && <svg className="sb-count" viewBox="0 0 76 76" aria-hidden><circle cx="38" cy="38" r="35" style={{ animationDuration: `${per}s` }} /></svg>}
            </div>
            {/* the shots filmed so far, to play, cut, delete or film again */}
            <button type="button" className="sb-glass sb-redo" disabled={recording || !filmed} onClick={() => { const last = clips.map((b, k) => (b ? k : -1)).filter((k) => k >= 0).pop() ?? 0; openEditor(last, 'button') }}>Edit shots</button>
          </div>
          <p className="sb-glass sb-status quiet">{filmed ? `${3 - filmed} more to film` : 'Each shot opens to edit after you film it'}</p>
        </div>
        {lineOpen && changeLine && (() => {
          const i = shot
          // the code word is the owner's own offer: it is changed on the lines screen, not rewritten here
          const parts: LinePart[] = [
            ...(i === 0 && texts.hook.trim() ? [{ key: 'hook', label: 'The hook', text: texts.hook }] : []),
            ...(texts.shots[i]?.trim() ? [{ key: `shot${i + 1}`, label: `Shot ${i + 1}`, text: texts.shots[i]! }] : []),
          ]
          if (!parts.length) return null
          return (
            <LineSheet
              title={`Shot ${i + 1}`}
              parts={parts}
              againLabel="Try a funnier line"
              another={(k, tried) => changeLine.another(k as ShopLineKey, tried)}
              keep={async (k, text, how) => {
                // named before the new skit arrives: a guest's shots are kept under a name that changes with it
                changedShot.current = i
                const why = await changeLine.keep(k as ShopLineKey, text, how)
                if (why) { changedShot.current = null; return why }
                setClips((c) => c.map((b, n) => (n === i ? null : b))); if (clipsKey) void dropClip(clipsKey, i); else changedShot.current = null
                return why
              }}
              onClose={() => setLineOpen(false)}
              onEvent={(how, k) => { if (how !== 'try') ev('sb_line_sheet', { shot: i + 1, how, key: k }) }}
            />
          )
        })()}
      </div>
    )
  }

  if (phase === 'edit') {
    const has = !!clips[sel]
    const primary = !has
      ? { label: `Film shot ${sel + 1}`, onClick: () => void goFilm(sel) }
      : allIn
        ? { label: 'Make my video', onClick: () => void make() }
        : { label: `Keep it. Film shot ${missing + 1}`, onClick: () => void goFilm(missing) }
    return (
      <ShotEditor
        unit="shot" at={sel} strip={allIn || allShots} fresh={fresh}
        shots={[0, 1, 2].map((i) => ({ label: SHOT_ROLE[i]!, say: shotSays(i, texts).map((x) => x.text).join(' '), words: texts.shots[i] ?? '' }))}
        clips={clips} cuts={edit.cuts} words={edit.words} style={style} primary={primary}
        onPick={(i) => { setSel(i); setFresh(false); ev('sb_edit_pick', { n: i + 1 }) }}
        onCut={edit.cutShot} onDelete={deleteShot} onReshoot={reshoot}
        onWords={() => { setPhase('words'); ev('sb_words_open', { n: sel + 1 }) }}
        onPlay={(i) => ev('sb_shot_play', { n: i + 1 })}
        onBack={result ? () => setPhase('ready') : !allIn ? () => void goFilm(missing) : undefined}
      />
    )
  }

  if (phase === 'words') {
    return (
      <WordsEditor
        unit="shot" clip={clips[sel] ?? null} cut={edit.cuts[sel] ?? NO_CUT} line={texts.shots[sel] ?? ''} at={sel} of={3}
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
        <div className="sb-mid top"><div className="sb-cam"><video src={result.url} controls playsInline loop preload="auto" onLoadedMetadata={(e) => { try { e.currentTarget.currentTime = 0.05 } catch { /* the first frame is only a preview */ } }} /></div></div>
        <div className="sb-foot">
          {saveGate
            ? <button type="button" className="sb-btn" onClick={saveGate.onAsk}>{saveGate.label}</button>
            : <button type="button" className="sb-btn" onClick={() => void save()}>{saved ? 'Saved ✓ · save again' : 'Save to your phone'}</button>}
          <ReadyExtras unit="shot" onEdit={() => { const i = Math.min(sel, 2); openEditor(i, 'ready') }} onWords={() => { setAllShots(true); setFresh(false); setPhase('words'); ev('sb_words_open', { n: sel + 1, from: 'ready' }) }} />
          <button type="button" className="sb-quiet" onClick={() => { if (saved && clipsKey) void dropClips(clipsKey); onDone(video) }}>{saved ? 'Done' : 'Not now'}</button>
        </div>
      </div>
    )
  }

  return (
    <div className="sb-screen">
      <div className="sb-head"><h1 className="sb-h1">Your 3 shots <b>are saved here</b></h1><p className="sb-sub">This phone couldn’t put them together with the words. Save the shots and post them as they are, or try again on another phone.</p></div>
      <div className="sb-mid">{clips.map((b, i) => (b ? <button key={i} type="button" className="sb-white" onClick={() => void saveClip(i)}>Save shot {i + 1}</button> : null))}</div>
      <div className="sb-foot"><button type="button" className="sb-quiet" onClick={() => onDone(null)}>Done</button></div>
    </div>
  )
}
