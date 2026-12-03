# Cricket auction eligibility data operations

## Eligibility rule

A player is eligible for random selection only when both conditions are true:

1. At least one **verified historical ICC Top 100** record exists for that player. Any Test, ODI or T20I ranking category qualifies: batting, bowling or all-rounder. Any date in the past qualifies; current ranking is irrelevant.
2. At least one **verified match-scorecard record** exists for that player in the selected auction format. `IPL 2026` requires an IPL 2026 appearance, not merely an IPL career appearance.

There is no rating threshold and no fallback pool. The setup page reads only verified database records.

## Apply the migration

Run `20261203_icc_ranking_eligibility.sql` in the Supabase SQL Editor:

https://supabase.com/dashboard/project/dvmrettfocxtmxhtadcb/sql

## Add historical ICC ranking evidence

Use one row for each documented Top 100 appearance. Do not mark a row verified until the source has been checked. The source URL should point to the dated ICC ranking page, archived ICC ranking page, or a reliable archived record that proves the rank, role, format and date.

Example insert (replace all example values with evidence; this example is deliberately not a real player record):

```sql
insert into public.cricket_icc_ranking_evidence
  (player_key, player_name, country, ranking_format, ranking_role,
   rank, ranked_on, source_url, source_title, verification_status)
values
  ('Example Player|Example Country', 'Example Player', 'Example Country',
   'ODI', 'Batting', 87, '2010-01-01',
   'https://www.icc-cricket.com/rankings', 'Replace with exact dated source',
   'unverified');
```

After checking the evidence, an authorized database reviewer can approve it in the SQL Editor:

```sql
update public.cricket_icc_ranking_evidence
set verification_status = 'verified',
    verified_at = now(),
    reviewer_note = 'Checked against the linked dated ranking source'
where id = 'PASTE-EVIDENCE-ROW-UUID';
```

Reject unsupported or incorrect submissions by setting `verification_status = 'rejected'`.

## Record format appearances

The existing `cricket_player_match_submissions` table is the evidence source for format eligibility. Add at least one scorecard-backed row for the player and exact format, with `source_url` pointing to the match scorecard. Keep it `unverified` until reviewed; then mark it `verified`.

The `player_key` must exactly match the catalogue identity: `Player Name|Country`. Use `T20I`, `ODI`, `Test`, `IPL`, or `IPL 2026` exactly as the format value.

Example match appearance insert (replace with an actual scorecard reference; keep the row unverified until checked):

```sql
insert into public.cricket_player_match_submissions
  (player_key, player_name, country, format, match_ref, match_date,
   innings_and_bowling, fielding, source_url, verification_status)
values
  ('Example Player|Example Country', 'Example Player', 'Example Country',
   'ODI', 'Replace with match ID or scorecard title', '2010-01-01',
   '{}'::jsonb, '{}'::jsonb,
   'https://example.com/replace-with-real-scorecard', 'unverified');
```

After reviewing the scorecard, approve that row:

```sql
update public.cricket_player_match_submissions
set verification_status = 'verified', updated_at = now()
where id = 'PASTE-MATCH-ROW-UUID';
```

## Review and safety

- Never infer ICC Top 100 history from fame, career quality, an award, or a current ranking alone.
- Never infer format appearance from a player's general profile or a different format.
- A single valid historical ranking record is enough for the ICC condition; the match condition is checked separately for the selected format.
- Keep the original source URL and date so the decision is auditable.
- The app intentionally blocks random auction start when the verified pool is too small. It will not silently substitute the old manually curated list.

## Official starting point

ICC player rankings: https://www.icc-cricket.com/rankings
