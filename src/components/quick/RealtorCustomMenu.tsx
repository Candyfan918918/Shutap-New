// "Customize first" for Shutap for Realtors (Dec 16 2026): one screen, each
// row unfolds to change it. The flow holds the state; this draws the menu and
// hands every tap back. Kept apart from Flow.tsx so each button can be tried
// on its own (scripts/checks/quick-menus.check.tsx).
import { CustomRow } from './CustomRow'
import { CAMERAS, STATUSES, TONES, cameraAllowed, lengthLabel, roomName, shootByKey, shootsFor, type Length, type RoomKey, type SaleStatus, type ShootKey, type VideoCamera, type VideoTone, propertyKind } from '@/lib/realtors/video/shoots'
import { CAMERA_LINES, SHOOT_LINES, TONE_LINES } from '@/lib/realtors/video/words'

export type RealtorPick = { status: SaleStatus; shoot: ShootKey; tone: VideoTone; length: Length; camera: VideoCamera; rooms: RoomKey[] }

export type RealtorMenuProps = {
  pick: RealtorPick
  /** the rooms this kind of home has, and the ones ticked */
  rooms: RoomKey[]
  ticked: RoomKey[]
  kind: ReturnType<typeof propertyKind>
  openTime: string
  story: string
  /** the open row, or null */
  row: string | null
  onRow: (key: string) => void
  onStatus: (s: SaleStatus) => void
  onShoot: (s: ShootKey) => void
  onTone: (t: VideoTone) => void
  onLength: (n: Length) => void
  onCamera: (c: VideoCamera) => void
  onTick: (r: RoomKey) => void
  onOpenTime: (v: string) => void
  onStory: (v: string) => void
  mic: { listening: boolean; loud: boolean; live: string; toggle: () => void }
  onWrite: () => void
  note: string | null
  filmable: boolean
  /** "2 of 3 free videos left", or null */
  left: string | null
}

/** The open-house and price videos can say when the open house is. */
const SAYS_WHEN: ShootKey[] = ['invite', 'moment', 'doors', 'alert']

export function RealtorCustomMenu({ pick, rooms, ticked, kind, openTime, story, row, onRow, onStatus, onShoot, onTone, onLength, onCamera, onTick, onOpenTime, onStory, mic, onWrite, note, filmable, left }: RealtorMenuProps) {
  const shoot = shootByKey(pick.shoot)!
  return (
<div className="sb-screen">
    <div className="sb-head"><h1 className="sb-h1">Customize <b>your video</b></h1><p className="sb-sub">Tap only what you want to change. The rest stays as it is.</p></div>
    <div className="sb-mid top">
      {note && <p className="rv-warn" role="status">{note}</p>}
      {!filmable && <p className="rv-warn" role="status">The listing’s page says this home is pending or sold. Videos are for homes still for sale.</p>}
      <div className="qc-list">
        <CustomRow label="Listing status" value={STATUSES.find((s) => s.key === pick.status)!.name} open={row === 'status'} onToggle={() => onRow('status')}>
          <div className="sb-pills" role="group" aria-label="Listing status">{STATUSES.map((s) => <button key={s.key} type="button" className="sb-pill" aria-pressed={s.key === pick.status} onClick={() => onStatus(s.key)}>{s.name}</button>)}</div>
        </CustomRow>
        <CustomRow label="Video" value={shoot.name} open={row === 'video'} onToggle={() => onRow('video')}>
          {shootsFor(pick.status).map((s) => <button key={s.key} type="button" className="sb-card" aria-pressed={s.key === pick.shoot} onClick={() => onShoot(s.key)}><b>{s.name}</b><span>{s.key === 'tour' && kind !== 'house' ? (kind === 'land' ? 'Walk the land, stop by stop.' : 'Walk through the home, room by room.') : SHOOT_LINES[s.key]}</span></button>)}
        </CustomRow>
        <CustomRow label="Tone" value={TONES.find((x) => x.key === pick.tone)!.name} open={row === 'tone'} onToggle={() => onRow('tone')}>
          <div className="sb-pills" role="group" aria-label="Tone">{TONES.map((x) => <button key={x.key} type="button" className="sb-pill" aria-pressed={x.key === pick.tone} onClick={() => onTone(x.key)}>{x.name}</button>)}</div>
          <p className="rv-hint">{TONE_LINES[pick.tone]}</p>
        </CustomRow>
        {shoot.lengths.length > 1 && (
          <CustomRow label="Length" value={lengthLabel(shoot.key, pick.length, ticked)} open={row === 'length'} onToggle={() => onRow('length')}>
            <div className="sb-pills" role="group" aria-label="Length">{[...shoot.lengths].sort((a, b) => a - b).map((n) => <button key={n} type="button" className="sb-pill" aria-pressed={n === pick.length} onClick={() => onLength(n)}>{lengthLabel(shoot.key, n, ticked)}</button>)}</div>
          </CustomRow>
        )}
        <CustomRow label="Who’s on camera" value={CAMERAS.find((c) => c.key === pick.camera)!.name} open={row === 'camera'} onToggle={() => onRow('camera')}>
          {CAMERAS.filter((c) => cameraAllowed(shoot.key, c.key)).map((c) => (
            <button key={c.key} type="button" className="sb-card" aria-pressed={c.key === pick.camera} onClick={() => onCamera(c.key)}>
              <b>{c.name}</b><span>{c.key !== 'me' && kind !== 'house' ? CAMERA_LINES[c.key].replace('the house', kind === 'land' ? 'the land' : 'the home') : CAMERA_LINES[c.key]}</span>
            </button>
          ))}
        </CustomRow>
        {shoot.key === 'tour' && (
          <CustomRow label="Rooms to film" value={`${ticked.length} rooms`} open={row === 'rooms'} onToggle={() => onRow('rooms')}>
            <div className="sb-pills" role="group" aria-label="Rooms to film">{rooms.map((r) => <button key={r} type="button" className="sb-pill" aria-pressed={pick.rooms.includes(r)} onClick={() => onTick(r)}>{roomName(r, kind)}</button>)}</div>
            {pick.length === 30 && ticked.length > 4 && <p className="rv-hint">A 30-second tour films the first four rooms you ticked.</p>}
          </CustomRow>
        )}
        {SAYS_WHEN.includes(shoot.key) && (
          <CustomRow label="Open house day and time" value={openTime.trim() ? openTime.trim().slice(0, 24) : 'Not added'} open={row === 'open'} onToggle={() => onRow('open')}>
            <input className="sb-input" type="text" value={openTime} maxLength={160} placeholder="Saturday 1 to 4pm" aria-label="Open house day and time" onChange={(e) => onOpenTime(e.target.value)} />
            <span className="rv-hint">Your video says it exactly as you type it, and never any other day or time.</span>
          </CustomRow>
        )}
        <CustomRow label="What you tell buyers" value={story.trim() ? 'Added' : 'Not added'} open={row === 'story'} onToggle={() => onRow('story')}>
          <textarea className="sb-input" rows={3} maxLength={600} value={story} aria-label="What do you tell buyers about this house?" placeholder="The kitchen gets the morning sun, and the oak out back is 80 years old." onChange={(e) => onStory(e.target.value)} />
          <button type="button" className="sb-white" style={{ alignSelf: 'flex-start', minHeight: 44 }} onClick={mic.toggle}>{mic.listening ? (mic.loud ? 'Listening. Tap to stop.' : 'Turning on your mic…') : 'Talk instead'}</button>
          {mic.listening && mic.live && <p className="sb-heard" aria-live="polite">{mic.live}</p>}
          <span className="rv-hint">Optional. Your words go into the script.</span>
        </CustomRow>
      </div>
      {left && <p className="rv-left">{left}</p>}
    </div>
    <div className="sb-foot"><button type="button" className="sb-btn" disabled={mic.listening} onClick={onWrite}>Write my script</button></div>
  </div>
  )
}
