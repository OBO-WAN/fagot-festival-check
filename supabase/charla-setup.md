# Short participant poll

The new `/charla` page shares the existing festival branding, hosting and Supabase project. It asks only which one or two topics interest the participant and an optional specific question (up to 1000 characters). It does not ask for a name/email or require the original form again. Answers are stored separately in `public.festival_charla`; they are not linked to the original instrument responses.

The three offered choices are bassoon first aid, common instrument problems, and another topic. Rerun `charla-survey.sql` if you enabled the earlier six-choice preview: it accepts the new `first-aid` topic and restricts new submissions to these three choices. Existing answers retain their original meaning; removed choices appear in private results only when they have saved votes, marked **opción anterior**.

## Enable and test

1. Run [charla-survey.sql](charla-survey.sql) in the same Supabase project's SQL Editor. The existing private organizer setup must already be installed. This creates the poll table with anonymous insert access and read access for the existing approved organizer account.
2. Open the pull request's Cloudflare preview at `/charla`. Submit a clearly marked test response. Sign in at `/organizacion` and select **Encuentro** to check the topic counts and your optional question. The results load only when this tab is opened, so a missing poll table does not prevent reviewing the original survey.
3. After the PR is reviewed/merged and the production Cloudflare deployment completes, share `https://encuesta.festival-fagot.online/charla` with the participants. Until that deployment finishes, use the PR preview link only for testing.

The poll client has its own nonpersistent anonymous session; the organizer's separate sign-in cannot turn a participant submission into an authenticated insert. Public users cannot read/change/delete poll responses. The organizer uses the same read-only access as the existing dashboard. Optional questions are displayed as plain text and protected against formulas when exported to CSV.

## Interpreting results

- Each saved submission counts once; repeat submissions are not deduplicated. With no email/login, this is an interest poll, not a verified one-vote-per-person ballot.
- Each topic's percentage uses the number of submissions as its denominator. Since a participant may select two topics, percentages can total more than 100%.
- **Actualizar preferencias** loads all pages before displaying results; CSV includes the full loaded set. No private answers are prerendered into HTML.
- The original questionnaire, its records, and its notification/confirmation email workflow are unchanged. This poll has an on-screen confirmation and does not send emails.
- Supabase must be running for answers to save. On failure, the participant sees a retry message and their choices/question remain in the open form. There is no offline queue or automatic later submission.

To remove your test vote, match its reference ID in `festival_charla` and delete that individual row through Supabase Table Editor, then refresh the organizer view.

## Checks

`npm test -- --watch=false`, `npm run test:db`, and `npm run build -- --base-href /` cover the participant flow, aggregation, existing survey behavior, and actual PostgreSQL constraints/permissions under modeled Supabase Auth roles. These checks do not submit production responses or send emails. Real-account verification follows steps 1–2.
