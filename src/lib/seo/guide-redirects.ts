// Kept apart from guides.ts (Dec 9 2026) so the redirect check that runs on
// every guide visit doesn't pull all the article text into the main script.
/** Old guide addresses that had "generator" in them (retired Oct 30 2026).
 *  They redirect, so links and search results keep working. */
export const GUIDE_SLUG_REDIRECTS: Record<string, string> = {
  "storytime-script-generator": "storytime-script-writer",
  "stand-up-bit-generator": "stand-up-bit-writer",
  "pov-skit-generator": "pov-skit-writer",
  "ai-joke-generators-compared": "ai-joke-tools-compared",
  "best-ai-joke-generator-for-tiktok": "best-ai-joke-tool-for-tiktok",
  "ai-roast-generator": "ai-roast-tools-compared",
  // Nov 9 2026: addresses people arrive at (outside links, ads) that never
  // were guides. A value starting with "/" is a page elsewhere on the site.
  "office-holiday-party-speech": "/toasts/office-holiday-party",
  "how-shutap-writes-a-bit": "/how-it-works",
};
