// Shutap for Realtors, the video product (Dec 6 2026, slice 5): the funnel
// the admin page shows. Pure: counts distinct people at each step from event
// rows. A person is their account when signed in, their browser otherwise.
// Admin accounts, every browser an admin was ever seen on, and smoke-test
// events are left out before this is called (admin-realtors.functions.ts):
// the numbers count real users only.
import { funnelOf, tally, type FunnelEvent, type FunnelRow, type FunnelStep } from '../../shops/funnel'

export { tally, type FunnelEvent, type FunnelRow }

/** The realtor kit (the product this one replaces) also files its events
 *  under 'realtors': only these names belong to the video product. */
export function isVideoEvent(name: string): boolean {
  return name.startsWith('rv_') || name.startsWith('realtor_')
}

export const REALTOR_FUNNEL_STEPS: FunnelStep[] = [
  { key: 'opened', label: 'Opened the page', test: (e) => e.name === 'rv_open' || e.name === 'rv_step' },
  { key: 'sheet', label: 'Got a fact sheet (read a link, pasted text or typed it)', test: (e) => (e.name === 'realtor_listing_read' && e.properties?.['found'] === true) || e.name === 'rv_type_it_in' },
  { key: 'confirmed', label: 'Said "Yes, that\'s it"', test: (e) => e.name === 'rv_confirm' },
  { key: 'saved', label: 'Saved the listing (signed up)', test: (e) => e.name === 'realtor_listing_saved' },
  { key: 'video', label: 'Picked a video', test: (e) => e.name === 'rv_video' },
  { key: 'script', label: 'Got a script', test: (e) => e.name === 'realtor_script_written' },
  { key: 'film', label: 'Tapped "Film it"', test: (e) => e.name === 'rv_film_tap' },
  { key: 'camera', label: 'Turned the camera on', test: (e) => e.name === 'rv_camera' && e.properties?.['ok'] === true },
  { key: 'filmed', label: 'Filmed every shot', test: (e) => e.name === 'rv_shot' && Number(e.properties?.['n']) >= Number(e.properties?.['of']) && Number(e.properties?.['of']) > 0 },
  { key: 'made', label: 'Made a video', test: (e) => e.name === 'realtor_video_made' },
  { key: 'savedVideo', label: 'Saved a video to their phone', test: (e) => e.name === 'realtor_video_saved' },
]

export function realtorFunnel(events: FunnelEvent[]): FunnelRow[] {
  return funnelOf(REALTOR_FUNNEL_STEPS, events)
}
