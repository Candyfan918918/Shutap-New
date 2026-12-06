import { pageMeta } from '@/lib/seo/page-meta'
// Realtors lab (Dec 5 2026): the admin bench for the realtor video scripts.
// Pick a listing and a video, write it in all three tones, see every draft
// and what the checks flagged, rate each script pick / cut / rewrite.
// Nothing here is counted or shown to anyone else; no agent sees a script
// until they are good enough.
import { createFileRoute, notFound } from '@tanstack/react-router'
import { amIAdmin } from '@/lib/admin.functions'
import { RealtorsLab } from '@/pages/realtors/video/Lab'

export const Route = createFileRoute('/realtors-lab')({
  ssr: false,
  head: () => ({ meta: [...pageMeta('Realtors lab — Shutap', 'Private bench for the realtor video script writer.', '/realtors-lab'), { name: 'robots', content: 'noindex' }] }),
  beforeLoad: async () => {
    try {
      if (!(await amIAdmin())) throw notFound()
    } catch {
      throw notFound()
    }
  },
  component: () => (
    <div data-ph-private style={{ display: 'contents' }}>
      <RealtorsLab />
    </div>
  ),
})
