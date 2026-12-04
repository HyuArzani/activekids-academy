# V2 Roadmap (for owner review, nothing committed)

Status: draft, 2026-12-04. Each item lists what it is, how it could be built,
what it costs, what can go wrong, and my recommendation. Third-party rules
and prices below are from memory and change often; each item has a
"confirm first" line for exactly that reason.

Common prerequisite: V2 needs scheduled jobs and some long-running work.
Vercel's free plan runs cron at most daily and has short function limits, so
V2 assumes the app is on the VPS (deployment stage 1 in the
[technical design](./technical-design.md)), with one extra `worker` container
from the same image.

## Summary

| # | Feature | Value | Effort | Running cost | External approval needed | Suggested order |
|---|---|---|---|---|---|---|
| 1 | Automatic WhatsApp reminders | High | Medium | Per message, small | Meta business verification, template approval | 1 |
| 2 | OCR for payment amount | Medium | Small | Near zero | None | 2 |
| 3 | League and championship site | High | Large | None extra | None | 3 |
| 4 | Social content drafts with approval | Medium | Medium | Small (AI calls) | None for drafts | 4 |
| 5 | Auto upload to YouTube | Low to medium | Medium | None | Google API audit | 5 |
| 6 | Auto posting to Instagram, TikTok, YouTube | Medium | Large | None | App review on every platform | 6, after 4 proves useful |

## 1. Automatic WhatsApp reminders

**What:** the app sends reminders itself: session tomorrow, quota almost
used up, payment due, registration approved.

**Options**

| Option | Cost | Risk |
|---|---|---|
| A. WhatsApp Cloud API from Meta (official) | Charged per delivered template message, by category and country; replies inside a customer-opened 24-hour window are free | Needs Meta business verification, a dedicated number, and each template approved |
| B. Indonesian gateway reseller of the official API | Monthly fee plus per message | Easier onboarding, higher cost, vendor lock-in |
| C. Unofficial gateway that drives a normal WhatsApp account | Cheapest | Against WhatsApp terms; the academy's number can be banned, losing the main contact channel |

**Recommendation:** A. Do not use C for a business whose customers all live
on WhatsApp.

**Design sketch**
- Tables: `notification_rules` (which reminder, how long before),
  `notification_outbox` (recipient, template, variables, status, attempts,
  provider id), reusing V1's `contact_log` for history.
- An hourly job fills the outbox; a sender drains it with retry and a daily
  cap per recipient. A webhook endpoint records delivered, read, and failed.
- Parents can opt out per reminder type. Quiet hours 20:00 to 07:00 WIB.
- V1's manual `wa.me` button stays as the fallback.

**Confirm first:** current per-message rate for utility templates in
Indonesia; whether the academy's existing number can be migrated or a new
number is needed.

## 2. OCR to prefill the payment amount

**What:** after the admin picks the proof photo, the amount, date, and
reference number are suggested. The admin always confirms.

**Options**

| Option | Cost | Accuracy on Indonesian bank and e-wallet receipts |
|---|---|---|
| A. In the browser with Tesseract.js | Free, adds a few MB download on first use | Fair on clean screenshots, poor on photos |
| B. Vision-capable LLM, small model, called from the server | A fraction of a US cent per image | Good, also returns bank, date, and reference as structured fields |
| C. Cloud OCR service | Free tier then per image | Good text, but needs custom parsing per bank layout |

**Recommendation:** B with strict output schema, low image resolution, and a
monthly call cap. Show the suggestion with a "periksa kembali" hint and
highlight when the suggested amount differs from the plan price.

**Risks:** the proof contains personal financial data and leaves your
infrastructure; say so in the privacy notice and send only the image, never
names. Never auto-confirm a payment from OCR.

## 3. League and championship site

**What you asked for:** a site for a league or championship where teams,
logos, pictures, and players are entered by hand.

**Recommendation on shape:** build it as a module in this codebase, sharing
login, storage, design system, and deployment, served on its own subdomain
(for example `liga.<domain>`). A separate project would double the hosting
and maintenance work for no benefit at this size.

**Phase 3a, manual entry (what you described)**

| Table | Main fields |
|---|---|
| `competitions` | name, slug, type (league or cup), season, age group, logo key, status |
| `teams` | name, short name, logo key, team photo key, home base, contact |
| `competition_teams` | competition, team, group |
| `players` | full name, birth date, photo key, optional link to an academy `student` |
| `team_players` | team, competition, player, shirt number, position |

- Admin screens: create competition, add teams with logo and photo upload,
  add players one by one or by pasting from a spreadsheet.
- Public pages: competition home, team list, team page with roster.
- New role `league_admin`, so league staff do not get academy access.
- Player birth dates are never shown publicly, only age group.
- Photos of players need the same media consent as V1.

**Phase 3b, later**
`matches`, `match_events` (goals, cards), standings computed by a query,
fixtures generator, top scorers, printable match sheets, a team manager role
so teams register their own players with admin approval.

**Cost:** no new services. Public pages are cached like the landing page.
Storage grows with photos; this is where Cloudflare R2 becomes necessary.

**Open questions for you:** one competition at a time or several; are teams
only from your academy or from outside clubs; do you need age verification
documents (that would be sensitive data and changes the storage rules).

## 4. Scheduled content drafts for Instagram, YouTube, TikTok

**What:** a scheduled job prepares posts so the admin only reviews and taps
publish.

**Recommendation:** split into two steps and build only the first now.

**Step 4a, drafts with approval (recommended)**
- Sources: weekly schedule, registration openings, published gallery items,
  student milestones, league results once item 3 exists.
- A weekly job creates items in a `content_queue`: caption in Bahasa
  Indonesia, hashtags, a rendered image from brand templates (server-side
  image rendering, no design tool needed), and target platforms.
- Admin screen: approve, edit, or discard. Approved items get a
  "Unduh dan buka Instagram" action: the image downloads, the caption is
  copied, the app opens. No platform API is involved.
- Hard rule in code: a child without media consent can never appear in a
  generated item.

**Step 4b, direct posting (later, see item 6)**

**Cost:** AI text generation for a handful of posts a week is negligible.
Image rendering runs on the VPS.

**Risks:** generic AI captions damage a brand faster than no posts. Keep the
human approval step permanently.

## 5. Auto upload to YouTube

**What:** staff pick a video file in the app and it lands on the academy's
YouTube channel as unlisted, with the link saved to the student.

**Is it possible:** yes, with conditions.
- The YouTube Data API allows uploads, but each upload uses a large share of
  the default daily quota, which works out to only a handful of uploads a
  day.
- Videos uploaded through an API project that has not passed Google's audit
  are locked to private. Unlisted, which parents need, requires passing the
  audit.
- Video files are large. They must go from the browser directly to YouTube
  with a resumable upload; they must never pass through the app server.

**Recommendation:** low priority. The manual step costs the coach about two
minutes per video, and the audit can take weeks. If you want it, start the
audit application early and build the feature only once it is approved.

**Confirm first:** current quota cost per upload, current audit rules.

## 6. Direct posting to Instagram, TikTok, YouTube

**What:** approved items from the content queue are published by the app.

**Conditions as I know them**
- Instagram: a Business or Creator account linked to a Facebook Page, a Meta
  app with the content publishing permission approved through app review.
- TikTok: the Content Posting API; apps that have not passed TikTok's audit
  can only post privately.
- YouTube Shorts: same API and audit as item 5.

**Recommendation:** only after step 4a has run for a couple of months and you
are approving most drafts unchanged. Each platform is a separate approval
process with its own breakage risk; a paid scheduling tool may be cheaper
than building and maintaining three integrations. Decide then.

## Technical groundwork shared by V2

| Piece | Used by |
|---|---|
| `worker` container and job table with retry, or a scheduler calling `/api/internal/*` with a secret header | 1, 4, 5, 6 |
| Outbox pattern | 1, 6 |
| Encrypted storage of third-party tokens (Meta, Google, TikTok) | 1, 5, 6 |
| Media consent flag, enforced in queries | 3, 4, 6 |
| Storage on R2 | 3, 4 |
| Spending caps and usage counters for every paid API | 1, 2, 4 |

## What I need from you to turn this into a plan

1. Rank the six items, or accept the suggested order.
2. For item 1: is a new dedicated WhatsApp number acceptable?
3. For item 3: answers to the three open questions.
4. For items 5 and 6: do you want to start the platform approval processes
   now, since they take time and cost nothing to begin?
