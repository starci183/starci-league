"""Aurelle's Codex queue: runs the jobs of a job file with at most MAX alive at a time, each only once its inputs exist.
Job line: <log>|<prompt file>|<space-separated input images (also the dependencies)>. The file is re-read every pass, so jobs
can be appended while it runs. A job counts as running while its log exists without the final "tokens used" line.
Usage: python scripts/art/guides/aurelle_queue.py <jobs> [max=4]"""
import os
import subprocess
import sys
import time

os.chdir("D:/Repositories/starci-league")
JOBS, MAX = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 4
BASH = r"C:\Program Files\Git\bin\bash.exe"


def jobs():
    out = []
    for line in open(JOBS, encoding="utf-8"):
        parts = line.rstrip("\n").split("|")
        if len(parts) >= 2 and parts[0]:
            out.append((parts[0], parts[1], (parts[2] if len(parts) > 2 else "").split()))
    return out


def running(log):
    if not os.path.exists(log):
        return False
    return "\ntokens used" not in open(log, encoding="utf-8", errors="replace").read()


idle = 0
while True:
    js = jobs()
    alive = sum(running(l) for l, _, _ in js)
    pending = [j for j in js if not os.path.exists(j[0])]
    for log, pf, imgs in pending:
        if alive >= MAX:
            break
        if all(os.path.exists(f) for f in imgs):
            print(time.strftime("%H:%M:%S"), "start", log, flush=True)
            open(log, "w").close()
            subprocess.Popen([BASH, "scripts/art/guides/aurelle_codex.sh", log, pf, *imgs], stdin=subprocess.DEVNULL,
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            alive += 1
            time.sleep(3)
    if not pending and alive == 0:
        idle += 1
        if idle > 20:  # ten minutes with nothing left: stop
            print("all done", flush=True)
            break
    else:
        idle = 0
    time.sleep(30)
