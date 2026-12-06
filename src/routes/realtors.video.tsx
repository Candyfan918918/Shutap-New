// The realtor video product was built here while it was hidden (Dec 5 2026).
// Dec 6 2026: it is /realtors. This address sends people there; with
// SHUTAP_FLAG_REALTORSVIDEO=0 it opens for an admin only, as before.
// Client-only, noindex, and listed in public/robots.txt.
import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { pageMeta } from '@/lib/seo/page-meta'
import { amIAdmin } from '@/lib/admin.functions'
import { getFlags } from '@/lib/flags.functions'
import { RV_PATH } from '@/pages/realtors/video/Flow'
import { RealtorsVideoPage } from '@/pages/realtors/video/Page'

export const Route = createFileRoute('/realtors/video')({
  ssr: false,
  head: () => ({ meta: [...pageMeta('Listing videos — Shutap for Realtors', 'Paste your listing link, check the facts, and film it on your phone.', RV_PATH), { name: 'robots', content: 'noindex' }] }),
  beforeLoad: async () => {
    const flags = await getFlags().catch(() => null)
    if (flags?.realtorsvideo) throw redirect({ to: '/realtors', replace: true })
    try {
      if (!(await amIAdmin())) throw notFound()
    } catch {
      throw notFound()
    }
  },
  component: () => (
    <div data-ph-private style={{ display: 'contents' }}>
      <RealtorsVideoPage path="/realtors/video" />
    </div>
  ),
})
