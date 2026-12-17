// One row of the "Customize first" menu (Dec 16 2026, the shorter first
// video): the setting and what it is now; tap to unfold it, change it, and it
// stays on the same screen. Used by /smallbusiness and /realtors.
import type { ReactNode } from 'react'

export function CustomRow({ label, value, open, onToggle, children }: { label: string; value: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="qc-row">
      <button type="button" className="qc-head" aria-expanded={open} onClick={onToggle}>
        <b>{label}</b>
        <span>{value}<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ transform: open ? 'rotate(180deg)' : undefined }}><path d="M6 9l6 6 6-6" /></svg></span>
      </button>
      {open && <div className="qc-body">{children}</div>}
    </div>
  )
}
