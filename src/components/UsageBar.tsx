/* The usage bar: what's left of the plan, always visible to a signed-in
 * person — a card in the header menu and one on the profile. Nov 6 2026
 * (Candy): pay to create, never to use. Dec 17 2026: only videos are
 * counted and shown (small business and realtor as one). */
import { useEffect, useState } from 'react'
import { useServerFn } from '@tanstack/react-start'
import { myUsage, type MyUsage } from '@/lib/bits.functions'
import { PLANS, usd } from '@/lib/pricing'

/** `refreshKey`: a value that changes when the numbers should be read again
 *  (Nov 9 2026: the account menu passes its open state, so a bit written in
 *  this visit, or a new day, shows the moment the menu opens). */
export function useMyUsage(enabled: boolean, refreshKey?: unknown): MyUsage | null {
  const fn = useServerFn(myUsage)
  const [u, setU] = useState<MyUsage | null>(null)
  useEffect(() => {
    if (!enabled) return
    let live = true
    fn({ data: {} }).then((r) => live && setU(r)).catch(() => {})
    return () => { live = false }
  }, [enabled, fn, refreshKey])
  return u
}

/** The usage card in the account menu. Dec 17 2026 (Candy): the plan is
 *  videos only: one meter, small business and realtor together (never told
 *  apart), Free 3 in total, paid 1 a day. Bits, realtor kits and toasts are
 *  no longer shown here. */
export const USAGE_COLOR = '#c1216b'

/** "3 of 3 left", for the meter; null when nothing is counted (Pro). */
export function videosLeft(u: MyUsage): { left: number; cap: number; when: string } | null {
  if (u.videos.cap === null) return null
  return { left: Math.max(0, u.videos.cap - u.videos.used), cap: u.videos.cap, when: u.videos.period === 'ever' ? 'in total' : 'today' }
}

export function UsageMini({ u, dark = false }: { u: MyUsage; dark?: boolean }) {
  const ink = dark ? '#ffffff' : '#111111'
  const muted = dark ? '#b5b5b5' : '#6b6b6b'
  const track = dark ? 'rgba(255,255,255,.12)' : '#f1e6eb'
  const plan = u.tier === 'pro' ? 'Pro' : u.tier === 'basic' ? 'Basic' : 'Free'
  const v = videosLeft(u)
  const pct = v === null ? 100 : Math.max(0, Math.min(100, Math.round((v.left / Math.max(1, v.cap)) * 100)))
  const label = v === null ? 'videos' : v.cap === 1 ? 'video' : 'videos'
  return (
    <div style={{ display: 'grid', gap: 8, minWidth: 0, fontFamily: "'Sora',system-ui,sans-serif" }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: ink }}>{plan} plan</span>
        <span style={{ fontSize: 11.5, color: muted }}>{v === null ? 'unlimited' : 'what\u2019s left'}</span>
      </div>
      <div role="img" aria-label={v === null ? 'videos: unlimited' : `${label} ${v.when}: ${v.left} of ${v.cap} left`} style={{ height: 8, borderRadius: 999, background: track, overflow: 'hidden', position: 'relative' }}>
        {/* filled = what's left, like a credit bar draining as it's used */}
        <span style={{ position: 'absolute', inset: 0, width: `${pct}%`, background: USAGE_COLOR, opacity: v === null ? 0.35 : 1, borderRadius: 999, transition: 'width .3s' }} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: muted, minWidth: 0 }}>
        <span aria-hidden style={{ width: 8, height: 8, borderRadius: 999, background: USAGE_COLOR, flex: 'none' }} />
        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}{v === null ? '' : <span style={{ opacity: 0.8 }}> · {v.when}</span>}</span>
        <b style={{ flex: 'none', color: v?.left === 0 ? '#b3261e' : ink, fontWeight: 600 }}>{v === null ? '\u221e' : `${v.left} of ${v.cap} left`}</b>
      </div>
      {u.tier === 'free' && <div style={{ fontSize: 12, lineHeight: 1.4, color: muted, whiteSpace: 'normal' }}>paid plan: <b style={{ color: ink, fontWeight: 600 }}>1 new video every day</b></div>}
    </div>
  )
}

function Row({ label, used, cap, note }: { label: string; used: number; cap: number | null; note?: string }) {
  const pct = cap === null ? 0 : Math.min(100, Math.round((used / Math.max(1, cap)) * 100))
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, gap: 8 }}>
        <span>{label}</span>
        <b>{cap === null ? 'unlimited' : `${used} / ${cap}`}{note ? <span style={{ fontWeight: 500, color: '#8f898d' }}> · {note}</span> : null}</b>
      </div>
      {cap !== null && (
        <div style={{ height: 6, borderRadius: 999, background: '#f0d6e0', overflow: 'hidden' }}>
          <div style={{ width: `${pct}%`, height: '100%', background: pct >= 100 ? '#b3261e' : '#c1216b', transition: 'width .3s' }} />
        </div>
      )}
    </div>
  )
}

/** The profile card. */
export function UsageCard({ usage }: { usage: MyUsage }) {
  return (
    <section className="fd-post" aria-label="Usage" style={{ gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 16 }}>Your plan</h2>
        <span style={{ fontSize: 12.5, color: '#8f898d' }}>
          {usage.tier === 'free' ? 'Free' : usage.tier === 'basic' ? `Basic · ${usd(PLANS.basic.amount)}/mo` : usage.tier === 'pro' ? `Pro · ${usd(PLANS.pro.amount)}/mo` : ''}
        </span>
      </div>
      <Row label={usage.videos.period === 'ever' ? `Free videos (${usage.videos.cap} in total)` : 'New video today'} used={usage.videos.used} cap={usage.videos.cap} />
      <p style={{ margin: 0, fontSize: 12.5, color: '#8f898d' }}>
        {usage.tier === 'free' ? 'Your free videos don\u2019t reset. A paid plan is 1 new video every day.' : usage.videos.cap === null ? 'Make as many videos as you like.' : '1 new video every day. A new one unlocks at midnight Pacific; an unused day doesn\u2019t carry over.'} Every video you made is in My creations.
      </p>
    </section>
  )
}
