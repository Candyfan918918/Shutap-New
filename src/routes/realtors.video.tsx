import { pageMeta } from '@/lib/seo/page-meta'
// Shutap for Realtors, the video product (Dec 5 2026). Hidden while it is
// built: it opens only when the realtorsvideo flag is on, or for an admin
// (the founder tests on her phone first). Private either way: client-only,
// noindex, and listed in public/robots.txt. The public /realtors page is a
// later slice; today's /realtors is unchanged.
import { createFileRoute, notFound } from '@tanstack/react-router'
import { amIAdmin } from '@/lib/admin.functions'
import { getFlags } from '@/lib/flags.functions'
import { RV_PATH } from '@/pages/realtors/video/Flow'
import { RealtorsVideoPage } from '@/pages/realtors/video/Page'

export const Route = createFileRoute('/realtors/video')({
  ssr: false,
  head: () => ({ meta: [...pageMeta('Listing videos — Shutap for Realtors', 'Paste your listing link, check the facts, and film it on your phone.', RV_PATH), { name: 'robots', content: 'noindex' }] }),
  beforeLoad: async () => {
    const flags = await getFlags().catch(() => null)
    if (flags?.realtorsvideo) return
    try {
      if (!(await amIAdmin())) throw notFound()
    } catch {
      throw notFound()
    }
  },
  component: () => (
    <div data-ph-private style={{ display: 'contents' }}>
      <RealtorsVideoPage path={RV_PATH} />
    </div>
  ),
})
