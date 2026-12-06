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
import { AGENT_TOPICS, OPEN_HOUSE_TOPICS, SCRIPT_CAMERAS, SCRIPT_JUDGE_PROMPT, SCRIPT_PROMPT, SCRIPT_SHOOTS, SCRIPT_TONES } from './prompts.server'
import { OVERLAP_MAX, checkScript, chipProblems, parseScript, placesFor, shotPlan, toneOverlap, type PlannedShot, type Script, type ScriptAsk, type ScriptCheck, type Sheet } from './script'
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

export function promptFor(sheet: Sheet, ask: ScriptAsk, standard: TasteLine[], others: OtherScript[] = []): string {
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
  })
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
export async function writeScriptLab(sheet: Sheet, ask: ScriptAsk, others: OtherScript[] = [], io?: { call: Caller; writers: string[]; judges: string[] }): Promise<ScriptRun> {
  const t0 = Date.now()
  const call = io?.call ?? callAgent
  const standard = ask.tone !== 'funny' ? null : io ? { lines: standardLines(4), from: 'static' as const } : await standardFor(ask)
  const prompt = promptFor(sheet, ask, standard?.lines ?? [], others)
  const plan = shotPlan(ask, sheet.facts.type)
  const models = io?.writers ?? skitWriterModels()
  const judges = io?.judges ?? judgeModels(models)
  const lost: string[] = []
  const candidates: ScriptDraft[] = []
  let feedback = ''
  let winner = -1
  let why: string | null = null
  let judged: string | null = null
  for (let round = 0; round < 2 && winner < 0; round++) {
    const from = candidates.length
    const results = await Promise.all(models.map((m) => writeOnce(call, m, prompt + feedback, BIT_BUDGET.write())))
    results.forEach((r, i) => {
      if ('error' in r) { lost.push(`${models[i]}: ${r.error}`); return }
      const script = parseScript(r.raw, plan, ask.camera)
      if (!script) { lost.push(`${models[i]}: unreadable (${r.raw === null ? 'not JSON' : `not the ${plan.length} planned shots`}, ${r.chars} chars, ${Math.round(r.ms / 1000)}s)`); return }
      const checks = checkScript(script, sheet, ask)
      for (const o of others) {
        const share = toneOverlap(script, o.script, sheet)
        if (share > OVERLAP_MAX) checks.push({ rule: `too close to the ${TONES.find((t) => t.key === o.tone)?.name ?? o.tone} script (${Math.round(share * 100)}% the same words): write this tone its own way`, where: 'script', line: '' })
      }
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
