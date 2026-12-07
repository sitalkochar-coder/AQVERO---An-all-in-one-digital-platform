# AQVERO automatic cricket statistics sync

## What this does
- Downloads public Cricsheet ball-by-ball JSON archives for ODI, Test, T20 internationals, and IPL.
- Aggregates career runs, fours, sixes, wickets, LBW/bowled wickets, dot balls, maidens, fielding dismissals, ducks, match milestones and basic rates.
- Upserts the latest aggregates into `public.cricket_player_stats_feed`, including each player's latest observed match date (`stats.lastMatchDate`).
- Uses the date to mark a player Verified only when a scorecard confirms an appearance on/after 1 January 2011. Missing source coverage remains Pending Review.
- GitHub Actions runs daily at 03:17 UTC and can also be started manually.

## One-time setup (required)
1. Run `20261203_automatic_player_stats_feed.sql` in the Supabase SQL editor if the feed table is not already installed.
2. In GitHub, open Settings → Secrets and variables → Actions → New repository secret.
3. Add `SUPABASE_URL` (the project URL) and `SUPABASE_SERVICE_ROLE_KEY` (Supabase Project Settings → API keys → service_role). **Never put the service-role key in website JavaScript or commit it to the repository.**
4. Open Actions → Refresh cricket player statistics → Run workflow and wait for a successful run that writes `stats.lastMatchDate`.
5. For an existing database, run `20261207_post_2010_player_eligibility.sql` in the Supabase SQL editor. For a fresh setup, the updated `database/cricket-auction-final.sql` and `database/cricket-auction-complete.sql` now include the feed table and server-side eligibility check.

Supabase SQL editor: https://supabase.com/dashboard/project/dvmrettfocxtmxhtadcb/sql
GitHub Actions: https://github.com/sitalkochar-coder/AQVERO---An-all-in-one-digital-platform/actions

## Coverage and accuracy limits
Cricsheet is a public ball-by-ball archive, not a complete official world cricket database. Coverage varies by team, era and competition. T20I data is filtered to matches tagged as international in the archive. IPL career and IPL 2026 season are separate feeds. Player matching uses names in the AQVERO directory; spelling differences or unlisted aliases can be missed. The job does not fabricate missing records.
The importer syncs aggregate stats and the latest date found in the scorecards; it does not reconstruct every official career record, and some match-level bonuses/innings details may be incomplete. A missing last-match date means Pending Review, not that the player never played after 2010. Check the source link and sync timestamp before relying on figures. Do not use this feed as proof of ICC Top 100 eligibility.
