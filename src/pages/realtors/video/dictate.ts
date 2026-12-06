// Shutap for Realtors, the video product (Dec 5 2026, slice 4): "Tap and say
// it". The phone's own speech-to-text, the same way the small-business
// "Anything fun happen today?" screen uses it. On iPhone it stops itself
// after a short quiet, so until the agent taps stop it is started again and
// what was already heard is kept. The words show as they are heard, and the
// bars move only when the phone reports sound: that is the proof it works.
// Nothing is recorded or sent by Shutap here; the words land in the text box.
import { useCallback, useEffect, useRef, useState } from 'react'

type Recognizer = { start: () => void; stop: () => void; onresult: ((e: any) => void) | null; onend: (() => void) | null; onerror: ((e: any) => void) | null; onaudiostart: (() => void) | null; onsoundstart: (() => void) | null; onsoundend: (() => void) | null; onspeechstart: (() => void) | null; onspeechend: (() => void) | null; lang: string; interimResults: boolean; continuous: boolean }
function recognizer(): Recognizer | null {
  const w = window as any
  const R = w.SpeechRecognition ?? w.webkitSpeechRecognition
  if (!R) return null
  try { return new R() as Recognizer } catch { return null }
}

export type DictationEnd = 'heard' | 'silent' | 'blocked' | 'unsupported'
export type Dictation = {
  listening: boolean
  /** the words so far, while listening */
  live: string
  /** the phone hears sound right now */
  loud: boolean
  /** the mic is open */
  on: boolean
  /** start listening, or stop and hand over what was heard */
  toggle: () => void
}

/** `onEnd` is told how it ended, with the words when there are any. */
export function useDictation(onEnd: (how: DictationEnd, text: string) => void, max = 600): Dictation {
  const [listening, setListening] = useState(false)
  const [live, setLive] = useState('')
  const [loud, setLoud] = useState(false)
  const [on, setOn] = useState(false)
  const rec = useRef<Recognizer | null>(null)
  const stopped = useRef(false)
  const done = useRef(onEnd)
  done.current = onEnd
  useEffect(() => () => { stopped.current = true; try { rec.current?.stop() } catch { /* noop */ } }, [])

  const toggle = useCallback(() => {
    if (rec.current && !stopped.current) { stopped.current = true; try { rec.current.stop() } catch { /* noop */ } return }
    stopped.current = false
    const kept: string[] = []
    let tries = 0
    let blocked = false
    const began = Date.now()
    const end = (how: DictationEnd) => {
      rec.current = null
      stopped.current = true
      setListening(false); setLive(''); setLoud(false); setOn(false)
      done.current(how, how === 'heard' ? kept.join(' ').replace(/\s+/g, ' ').trim().slice(0, max) : '')
    }
    const listen = () => {
      const r = recognizer()
      if (!r) { end('unsupported'); return }
      rec.current = r
      r.lang = 'en-US'; r.interimResults = true; r.continuous = true
      let said = ''
      let part = ''
      r.onaudiostart = () => setOn(true)
      r.onsoundstart = () => setLoud(true)
      r.onspeechstart = () => setLoud(true)
      r.onsoundend = () => setLoud(false)
      r.onspeechend = () => setLoud(false)
      r.onresult = (e) => {
        said = ''; part = ''
        for (const x of Array.from(e.results as ArrayLike<any>)) { const t = x[0]?.transcript ?? ''; if (x.isFinal) said += ' ' + t; else part += ' ' + t }
        setOn(true); setLoud(true)
        setLive([...kept, said, part].join(' ').replace(/\s+/g, ' ').trim())
      }
      r.onerror = (e) => {
        const why = String(e?.error ?? '')
        if (why === 'not-allowed' || why === 'service-not-allowed' || why === 'audio-capture') { blocked = true; end('blocked') }
      }
      r.onend = () => {
        if (blocked) return
        const got = (said + ' ' + part).trim()
        if (got) kept.push(got)
        if (!stopped.current && tries < 8 && Date.now() - began < 60000) { tries += 1; try { listen(); return } catch { /* fall through */ } }
        end(kept.join(' ').trim() ? 'heard' : 'silent')
      }
      r.start()
    }
    try { listen(); if (rec.current) setListening(true) } catch { end('unsupported') }
  }, [max])

  return { listening, live, loud, on, toggle }
}
