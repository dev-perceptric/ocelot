# Keeps your own copy of the jobs you want. Run it once a day: python job-board.py
import json
import os
import time
from datetime import datetime, timedelta, timezone

import requests

FILTERS = {"areas": ["sales"], "countries": ["CA"]}  # The jobs you want.
FILE = "jobs.json"  # This stands in for your database.
API = "https://api.joinocelot.com/v1"


def call(path, body=None):
    """Makes one call. When Ocelot asks to wait, it waits and tries again."""
    for tries in range(1, 6):
        response = requests.request(
            "POST" if body else "GET",
            f"{API}/{path}",
            headers={"Authorization": f"Bearer {os.environ['OCELOT_API_KEY']}"},
            json=body,
        )
        answer = response.json()
        time.sleep(0.5)  # Free accounts can make 2 calls a second.
        if response.ok:
            return answer
        wait = int(response.headers.get("Retry-After", 0))
        if not wait or wait > 60 or tries == 5:
            raise SystemExit(answer["error"]["message"])
        time.sleep(wait)


saved = {"last_run": None, "jobs": {}}
if os.path.exists(FILE):
    with open(FILE, encoding="utf-8") as file:
        saved = json.load(file)


def save():
    with open(FILE, "w", encoding="utf-8") as file:
        json.dump(saved, file, indent=2)


started = datetime.now(timezone.utc)

# 1. Get the new jobs, going back 2 days further than last time. The first run gets every open job.
since = saved["last_run"] and (datetime.fromisoformat(saved["last_run"]) - timedelta(days=2)).isoformat()
page = {"next": None}
while True:
    page = call("jobs/search", {**FILTERS, "first_seen_after": since, "limit": 100, "next": page["next"]})
    for job in page["jobs"]:
        saved["jobs"][job["id"]] = job
    save()  # After every page, so you keep what you paid for if something stops it halfway.
    if not page["next"]:
        break
saved["last_run"] = started.isoformat()

# 2. Check which of your jobs are still open. This is free.
ids = list(saved["jobs"])
for i in range(0, len(ids), 1000):
    for job in call("jobs/status", {"ids": ids[i : i + 1000]})["jobs"]:
        if job["status"] == "removed":
            del saved["jobs"][job["id"]]
        else:
            saved["jobs"][job["id"]].update(status=job["status"], closed_at=job["closed_at"])
save()

still_open = [job for job in saved["jobs"].values() if job["status"] == "open"]
print(f"You have {len(still_open)} open jobs.")
