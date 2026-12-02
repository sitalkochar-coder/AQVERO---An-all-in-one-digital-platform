# AQVERO community course catalogue setup

The Student Toolkit now contains a community submission form and a verified-course browser. To activate shared submissions:

1. Create or open the AQVERO Supabase project.
2. In Supabase, open **SQL Editor** and run the contents of `course-catalogue.sql`.
3. Open **Project Settings → API**. Copy the Project URL and the public anon/publishable key (never the service-role/secret key).
4. Put those two values in `account/account-config.js`:
   - `url`: Supabase Project URL
   - `anonKey`: public anon/publishable key
5. Commit the config change and wait for the website deployment. Test a sample submission from the Student Toolkit.
6. In Supabase **Table Editor → course_submissions**, review submissions. Change `status` from `pending` to `verified` only after checking the course and its subjects against a reliable official source. Set it to `rejected` when unsuitable.

## Security notes

- The SQL enables row-level security. Public visitors can insert only `pending` records and read only `verified` records.
- There are no public update/delete policies. Moderation must happen in the Supabase dashboard using a trusted admin account.
- Never place a service-role/secret key in browser code or GitHub.
- The current public form is not protected by CAPTCHA or per-user rate limits. Because submissions are moderated before publication, this is suitable for an initial small launch, but add abuse protection before promoting it widely.
- Course submissions are not automatically certified by AQVERO. A human reviewer should check the official source and label only genuinely checked entries as verified.
