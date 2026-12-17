// Shutap for Realtors, the video product (Dec 5 2026): writing one script.
// Server only.
//
// One listing's confirmed fact sheet, one video, one tone → one script.
// Before writing: the Guard reads the agent's own words (a crisis never sees
// a script or a paywall), and a chip that could never be said (it describes
// people, not the property) is handed back to the agent by name.
// Then: two writers from different families, the checks, up to two rounds
// (the second tells each writer which line broke which rule), and a judge
// from a third family that reads every clean draft against the sheet and
// picks one. A draft that states a fact the sheet does not give is dropped.
// Null when nothing passed: an agent is never shown a script that broke a rule.
import { callAgent, tryParseJson } from '@/lib/agents/gateway'
import { fill } from '@/lib/jokes/prompts.server'
import { bitJudgeModel, BIT_BUDGET } from '@/lib/bits/pipeline.server'
import { standardBlock, standardLines, type TasteLine } from '@/lib/bits/taste-bank'
import { skitWriterModels } from '@/lib/shops/skit.server'
import { FACT_FIELDS } from './facts'
import { AGENT_TOPICS, OPEN_HOUSE_TOPICS, SCRIPT_CAMERAS, SCRIPT_JUDGE_PROMPT, SCRIPT_PROMPT, SCRIPT_SHOOTS, SCRIPT_TONES, SCRIPT_TOUCH_PROMPT } from './prompts.server'
import { OVERLAP_MAX, WORD_SLACK, checkScript, checkShot, chipProblems, parseScript, placesFor, shotPlan, toneOverlap, wordCount, type PlannedShot, type Script, type ScriptAsk, type ScriptCheck, type ScriptShot, type Sheet } from './script'
import { TONES, type VideoTone } from './shoots'

export type GuardVerdict = { crisis: boolean; category: string }

/** The Guard overrides everything. An agent's hard week ("this listing is
 *  killing me", "I'd die for this kitchen") is ordinary; the classifier is
 *  told the setting. Its hard keyword signals still apply. */
export async function guardStory(story: string): Promise<GuardVerdict> {
  const text = story.trim()
  if (!text) return { crisis: false, category: 'none' }
  const { runClassifyCrisis } = await import('@/lib/agents/guard.functions')
  const framed = `(Context for the classifier: a real estate agent is describing a home they are selling, to make a short video about it. Sales talk, a stressful market or an exaggerated complaint is normal and is NOT a crisis by itself. Flag only signs that the WRITER or someone else is in danger now.)\n\n${text}`
  const r = await runClassifyCrisis(framed)
  return { crisis: !!r.crisis, category: r.category }
}

/** The agent's words as they are stored and written from: as typed. */
export function keepStory(story: string): string {
  return story.replace(/\s+/g, ' ').trim().slice(0, 600)
}

export function sheetBlock(sheet: Sheet): string {
  const lines = FACT_FIELDS.filter((f) => f.key !== 'open_house' && sheet.facts[f.key].trim()).map((f) => `${f.label}: ${sheet.facts[f.key].trim()}`)
  lines.push(sheet.details.length ? `What the videos can mention (confirmed): ${sheet.details.join(' · ')}` : 'What the videos can mention: (nothing listed: claim no feature)')
  return lines.join('\n')
}

/** The three videos filmed for an open house: they also see the open-house topics. */
const OPEN_HOUSE_SHOOTS: ScriptAsk['shoot'][] = ['invite', 'moment', 'doors']

const planBlock = (plan: PlannedShot[], camera: ScriptAsk['camera']): string =>
  plan.map((p, i) => `${i + 1}. ${p.room ? `[${p.room}] ` : ''}${p.job} (${p.seconds} sec · ${camera === 'text' ? 'no spoken line' : `at most ${p.line_words} spoken words`} · at most ${p.text_words} words on screen)`).join('\n')

const scriptText = (s: Script): string => s.shots.map((x, i) => `  ${i + 1}. [${x.room}] ${x.line ? `says: "${x.line}" · ` : ''}on screen: "${x.text}" · films: ${x.move}`).join('\n')

/** THE STANDARD for a funny script: the founder's rated JokeNet lines nearest
 *  an agent filming a home, or the static bank when JokeNet does not answer.
 *  Never throws. */
export async function standardFor(ask: Pick<ScriptAsk, 'story'>): Promise<{ lines: TasteLine[]; from: 'jokenet' | 'static' }> {
  const seed = [ask.story.trim(), 'a real estate agent filming a short video about a home they are selling, at their own open house'].filter(Boolean).join('. ')
  try {
    const { liveStandard } = await import('@/lib/bits/jokenet.server')
    return await liveStandard(seed, 4)
  } catch {
    return { lines: standardLines(4), from: 'static' }
  }
}

/** A script already written for this listing and video in another tone. */
export type OtherScript = { tone: VideoTone; script: Script }

/** "Write it again" (slice 4): the shots the agent locked stay word for
 *  word (by shot number, from 0), and the writer is told what the last
 *  script said so the new one is a different script. */
export type Again = { keep: Record<number, ScriptShot>; last: Script | null }

export function promptFor(sheet: Sheet, ask: ScriptAsk, standard: TasteLine[], others: OtherScript[] = [], again: Again | null = null): string {
  const plan = shotPlan(ask, sheet.facts.type)
  const story = keepStory(ask.story)
  const open = [ask.open_house.trim(), sheet.facts.open_house.trim()].filter(Boolean).join(' · ')
  return fill(SCRIPT_PROMPT, {
    SHOOT: SCRIPT_SHOOTS[ask.shoot]!,
    LENGTH: String(ask.length),
    SHOTS: String(plan.length),
    TONE: SCRIPT_TONES[ask.tone]!,
    CAMERA: SCRIPT_CAMERAS[ask.camera]!,
    SHEET: sheetBlock(sheet),
    STORY: story || '(the agent said nothing: use the sheet only)',
    OPEN_HOUSE: open || '(no day or time given: say none)',
    MUST_SAY: sheet.must_say.length ? sheet.must_say.map((w) => `"${w}"`).join(', ') : '(none)',
    NEVER_SAY: sheet.never_say.length ? sheet.never_say.map((w) => `"${w}"`).join(', ') : '(none)',
    PLAN: planBlock(plan, ask.camera),
    PLACES: placesFor(sheet.facts.type).join(', '),
    TOPICS: ask.tone === 'funny' ? `\n${AGENT_TOPICS}\n${OPEN_HOUSE_SHOOTS.includes(ask.shoot) ? `\n${OPEN_HOUSE_TOPICS}\n` : ''}` : '',
    STANDARD: ask.tone === 'funny' ? standardBlock(standard) : '',
    OTHERS: others.length
      ? `\nTHE AGENT ALREADY HAS THIS VIDEO IN ANOTHER TONE. Yours is a different script, not this one with other adjectives: open differently, order the thoughts your tone's way, and reuse none of its sentences. The facts stay the same.\n${others.map((o) => `${(TONES.find((t) => t.key === o.tone)?.name ?? o.tone).toUpperCase()}:\n${scriptText(o.script)}`).join('\n')}\n`
      : '',
    KEEP: again ? againBlock(again) : '',
  })
}

function againBlock(again: Again): string {
  const kept = Object.entries(again.keep).map(([i, x]) => `  shot ${Number(i) + 1}: [${x.room}] ${x.line ? `says: "${x.line}" · ` : ''}on screen: "${x.text}" · films: ${x.move}`)
  return [
    kept.length ? `\nTHE AGENT LOCKED THESE SHOTS. Return them exactly as they are, word for word, and write the other shots around them so the script still reads as one:\n${kept.join('\n')}\n` : '',
    again.last ? `\nTHE AGENT HAS SEEN THIS SCRIPT AND ASKED FOR ANOTHER. Write a different one: a different opening, different turns, none of its sentences${kept.length ? ' (the locked shots aside)' : ''}. The facts stay the same.\n${scriptText(again.last)}\n` : '',
  ].join('')
}

/** The locked shots put back exactly as the agent left them, whatever the
 *  writer returned for them. */
export function withKept(script: Script, keep: Record<number, ScriptShot>): Script {
  return { shots: script.shots.map((s, i) => (keep[i] ? { ...keep[i]!, seconds: s.seconds } : s)) }
}

export type ScriptDraft = { script: Script; model: string; ms: number; checks: ScriptCheck[] }
export type ScriptRun = {
  /** every draft, with what the checks and the fact reading flagged */
  candidates: ScriptDraft[]
  /** which candidate is shown; -1 when none passed */
  winner: number
  /** the judge that read the drafts against the sheet and picked, when it answered */
  judge: string | null
  why: string | null
  ms: number
  standard: 'jokenet' | 'static' | 'none'
  /** writers that gave nothing usable, and why */
  lost: string[]
  /** how close the shown script is to each other tone's, 0 to 1 */
  overlap: { tone: VideoTone; share: number }[]
}

/** The judges, in the order they are asked. Never one of the writers: it
 *  would pick its own draft. The second is asked only when the first does
 *  not answer. */
export function judgeModels(writers: string[]): string[] {
  const pool = [bitJudgeModel(), 'openai/gpt-5-mini', 'google/gemini-2.5-flash', 'google/gemini-3-flash-preview']
  return [...new Set(pool)].filter((m) => !writers.includes(m)).slice(0, 2)
}

/** The model caller, so the run can be tested without a model. */
export type Caller = typeof callAgent

async function writeOnce(call: Caller, model: string, prompt: string, timeoutMs: number): Promise<{ raw: unknown; ms: number; chars: number } | { error: string }> {
  const t0 = Date.now()
  const thinks = /^openai\/(gpt-5|o[1-9])/i.test(model)
  const res = await call({ model, temperature: 1.0, maxTokens: thinks ? 4096 : 3000, timeoutMs, messages: [{ role: 'user', content: prompt }], reasoningEffort: thinks ? 'minimal' : undefined })
  if (res.error) { console.warn('[rscript] gateway error', { model, error: res.error }); return { error: String(res.error).slice(0, 80) } }
  return { raw: tryParseJson(res.text), ms: Date.now() - t0, chars: res.text.length }
}

/** Read the clean drafts against the sheet and pick one. A draft with a
 *  claim the sheet does not give gets that claim as a failed check. When the
 *  judge does not answer, nothing is shown: an unread draft may have made
 *  something up, and "nothing made up" is the product's promise. */
async function readAndPick(call: Caller, sheet: Sheet, ask: ScriptAsk, candidates: ScriptDraft[], models: string[]): Promise<{ winner: number; why: string | null; judged: string | null }> {
  // a judge that does not answer is asked again, then a second judge is
  for (const model of models) {
    const r = await readAndPickWith(call, sheet, ask, candidates, model)
    if (r.judged) return r
  }
  return { winner: -1, why: null, judged: null }
}

async function readAndPickWith(call: Caller, sheet: Sheet, ask: ScriptAsk, candidates: ScriptDraft[], model: string): Promise<{ winner: number; why: string | null; judged: string | null }> {
  const clean = candidates.map((c, i) => ({ c, i })).filter((x) => !x.c.checks.length)
  if (!clean.length) return { winner: -1, why: null, judged: model }
  const res = await call({
    model, temperature: 0, maxTokens: 1200, timeoutMs: BIT_BUDGET.judge() + 5_000, reasoningEffort: /^openai\/(gpt-5|o[1-9])/i.test(model) ? 'low' : undefined,
    messages: [{ role: 'user', content: fill(SCRIPT_JUDGE_PROMPT, {
      SHOOT: SCRIPT_SHOOTS[ask.shoot]!, TONE: SCRIPT_TONES[ask.tone]!, SHEET: sheetBlock(sheet), STORY: keepStory(ask.story) || '(nothing)',
      OPEN_HOUSE: [ask.open_house.trim(), sheet.facts.open_house.trim()].filter(Boolean).join(' · ') || '(none given)',
      MUST_SAY: sheet.must_say.length ? sheet.must_say.join(' · ') : '(none)',
      DRAFTS: clean.map((x, n) => `DRAFT ${n + 1}\n${scriptText(x.c.script)}`).join('\n\n'),
    }) }],
  })
  if (res.error) { console.warn('[rscript] judge error', { model, error: res.error }); return { winner: -1, why: null, judged: null } }
  const v = tryParseJson(res.text) as { drafts?: unknown; best?: unknown; why?: unknown } | null
  if (!v || !Array.isArray(v.drafts)) return { winner: -1, why: null, judged: null }
  for (const d of v.drafts as { n?: unknown; unsupported?: unknown }[]) {
    const at = Number.isInteger(d?.n) ? clean[(d.n as number) - 1] : undefined
    if (!at) continue
    for (const u of Array.isArray(d.unsupported) ? d.unsupported : []) {
      if (typeof u === 'string' && u.trim()) at.c.checks.push({ rule: 'a fact the sheet does not give', where: 'the fact reading', line: u.trim().slice(0, 160) })
    }
  }
  const still = clean.filter((x) => !x.c.checks.length)
  if (!still.length) return { winner: -1, why: null, judged: model }
  const best = Number.isInteger(v.best) ? clean[(v.best as number) - 1] : undefined
  const pick = best && !best.c.checks.length ? best : still[0]!
  return { winner: pick.i, why: typeof v.why === 'string' ? v.why.slice(0, 200) : null, judged: model }
}

/** The whole run with nothing hidden: every draft and what was flagged, and
 *  winner -1 when none passed. The lab shows it all. */
const ROUNDS = 3

const TOO_LONG = /spoken words in this tone|the words on screen are at most/
/** The draft that broke only length rules (the fewest), with each line that
 *  is too long written again shorter: the same facts, no new ones, at most
 *  the planned words. Null when there is none, or a line could not be fixed. */
export async function shortenDraft(call: Caller, model: string, candidates: ScriptDraft[], sheet: Sheet, ask: ScriptAsk, plan: PlannedShot[]): Promise<ScriptDraft | null> {
  const only = candidates.filter((c) => c.checks.length && c.checks.every((k) => TOO_LONG.test(k.rule)) && c.script.shots.length === plan.length)
  if (!only.length) return null
  const base = [...only].sort((a, b) => a.checks.length - b.checks.length)[0]!
  const shots = base.script.shots.map((s) => ({ ...s }))
  for (const k of base.checks) {
    const m = /^shot (\d+) (line|text)$/.exec(k.where)
    if (!m) return null
    const i = Number(m[1]) - 1
    const field = m[2] as 'line' | 'text'
    const cap = field === 'line' ? plan[i]!.line_words : plan[i]!.text_words
    const now = shots[i]![field]
    const res = await call({
      model, temperature: 0.4, maxTokens: /^openai\/(gpt-5|o[1-9])/i.test(model) ? 1500 : 400, timeoutMs: BIT_BUDGET.write(), reasoningEffort: /^openai\/(gpt-5|o[1-9])/i.test(model) ? 'minimal' : undefined,
      messages: [{ role: 'user', content: `Shorten this ${field === 'line' ? 'line a real estate agent says in a listing video' : 'text shown on screen in a listing video'} to at most ${cap} words. Keep every fact, number and name exactly as written, keep the joke or the point, add nothing new. No emojis, no hashtags. Reply with JSON only: {"text": "..."}\n\nTHE LINE: "${now}"` }],
    })
    if (res.error) return null
    const v = tryParseJson(res.text) as { text?: unknown } | null
    const text = typeof v?.text === 'string' ? v.text.replace(/\s+/g, ' ').replace(/^["“”]+|["“”]+$/g, '').trim() : ''
    if (!text || wordCount(text) > cap + (field === 'line' ? WORD_SLACK.line : WORD_SLACK.text)) return null
    const next = { ...shots[i]!, [field]: text }
    if (checkShot(next, i, sheet, ask, 'writer').length) return null
    shots[i] = next
  }
  const script: Script = { shots }
  const checks = checkScript(script, sheet, ask)
  if (checks.length) return null
  return { script, model: `${base.model} (shortened)`, ms: 0, checks }
}

/** A script of clean shots from several drafts, or null when some shot has
 *  no clean version or the result still breaks a rule. */
export function mendFromShots(candidates: ScriptDraft[], sheet: Sheet, ask: ScriptAsk, shots: number): ScriptDraft | null {
  const usable = candidates.filter((c) => c.script.shots.length === shots && c.checks.every((k) => k.where !== 'the fact reading'))
  if (usable.length < 2) return null
  const base = [...usable].sort((a, b) => a.checks.length - b.checks.length)[0]!
  const out: ScriptShot[] = []
  const from = new Set<string>()
  for (let i = 0; i < shots; i++) {
    const own = base.script.shots[i]!
    if (!checkShot(own, i, sheet, ask, 'writer').length) { out.push(own); continue }
    const other = usable.find((c) => c !== base && !checkShot(c.script.shots[i]!, i, sheet, ask, 'writer').length)
    if (!other) return null
    out.push(other.script.shots[i]!)
    from.add(other.model)
  }
  const script: Script = { shots: out }
  const checks = checkScript(script, sheet, ask)
  if (checks.length) return null
  return { script, model: [base.model, ...from].join(' + '), ms: 0, checks }
}

/** The rules the drafts broke, for the failure event: the rule's own words,
 *  with any quoted line, number or fact taken out, so no listing detail is
 *  kept in an event. */
export function brokenRules(run: ScriptRun): string {
  const rules = run.candidates.flatMap((c) => c.checks.map((k) => `${k.where.replace(/shot \d+/, 'shot')}: ${k.rule}`))
  const clean = rules.map((r) => r.replace(/\([^)]*\)/g, '').replace(/"[^"]*"|“[^”]*”/g, '…').replace(/\$?\d[\d,.]{2,}/g, '#').replace(/\s+/g, ' ').trim())
  const counts = new Map<string, number>()
  for (const r of clean) counts.set(r, (counts.get(r) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([r, n]) => `${n}× ${r}`).join(' | ').slice(0, 900)
}

export async function writeScriptLab(sheet: Sheet, ask: ScriptAsk, others: OtherScript[] = [], io?: { call: Caller; writers: string[]; judges: string[] }, again: Again | null = null): Promise<ScriptRun> {
  const t0 = Date.now()
  const call = io?.call ?? callAgent
  const standard = ask.tone !== 'funny' ? null : io ? { lines: standardLines(4), from: 'static' as const } : await standardFor(ask)
  const prompt = promptFor(sheet, ask, standard?.lines ?? [], others, again)
  const plan = shotPlan(ask, sheet.facts.type)
  const models = io?.writers ?? skitWriterModels()
  const judges = io?.judges ?? judgeModels(models)
  const lost: string[] = []
  const candidates: ScriptDraft[] = []
  let feedback = ''
  let winner = -1
  let why: string | null = null
  let judged: string | null = null
  // Dec 16 2026: three rounds (two were not enough for the first real runs: every draft still broke one rule)
  /** The rules only a whole script can break, beyond checkScript: not the same script as before, and not another tone's script again. */
  const wholeChecks = (script: Script): ScriptCheck[] => {
    const out: ScriptCheck[] = []
    // "another one" that comes back as the one they had is not another one
    if (again?.last && script.shots.every((x, k) => again.keep[k] || (x.line || x.text) === (again.last!.shots[k]?.line || again.last!.shots[k]?.text))) out.push({ rule: 'the same script as before: write a different one', where: 'script', line: '' })
    for (const o of others) {
      const share = toneOverlap(script, o.script, sheet)
      if (share > OVERLAP_MAX) out.push({ rule: `too close to the ${TONES.find((t) => t.key === o.tone)?.name ?? o.tone} script (${Math.round(share * 100)}% the same words): write this tone its own way`, where: 'script', line: '' })
    }
    return out
  }
  for (let round = 0; round < ROUNDS && winner < 0; round++) {
    const from = candidates.length
    const results = await Promise.all(models.map((m) => writeOnce(call, m, prompt + feedback, BIT_BUDGET.write())))
    results.forEach((r, i) => {
      if ('error' in r) { lost.push(`${models[i]}: ${r.error}`); return }
      const parsed = parseScript(r.raw, plan, ask.camera)
      const script = parsed && again ? withKept(parsed, again.keep) : parsed
      if (!script) { lost.push(`${models[i]}: unreadable (${r.raw === null ? 'not JSON' : `not the ${plan.length} planned shots`}, ${r.chars} chars, ${Math.round(r.ms / 1000)}s)`); return }
      const checks = [...checkScript(script, sheet, ask), ...wholeChecks(script)]
      candidates.push({ script, model: models[i]!, ms: r.ms, checks })
    })
    const fresh = candidates.slice(from)
    if (fresh.some((c) => !c.checks.length)) {
      const r = await readAndPick(call, sheet, ask, fresh, judges)
      judged = r.judged ?? judged
      if (r.winner >= 0) { winner = from + r.winner; why = r.why }
    }
    if (winner >= 0) break
    const fails = fresh.flatMap((c) => c.checks.map((k) => `- ${k.where}: ${k.rule}${k.line ? ` — "${k.line.slice(0, 140)}"` : ''}`))
    if (!fails.length) break
    feedback = `\n\nYOUR LAST ATTEMPT BROKE THESE RULES. Fix every one; everything else may stay:\n${[...new Set(fails)].slice(0, 14).join('\n')}`
  }
  // Last resort (Dec 16 2026): each shot has a fixed job, so a script can be
  // put together from the drafts' clean shots: the draft that broke the
  // fewest rules, with each shot that broke one taken from another draft
  // whose same shot breaks none. The whole script is then checked again and
  // read for facts like any draft; nothing that breaks a rule is ever shown.
  // Dec 16 2026: a draft whose only problem is length gets those lines
  // shortened, one line at a time, then is checked and read like any draft.
  if (winner < 0) {
    const short = await shortenDraft(call, models[0]!, candidates, sheet, ask, plan)
    if (short && !wholeChecks(short.script).length) {
      candidates.push(short)
      const r = await readAndPick(call, sheet, ask, [short], judges)
      judged = r.judged ?? judged
      if (r.winner >= 0) { winner = candidates.length - 1; why = r.why }
    }
  }
  if (winner < 0 && candidates.length > 1) {
    const mended = mendFromShots(candidates.filter((c) => c.checks.every((k) => k.where !== 'script')), sheet, ask, plan.length)
    if (mended && !wholeChecks(mended.script).length) {
      candidates.push(mended)
      const r = await readAndPick(call, sheet, ask, [mended], judges)
      judged = r.judged ?? judged
      if (r.winner >= 0) { winner = candidates.length - 1; why = r.why }
    }
  }
  const shown = winner >= 0 ? candidates[winner]!.script : null
  return {
    candidates, winner, judge: judged, why, ms: Date.now() - t0, standard: standard?.from ?? 'none', lost,
    overlap: shown ? others.map((o) => ({ tone: o.tone, share: Math.round(toneOverlap(shown, o.script, sheet) * 100) / 100 })) : [],
  }
}

export type ScriptResult =
  | { ok: true; script: Script; run: ScriptRun }
  | { ok: false; reason: 'crisis' }
  | { ok: false; reason: 'chips'; chips: { chip: string; word: string }[] }
  | { ok: false; reason: 'failed'; run: ScriptRun }

/** What an agent gets: the Guard first, then the chips, then the run. */
export async function writeScript(sheet: Sheet, ask: ScriptAsk, others: OtherScript[] = []): Promise<ScriptResult> {
  const guard = await guardStory(`${ask.story} ${ask.open_house}`)
  if (guard.crisis) return { ok: false, reason: 'crisis' }
  const chips = chipProblems(sheet)
  if (chips.length) return { ok: false, reason: 'chips', chips }
  const run = await writeScriptLab(sheet, { ...ask, story: keepStory(ask.story) }, others)
  return run.winner < 0 ? { ok: false, reason: 'failed', run } : { ok: true, script: run.candidates[run.winner]!.script, run }
}

/** One shot's words, written again (slice 4): up to three other versions
 *  that pass every check a written line passes. "Funnier" in Funny; in the
 *  other two tones the same line another way, still in its tone. With "no
 *  voice" it is the words on screen that are rewritten. Null when the writer
 *  gave nothing usable. */
export async function touchLine(sheet: Sheet, ask: ScriptAsk, script: Script, index: number, tried: string[], io?: { call: Caller; writers: string[] }): Promise<string[] | null> {
  const shot = script.shots[index]
  const plan = shotPlan(ask, sheet.facts.type)
  const p = plan[index]
  if (!shot || !p) return null
  const field: 'line' | 'text' = ask.camera === 'text' || !shot.line ? 'text' : 'line'
  const current = shot[field]
  const cap = field === 'line' ? p.line_words : p.text_words
  const call = io?.call ?? callAgent
  const standard = ask.tone !== 'funny' ? null : io ? { lines: standardLines(3) } : await standardFor(ask)
  const prompt = fill(SCRIPT_TOUCH_PROMPT, {
    WANT: ask.tone === 'funny' ? 'a funnier version' : 'the same thing said another way, in the same tone',
    SHOOT: SCRIPT_SHOOTS[ask.shoot]!, TONE: SCRIPT_TONES[ask.tone]!, SHEET: sheetBlock(sheet),
    STORY: keepStory(ask.story) || '(the agent said nothing: use the sheet only)',
    OPEN_HOUSE: [ask.open_house.trim(), sheet.facts.open_house.trim()].filter(Boolean).join(' · ') || '(no day or time given: say none)',
    NEVER_SAY: sheet.never_say.length ? sheet.never_say.map((w) => `"${w}"`).join(', ') : '(none)',
    SCRIPT: scriptText(script), N: String(index + 1), ROOM: shot.room, SECONDS: String(p.seconds), JOB: p.job, MOVE: shot.move,
    WHICH: field === 'line' ? 'the line the agent says' : 'the words on screen', CURRENT: current,
    TRIED: tried.length ? tried.map((t) => `"${t}"`).join(' · ') : '(nothing yet)', WORDS: String(cap),
    TOPICS: ask.tone === 'funny' ? `\n${AGENT_TOPICS}\n${OPEN_HOUSE_SHOOTS.includes(ask.shoot) ? `\n${OPEN_HOUSE_TOPICS}\n` : ''}` : '',
    STANDARD: ask.tone === 'funny' ? standardBlock(standard?.lines ?? []) : '',
  })
  const seen = new Set([current, ...tried].map((t) => t.toLowerCase().trim()))
  const must = sheet.must_say.filter((w) => current.toLowerCase().includes(w.toLowerCase()))
  for (const model of (io?.writers ?? skitWriterModels()).slice(0, 2)) {
    const r = await writeOnce(call, model, prompt, BIT_BUDGET.write())
    if ('error' in r) continue
    const list = Array.isArray((r.raw as { options?: unknown } | null)?.options) ? ((r.raw as { options: unknown[] }).options) : []
    const good: string[] = []
    for (const o of list) {
      const text = typeof o === 'string' ? o.replace(/\s+/g, ' ').replace(/^["“”]+|["“”]+$/g, '').trim() : ''
      if (!text || seen.has(text.toLowerCase()) || wordCount(text) > cap) continue
      if (must.some((w) => !text.toLowerCase().includes(w.toLowerCase()))) continue
      if (checkShot({ ...shot, [field]: text }, index, sheet, ask, 'writer').length) continue
      seen.add(text.toLowerCase())
      good.push(text)
    }
    if (good.length) return good.slice(0, 3)
  }
  return null
}
