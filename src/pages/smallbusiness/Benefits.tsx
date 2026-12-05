// What Shutap does for an owner's videos: ten short benefits, each with a small
// line drawing. Shown on a phone under the first screen and on a computer
// under the introduction. The words live in src/lib/shops/page-copy.ts.
import type { ReactNode } from 'react'
import { SB_BENEFITS, SB_BENEFITS_HEAD } from '@/lib/shops/page-copy'

const ICONS: Record<string, ReactNode> = {
  story: <><path d="M4 5.5h16v10H10l-4 3.5v-3.5H4z" /><path d="M8 9.5h8M8 12h5" /></>,
  tone: <><path d="M5 7h14M5 12h14M5 17h14" /><circle cx="9" cy="7" r="2" fill="#fff" /><circle cx="15" cy="12" r="2" fill="#fff" /><circle cx="8" cy="17" r="2" fill="#fff" /></>,
  prompt: <><rect x="6" y="3" width="12" height="18" rx="2.5" /><path d="M9 8h6M9 11h6M9 14h3.5" /></>,
  team: <><circle cx="9" cy="9" r="3" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0" /><circle cx="17" cy="10" r="2.3" /><path d="M16 14.6a4.3 4.3 0 0 1 4.6 4.4" /></>,
  daily: <><rect x="4" y="5.5" width="16" height="14" rx="2.5" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /><path d="M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01" strokeWidth="2.6" /></>,
  edit: <><rect x="3.5" y="8" width="7" height="8" rx="1.5" /><rect x="13.5" y="8" width="7" height="8" rx="1.5" /><path d="M10.5 12h3" /><path d="M12 4.5v2M12 17.5v2" /></>,
  card: <><rect x="5" y="3.5" width="14" height="17" rx="2.5" /><circle cx="12" cy="9.5" r="2.6" /><path d="M8.5 15h7M10 17.5h4" /></>,
  short: <><circle cx="12" cy="13" r="7" /><path d="M12 9.5V13l2.5 1.6" /><path d="M9.5 3.5h5" /></>,
  lock: <><rect x="5.5" y="10.5" width="13" height="9.5" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></>,
  free: <><rect x="4" y="10" width="16" height="10" rx="2" /><path d="M3 7h18v3H3zM12 7v13" /><path d="M12 7c-1.5-3.5-5.5-3-5 0M12 7c1.5-3.5 5.5-3 5 0" /></>,
}

export function Benefits({ id = 'benefits' }: { id?: string }) {
  return (
    <section id={id} className="sbb" aria-labelledby={id + '-h'}>
      <p className="sbb-eye">WHY OWNERS USE IT</p>
      <h2 id={id + '-h'}>{SB_BENEFITS_HEAD}</h2>
      <ul>
        {SB_BENEFITS.map((b) => (
          <li key={b.title}>
            <span aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{ICONS[b.icon]}</svg></span>
            <div><h3>{b.title}</h3><p>{b.line}</p></div>
          </li>
        ))}
      </ul>
    </section>
  )
}
