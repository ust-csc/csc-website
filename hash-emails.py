"""Make the Members hub allowlist from a list of UST emails.

Usage:  python3 tools/hash-emails.py members.txt
members.txt: one email per line (blank lines ignored). Keep that file PRIVATE,
do not upload it with the site. Paste the printed list into js/data.js
→ members.auth.allowlistSha256.
"""
import hashlib, re, sys

emails = []
for line in open(sys.argv[1], encoding="utf-8"):
    e = re.sub(r"[\s￼​]", "", line).lower()
    if not e:
        continue
    if not re.fullmatch(r"[a-z0-9._-]+@ust\.edu\.ph", e):
        print(f"// check this one, skipped: {e}", file=sys.stderr)
        continue
    emails.append(e)
emails = list(dict.fromkeys(emails))
hashes = sorted(hashlib.sha256(e.encode()).hexdigest() for e in emails)
print(f"// {len(hashes)} members")
print(",\n".join(f'"{h}"' for h in hashes))
