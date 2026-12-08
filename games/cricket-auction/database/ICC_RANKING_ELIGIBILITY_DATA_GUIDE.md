# Cricket Auction player eligibility and statistics guide

## Current eligibility rule

A player can enter the auction pool only when the available source data confirms at least one match appearance on or after **1 January 2011**.

- There is no ICC Top 100 ranking requirement.
- There is no restriction based on whether a player retired before 2006.
- The eligibility check uses the recorded `stats.lastMatchDate` in `public.cricket_player_stats_feed`.
- The source record must show at least one match.
- If the source does not cover a player or cannot establish a last-match date, the player remains **Pending Review**. Missing coverage is not proof that the player is ineligible.
- UAE players are excluded from the AQVERO player directory by the catalogue policy.

## Data quality and limitations

Cricsheet is a public ball-by-ball archive, not a complete official world-cricket database. Coverage varies by country, era and competition. The importer does not fabricate missing appearances or official career statistics. Player-name matching can miss spelling variants or aliases.

A recorded appearance is evidence for the broad post-2010 eligibility rule; it does not make every aggregated career statistic complete. Check the source URL, format and sync timestamp before relying on a statistic.

## Applying the database update

For an existing database, first ensure the `cricket_player_stats_feed` table has been created by `20261203_automatic_player_stats_feed.sql`, then run:

`20261207_post_2010_player_eligibility.sql`

For a fresh setup, use the current Cricket Auction setup SQL documented in `AUTOMATIC_PLAYER_STATS_SETUP.md`.

Supabase SQL editor: https://supabase.com/dashboard/project/dvmrettfocxtmxhtadcb/sql

## Operational rule

Do not manually mark a player eligible merely because the player is famous, retired recently, or appears in an unrelated format list. Use source-backed match data. If coverage is missing, keep the player Pending Review and obtain a verifiable scorecard or a reliable data source before changing the record.
