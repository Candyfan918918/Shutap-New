// Shutap for Realtors, the video product (Dec 5 2026, Candy: "more
// instruction based on the selected scripts"): what the filming screens tell
// the agent, built from the script they picked. Pure and safe in the browser.
//
// Two places:
//   before filming  the shot list for this video and what to get ready
//   on each shot    how to say the line, and three or four short tips for
//                   this room, this camera, these seconds and this tone
//
// The tips are about filming only. They never state a fact about the home:
// "Lights on, counters clear" is an instruction, not a claim.
import type { Facing } from './film'
import { wordCount, type ScriptShot } from './script'
import { unitFor, type ShootKey, type VideoCamera, type VideoTone } from './shoots'

export type FilmPick = { camera: VideoCamera; tone: VideoTone; shoot?: ShootKey }

/** How the line is said in each tone, when the script gives no note of its own. */
const DELIVERY: Record<VideoTone, string> = {
  funny: 'Say it straight. Let the last word land, then stop.',
  trust: 'Plain and steady. No rush.',
  luxury: 'Slow and quiet. Leave a pause after the line.',
}
/** How the picture moves in each tone, when nobody speaks. */
const MOTION: Record<VideoTone, string> = {
  funny: 'A quick, plain move. Stop dead on the last beat.',
  trust: 'One steady move, start to finish.',
  luxury: 'One slow move. Slower than feels natural.',
}

/** Where to stand and what to get ready, by the place the shot is filmed.
 *  The first rule that matches wins. */
const PLACES: [RegExp, string][] = [
  [/closing/i, 'Back out front. End with the whole home in the frame.'],
  [/front door/i, 'Stand far enough back to fit the whole front. Door closed, porch light on.'],
  [/building entrance/i, 'Film the entrance from the sidewalk, then walk toward the door.'],
  [/road in/i, 'Start at the road and walk in a few steps, phone level.'],
  [/living/i, 'Blinds open, lamps on. Stand in a corner so the room shows its size.'],
  [/kitchen/i, 'Lights on, counters clear. Start at one end and move to the other.'],
  [/bedroom/i, 'Film from the doorway. Bed made, lamps on.'],
  [/bath/i, 'Lights on, lid down. Stand to the side so you are not in the mirror.'],
  [/balcony|patio/i, 'Step outside and film outward first, then turn back to the door.'],
  [/the land/i, 'Stand at the highest spot. One slow turn, horizon level.'],
  [/backyard|yard|garden/i, 'Keep the sun behind you. Start on the house and turn to the yard.'],
  [/garage|parking/i, 'Door open for light. One steady shot is enough.'],
  [/street/i, 'Film from the sidewalk. No people, and no car with its plate showing.'],
  [/sign/i, 'Fill the frame with the sign. Hold still.'],
]
export function placeTip(room: string): string {
  for (const [re, tip] of PLACES) if (re.test(room)) return tip
  return 'Phone upright. One slow move, then hold.'
}

export function cameraTip(facing: Facing, camera: VideoCamera): string {
  if (facing === 'front') return 'Eye level, arm’s length. Look at the lens, not at yourself.'
  return camera === 'text' ? 'Both hands, elbows in. Nobody speaks, so keep the room quiet.' : 'Both hands, elbows in. Speak up: the mic faces away from you.'
}

/** About how long the line takes to say, at an easy pace. */
export function speakSeconds(line: string): number {
  return Math.max(1, Math.round(wordCount(line) / 2.6))
}

/** A line this long is read off the scrolling teleprompter, not remembered. */
export const PROMPTER_WORDS = 28
export function needsPrompter(line: string): boolean {
  return wordCount(line) > PROMPTER_WORDS
}

/** How long the teleprompter takes to scroll a line: reading pace, changed
 *  by the agent's Slower or Faster, and always done a second before the take
 *  ends. Never under three seconds. */
export const PROMPTER_SPEEDS = [0.85, 1, 1.2] as const
export function prompterSeconds(line: string, takeSeconds: number, speed = 1): number {
  const reading = wordCount(line) / (2.6 * speed)
  return Math.round(Math.max(3, Math.min(takeSeconds - 1, reading)) * 10) / 10
}

export function timingTip(shot: Pick<ScriptShot, 'line' | 'seconds'>): string {
  if (!shot.line) return `${shot.seconds} seconds of picture. Hold the start for a beat before you move.`
  if (needsPrompter(shot.line)) return 'The words scroll when you tap record. Read at their pace; set Slower or Faster first if it is not yours.'
  const say = Math.min(shot.seconds, speakSeconds(shot.line))
  return `Tap record, take a breath, then speak. The line takes about ${say} of your ${shot.seconds} seconds.`
}

export type ShotGuide = {
  /** how to say the line, or how to move when nobody speaks */
  how: string
  /** short filming tips for this shot, most useful first */
  tips: string[]
}

/** The instruction for one shot of the script the agent picked. The script's
 *  own delivery note wins; the tone's default stands in when it has none. */
export function shotGuide(shot: ScriptShot, index: number, total: number, pick: FilmPick, facing: Facing): ShotGuide {
  const how = shot.how?.trim() || (shot.line ? DELIVERY[pick.tone] : MOTION[pick.tone])
  const tips = [placeTip(shot.room), cameraTip(facing, pick.camera), timingTip(shot)]
  if (index === 0) tips.push('This is the first thing people see. Be in position before you tap record.')
  else if (index === total - 1) tips.push('Hold still for a second after the last word. The end card comes next.')
  return { how, tips }
}

export type FilmPlan = {
  /** "8 shots · about 64 seconds of filming", or "3 takes · …" for the rundown */
  summary: string
  /** what to get ready, for this video */
  prep: string[]
  /** every shot in order: where, and what to film */
  shots: { n: number; room: string; move: string; seconds: number }[]
}

const INDOORS = /living|kitchen|bedroom|bath|garage/i

/** "Before you film": the shot list and what to get ready, for the script
 *  the agent picked. */
export function filmPlan(shots: readonly ScriptShot[], pick: FilmPick): FilmPlan {
  const seconds = shots.reduce((n, s) => n + s.seconds, 0)
  const unit = unitFor(pick.shoot)
  const prep: string[] = ['Phone upright, lens wiped, Do Not Disturb on.']
  if (pick.shoot === 'rundown') prep.push('You read every take off the screen. Read the script aloud once before you film.', 'Hold the phone at eye level so your eyes stay near the lens while you read.')
  if (shots.some((s) => INDOORS.test(s.room))) prep.push('Every light on, blinds open, counters and beds cleared.')
  if (pick.shoot === 'tour') prep.push(`Walk the route once before you film: ${shots.map((s) => s.room).join(' → ')}.`)
  if (pick.shoot === 'moment' || pick.shoot === 'doors') prep.push('Film it during the open house, with the sign out.')
  if (pick.shoot === 'invite') prep.push('Film it before the open house, so there is time to post it.')
  const onCamera = pick.camera === 'me' ? shots.filter((s) => /\b(front camera|to (the )?camera|to the lens|selfie)\b/i.test(s.move)).length : 0
  if (onCamera) prep.push(`You are on camera for ${onCamera} ${onCamera === 1 ? unit : `${unit}s`}: check what is behind you.`)
  prep.push(pick.camera === 'text' ? 'Nobody speaks, but the sound of the home is recorded: keep it quiet.' : 'Somewhere quiet: TV, dishwasher and fans off.')
  prep.push('No people, family photos, license plates or neighbors’ houses in any shot.')
  return {
    summary: `${shots.length} ${unit}s · about ${seconds} seconds of filming`,
    prep,
    shots: shots.map((s, i) => ({ n: i + 1, room: s.room, move: s.move, seconds: s.seconds })),
  }
}
