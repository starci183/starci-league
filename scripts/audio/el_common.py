"""Shared helpers for ElevenLabs audio scripts. The API key is read from the
environment (or Windows USER env via winreg) and is never printed or stored."""
import os, json, urllib.request, urllib.error

BASE = "https://api.elevenlabs.io"


def api_key():
    k = os.environ.get("ELEVENLABS_API_KEY")
    if not k:
        try:
            import winreg
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as h:
                k = winreg.QueryValueEx(h, "ELEVENLABS_API_KEY")[0]
        except Exception:
            k = None
    if not k:
        raise SystemExit("ELEVENLABS_API_KEY not found in environment")
    return k.strip()


def post(path, body, query="", raw=False):
    req = urllib.request.Request(
        BASE + path + query, data=json.dumps(body).encode(), method="POST",
        headers={"xi-api-key": api_key(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            data = r.read()
            hdr = dict(r.headers)
    except urllib.error.HTTPError as e:
        raise SystemExit(f"HTTP {e.code} on {path}: {e.read().decode(errors='replace')[:600]}")
    return (data, hdr) if raw else json.loads(data)


def get(path):
    req = urllib.request.Request(BASE + path, headers={"xi-api-key": api_key()})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())


def usage_note(hdr):
    """Print character-cost header when the response carries one."""
    for k, v in hdr.items():
        if k.lower() in ("character-cost", "x-character-count", "request-id"):
            print(f"  [{k}: {v}]")
