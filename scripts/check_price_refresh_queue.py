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

# Amazon catalogue proxy: static request and price-evidence guardrails.
api_path = Path("functions/api/amazon/search.js")
api = api_path.read_text(encoding="utf-8")
api_checks = {
    "same-origin request validation": r"new URL\(origin\)\.origin !== new URL\(request\.url\)\.origin",
    "missing origin rejected": r"if\s*\(\s*!origin\s*\)",
    "cross-site fetch metadata rejected": r"sec-fetch-site.*?cross-site",
    "JSON content type required": r"content-type.*?application/json",
    "request body bounded": r"raw\.length > 4096",
    "minimum keyword length": r"keywords\.length < 2",
    "explicit marketplace allowlist": r"const MARKETS =",
    "market-specific partner tag required": r"if \(!partnerTag\)",
    "price currency must match marketplace": r"providerCurrency === currency",
    "retailer product URL host constrained": r"candidate\.hostname === domain",
    "provider timeout bounded": r"AbortSignal\.timeout\(18000\)",
}
for label, pattern in api_checks.items():
    if not re.search(pattern, api, re.I | re.S):
        failed.append("Amazon API: " + label)

# Private cross-device watchlist: enforce per-user isolation and bounded payloads.
watchlist_path = Path("database/aqvero-price-watchlist.sql")
watchlist = watchlist_path.read_text(encoding="utf-8")
watchlist_checks = {
    "watchlist RLS enabled": r"alter table public\\.aqvero_price_watchlists enable row level security",
    "watchlist select scoped to auth user": r"for select.*?using \\(auth\\.uid\\(\\) = user_id\\)",
    "watchlist insert scoped to auth user": r"for insert.*?with check \\(auth\\.uid\\(\\) = user_id\\)",
    "watchlist update scoped before and after": r"for update.*?using \\(auth\\.uid\\(\\) = user_id\\).*?with check \\(auth\\.uid\\(\\) = user_id\\)",
    "watchlist delete scoped to auth user": r"for delete.*?using \\(auth\\.uid\\(\\) = user_id\\)",
    "anonymous watchlist access revoked": r"revoke all on public\\.aqvero_price_watchlists from anon",
    "watchlist maximum product count": r"jsonb_array_length\\(payload->'products'\\) <= 500",
    "watchlist payload size bounded": r"octet_length\\(payload::text\\) <= 1000000",
}
for label, pattern in watchlist_checks.items():
    if not re.search(pattern, watchlist, re.I | re.S):
        failed.append("Watchlist SQL: " + label)


if failed:
    print("Price refresh queue security checks failed:")
    for item in failed:
        print(" - " + item)
    sys.exit(1)
print(f"Price refresh queue and Amazon proxy static checks passed ({len(checks) + len(api_checks) + len(watchlist_checks)} assertions).")
