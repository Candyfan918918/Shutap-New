// "Customize first" for Shutap for small business (Dec 16 2026): one
// screen, each row unfolds to change it. The flow holds the state; this draws
// the menu and hands every tap back. Kept apart from Flow.tsx so each button
// can be tried on its own.
import { CustomRow } from './CustomRow'
import { CAMERAS, LENGTHS, OFFERS, VOICES, type Camera, type Length, type Offer, type Voice } from '@/lib/shops/shop'

export type ShopPick = { voice: Voice; length: Length; camera: Camera; offer: Offer; offer_text: string }

export type ShopMenuProps = {
  s: ShopPick
  day: string
  promote: string
  /** the open row, or null */
  row: string | null
  onRow: (key: string) => void
  onDay: (v: string) => void
  onPromote: (v: string) => void
  onVoice: (v: Voice) => void
  onLength: (l: Length) => void
  onCamera: (c: Camera) => void
  onOffer: (o: Offer) => void
  onOfferText: (v: string) => void
  /** the phone's speech-to-text for "Anything fun happen today?" */
  mic: { mode: 'idle' | 'listening' | 'type' | 'done' | 'micoff'; loud: boolean; on: boolean; live: string; toggle: () => void }
  onWrite: () => void
  note: string | null
}

export function ShopCustomMenu({ s, day, promote, row, onRow, onDay, onPromote, onVoice, onLength, onCamera, onOffer, onOfferText, mic, onWrite, note }: ShopMenuProps) {
  return (
<div className="sb-screen">
    <div className="sb-head"><h1 className="sb-h1">Customize <b>your video</b></h1><p className="sb-sub">Tap only what you want to change. The rest stays as it is.</p></div>
    <div className="sb-mid top">
      <div className="qc-list">
        <CustomRow label="Anything fun happen today?" value={day.trim() ? 'Added' : 'Not added'} open={row === 'day'} onToggle={() => onRow('day')}>
          <textarea className="sb-input" rows={3} maxLength={600} aria-label="What happened today" placeholder="A customer…" value={mic.mode === 'listening' ? mic.live : day} readOnly={mic.mode === 'listening'} onChange={(e) => onDay(e.target.value)} />
          {mic.mode === 'micoff'
            ? <p className="sb-note" style={{ textAlign: 'left', margin: 0 }}>Your mic is off for this page. Type it instead.</p>
            : <button type="button" className="sb-white" style={{ alignSelf: 'flex-start', minHeight: 44 }} onClick={mic.toggle}>{mic.mode === 'listening' ? (mic.loud ? 'I hear you. Tap when you’re done' : mic.on ? 'Mic is on. Go ahead.' : 'Turning on your mic…') : 'Talk instead'}</button>}
          <span className="sb-note" style={{ textAlign: 'left', margin: 0 }}>Crazy customer? Weird order? Leave it empty and we’ll surprise you.</span>
        </CustomRow>
        <CustomRow label="Anything to promote today?" value={promote.trim() ? promote.trim().slice(0, 22) : 'Nothing'} open={row === 'promote'} onToggle={() => onRow('promote')}>
          <input className="sb-input" value={promote} maxLength={120} aria-label="What to promote today" placeholder="Something new, a special, an event" onChange={(e) => onPromote(e.target.value)} />
        </CustomRow>
        <CustomRow label="Kind of funny" value={VOICES.find((v) => v.key === s.voice)!.name} open={row === 'voice'} onToggle={() => onRow('voice')}>
          <div className="sb-pills" role="group" aria-label="Kind of funny">{VOICES.map((v) => <button key={v.key} type="button" className="sb-pill" aria-pressed={s.voice === v.key} onClick={() => onVoice(v.key)}>{v.name}</button>)}</div>
        </CustomRow>
        <CustomRow label="Length" value={`${s.length} sec`} open={row === 'length'} onToggle={() => onRow('length')}>
          <div className="sb-pills" role="group" aria-label="Length">{LENGTHS.map((l) => <button key={l} type="button" className="sb-pill" aria-pressed={s.length === l} onClick={() => onLength(l)}>{l} sec</button>)}</div>
        </CustomRow>
        <CustomRow label="Who’s on camera" value={CAMERAS.find((c) => c.key === s.camera)!.name} open={row === 'camera'} onToggle={() => onRow('camera')}>
          <div className="sb-pills" role="group" aria-label="Who’s on camera">{CAMERAS.map((c) => <button key={c.key} type="button" className="sb-pill" aria-pressed={s.camera === c.key} onClick={() => onCamera(c.key)}>{c.name}</button>)}</div>
        </CustomRow>
        <CustomRow label="Code word" value={OFFERS.find((o) => o.key === s.offer)!.name} open={row === 'code'} onToggle={() => onRow('code')}>
          <p className="sb-note" style={{ textAlign: 'left', margin: 0 }}>Customers say it when they come in, so you see who the video brought in.</p>
          <div className="sb-pills" role="group" aria-label="Code word">{OFFERS.map((o) => <button key={o.key} type="button" className="sb-pill" aria-pressed={s.offer === o.key} onClick={() => onOffer(o.key)}>{o.name}</button>)}</div>
          {s.offer !== 'none' && <input className="sb-input" value={s.offer_text} maxLength={80} aria-label={s.offer === 'promotion' ? 'What’s the promotion?' : 'What do they get for free?'} placeholder={s.offer === 'promotion' ? 'What’s the promotion? 10% off…' : 'What do they get? a free…'} onChange={(e) => onOfferText(e.target.value)} />}
        </CustomRow>
      </div>
      {note && <p className="sb-err">{note}</p>}
    </div>
    <div className="sb-foot">
      <button type="button" className="sb-btn" disabled={mic.mode === 'listening' || (s.offer !== 'none' && !s.offer_text.trim())} onClick={onWrite}>Write my skits</button>
      {s.offer !== 'none' && !s.offer_text.trim() && <p className="sb-note">Say what the code word gets them, or pick “No code word”.</p>}
    </div>
  </div>
  )
}
