import { Link } from "@tanstack/react-router";
import { Words } from '@/components/motion'
import { Breadcrumbs } from '@/components/seo/Breadcrumbs'
import { TryItBox } from '@/components/seo/TryItBox'
import { BitSurface } from '@/pages/home/bit/BitSurface'
import { RealtorEmbed } from '@/components/seo/RealtorEmbed'
import { productFor } from '@/lib/seo/product-for'
import { ToastsEmbed } from '@/components/seo/ToastsEmbed'
import { FUNNIEST_WRITER } from '@/lib/seo/writer-copy'
import { WriterBar } from '@/components/seo/WriterBar'
import { SmallBusinessEmbed } from '@/components/seo/SmallBusinessEmbed'
import { isSmallBusinessContent } from '@/lib/smallbusiness/is-small-business'
import { useSmallBusinessOpen } from '@/hooks/use-smallbusiness-open'
import type { Crumb } from '@/lib/seo/breadcrumbs'
import type { FunniestEntry, FunniestSource } from '@/lib/seo/funniest'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "2012" | "May 2012" | "May 1, 2012" from YYYY[-MM[-DD]], no timezone math. */
export function fmtDate(d: string): string {
  const [y, m, day] = d.split('-')
  if (!m) return y
  const month = MONTHS[Number(m) - 1] ?? m
  return day ? `${month} ${Number(day)}, ${y}` : `${month} ${y}`
}

function sourceDate(s: FunniestSource): string {
  if (s.date) return fmtDate(s.date)
  if (s.accessed) return `accessed ${fmtDate(s.accessed)}`
  return ''
}

const INK = '#0b080f'
const MUTED = '#443c42'
const BRAND = '#8e1c4c'
const CARD = {
  background: '#ffffff',
  border: '1px solid rgba(11,8,15,.10)',
  borderRadius: 18,
} as const

const h2Style = {
  fontFamily: "'Sora', system-ui, sans-serif",
  fontSize: 'clamp(20px, 2.6vw, 24px)',
  fontWeight: 600,
  letterSpacing: '-0.02em',
  margin: '0 0 14px',
  color: INK,
} as const

const label = {
  display: 'block',
  fontSize: 13,
  fontWeight: 600,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: MUTED,
  margin: '14px 0 4px',
} as const

export function FunniestPage({
  entry,
  breadcrumbs,
  others,
}: {
  entry: FunniestEntry
  breadcrumbs: Crumb[]
  others: { href: string; label: string }[]
}) {
  const updated = entry.updated ?? entry.published
  const product = productFor(entry)
  const realtor = product.kind === 'realtors'
  const toasts = product.kind === 'toasts' ? product : null
  // a funniest page about small business gets the business-name box once /smallbusiness is open (Nov 21 2026)
  const sbPage = !realtor && !toasts && (entry.product === 'smallbusiness' || isSmallBusinessContent(entry.slug, entry.h1))
  const sbOpen = useSmallBusinessOpen()
  const sb = sbPage && !!sbOpen
  const basis = entry.sources.filter((s) => s.kind === 'ranking' || s.kind === 'profile').slice(0, 3)
  return (
    <main
      style={{
        minHeight: '100vh',
        background: 'transparent',
        color: INK,
        fontFamily: "'Sora', system-ui, sans-serif",
        padding: 'clamp(48px, 8vw, 96px) clamp(20px, 5vw, 40px)',
      }}
    >
      <article style={{ maxWidth: 720, margin: '0 auto', lineHeight: 1.65 }}>
        <Breadcrumbs trail={breadcrumbs} />

        <Words
          as="h1"
          key={entry.h1}
          style={{
            fontFamily: "'Sora', system-ui, sans-serif",
            fontSize: 'clamp(32px, 6vw, 52px)',
            fontWeight: 800,
            letterSpacing: '-0.03em',
            lineHeight: 1.1,
            margin: '0 0 28px',
            color: BRAND,
          }}
        >
          {entry.h1}
        </Words>

        <div
          style={{
            ...CARD,
            padding: '24px 26px',
            margin: '0 0 20px',
            boxShadow: '0 12px 30px -24px rgba(20,16,22,.3)',
          }}
        >
          <p
            style={{
              fontFamily: "'Newsreader', Georgia, serif",
              fontSize: 'clamp(20px, 2.6vw, 24px)',
              lineHeight: 1.5,
              margin: 0,
            }}
          >
            {entry.answer}
          </p>
          <p style={{ fontSize: 14, color: MUTED, margin: '14px 0 0' }}>
            Updated <time dateTime={updated}>{fmtDate(updated)}</time>
            {basis.length > 0 && (
              <>
                {' · '}Based on{' '}
                {basis.map((s, i) => (
                  <span key={s.url}>
                    {i > 0 ? (i === basis.length - 1 ? ' and ' : ', ') : ''}
                    <a href={s.url} rel="noopener" target="_blank" style={{ color: MUTED }}>
                      {s.publisher}
                    </a>
                    {s.date ? ` (${fmtDate(s.date)})` : ''}
                  </span>
                ))}
              </>
            )}
          </p>
        </div>

        <p style={{ fontSize: 17, margin: '0 0 32px' }}>{entry.capsule}</p>

        <div style={{ margin: '0 0 44px' }}>
          {toasts ? <ToastsEmbed page={`funniest/${entry.slug}`} target={toasts} /> : realtor ? <RealtorEmbed page={`funniest/${entry.slug}`} /> : (sbPage ? <SmallBusinessEmbed page={`funniest/${entry.slug}`} fallback={<BitSurface embed={{ page: `funniest/${entry.slug}`, ...FUNNIEST_WRITER, drive: true, slim: true }} />} /> : <BitSurface embed={{ page: `funniest/${entry.slug}`, ...FUNNIEST_WRITER, drive: true, slim: true }} />)}
        </div>

        <section style={{ marginBottom: 40 }}>
          <h2 style={h2Style}>The pick: {entry.pick.name}</h2>
          <p style={{ fontSize: 15, color: MUTED, margin: '0 0 8px' }}>{entry.pick.role}</p>
          <p style={{ fontSize: 17, margin: 0 }}>{entry.pick.why}</p>
        </section>

        {entry.runnersUp.length > 0 && (
          <section style={{ marginBottom: 40 }}>
            <h2 style={h2Style}>Also in the running</h2>
            <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8, fontSize: 17 }}>
              {entry.runnersUp.map((p) => (
                <li key={p.name}>
                  <strong>{p.name}</strong>
                  <span style={{ color: MUTED }}> ({p.role})</span>: {p.why}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section style={{ marginBottom: 40 }}>
          <h2 style={h2Style}>What made them funny</h2>
          {entry.style.map((para, i) => (
            <p key={i} style={{ fontSize: 17, margin: '0 0 14px' }}>
              {para}
            </p>
          ))}
        </section>

        <section style={{ marginBottom: 40 }}>
          <h2 style={h2Style}>Techniques to take into your videos and sets</h2>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 18 }}>
            {entry.techniques.map((t, i) => (
              <li key={t.name} style={{ ...CARD, padding: '20px 22px' }}>
                <h3 style={{ fontSize: 19, fontWeight: 700, margin: 0, color: INK }}>
                  {i + 1}. {t.name}
                </h3>
                <span style={label}>What they did</span>
                <p style={{ fontSize: 16, margin: 0 }}>{t.whatTheyDid}</p>
                <span style={label}>Why it works</span>
                <p style={{ fontSize: 16, margin: 0 }}>{t.whyItWorks}</p>
                <span style={label}>Example (an original line)</span>
                <p
                  style={{
                    fontFamily: "'Newsreader', Georgia, serif",
                    fontSize: 18,
                    margin: 0,
                    paddingLeft: 12,
                    borderLeft: `3px solid ${BRAND}`,
                  }}
                >
                  {t.example}
                </p>
                <span style={label}>Try it</span>
                <p style={{ fontSize: 16, margin: 0 }}>{t.tryIt}</p>
                <a
                  href="#bit-write"
                  onClick={(e) => {
                    e.preventDefault()
                    const id = `${entry.slug}:${t.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`
                    window.dispatchEvent(new CustomEvent('shutap:move', { detail: { id, name: t.name } }))
                    void import('@/lib/tracking').then((m) => m.trackEvent('move_clicked', { page: `funniest/${entry.slug}`, technique: id })).catch(() => {})
                    document.getElementById('bit-write')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    window.setTimeout(() => (document.querySelector('#bit-story, .bt-box .bt-etext') as HTMLElement | null)?.focus({ preventScroll: true }), 500)
                  }}
                  style={{ alignSelf: 'flex-start', marginTop: 4, color: BRAND, fontWeight: 600, fontSize: 15, textDecoration: 'none' }}
                >
                  Use this move on your bit ↑
                </a>
              </li>
            ))}
          </ol>
        </section>

        {entry.checkNote && (
          <section style={{ marginBottom: 40 }}>
            <h2 style={h2Style}>Before you quote them</h2>
            <p style={{ fontSize: 17, margin: 0 }}>{entry.checkNote}</p>
          </section>
        )}

        {entry.faq.length > 0 && (
          <section style={{ marginBottom: 40 }}>
            <h2 style={h2Style}>Questions people ask</h2>
            <dl style={{ margin: 0, display: 'grid', gap: 18 }}>
              {entry.faq.map((f) => (
                <div key={f.q}>
                  <dt style={{ fontSize: 17, fontWeight: 700, margin: '0 0 4px' }}>{f.q}</dt>
                  <dd style={{ fontSize: 16, margin: 0 }}>{f.a}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <TryItBox page={`funniest/${entry.slug}`} heading={toasts ? `Try these techniques in your ${toasts.occasionLabel}` : realtor ? 'Try these techniques on your listing' : sb ? 'Try these techniques on your business' : 'Try these techniques on your own bit'} anchor realtor={realtor} toast={!!toasts} smallbusiness={sb} />
        <WriterBar page={`funniest/${entry.slug}`} label={toasts ? 'Your stories. Your toast, funnier.' : realtor ? 'Paste a listing. Get the video script and posts.' : sb ? 'A funny video about your business, filmed on your phone.' : FUNNIEST_WRITER.heading} realtor={realtor} toast={!!toasts} smallbusiness={sb} />

        <section style={{ marginBottom: 32 }}>
          <h2 style={{ ...h2Style, fontSize: 18 }}>Sources</h2>
          <ul style={{ margin: 0, paddingLeft: 20, fontSize: 15, display: 'grid', gap: 6 }}>
            {entry.sources.map((s) => (
              <li key={s.url}>
                <span style={{ color: MUTED }}>
                  {s.publisher}
                  {sourceDate(s) ? `, ${sourceDate(s)}` : ''}:{' '}
                </span>
                <a href={s.url} rel="noopener" target="_blank" style={{ color: INK }}>
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <nav
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 18,
            padding: '20px 0',
            borderTop: '1px solid rgba(11,8,15,.10)',
            borderBottom: '1px solid rgba(11,8,15,.10)',
            margin: '40px 0',
            fontSize: 15,
          }}
        >
          <span style={{ color: '#656565' }}>more:</span>
          {others.map((o) => (
            <Link
              key={o.href}
              to={o.href}
              style={{
                color: INK,
                textDecoration: 'none',
                borderBottom: '1px solid rgba(11,8,15,.25)',
                paddingBottom: 1,
              }}
            >
              {o.label.toLowerCase()}
            </Link>
          ))}
        </nav>

        <p style={{ marginTop: 40, fontSize: 15 }}>
          <Link
            to="/"
            style={{
              color: '#17131a',
              textDecoration: 'none',
              fontWeight: 600,
              borderBottom: '1px solid rgba(23,19,26,.35)',
              paddingBottom: 2,
            }}
          >
            SHUTAP. Say it funnier.
          </Link>
        </p>
        <p style={{ margin: '10px 0 0', fontFamily: 'Sora,sans-serif', fontSize: 12, color: '#6b5f66' }}>
          © {new Date().getFullYear()} Shutap. All rights reserved.
        </p>
      </article>
    </main>
  )
}
