// Is the realtor video product open to this caller? Server only.
// True when the realtorsvideo flag is on (it is, since Dec 6 2026) or for an
// admin (when it is switched off with SHUTAP_FLAG_REALTORSVIDEO=0). Every
// server function of the product asks this first.
import { readFlags } from '../../flags'

export async function realtorsVideoOpenFor(admin: any, userId: string | null, env: Record<string, string | undefined> = process.env): Promise<boolean> {
  if (readFlags(env).realtorsvideo) return true
  if (!userId) return false
  try {
    const { data, error } = await admin.rpc('has_role', { _user_id: userId, _role: 'admin' })
    return !error && !!data
  } catch {
    // a role that cannot be read is not an admin
    return false
  }
}
