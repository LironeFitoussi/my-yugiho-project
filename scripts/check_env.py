"""Checks the root .env without ever printing a secret.

Run from the repo root:  python scripts/check_env.py

It checks that every variable is present and well formed, that the database address parses
and its server is reachable, that the database login works (through Prisma, which the app
uses), and that the Supabase project answers. Passwords and keys are never shown.
"""

from __future__ import annotations

import json
import socket
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent.parent
ENV = ROOT / ".env"

REQUIRED = [
    "DATABASE_URL",
    "DIRECT_URL",
    "SUPABASE_URL",
    "VITE_SUPABASE_URL",
    "VITE_SUPABASE_ANON_KEY",
    "VITE_API_URL",
    "WEB_ORIGIN",
]
OPTIONAL_EMPTY = ["SUPABASE_JWT_SECRET", "SEED_USER_IDS"]

problems: list[str] = []


def ok(msg: str) -> None:
    print(f"  OK    {msg}")


def bad(msg: str) -> None:
    print(f"  FIX   {msg}")
    problems.append(msg)


def read_env() -> dict[str, str]:
    raw = ENV.read_bytes()
    if raw.startswith(b"\xef\xbb\xbf"):
        print("  note  file starts with a BOM (harmless here, removed for the checks)")
        raw = raw[3:]
    values: dict[str, str] = {}
    for number, line in enumerate(raw.decode("utf-8").splitlines(), 1):
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if "=" not in line:
            bad(f"line {number} has no '=' (every line must look like NAME=value)")
            continue
        name, value = line.split("=", 1)
        if name != name.strip():
            bad(f"line {number}: spaces around the name '{name.strip()}'")
        values[name.strip()] = value
    return values


def check_db_url(name: str, value: str) -> tuple[str, int] | None:
    v = value
    if v != v.strip():
        bad(f"{name}: has spaces at the start or end")
        v = v.strip()
    if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
        print(f"  note  {name} is wrapped in quotes (allowed, but not needed)")
        v = v[1:-1]
    for ch, what in [("<", "angle bracket '<'"), (">", "angle bracket '>'"), ("[", "square bracket '['"), ("]", "square bracket ']'")]:
        if ch in v:
            bad(f"{name}: contains a {what}; remove the template placeholder text")
    if " " in v:
        bad(f"{name}: contains a space")
    if not (v.startswith("postgresql://") or v.startswith("postgres://")):
        bad(f"{name}: must start with 'postgresql://'. It holds {describe_value(v)}.")
        return None
    rest = v.split("://", 1)[1]
    if rest.count("@") != 1:
        bad(
            f"{name}: has {rest.count('@')} '@' signs; there must be exactly one. "
            "If your password contains '@', reset it to letters and numbers only."
        )
        return None
    parts = urlsplit(v)
    user, password = parts.username, parts.password
    try:
        host, port = parts.hostname, parts.port
    except ValueError:
        bad(f"{name}: the port is not a number (often caused by a symbol in the password)")
        return None
    if not user:
        bad(f"{name}: no user name before the password")
    if not password:
        bad(f"{name}: no password (expected user:password@host)")
    elif any(c in unquote(password) for c in "#/?"):
        bad(f"{name}: the password has #, / or ?; reset it to letters and numbers only")
    if not host:
        bad(f"{name}: no host")
        return None
    shown_user = (user or "").split(".")[0] + (".<project-ref>" if "." in (user or "") else "")
    print(f"  info  {name} -> {parts.scheme}://{shown_user}:****@{host}:{port}{parts.path}")
    if host.startswith("db.") and host.endswith(".supabase.co"):
        bad(
            f"{name}: this is Supabase's Direct connection, which needs IPv6 and many networks cannot "
            "reach it. Use the Session pooler string instead (host ends with pooler.supabase.com, "
            "user looks like postgres.<project-ref>)"
        )
    if host.endswith("pooler.supabase.com") and port == 6543:
        print(f"  note  {name} uses the transaction pooler (6543); the session pooler (5432) is recommended")
    if parts.path != "/postgres":
        print(f"  note  {name} database name is '{parts.path.lstrip('/')}' (Supabase uses 'postgres')")
    return host, port or 5432


def describe_value(v: str) -> str:
    """Says what kind of value was pasted, without revealing secrets."""
    if not v:
        return "nothing"
    if v.startswith(("postgresql://", "postgres://")):
        return "a database connection string (that belongs in DATABASE_URL / DIRECT_URL)"
    if v.startswith(("sb_publishable_", "sb_secret_", "eyJ")):
        return "an API key (that belongs in VITE_SUPABASE_ANON_KEY)"
    try:
        parts = urlsplit(v)
    except ValueError:
        return "text that is not an address"
    host = parts.hostname or ""
    if host.endswith(".supabase.co"):
        extra = f" followed by the path '{parts.path}'" if parts.path not in ("", "/") else ""
        return f"the Project URL https://<ref>.supabase.co{extra} (that belongs in SUPABASE_URL / VITE_SUPABASE_URL)"
    if host in ("supabase.com", "app.supabase.com", "www.supabase.com"):
        return f"a Supabase website / dashboard address ({host}{parts.path[:40]}...), copied from the browser address bar"
    if parts.scheme in ("http", "https"):
        return f"a web address on {host or '?'}"
    return f"text starting with '{v[:6]}...'"


def check_reachable(host: str, port: int) -> None:
    try:
        with socket.create_connection((host, port), timeout=8):
            ok(f"database server {host}:{port} is reachable")
    except OSError as err:
        bad(f"cannot reach {host}:{port} ({err}); check the host, or your network/VPN")


def check_db_login() -> None:
    """Prisma reads .env itself; its status output contains no secrets."""
    try:
        result = subprocess.run(
            "pnpm exec prisma migrate status",
            cwd=ROOT / "apps" / "api",
            shell=True,
            capture_output=True,
            text=True,
            timeout=120,
        )
    except subprocess.TimeoutExpired:
        bad("database login check timed out")
        return
    out = (result.stdout + result.stderr).strip()
    lines = [l for l in out.splitlines() if l.strip() and not l.startswith("Loaded Prisma") and not l.startswith("Prisma schema")]
    if "P1000" in out or "Authentication failed" in out:
        bad("database login failed: wrong password (or wrong user) in DIRECT_URL")
    elif "P1001" in out:
        bad("database server not reachable by Prisma")
    elif "P1013" in out:
        bad("Prisma rejects the database address (see the FIX lines above)")
    elif "Database schema is up to date" in out or "migrations have not yet been applied" in out or "No migration found" in out or "Following migration" in out:
        ok("database login works")
    for l in lines[-6:]:
        print(f"        {l}")


def check_supabase(url: str, anon: str) -> None:
    parts = urlsplit(url.strip())
    if parts.scheme != "https" or not (parts.hostname or "").endswith(".supabase.co"):
        bad(f"SUPABASE_URL should look like https://<project-ref>.supabase.co. It holds {describe_value(url.strip())}.")
        return
    if parts.path not in ("", "/"):
        bad("SUPABASE_URL must be only the project address, with no path after .supabase.co")
    base = f"https://{parts.hostname}"
    try:
        with urllib.request.urlopen(f"{base}/auth/v1/.well-known/jwks.json", timeout=10) as res:
            keys = json.load(res).get("keys", [])
        if keys:
            ok(f"Supabase project answers; sign-in tokens are signed with {', '.join(k.get('alg', '?') for k in keys)}")
        else:
            print("  note  project uses legacy shared-secret signing: put its legacy JWT secret in SUPABASE_JWT_SECRET")
    except urllib.error.URLError as err:
        bad(f"Supabase project at {base} did not answer ({err})")
    if anon.startswith("sb_secret_") or "service_role" in anon:
        bad("VITE_SUPABASE_ANON_KEY is a SECRET key; use the anon / publishable key instead")
    elif anon.startswith("sb_publishable_"):
        ok("VITE_SUPABASE_ANON_KEY is a publishable key")
    elif anon.startswith("eyJ"):
        ok("VITE_SUPABASE_ANON_KEY is a (legacy) anon key")
    else:
        bad("VITE_SUPABASE_ANON_KEY does not look like an anon/publishable key")


def main() -> int:
    print(f"Checking {ENV}")
    if not ENV.exists():
        print("  FIX   .env not found in the repo root (is it named .env.txt?)")
        return 1
    env = read_env()

    print("\nVariables")
    for name in REQUIRED:
        (ok if env.get(name, "").strip() else bad)(f"{name} {'is set' if env.get(name, '').strip() else 'is missing or empty'}")
    for name in OPTIONAL_EMPTY:
        if env.get(name, "").strip():
            print(f"  note  {name} is set (only needed in special cases)")

    print("\nDatabase address")
    targets = {}
    for name in ("DATABASE_URL", "DIRECT_URL"):
        if env.get(name, "").strip():
            targets[name] = check_db_url(name, env[name])
    if env.get("DATABASE_URL") and env.get("DIRECT_URL") and env["DATABASE_URL"].strip() != env["DIRECT_URL"].strip():
        print("  note  DATABASE_URL and DIRECT_URL differ (fine if intended)")
    target = targets.get("DIRECT_URL") or targets.get("DATABASE_URL")
    if target:
        check_reachable(*target)

    print("\nDatabase login (through Prisma)")
    check_db_login()

    print("\nSupabase")
    if env.get("SUPABASE_URL", "").strip():
        if env.get("VITE_SUPABASE_URL", "").strip() != env["SUPABASE_URL"].strip():
            bad("VITE_SUPABASE_URL must be the same as SUPABASE_URL")
        check_supabase(env["SUPABASE_URL"], env.get("VITE_SUPABASE_ANON_KEY", "").strip())

    print("\nResult:", "all good" if not problems else f"{len(problems)} thing(s) to fix (lines marked FIX)")
    return 0 if not problems else 1


if __name__ == "__main__":
    sys.exit(main())
