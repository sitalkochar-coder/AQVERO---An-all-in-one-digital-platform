# AQVERO automatic cricket statistics sync

## What this does
- Downloads public Cricsheet ball-by-ball JSON archives for ODI, Test, T20 internationals, and IPL.
- Aggregates career runs, fours, sixes, wickets, LBW/bowled wickets, dot balls, maidens, fielding dismissals, ducks, match milestones and basic rates.
- Upserts the latest aggregates into `public.cricket_player_stats_feed`.
- GitHub Actions runs daily at 03:17 UTC and can also be started manually.

## One-time setup (required)
1. Run `20261203_automatic_player_stats_feed.sql` in the Supabase SQL editor.
2. In GitHub, open Settings → Secrets and variables → Actions → New repository secret.
3. Add `SUPABASE_URL` (the project URL) and `SUPABASE_SERVICE_ROLE_KEY` (Supabase Project Settings → API keys → service_role). **Never put the service-role key in website JavaScript or commit it to the repository.**
4. Open Actions → Refresh cricket player statistics → Run workflow.

Supabase SQL editor: https://supabase.com/dashboard/project/dvmrettfocxtmxhtadcb/sql
GitHub Actions: https://github.com/sitalkochar-coder/AQVERO---An-all-in-one-digital-platform/actions

## Coverage and accuracy limits
Cricsheet is a public ball-by-ball archive, not a complete official world cricket database. Coverage varies by team, era and competition. T20I data is filtered to matches tagged as international in the archive. IPL career and IPL 2026 season are separate feeds. Player matching uses names in the AQVERO directory; spelling differences or unlisted aliases can be missed. The job does not fabricate missing records.
The importer currently syncs aggregate stats; it does not reconstruct every official career record, and some match-level bonuses/innings details may be incomplete. Check the source link and sync timestamp before relying on figures. Do not use this feed as proof of ICC Top 100 eligibility.
