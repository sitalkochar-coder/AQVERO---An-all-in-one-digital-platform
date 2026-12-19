from pathlib import Path
import re
import sys

path = Path("database/aqvero-price-refresh-queue.sql")
sql = path.read_text(encoding="utf-8")
checks = {
    "RLS enabled": r"alter table public\.aqvero_price_refresh_jobs enable row level security",
    "public and client roles revoked": r"revoke all on public\.aqvero_price_refresh_jobs from public,\s*anon,\s*authenticated",
    "trusted worker role granted": r"grant all on public\.aqvero_price_refresh_jobs to service_role",
    "client roles cannot execute claim function": r"revoke all on function public\.aqvero_claim_price_refresh_jobs\(integer, integer\) from public,\s*anon,\s*authenticated",
    "service role can execute claim function": r"grant execute on function public\.aqvero_claim_price_refresh_jobs\(integer, integer\) to service_role",
    "atomic row claiming": r"for update skip locked",
    "bounded batch size": r"least\(coalesce\(p_batch_size, 25\), 100\)",
    "bounded lease duration": r"least\(coalesce\(p_lease_seconds, 300\), 900\)",
    "active-job deduplication": r"create unique index if not exists aqvero_price_refresh_one_active_job",
    "retry ceiling": r"attempts < q\.max_attempts",
    "expired exhausted jobs fail": r"status = 'failed'.*?attempts >= max_attempts",
    "lease token generated": r"lease_token = gen_random_uuid\(\)",
}
failed = []
for label, pattern in checks.items():
    if not re.search(pattern, sql, re.I | re.S):
        failed.append(label)
if re.search(r"create policy .*aqvero_price_refresh_jobs", sql, re.I):
    failed.append("no client-facing queue policy")
if sql.count("$$") % 2:
    failed.append("balanced function delimiters")
if failed:
    print("Price refresh queue security checks failed:")
    for item in failed:
        print(" - " + item)
    sys.exit(1)
print(f"Price refresh queue static security checks passed ({len(checks)} assertions).")
