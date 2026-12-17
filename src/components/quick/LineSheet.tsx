// "Change this line" on the camera (slice 5, Dec 16 2026). Candy: keep it,
// as a pop-up on screen. Used by small business and realtors in "Shoot now":
// a sheet over the camera with the line as it is, "Try a funnier line"
// (up to three other versions, tap one to use it) and "Type my own". The
// camera stays on behind it. What a product's lines are, how another version
// is written and how a line is kept are the product's own: they come in as
// props, so the sheet itself calls no server.
import { useState } from 'react'

export type LinePart = { key: string; label: string; text: string }
export type LineSheetProps = {
  /** what this shot is called on the sheet: "Shot 2", "Take 1" */
  title: string
  /** the lines this shot says; most shots have one, a small-business first shot has the hook too */
  parts: LinePart[]
  /** "Try a funnier line", or "Try another way" in a calm tone */
  againLabel: string
  /** up to three other versions of one line, or a sentence for the owner when none came */
  another: (key: string, tried: string[]) => Promise<{ options: string[] } | { note: string }>
  /** keep a line: null when it is kept, or a sentence saying why not */
  keep: (key: string, text: string, how: 'edit' | 'funnier') => Promise<string | null>
  onClose: () => void
  /** for the admin page: 'try' on each "Try a funnier line", 'another' or 'edit' when a line is kept */
  onEvent?: (how: 'try' | 'another' | 'edit', key: string) => void
}

export function LineSheet({ title, parts, againLabel, another, keep, onClose, onEvent }: LineSheetProps) {
  const [key, setKey] = useState(parts[0]?.key ?? '')
  const part = parts.find((p) => p.key === key) ?? parts[0]
  const [options, setOptions] = useState<string[] | null>(null)
  const [tried, setTried] = useState<string[]>([])
  const [typing, setTyping] = useState<string | null>(null)
  const [busy, setBusy] = useState<'try' | 'keep' | null>(null)
  const [note, setNote] = useState<string | null>(null)
  if (!part) return null

  const pick = (k: string) => { if (busy) return; setKey(k); setOptions(null); setTried([]); setTyping(null); setNote(null) }

  async function tryAnother() {
    if (!part || busy) return
    setBusy('try'); setNote(null); setTyping(null)
    onEvent?.('try', part.key)
    const r = await another(part.key, tried).catch(() => ({ note: 'No other version came back. Try again, or type your own.' }))
    setBusy(null)
    if ('options' in r) { setOptions(r.options); setTried((t) => [...t, ...r.options].slice(-12)); return }
    setNote(r.note)
  }

  async function use(text: string, how: 'edit' | 'funnier') {
    if (!part || busy) return
    const clean = text.replace(/\s+/g, ' ').trim()
    if (!clean) { setNote('Type a line first.'); return }
    if (clean === part.text.trim()) { onClose(); return }
    setBusy('keep'); setNote(null)
    const why = await keep(part.key, clean, how).catch(() => 'That didn’t save. Try again.')
    setBusy(null)
    if (why) { setNote(why); return }
    onEvent?.(how === 'edit' ? 'edit' : 'another', part.key)
    onClose()
  }

  return (
    <div className="ql-back" role="dialog" aria-modal="true" aria-label={`Change ${title}’s line`} onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <div className="ql-sheet">
        <div className="ql-top">
          <b>Change this line</b>
          <button type="button" className="ql-x" aria-label="Close" disabled={!!busy} onClick={onClose}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        {parts.length > 1 && (
          <div className="ql-parts" role="group" aria-label="Which line">
            {parts.map((p) => <button key={p.key} type="button" aria-pressed={p.key === part.key} onClick={() => pick(p.key)}>{p.label}</button>)}
          </div>
        )}
        <p className="ql-label">{parts.length > 1 ? part.label : title}, as it is</p>
        <p className="ql-now">{part.text}</p>

        {typing === null ? (
          <>
            <button type="button" className="sb-btn ql-main" disabled={!!busy} onClick={() => void tryAnother()}>{busy === 'try' ? 'Writing…' : options ? 'Try more' : againLabel}</button>
            {options && (
              <div className="ql-options">
                {options.map((o) => <button key={o} type="button" className="ql-option" disabled={!!busy} onClick={() => void use(o, 'funnier')}><span>{o}</span><i>Use this</i></button>)}
              </div>
            )}
            <button type="button" className="sb-white ql-type" disabled={!!busy} onClick={() => { setTyping(part.text); setNote(null) }}>Type my own</button>
          </>
        ) : (
          <>
            <textarea className="sb-input ql-input" rows={3} maxLength={200} value={typing} autoFocus aria-label="Your line" onChange={(e) => setTyping(e.target.value)} />
            <button type="button" className="sb-btn ql-main" disabled={!!busy} onClick={() => void use(typing, 'edit')}>{busy === 'keep' ? 'Checking…' : 'Use my line'}</button>
            <button type="button" className="sb-quiet" disabled={!!busy} onClick={() => setTyping(null)}>Back</button>
          </>
        )}
        {note && <p className="sb-err" role="alert">{note}</p>}
        {typing === null && <button type="button" className="sb-quiet" disabled={!!busy} onClick={onClose}>Keep this line</button>}
      </div>
    </div>
  )
}
