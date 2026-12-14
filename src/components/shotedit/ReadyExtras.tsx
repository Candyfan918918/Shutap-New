// Under "Save to your phone" on the finished-video screen (Dec 14 2026):
// where the music comes from, and the two ways back in to change the video.
// Shared by /smallbusiness and /realtors.
import './edit.css'

export function ReadyExtras({ unit, onEdit, onWords }: { unit: 'shot' | 'take'; onEdit: () => void; onWords: () => void }) {
  return (
    <>
      <div className="se-note">
        <div className="i" aria-hidden>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></svg>
        </div>
        <div>
          <b>Let the app add the music</b>
          <span>Save the video to your phone, then upload it to the platforms you post on and let them assign music to you.</span>
        </div>
      </div>
      <div className="se-again">
        <button type="button" onClick={onEdit}>Edit a {unit}</button>
        <button type="button" onClick={onWords}>Change the words</button>
      </div>
      <p className="se-fine">Changing it makes the video again. It does not use another video from your plan.</p>
    </>
  )
}
