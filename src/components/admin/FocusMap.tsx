// Admin heat map (Dec 15 2026): people per country, or per US state, for
// the product picked on the admin home. Admin-only page, so the map code and
// shapes load from jsdelivr when the map first shows: nothing is added to
// the site's bundle. Darker = more people.
import { useEffect, useRef, useState } from 'react'
import { ISO_NUMERIC, US_STATE_CODE, US_STATES, countryName } from './geo-codes'

type Geo = { type: string; features: Array<{ id?: string | number; properties: { name?: string } }> }
type D3 = {
  geoNaturalEarth1: () => Projection
  geoAlbersUsa: () => Projection
  geoPath: (p: Projection) => (f: unknown) => string | null
}
type Projection = { fitSize: (size: [number, number], obj: unknown) => Projection }
type Topo = { feature: (topo: unknown, obj: unknown) => Geo }

const CDN = 'https://cdn.jsdelivr.net/npm/'
let libs: Promise<{ d3: D3; topojson: Topo }> | null = null
const shapes: Record<'world' | 'us', Promise<Geo> | null> = { world: null, us: null }

function script(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[data-src="${src}"]`)) return resolve()
    const s = document.createElement('script')
    s.src = src
    s.async = false
    s.dataset['src'] = src
    s.onload = () => resolve()
    s.onerror = () => reject(new Error(`could not load ${src}`))
    document.head.appendChild(s)
  })
}

function loadLibs() {
  libs ??= (async () => {
    await script(`${CDN}d3-array@3/dist/d3-array.min.js`)
    await script(`${CDN}d3-geo@3/dist/d3-geo.min.js`)
    await script(`${CDN}topojson-client@3/dist/topojson-client.min.js`)
    const w = window as unknown as { d3: D3; topojson: Topo }
    return { d3: w.d3, topojson: w.topojson }
  })()
  libs.catch(() => { libs = null })
  return libs
}

function loadShapes(kind: 'world' | 'us'): Promise<Geo> {
  shapes[kind] ??= (async () => {
    const { topojson } = await loadLibs()
    const url = kind === 'world' ? `${CDN}world-atlas@2/countries-110m.json` : `${CDN}us-atlas@3/states-10m.json`
    const topo = (await (await fetch(url)).json()) as { objects: Record<string, unknown> }
    return topojson.feature(topo, kind === 'world' ? topo.objects['countries'] : topo.objects['states'])
  })()
  shapes[kind]!.catch(() => { shapes[kind] = null })
  return shapes[kind]!
}

/** light → dark in the product's color */
function shade(n: number, max: number, ramp: [string, string]): string {
  if (n <= 0 || max <= 0) return '#f3f0f2'
  const t = Math.max(0.18, Math.log(1 + n) / Math.log(1 + max))
  const a = ramp[0].match(/\w\w/g)!.map((h) => parseInt(h, 16))
  const b = ramp[1].match(/\w\w/g)!.map((h) => parseInt(h, 16))
  return `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * t)).join(',')})`
}

export function FocusMap({ view, counts, ramp }: {
  view: 'world' | 'us'
  /** country code → people (world), or state code → people (us) */
  counts: Record<string, number>
  ramp: [string, string]
}) {
  const box = useRef<HTMLDivElement>(null)
  const [paths, setPaths] = useState<Array<{ key: string; d: string; name: string; code: string | null }>>([])
  const [size, setSize] = useState<[number, number]>([760, 380])
  const [err, setErr] = useState<string | null>(null)
  const [hover, setHover] = useState<{ name: string; n: number } | null>(null)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => { const w = Math.max(320, el.clientWidth); setSize([w, Math.round(w * (view === 'world' ? 0.5 : 0.6))]) }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [view])

  useEffect(() => {
    let dead = false
    setErr(null)
    ;(async () => {
      try {
        const [{ d3 }, geo] = await Promise.all([loadLibs(), loadShapes(view)])
        if (dead) return
        const shown = view === 'world' ? { ...geo, features: geo.features.filter((f) => f.properties.name !== 'Antarctica') } : geo
        const proj = (view === 'world' ? d3.geoNaturalEarth1() : d3.geoAlbersUsa()).fitSize(size, shown)
        const path = d3.geoPath(proj)
        const byNum: Record<number, string> = {}
        for (const [a, n] of Object.entries(ISO_NUMERIC)) byNum[n] = a
        setPaths(shown.features.map((f, i) => {
          const name = f.properties.name ?? ''
          const code = view === 'world' ? byNum[Number(f.id)] ?? null : US_STATE_CODE[name] ?? null
          return { key: `${f.id ?? name}-${i}`, d: path(f) ?? '', name, code }
        }).filter((p) => p.d))
      } catch (e) {
        if (!dead) setErr(e instanceof Error ? e.message : 'map failed to load')
      }
    })()
    return () => { dead = true }
  }, [view, size])

  const max = Object.values(counts).reduce((m, v) => Math.max(m, v), 0)
  return (
    <div ref={box} style={{ position: 'relative', width: '100%' }}>
      {err ? (
        <div style={{ height: size[1], display: 'grid', placeItems: 'center', color: '#6f666c', fontSize: 13 }}>Map couldn't load ({err}). The list beside it has the same numbers.</div>
      ) : (
        <svg width={size[0]} height={size[1]} viewBox={`0 0 ${size[0]} ${size[1]}`} style={{ display: 'block', maxWidth: '100%' }} role="img" aria-label="people by place">
          {paths.map((p) => {
            const n = p.code ? counts[p.code] ?? 0 : 0
            return (
              <path
                key={p.key}
                d={p.d}
                fill={shade(n, max, ramp)}
                stroke="#fff"
                strokeWidth={0.6}
                onMouseEnter={() => setHover({ name: view === 'world' ? (p.code ? countryName(p.code) : p.name) : (p.code ? US_STATES[p.code] ?? p.name : p.name), n })}
                onMouseLeave={() => setHover(null)}
                style={{ cursor: 'default', transition: 'fill .2s' }}
              />
            )
          })}
        </svg>
      )}
      {hover && (
        <div style={{ position: 'absolute', top: 8, left: 8, background: '#0b080f', color: '#fff', fontSize: 12, padding: '5px 9px', borderRadius: 8, pointerEvents: 'none' }}>
          {hover.name} · <b>{hover.n}</b> {hover.n === 1 ? 'person' : 'people'}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#6f666c', marginTop: 6 }}>
        <span>fewer</span>
        {[0.18, 0.4, 0.6, 0.8, 1].map((t) => <span key={t} style={{ width: 18, height: 8, borderRadius: 2, background: shade(Math.round(Math.exp(t * Math.log(1 + 100)) - 1), 100, ramp) }} />)}
        <span>more</span>
      </div>
    </div>
  )
}
