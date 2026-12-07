/* GlobalHeader — single sticky header rendered by the root layout for
 * every page (landing, stream, room, halls, mirror, subscribe, legal,
 * profile, welcome, admin, 404). Consolidates the previous Header and
 * SiteHeader. Auto-derives light/dark variant from pathname, hides the
 * "join →" pill on /welcome, and mounts a slim admin sub-nav under the
 * bar on /admin/* routes for real admins. */
import { useEffect, useRef, useState } from 'react'
import { Link, useRouterState, useNavigate } from '@tanstack/react-router'
import { rememberReturnTo, signOut as doSignOut } from '@/lib/auth'
import { useCurrentAlias, useIsAdmin } from '@/hooks/use-current-alias'
import { UserAvatar } from '@/components/UserAvatar'
import { useMyUsage, UsageMini } from '@/components/UsageBar'
import { myAlias } from '@/lib/feed.functions'
import { getFlags } from '@/lib/flags.functions'
import { NO_FLAGS, type Flags } from '@/lib/flags'
import { useSmallBusinessOpen } from '@/hooks/use-smallbusiness-open'

/** The products menu (Nov 6 2026, behind the newnav flag). */
/** Nov 21 2026: Shutap for small business leads the menu once it is open
 *  (flag on, or an admin while it is dark). */
export const SMALL_BUSINESS_PRODUCT = { to: '/smallbusiness', name: 'Small Businesses', sub: 'one thing that happened today → a funny video about your business, filmed on your phone' }
/** Dec 6 2026 (Candy): the menu is Small business, Realtors, Toasts.
 *  Bits and Enterprise are hidden from it for now (their pages still work),
 *  and Products is not listed until it opens. */
export const PRODUCTS: Array<{ to: string; name: string; sub: string; soon?: boolean }> = [
  { to: '/realtors', name: 'Realtors', sub: 'paste a listing → a script from its facts, filmed on your phone' },
  { to: '/toasts', name: 'Toasts', sub: 'best man, maid of honor, Thanksgiving, Christmas · your stories → the toast, cue cards, prompter' },
]

type Variant = 'light' | 'dark'

// Routes that render on dark surfaces get the dark chrome.
function variantFor(pathname: string): Variant {
  if (pathname === '/mirror' || pathname.startsWith('/mirror/')) return 'dark'
  return 'light'
}


function parseRgb(s: string): [number, number, number, number] | null {
  const m = s.match(/rgba?\(([^)]+)\)/i)
  if (!m) return null
  const parts = m[1].split(',').map((p) => parseFloat(p.trim()))
  if (parts.length < 3) return null
  const [r, g, b, a = 1] = parts
  return [r, g, b, a]
}

function luminance(r: number, g: number, b: number) {
  const toLin = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b)
}

function sampleVariantBehindHeader(headerEl: HTMLElement | null): Variant | null {
  if (typeof window === 'undefined' || !headerEl) return null
  const rect = headerEl.getBoundingClientRect()
  const x = Math.max(4, Math.min(window.innerWidth - 4, window.innerWidth / 2))
  const y = Math.max(1, rect.bottom + 6)
  // Temporarily let the header pass-through so we don't pick itself.
  const prevPE = headerEl.style.pointerEvents
  headerEl.style.pointerEvents = 'none'
  const el = document.elementFromPoint(x, y) as HTMLElement | null
  headerEl.style.pointerEvents = prevPE
  let node: HTMLElement | null = el
  while (node && node !== document.body) {
    const cs = getComputedStyle(node)
    const rgba = parseRgb(cs.backgroundColor)
    const bgImg = cs.backgroundImage
    if (rgba && rgba[3] > 0.1) {
      return luminance(rgba[0], rgba[1], rgba[2]) < 0.35 ? 'dark' : 'light'
    }
    if (bgImg && bgImg !== 'none') {
      // A gradient is judged by its own colors (a pale pink hero is light);
      // only a picture, whose colors can't be read here, is assumed dark.
      const stops = bgImg.includes('url(') ? [] : (bgImg.match(/rgba?\([^)]*\)/g) ?? []).map(parseRgb).filter((c): c is NonNullable<ReturnType<typeof parseRgb>> => !!c && c[3] > 0.1)
      if (stops.length) {
        const avg = stops.reduce((t, c) => t + luminance(c[0], c[1], c[2]), 0) / stops.length
        return avg < 0.35 ? 'dark' : 'light'
      }
      return 'dark'
    }
    node = node.parentElement
  }
  const bodyBg = parseRgb(getComputedStyle(document.body).backgroundColor)
  if (bodyBg && bodyBg[3] > 0.1) {
    return luminance(bodyBg[0], bodyBg[1], bodyBg[2]) < 0.35 ? 'dark' : 'light'
  }
  return null
}

export function GlobalHeader() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const routeVariant = variantFor(pathname)
  const [variant, setVariant] = useState<Variant>(routeVariant)
  const dark = variant === 'dark'
  const navigate = useNavigate()
  const { alias: aliasRow, userId, ready } = useCurrentAlias()
  // Signed in is decided by the session, not by whether the name has loaded:
  // a fresh account's name is minted a moment after sign-in, and the header
  // must never say "sign in" to someone who already is.
  const alias = aliasRow ?? (userId ? { name: '', emoji: '', avatar: null } : null)
  const admin = useIsAdmin()
  const [flags, setFlags] = useState<Flags>(NO_FLAGS)
  const sbOpen = useSmallBusinessOpen()
  const menu: typeof PRODUCTS = sbOpen ? [SMALL_BUSINESS_PRODUCT, ...PRODUCTS] : PRODUCTS
  useEffect(() => { getFlags().then(setFlags).catch(() => {}) }, [])
  const [productsOpen, setProductsOpen] = useState(false)
  const productsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!productsOpen) return
    const close = (e: MouseEvent) => { if (!productsRef.current?.contains(e.target as Node)) setProductsOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setProductsOpen(false) }
    document.addEventListener('click', close); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', esc) }
  }, [productsOpen])
  useEffect(() => { setProductsOpen(false) }, [pathname])
  const [menuOpen, setMenuOpen] = useState(false)
  const usage = useMyUsage(!!userId, menuOpen)
  const areaRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  const isWelcome = pathname === '/welcome'

  // The immersive homepage ("/") ships with its own header inside the
  // reference markup; suppress the global one so we don't stack two bars.
  const isHome = pathname === '/'
  const [unread, setUnread] = useState(0)
  useEffect(() => {
    if (!alias) { setUnread(0); return }
    let live = true
    myAlias().then((r) => { if (live) setUnread(r.unread) }).catch(() => {})
    const clear = () => setUnread(0)
    window.addEventListener('shutap:activity-read', clear)
    return () => { live = false; window.removeEventListener('shutap:activity-read', clear) }
  }, [alias?.name, pathname])


  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (areaRef.current && !areaRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('click', onDoc)
    return () => document.removeEventListener('click', onDoc)
  }, [])

  // Adapt header chrome to whatever section is currently under it.
  useEffect(() => {
    // Reset first, even on the homepage: coming from /welcome (dark) to "/"
    // used to keep the black header, because the homepage skips sampling.
    setVariant(routeVariant)
    if (isHome) return
    let raf = 0
    const sample = () => {
      raf = 0
      const v = sampleVariantBehindHeader(headerRef.current)
      setVariant((prev) => (v && v !== prev ? v : prev ?? routeVariant))
    }
    const schedule = () => {
      if (raf) return
      raf = requestAnimationFrame(sample)
    }
    // Initial sample after mount / route change.
    setVariant(routeVariant)
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [pathname, routeVariant, isHome])


  const join = () => {
    try { rememberReturnTo(window.location.href) } catch { /* noop */ }
    navigate({ to: '/welcome' })
  }
  const signOut = async () => {
    setMenuOpen(false)
    await doSignOut()
    navigate({ to: '/' })
  }

  const inkMuted = dark ? '#b5b5b5' : '#6b6b6b'
  const inkActive = dark ? '#ffffff' : '#111111'
  const barBg = dark ? '#111111' : 'rgba(251,246,247,.92)'
  const barBorder = dark ? '1px solid rgba(255,255,255,.08)' : '1px solid rgba(90,30,50,.09)'
  const pillBorder = dark ? '1px solid rgba(255,255,255,.14)' : '1px solid rgba(0,0,0,.14)'
  const menuBg = dark ? '#1b1b1b' : '#fff'
  const menuBorder = dark ? '1px solid rgba(255,255,255,.10)' : '1px solid rgba(0,0,0,.10)'
  const menuDivider = dark ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.08)'
  const menuInk = dark ? '#ffffff' : '#111111'

  const navLink = (to: string, label: string) => {
    const active = to === '/' ? pathname === '/' : pathname.startsWith(to)
    return (
      <Link
        to={to}
        style={{
          fontFamily: "'Sora',system-ui,sans-serif",
          fontWeight: isHome ? 500 : 600,
          fontSize: isHome ? 'var(--fs-body)' : 14,
          color: active ? inkActive : inkMuted,
          textDecoration: 'none',
          padding: '6px 10px',
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </Link>
    )
  }

  const menuItem: React.CSSProperties = {
    display: 'block',
    padding: '9px 11px',
    borderRadius: 10,
    fontFamily: "'Sora',system-ui,sans-serif",
    fontSize: isHome ? 'var(--fs-body)' : 14,
    color: menuInk,
    textDecoration: 'none',
    cursor: 'pointer',
  }

  return (
    <header
      ref={headerRef}
      data-hdr-variant={variant}
      className={isHome ? 'homepage-header' : undefined}
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 40,
        background: barBg,
        backdropFilter: dark ? undefined : 'blur(8px)',
        borderBottom: barBorder,
        transition: 'background-color .35s ease, border-color .35s ease, color .35s ease',
      }}
    >

      <div
        style={{
          maxWidth: 'var(--page-max)',
          margin: '0 auto',
          padding: 'clamp(10px,2vw,11px) var(--page-pad)',
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <Link
          to="/"
          style={{ display: 'flex', alignItems: 'center', gap: 6, textDecoration: 'none', color: 'inherit', flexShrink: 0 }}
        >
          <img
            src={dark ? '/shutap-logo-dark.png' : '/shutap-logo.png'}
            alt="Shutap"
            data-gh-logo=""
            width={92}
            height={25}
            style={{ display: 'block', height: 25, width: 'auto' }}
          />
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <style>{`@media (max-width: 640px){[data-gh-nav] a,[data-gh-nav] button{padding:6px 5px !important;font-size:13px !important}}@media (max-width: 420px){[data-gh-nav] a,[data-gh-nav] button{padding:6px 3px !important;font-size:12.5px !important}}@media (max-width: 420px){[data-gh-pill]{padding:7px 12px !important}}@media (max-width: 520px){[data-gh-wide]{display:none !important}}@media (max-width: 389px){[data-gh-mid]{display:none !important}}@media (max-width: 340px){[data-gh-nav] a,[data-gh-nav] button{padding:6px 2px !important;font-size:12px !important}[data-gh-pill]{padding:6px 10px !important}[data-gh-logo]{height:20px !important}}`}</style>
          <span data-gh-nav="" style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            {flags.newnav ? (
              <div ref={productsRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={productsOpen}
                  onClick={(e) => {
                    e.stopPropagation()
                    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
                    productsRef.current?.style.setProperty('--gh-menu-x', `${Math.round(r.left)}px`)
                    productsRef.current?.style.setProperty('--gh-menu-y', `${Math.round(r.bottom + 8)}px`)
                    setProductsOpen((v) => !v)
                  }}
                  style={{ fontFamily: "'Sora',system-ui,sans-serif", fontWeight: isHome ? 500 : 600, fontSize: isHome ? 'var(--fs-body)' : 14, color: productsOpen || ['/smallbusiness', '/bits', '/realtors', '/toasts', '/business'].some((p) => pathname.startsWith(p)) ? inkActive : inkMuted, background: 'transparent', border: 0, padding: '6px 10px', cursor: 'pointer', whiteSpace: 'nowrap' }}
                >
                  products <span aria-hidden style={{ fontSize: 10 }}>{productsOpen ? '▴' : '▾'}</span>
                </button>
                {productsOpen && (
                  <div role="menu" style={{ position: 'fixed', left: 'max(12px, min(var(--gh-menu-x, 12px), calc(100vw - 372px)))', top: 'var(--gh-menu-y, 56px)', width: 'min(360px, calc(100vw - 24px))', background: '#fff', color: '#111', borderRadius: 16, boxShadow: '0 24px 60px -24px rgba(60,20,40,.45)', border: '1px solid rgba(90,30,50,.12)', padding: 8, zIndex: 50 }}>
                    {menu.map((pr) => (
                      <Link key={pr.to} to={pr.to} role="menuitem" onClick={() => setProductsOpen(false)} style={{ display: 'block', padding: '10px 12px', borderRadius: 12, textDecoration: 'none', color: '#111', whiteSpace: 'normal' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: "'Sora',system-ui,sans-serif", fontWeight: 700, fontSize: 14 }}>
                          {pr.name}
                          {pr.soon && <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: '#9b3559', background: '#f6e9ee', borderRadius: 999, padding: '2px 7px' }}>soon</span>}
                        </span>
                        <span style={{ display: 'block', fontSize: 12.5, color: '#6e6468', lineHeight: 1.4, marginTop: 2, whiteSpace: 'normal' }}>{pr.sub}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : navLink('/', 'write')}
            {/* Under 360px guides goes too (footer and products menu have it) so sign in fits. */}
            <span data-gh-mid="" style={{ display: 'contents' }}>{navLink('/guides', 'guides')}</span>
            {/* Phones: funniest and enterprise live in the footer so the header fits (Nov 2 2026). */}
            <span data-gh-wide="" style={{ display: 'contents' }}>{navLink('/funniest', 'funniest')}</span>
            {navLink('/pricing', 'pricing')}
            {/* Hidden on phones so the nav fits; enterprise is still in the footer. */}
            {!flags.newnav && <span data-gh-wide="" style={{ display: 'contents' }}>{navLink('/business', 'enterprise')}</span>}
          </span>
          {alias ? (
            <Link to="/activity" aria-label={unread ? `activity, ${unread} new` : 'activity'} style={{ position: 'relative', display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: 999, color: pathname.startsWith('/activity') ? inkActive : inkMuted }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z" strokeLinejoin="round" /><path d="M10 20.5a2 2 0 0 0 4 0" /></svg>
              {unread ? <span style={{ position: 'absolute', top: 6, right: 7, width: 8, height: 8, borderRadius: 99, background: '#e7548a', border: `2px solid ${barBg}` }} /> : null}
            </Link>
          ) : null}

          <div ref={areaRef} style={{ position: 'relative' }}>
            {alias ? (
              <>
                <div
                  role="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setMenuOpen((v) => !v)
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 7,
                    border: pillBorder,
                    borderRadius: 999,
                    padding: '4px',
                    cursor: 'pointer',
                    transition: '.18s',
                  }}
                >
                  <UserAvatar name={alias.name} avatar={alias.avatar} emoji={alias.emoji} size={28} dark={dark} />
                </div>
                {menuOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 9px)',
                      right: 0,
                      width: 'min(264px, calc(100vw - 24px))',
                      boxSizing: 'border-box',
                      background: menuBg,
                      border: menuBorder,
                      borderRadius: 16,
                      boxShadow: '0 20px 40px -20px rgba(0,0,0,.35)',
                      padding: 7,
                      zIndex: 70,
                    }}
                  >
                    <div data-ph-private style={{ ...menuItem, cursor: 'default', color: inkMuted, fontSize: isHome ? 'var(--fs-small)' : 12.5 }}>{alias.name || 'signed in'}</div>
                    {usage && (
                      <Link to="/profile" aria-label="your plan: what's left" style={{ display: 'block', boxSizing: 'border-box', minWidth: 0, margin: '2px 4px 6px', padding: '10px 11px', borderRadius: 12, background: dark ? 'rgba(255,255,255,.05)' : '#faf5f7', border: `1px solid ${dark ? 'rgba(255,255,255,.08)' : 'rgba(90,30,50,.08)'}`, textDecoration: 'none' }} onClick={() => setMenuOpen(false)}>
                        <UsageMini u={usage} dark={dark} />
                      </Link>
                    )}
                    <Link to="/profile" style={menuItem} onClick={() => setMenuOpen(false)}>profile</Link>
                    <Link to="/creations" style={menuItem} onClick={() => setMenuOpen(false)}>my creations</Link>
                    {admin && (
                      <Link to="/admin" style={menuItem} onClick={() => setMenuOpen(false)}>
                        admin
                      </Link>
                    )}
                    <div style={{ height: '.5px', background: menuDivider, margin: '6px 0' }} />
                    <div
                      role="button"
                      style={{ ...menuItem, color: inkMuted }}
                      onClick={signOut}
                    >
                      sign out
                    </div>
                  </div>
                )}
              </>
            ) : isWelcome || !ready ? (
              // Until we know who is here (and while a signed-in person's
              // name loads) hold the space with a quiet circle, so the
              // "sign in" pill never flashes before the avatar appears.
              // On /welcome the user is already inside the join flow —
              // render an inert placeholder so header spacing stays stable
              // and there's no "join → welcome" tautology.
              isWelcome ? (
                <span aria-hidden style={{ width: 72, height: 34, display: 'inline-block' }} />
              ) : (
                <span aria-hidden style={{ width: 36, height: 36, borderRadius: 999, border: pillBorder, display: 'inline-block', boxSizing: 'border-box' }} />
              )
            ) : (
              <button
                type="button"
                onClick={join}
                data-gh-pill=""
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  background: '#b8456b',
                  color: '#fff',
                  border: 0,
                  borderRadius: 999,
                  padding: '9px 18px',
                  fontFamily: 'Sora,sans-serif',
                  fontWeight: 700,
                  fontSize: isHome ? 'var(--fs-small)' : 13,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                sign in
              </button>
            )}
          </div>
        </div>
      </div>

    </header>
  )
}
