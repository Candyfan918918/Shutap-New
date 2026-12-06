// Is the realtor video product open to this caller? Server only.
// True when the realtorsvideo flag is on (launched) or for an admin (the
// founder tests end to end while it is dark). Every server function of the
// product asks this first, so nothing answers a visitor before the switch.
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
