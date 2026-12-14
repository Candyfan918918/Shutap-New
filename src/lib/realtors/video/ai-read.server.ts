// Shutap for Realtors: the AI call that reads a listing (Dec 14 2026).
// Server only. See ai-read.ts for the prompt and the checks.
//
// One fast call, with a second try on another model. When neither answers,
// the rule-based sheet stands, so a listing is always read.
import { callAgent, DEFAULT_MODEL, FAST_MODEL, tryParseJson } from '@/lib/agents/gateway'
import { AI_READ_SYSTEM, AI_READ_VERSION, aiReadPrompt, groundSheet, type AiSheet } from './ai-read'
import type { Facts } from './facts'

/** The model that reads listings: LISTING_READER_MODEL, else the site's default. */
export function listingReaderModel(): string {
  return (process.env['LISTING_READER_MODEL'] ?? '').trim() || DEFAULT_MODEL
}

export type AiRead = AiSheet & { ai: boolean; model: string; ms: number; version: string; error?: string }

export async function aiReadSheet(input: { record: string; page: string; own: string; fallback: Facts; fallbackDetails: string[] }): Promise<AiRead> {
  const t0 = Date.now()
  const none = (model: string, error: string): AiRead => ({ facts: input.fallback, details: input.fallbackDetails, filled: [], dropped: [], ai: false, model, ms: Date.now() - t0, version: AI_READ_VERSION, error })
  if (`${input.record}${input.page}`.trim().length < 40) return none('', 'nothing to read')
  const messages = [{ role: 'user' as const, content: aiReadPrompt(input.record, input.page) }]
  const first = listingReaderModel()
  let model = first
  let res = await callAgent({ system: AI_READ_SYSTEM, messages, maxTokens: 1400, jsonMode: true, temperature: 0, model: first, timeoutMs: 14000 })
  let raw = res.error ? null : tryParseJson<Record<string, unknown>>(res.text)
  if (!raw) {
    model = first === FAST_MODEL ? DEFAULT_MODEL : FAST_MODEL
    res = await callAgent({ system: AI_READ_SYSTEM, messages, maxTokens: 1400, jsonMode: true, temperature: 0, model, timeoutMs: 10000 })
    raw = res.error ? null : tryParseJson<Record<string, unknown>>(res.text)
  }
  if (!raw) return none(model, (res.error ?? 'no JSON').slice(0, 120))
  const sheet = groundSheet(raw, `${input.record}\n${input.page}`, input.own, input.fallback, input.fallbackDetails)
  return { ...sheet, ai: true, model, ms: Date.now() - t0, version: AI_READ_VERSION }
}
