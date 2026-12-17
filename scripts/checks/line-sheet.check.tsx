// @ts-nocheck: run with tsx, not type-checked with the app
// Clicks every button of the "Change this line" pop-up in a simulated browser
// and checks that each one does what it says. Run from the repo root:
//   npm install --no-save jsdom@25 @testing-library/react@16 @testing-library/dom@10
//   npx tsx --tsconfig tsconfig.json --test scripts/checks/line-sheet.check.tsx
// (kept out of the regular test run: those three are not project dependencies)
import { JSDOM } from 'jsdom'
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://shutap.com/' })
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Node: dom.window.Node, IS_REACT_ACT_ENVIRONMENT: true })
import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import React, { useState } from 'react'
const { render, screen, fireEvent, cleanup, act } = await import('@testing-library/react')
const { LineSheet } = await import('../../src/components/quick/LineSheet.tsx')

afterEach(() => cleanup())
const btn = (name: string | RegExp) => screen.getByRole('button', { name })
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)) })

/** The sheet wired the way a camera wires it: lines kept in state, every call recorded. */
function Harness({ log, parts, refuse = null, none = false }: { log: string[]; parts: { key: string; label: string; text: string }[]; refuse?: string | null; none?: boolean }) {
  const [lines, setLines] = useState(parts)
  const [open, setOpen] = useState(true)
  return (
    <div>
      <p data-testid="lines">{lines.map((l) => `${l.key}=${l.text}`).join('|')}</p>
      {open ? <LineSheet
        title="Shot 1" parts={lines} againLabel="Try a funnier line"
        another={async (k, tried) => { log.push(`another:${k}:${tried.length}`); return none ? { note: 'No other version came back.' } : { options: [`${k} A${tried.length}`, `${k} B${tried.length}`, `${k} C${tried.length}`] } }}
        keep={async (k, text, how) => { log.push(`keep:${k}:${how}:${text}`); if (refuse) return refuse; setLines((ls) => ls.map((l) => (l.key === k ? { ...l, text } : l))); return null }}
        onClose={() => { log.push('close'); setOpen(false) }}
        onEvent={(how, k) => log.push(`event:${how}:${k}`)}
      /> : <p>closed</p>}
    </div>
  )
}

test('try a funnier line, try more, use one', async () => {
  const log: string[] = []
  render(<Harness log={log} parts={[{ key: 'line', label: 'Your line', text: 'Just listed.' }]} />)
  assert.ok(screen.getByText('Just listed.'))
  fireEvent.click(btn('Try a funnier line')); await flush()
  assert.ok(btn(/line A0/)); assert.ok(btn('Try more'))
  fireEvent.click(btn('Try more')); await flush()
  assert.ok(btn(/line A3/), 'the versions already shown are passed as tried')
  fireEvent.click(btn(/line B3/)); await flush()
  assert.equal(screen.getByTestId('lines').textContent, 'line=line B3')
  assert.ok(screen.getByText('closed'))
  assert.deepEqual(log, ['event:try:line', 'another:line:0', 'event:try:line', 'another:line:3', 'keep:line:funnier:line B3', 'event:another:line', 'close'])
})

test('type my own, back, and use my line', async () => {
  const log: string[] = []
  render(<Harness log={log} parts={[{ key: 'line', label: 'Your line', text: 'Just listed.' }]} />)
  fireEvent.click(btn('Type my own'))
  fireEvent.click(btn('Back'))
  assert.ok(btn('Try a funnier line'), 'Back returns to the choices')
  fireEvent.click(btn('Type my own'))
  const box = screen.getByRole('textbox', { name: 'Your line' }) as HTMLTextAreaElement
  assert.equal(box.value, 'Just listed.')
  fireEvent.change(box, { target: { value: '  Just   listed.  Bring snacks. ' } })
  fireEvent.click(btn('Use my line')); await flush()
  assert.equal(screen.getByTestId('lines').textContent, 'line=Just listed. Bring snacks.')
  assert.deepEqual(log, ['keep:line:edit:Just listed. Bring snacks.', 'event:edit:line', 'close'])
})

test('the same words, or an empty box, keep nothing', async () => {
  const log: string[] = []
  render(<Harness log={log} parts={[{ key: 'line', label: 'Your line', text: 'Just listed.' }]} />)
  fireEvent.click(btn('Type my own'))
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '   ' } })
  fireEvent.click(btn('Use my line')); await flush()
  assert.ok(screen.getByText('Type a line first.'))
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Just listed.' } })
  fireEvent.click(btn('Use my line')); await flush()
  assert.deepEqual(log, ['close'])
})

test('a refused line says why and stays open', async () => {
  const log: string[] = []
  render(<Harness log={log} refuse="That line needs a change: a 5-second shot fits at most 13 spoken words." parts={[{ key: 'line', label: 'Your line', text: 'Just listed.' }]} />)
  fireEvent.click(btn('Type my own'))
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'A much longer line' } })
  fireEvent.click(btn('Use my line')); await flush()
  assert.ok(screen.getByRole('alert').textContent?.includes('13 spoken words'))
  assert.ok(screen.getByRole('textbox'), 'still open, with their words')
  assert.ok(!log.includes('close') && !log.some((l) => l.startsWith('event:edit')))
})

test('no new version: a note, and typing still works', async () => {
  const log: string[] = []
  render(<Harness log={log} none parts={[{ key: 'line', label: 'Your line', text: 'Just listed.' }]} />)
  fireEvent.click(btn('Try a funnier line')); await flush()
  assert.ok(screen.getByRole('alert').textContent?.includes('No other version'))
  assert.ok(btn('Type my own'))
})

test('two lines (a first shot with its hook): switch, then change the hook', async () => {
  const log: string[] = []
  render(<Harness log={log} parts={[{ key: 'hook', label: 'The hook', text: 'POV: solo' }, { key: 'shot1', label: 'Shot 1', text: 'Owner? Me.' }]} />)
  assert.equal(btn('The hook').getAttribute('aria-pressed'), 'true')
  fireEvent.click(btn('Shot 1'))
  assert.equal(btn('Shot 1').getAttribute('aria-pressed'), 'true')
  assert.ok(screen.getByText('Owner? Me.'))
  fireEvent.click(btn('The hook'))
  fireEvent.click(btn('Try a funnier line')); await flush()
  fireEvent.click(btn(/hook A0/)); await flush()
  assert.equal(screen.getByTestId('lines').textContent, 'hook=hook A0|shot1=Owner? Me.')
})

test('close and keep this line change nothing', async () => {
  for (const name of ['Close', 'Keep this line']) {
    const log: string[] = []
    render(<Harness log={log} parts={[{ key: 'line', label: 'Your line', text: 'Just listed.' }]} />)
    fireEvent.click(btn(name))
    assert.deepEqual(log, ['close'])
    cleanup()
  }
})
