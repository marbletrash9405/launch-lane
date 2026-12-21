# Launch Lane: "don't get sued" checklist

Checked December 21, 2026 against a 20-point checklist for small websites. This is not legal advice. Before launch, have a parent, an advisor, or a volunteer attorney read the Terms, Privacy Policy and Cookie Policy.

| # | Item | Status | Where |
|---|------|--------|-------|
| 1 | Privacy policy | Done. Covers what's collected, who sees it, providers (incl. Cloudflare via Clerk), students/guardian rights, 45-day response, breach notice | `/privacy` |
| 2 | Terms & conditions | Done. Adds guardian agreement for minors, fees/refunds, student work rules, honest listings, copyright takedown | `/terms` |
| 3 | Cookie policy | Done. Lists every cookie (all strictly necessary) | `/cookies` |
| 4 | Cookie consent | Not needed: only strictly necessary cookies, no analytics or ads. The Cookie Policy explains why there's no banner and promises to ask first if that changes | `/cookies` |
| 5 | Refund policy | Launch Lane charges nothing and never handles money; refunds are between the people involved | Terms §5, FAQ |
| 6 | Form consent | Required "I agree" box when finishing a profile, saved as `users.terms_accepted_at`; guardians tick a box agreeing on the student's behalf before approving | `/complete-profile`, guardian approval page |
| 7 | Only necessary data | No phone, birthdate, school, payment, or location. Address is only used to confirm Mercer Crossing and is never public | Privacy |
| 8 | Analytics tracking | None used | — |
| 9 | Third-party embeds | Google Fonts removed (fonts now bundled with the site). Only Clerk sign-in (and Google, if chosen) loads from outside | `main.tsx` |
| 10 | Accessibility | Automated axe check: 0 issues on all 15 public pages at desktop and phone widths. Skip link, focus outlines, pinch-zoom allowed | `/accessibility` |
| 11 | Alt text | Listing photos and logos have descriptions; decorative icons hidden | `ListingCard.jsx` |
| 12 | Color contrast | Small gold labels darkened on light backgrounds / lightened on dark teal to pass 4.5:1 | `globals.css` |
| 13 | Keyboard-friendly forms | All fields labeled; everything reachable by Tab | — |
| 14 | Clear button labels | Checked by the audit | — |
| 15 | Remove fake reviews | No reviews or ratings on the site. Removed the FAQ line that promised "ratings and reviews". Sample listings are labeled "Sample listing" | `ListingCard.jsx`, FAQ |
| 16 | Unsupported claims | Removed made-up certifications from sample data; "we check every address" reworded to "we review every address" (it's a manual review); no phone-number claim | demo data, home, How it works |
| 17 | Business details | Footer says who runs it, where (Farmers Branch, TX), and the contact email | `Footer.jsx` |
| 18 | Image copyright | Only Viraj's own logo is used. About page photo placeholder removed; Terms require uploaders to own their photos, with a takedown email | About, Terms §10 |
| 19 | Applicable local laws | Texas SCOPE Act (HB 18): guardians approve, no targeted ads, no selling minors' data, no precise location, guardians can view/delete. Texas Labor Code §51.011 (minimum employment age 14): openings at student businesses now require age 14+ (enforced by the API); 13-year-olds can still list services and take one-time neighbor jobs | Terms §3, §7; `jobs.ts` |
| 20 | Other legal risks | "As is" and liability limits, no background-check claims, dangerous-work ban, Texas law governs | Terms |

## Still for a human to decide

- Whether Launch Lane is (or will be) a registered nonprofit. The site says "free, not-for-profit community project", which doesn't claim a legal status. Change the wording if it becomes a registered nonprofit.
- A quick read of the policies by an adult advisor or volunteer attorney before launch.
- Signed-in pages (complete profile, dashboard, messages, admin) need a real sign-in to audit; test those once with only the keyboard.
