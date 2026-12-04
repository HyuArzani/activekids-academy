---
agent: agent
description: Fill the landing page and coaches page content from the owner's brief
---

You are filling in the public site content for ActiveKids Academy. Follow
`.github/copilot-instructions.md`.

## Source of truth

`docs/content/landing-content-brief.md`, written by the owner. Read it fully
first.

**Never invent facts.** Coach names, licences, experience, prices, ages,
schedule, address, phone numbers, social handles, achievements, and
testimonials come only from the brief. If the brief leaves something blank,
keep a neutral line and add it to the "Missing from brief" list in your
summary. Do not write fake testimonials or statistics.

You may write freely: headlines, section descriptions, program blurbs,
values, image alt text, and SEO title and description, in the tone the brief
asks for.

## Where content lives (two layers)

1. **`src/config/public-site.ts`**: brand name, logo, hero text and image,
   highlights, program cards with images, about section, coach profiles with
   portraits, philosophy, training photos and videos, social links. Edit this
   file.
2. **Admin CMS (published snapshot in the database)**: takes precedence for
   hero, about, programs, schedules, coaches, location, contact, registration
   call to action, gallery, and videos. Field limits are in
   `landingContentSchema` in `src/lib/domain/cms.ts`. Do not write to the
   database. Instead produce `docs/content/cms-entry.md`: one section per CMS
   form tab, with the exact text to paste into each field, respecting the
   schema's maximum lengths.

Keep both layers consistent, so the page reads the same whether or not a CMS
page is published.

## Writing rules

- Bahasa Indonesia, for parents of children aged about 5 to 15. Warm, clear,
  confident. Short sentences. No exaggerated claims ("terbaik", "nomor 1")
  unless the brief supplies proof.
- English is allowed only for the display headlines already styled that way
  (for example "PLAY. LEARN. GROW.") and only if the brief keeps them.
- Replace every "Futsal Academy" with the brand name from the brief,
  including `logo.text`, `logo.subtext`, and `imageAlt`.
- Hero description at most 160 characters. Program descriptions at most 140.
  Coach biography at most 300.
- Every image has specific alt text describing what is in the picture.
- WhatsApp number in international digits (`62...`), no spaces or plus sign.
- YouTube: put only the video id in `videoId` fields, never the full URL.
  Leave empty if the brief has none.

## Images

- Use only image paths or URLs listed in the brief. Local files go under
  `public/images/` and are referenced as `/images/<name>`.
- If the brief has no photo for a slot, keep the existing placeholder and
  list the slot under "Missing from brief". Do not add new stock photos.
- Do not use photos of identifiable children unless the brief states that
  media consent was given for that photo.

## Also update

- `metadata` in `src/app/layout.tsx`: title, description, Open Graph fields,
  using the brand name and a one-sentence description.

## Do not

- Change layout, components, styling, or any file outside
  `src/config/public-site.ts`, `src/app/layout.tsx` (metadata only),
  `public/images/`, and `docs/content/cms-entry.md`.
- Publish anything through the admin CMS.

## Finish

Run `bun run lint` and `bunx tsc --noEmit`. Then summarise: what you filled,
the "Missing from brief" list (slot and what is needed), and remind the user
to paste `docs/content/cms-entry.md` into Admin, Website, and publish.
