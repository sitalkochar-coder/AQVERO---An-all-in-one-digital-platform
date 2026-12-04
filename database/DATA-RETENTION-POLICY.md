# AQVERO six-month cloud data retention

## Policy

- Personal cloud-saved tool records expire six months after their most recent save/update.
- Queue an in-app warning 30 days before expiry.
- Give the user an export/download option before expiry (JSON initially; CSV/PDF can be added for suitable data types).
- After the six-month expiry date, keep records for a further 30-day recovery/export grace period, then delete only if an advance in-app notice was queued. This makes the maximum normal retention about seven months after the last update.
- Users can export or delete their cloud records at any time.
- Browser-local data is not subject to this cloud cleanup policy and remains on the user's device until they clear it.
- Do not apply this policy to Supabase Auth accounts, shared community course catalogue records, legal/security records, or moderation/audit records. Define separate retention periods for those categories if needed.

## Current AQVERO status

The Student Toolkit currently stores plans, tasks, timetable, exam details and study logs in browser localStorage. Its existing **Download backup** feature exports this data as JSON. Those records are not uploaded to Supabase and must not be deleted by a cloud retention job.

The community course catalogue is shared public reference content, not a user's personal workspace. It must not be purged under this six-month personal-data rule.

The generic personal cloud-data table in `aqvero-data-retention.sql` is a foundation for future authenticated cloud features. It is not active until the Supabase project is created and the SQL is run.

## Setup

1. Create/open the AQVERO Supabase project.
2. Run `aqvero-data-retention.sql` in SQL Editor.
3. In Database → Extensions, enable `pg_cron`.
4. Rerun `aqvero-data-retention.sql`; it conditionally schedules the non-destructive notice job when `pg_cron` is available. The purge job remains opt-in.
5. The Account → Data & Privacy screen is now implemented in the site code. It lists the signed-in user's saved records and queued expiry notices, supports JSON export, and allows manual deletion. It becomes available after the Supabase schema is installed and account sign-in is configured.
6. Test with a temporary test record whose expiry is set to a short interval in a non-production test project. Confirm the notice appears and the export works before confirming purge.
7. Deploy and verify the account UI and export flow. Only after testing, run the `cron.schedule` statement for `aqvero-retention-purge` at the bottom of the SQL file. The purge function includes a 30-day post-expiry grace period. If the schema is already installed, review existing cron jobs before rerunning the SQL.

## Important implementation notes

- Never put a Supabase service-role key in browser code.
- RLS limits users to their own records. The expiry trigger sets expiry server-side to six months after the latest save/update.
- The notice queue is in-app only; this SQL does not send email or push notifications.
- The purge function deletes only records for which a notice was queued and whose expiry date passed at least 30 days earlier. Queuing is not proof the user saw a notice, so the extra 30-day post-expiry grace period is intentional; the Account screen must display pending notices prominently and support export.
- Database backups and provider-level retention are separate from this user-data expiry policy. Explain that exports are the user's responsibility once downloaded.
- The notice job may be scheduled automatically when `pg_cron` is enabled. The destructive purge job is deliberately not scheduled by the migration; enable it only after the account export/notice interface is implemented and tested.
