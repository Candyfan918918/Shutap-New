// Shutap for Realtors, the video product: the words on the screens from
// status to script (the design Candy reviewed on Dec 5 2026). Here, and not
// in the flow, so the demo on the page shows the same words the product does.
import type { SaleStatus, ShootKey, VideoCamera, VideoTone } from './shoots'

export const STATUS_LINES: Record<SaleStatus, string> = { listed: 'Show it off the day it goes live.', open: 'Get people through the door.', price: 'Earn a second look at the new price.' }
export const SHOOT_LINES: Record<ShootKey, string> = {
  reveal: 'Your best shots with a few words.',
  tour: 'Walk through the house, room by room.',
  neighborhood: 'What is around it, in your words.',
  rundown: 'Every fact on your sheet, read off a teleprompter.',
  invite: 'Day, time and one reason to come.',
  moment: 'A joke filmed during the open house.',
  doors: 'A quick clip on the day.',
  alert: 'The new price over your best shots.',
}
export const TONE_LINES: Record<VideoTone, string> = { funny: 'Opens with a joke about house hunting or about you. Quick cuts.', trust: 'Opens with the strongest fact. Calm, room by room.', luxury: 'Few words, slow shots, no jokes.' }
export const CAMERA_LINES: Record<VideoCamera, string> = { me: 'You talk to the camera for some shots.', voice: 'You film the house and say the lines from behind the camera.', text: 'The lines show as text on the video.' }
