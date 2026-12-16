import { useSmallBusinessOpen } from '@/hooks/use-smallbusiness-open'
import { createFileRoute } from '@tanstack/react-router'
import { ogImageMeta } from "@/lib/seo/meta";
import { DocLayout } from '@/components/site/DocLayout'
import { SITE_URL } from '@/lib/site'

const URL = `${SITE_URL}/privacy`
const TITLE = "Privacy Policy — Shutap"
const DESCRIPTION =
  "How Shutap handles your data: bits private until you post, names removed from anything you post, never used to train AI, never sold, delete your account anytime."

export const Route = createFileRoute('/privacy')({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: 'description', content: DESCRIPTION },
      { property: 'og:title', content: TITLE },
      { property: 'og:description', content: DESCRIPTION },
      { property: 'og:type', content: 'website' },
      { property: 'og:url', content: URL },
      ...ogImageMeta(),
      { name: 'twitter:title', content: TITLE },
      { name: 'twitter:description', content: DESCRIPTION },
    ],
    links: [{ rel: 'canonical', href: URL }],
  }),
  component: PrivacyPage,
})

function PrivacyPage() {
  // Shutap for small business is described only to someone who can open it
  // (launched, or an admin while it is hidden); the date moves with it.
  const sbOpen = useSmallBusinessOpen()
  return (
    <DocLayout
      active="/privacy"
      title="Privacy Policy"
      subline={`Last updated: ${sbOpen ? 'December 15, 2026' : 'November 16, 2026'} · Controller: Shutap`}
    >
      <h3>1. The short version</h3>
      <p>
        What you write for your own bits, toasts and realtor kits is saved as you typed it,
        names, places, addresses, phone numbers and emails included, so your work comes back
        the way you wrote it. <b>Your bits stay private unless you
        post them.</b> When you post to a room, our scrubber uses automated checks and an AI model
        to remove names, addresses, places, phone numbers and emails from what is posted. It can
        miss things, so leave out details you don&rsquo;t want public. Your profile and posts show the name and picture
        from your sign-in, and you can change both. <b>We do not sell your personal data, we do not use your content to train AI
        models, and we never add your stories or bits to the Shutap joke dataset.</b> You can delete
        your posts, comments or whole account at any time.
      </p>

      <h3>2. What we collect</h3>
      <ul>
        <li>
          <b>Account:</b> your email (for sign-in and account emails); the name and picture your
          Google or Apple sign-in shares, or, if you sign in with email, a name made from the part
          of your email address before the @; your plan; timezone, notification settings and
          consent records. Your account record also keeps the name your sign-in provider shared,
          your picture&rsquo;s web address, your approximate city and country, your browser and how
          many times you have signed in.
        </li>
        <li>
          <b>What you write:</b> your story is saved as you typed it, with your bits and any rewrites you ask for. The short video is drawn from the bit on your own device; we don&rsquo;t
          keep a copy of the file.
        </li>
        <li>
          <b>Downloads:</b> when you download a video or picture,
          we record which bit, which kind, your plan and the day, to count your daily limit and to
          see which outputs people use. We don&rsquo;t keep the files.
        </li>
        <li>
          <b>Rooms:</b> what you post, your comments, likes, saves, follows and reports.
        </li>
        <li>
          <b>Daily limit counters:</b> how many bits you&rsquo;ve made today, tied to your account
          or, for guests, to a random ID stored in your browser, plus, for guests, a short hash of
          your network address for rate limiting. Counters hold no story text.
        </li>
        <li>
          <b>Enterprise requests:</b> if you use the form at shutap.com/business, the name, title,
          company, work email, company size, needs, timeline and message you send. They are emailed to us and used only to
          reply to you. They are not added to your account or to our dataset.
        </li>
        <li>
          <b>Billing:</b> Basic and Pro payments are handled by Stripe. We keep your plan status and
          receipts, not your full card number.
        </li>
        <li>
          <b>Analytics (PostHog):</b> the pages you visit and the actions you take (such as writing
          a bit or starting checkout), your device and browser, your IP address (which PostHog uses
          to estimate your approximate location) and error reports. When you sign in, these are
          linked to your account ID, email and name. Our own database also logs the pages you
          visit, where you came from (referrer and campaign tags), your approximate city and your
          browser. For visitors in the United States we look up the approximate state and city from
          your IP address with ipapi.co, and keep only the state and city, not the address.
        </li>
        <li>
          <b>Session replay (PostHog):</b> recordings of clicks, scrolling and the pages you move
          through, used to find and fix problems. Replays show Shutap&rsquo;s own pages, menus and
          buttons. Everything you type, the text of your stories and bits, My creations, Mirror
          and profile, and your name in the menu are hidden, and profile pictures and bit images
          are not recorded. Public pages, such as rooms and posted bits, are recorded as anyone
          would see them. Replays are kept for 30 days.
        </li>
        <li>
          <b>Ad measurement (OpenAI Ads):</b> when you arrive from an ad in ChatGPT, OpenAI&rsquo;s
          measurement pixel stores the ad&rsquo;s click reference in a cookie and tells OpenAI when a
          new account is made, so we can see which ads lead to sign-ups. It is not sent anything
          you type, your stories or bits, your name or your email.
        </li>
        <li>
          <b>Joke battle:</b> the jokes in the homepage joke battle are in-house, never taken
          from anyone&rsquo;s story. When you play, we record which line you picked (or that you
          picked none of them, or skipped), how long you took, and a random ID kept in your browser.
          If you&rsquo;re signed in, your picks are linked to your account. We use picks to improve
          Shutap&rsquo;s suggestions and to show you your own rank, streak and humor type. Other players never
          see your picks.
        </li>
        <li>
          <b>Technical:</b> standard device and log data.
        </li>
      </ul>

      <h3>3. How we use it</h3>
      <p>
        To write your bits and rewrites; to run rooms; to enforce limits; to run the crisis check;
        to provide the Mirror for Pro members (a private read-back of your activity on Shutap); to bill you; to run the joke battle and learn from its picks which jokes land; to understand how Shutap is used and fix problems; to keep the
        service safe; to improve it using aggregated, de-identified data; and to comply with the
        law.
      </p>

      <h3>4. What&rsquo;s public, and who sees the rest</h3>
      <p>
        Only what you post to a room is public. Posting a bit also publishes the cleaned story
        behind it on its own page. A post appears under the profile name and picture you had when
        you posted it, along with your comments, likes and follows, and your current profile
        picture can be seen by anyone. Bits you don&rsquo;t post stay private. The Mirror is private
        to you. Anyone can download or share a public post, so deleting it can&rsquo;t recall those
        copies.
      </p>
      <p>
        <b>Shutap staff don&rsquo;t read the text of your stories or bits, except to fix a problem
        you report or when the law requires it.</b> Bits you post to a room are public, and we
        review a post when someone reports it. Your stories and bits are never added to the Shutap joke dataset,
        which the Shutap team writes, selects and rates in-house, and Shutap never uses them to
        train or tune AI models.
      </p>

      <h3>5. AI processing</h3>
      <p>
        Your text is sent, through the Lovable AI Gateway, to AI models from Google (Gemini) and
        OpenAI to run the crisis check, write and rank your bits, write rewrites, build the Mirror
        and, when you post to a room, remove identifying details from what is posted. Your story
        reaches these models as you typed it.{' '}
        <b>We do not use your content to train AI models.</b> We send it to these providers only to
        produce your result, and their handling of what we send is governed by their own terms.
      </p>

      <h3>6. Service providers</h3>
      <p>
        Lovable / Supabase (hosting and database), Google and OpenAI (AI models, via the Lovable AI
        Gateway), Stripe (payments), Resend (email), PostHog (analytics and session replay),
        ipapi.co (approximate state and city of US visitors) and OpenAI Ads (ad measurement).
        Each uses data only to provide its service to us.
      </p>

      <h3>7. Legal and safety disclosure</h3>
      <p>
        We may disclose information when the law requires it (for example, valid legal process) or
        to prevent imminent harm. If the crisis check flags what you write, Shutap saves no story
        and no bit, only a record that a flag happened, with its category and severity, linked to
        your account. That record stays
        private, is excluded from aggregated data, and is never sold.
      </p>

      <h3>7a. Shutap Enterprise requests</h3>
      <p>
        If you ask about Shutap Enterprise or the joke dataset at shutap.com/business, we collect
        the name, title, company, work email, company size, needs, timeline and message you
        send. The form emails them to us through Resend. We use them only to reply, to scope a
        solution and to share pricing. We do not add them to an account, to Mirror patterns or to
        the joke dataset, and we do not sell them. Please do not send confidential company
        material through the form. If we later work together, how company material is handled
        would be set out in a separate written agreement before any is shared. To see or delete
        your request, write to hello@shutap.com.
      </p>

      <h3>8. Retention</h3>
      <p>
        We keep your data while your account is active and as long as needed for the purposes
        above. You can delete a post or comment at any time; it is removed from Shutap at once,
        including the post&rsquo;s story page, and the record is erased when you delete your
        account. Deleting your account in your profile removes your account, profile, uploaded
        profile pictures, bits and the cleaned stories behind them, posts and comments, and cancels
        any subscription, except where the law requires us to keep something. Some records stay
        after account deletion with the link to you removed: page-visit logs, crisis-check
        records, daily counters and logs of failed bit attempts (which hold no story or bit text).
        Your sign-in provider&rsquo;s name stays in your account record until you delete the
        account, even if you change your profile name. To delete a single private bit, email
        hello@shutap.com. Analytics records in PostHog are not removed automatically when you
        delete your account; email us and we will delete them. Session replays are deleted after
        30 days. Daily counters are kept per day and hold no story text.
        Enterprise requests are kept in our email only as long as needed to respond and for our
        records, and you can ask us to delete yours. For guests, the cleaned story and bit are kept
        under the random browser ID, not a name or email, and move to your account if you sign in
        from the bit you just wrote. Guest bits are not currently deleted automatically.
      </p>

      <h3>9. Security</h3>
      <p>
        We use reasonable technical and organizational measures to protect your data. No system is
        perfectly secure. If a breach affects your personal data, we&rsquo;ll notify you and the
        authorities as the law requires.
      </p>

      <h3>10. Your rights</h3>
      <p>
        Depending on where you live (including under <b>GDPR</b> and{' '}
        <b>California&rsquo;s CCPA/CPRA</b>), you may have the right to access, correct, delete,
        export, object to or restrict processing of your data, and to withdraw consent.{' '}
        <b>You can delete your posts, comments or whole account in the app.</b> For a copy of your
        data, or to delete a single bit or anything else, email hello@shutap.com. We don&rsquo;t sell personal data, so there is nothing to
        opt out of there. We won&rsquo;t treat you differently for using these rights.
      </p>

      <h3>11. Children</h3>
      <p>
        Shutap is for adults <b>18+</b>. We don&rsquo;t knowingly collect data from anyone under
        18. If we learn we have, we delete it.
      </p>

      <h3>12. International transfers</h3>
      <p>
        If you use Shutap from outside the US, your data may be processed in the US and other
        countries where our providers operate. Where required, we rely on Standard Contractual
        Clauses or equivalent safeguards for transfers out of the EEA, UK and Switzerland.
      </p>

      <h3>13. Cookies</h3>
      <p>
        We use essential cookies and browser storage to sign you in and keep the service secure, and
        PostHog analytics cookies and browser storage to measure use and record session replays.
        You can block or clear cookies in your browser settings.
      </p>

      {sbOpen && (
        <>
          <h3>Shutap for small business</h3>
          <ul>
            <li>
              <b>Your business:</b> we keep what you tell us about it: its name, city, address,
              website, logo, the things you say your videos can mention, and your choices (the kind
              of funny, video length, who is on camera, your code word offer). If you look your
              business up, its name and city are sent to Google to find the listing, and the
              listing&rsquo;s details and a few of its public reviews are read once to suggest what
              your videos can mention. If you give a website, we fetch its icon to use as your logo.
            </li>
            <li>
              <b>What happened today:</b> what you type or say is saved as you gave it, with the
              skits written from it. If you use the microphone, your phone&rsquo;s own speech-to-text
              (from Apple or Google) turns your voice into text; Shutap receives the text, not the
              recording. The text is sent to the AI providers that write the skits.
            </li>
            <li>
              <b>Your clips and videos:</b> the three clips you film stay on your phone; your phone
              puts them together. Only the finished video is uploaded, to private storage, so you
              can download it again from My creations. It is kept for 30 days and then deleted
              automatically, and you can delete it sooner. Only you are given a link to it. Our
              staff do not watch your videos, they are never published by us, and they are never
              used to train AI models.
            </li>
            <li>
              <b>Reminder email:</b> sent to your sign-up address only while you have
              &ldquo;Remind me tomorrow&rdquo; turned on.
            </li>
          </ul>
        </>
      )}

      <h3>14. Changes and contact</h3>
      <p>
        We&rsquo;ll post updates with a new date and tell you in the app about material changes.
        Questions or requests: hello@shutap.com.
      </p>
    </DocLayout>
  )
}
