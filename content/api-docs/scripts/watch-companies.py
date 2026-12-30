# Tells you when a company starts naming a tool. Run it once a day: python watch-companies.py
import json
import os
import time
from datetime import datetime, timedelta, timezone

import requests

TOOLS = ["salesforce", "hubspot"]  # The tools to watch for, by id.
FILTERS = {"countries": ["US", "CA"]}
FILE = "told.json"  # What you've already heard about.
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


told = []
if os.path.exists(FILE):
    with open(FILE, encoding="utf-8") as file:
        told = json.load(file)
since = (datetime.now(timezone.utc) - timedelta(days=3)).strftime("%Y-%m-%dT%H:%M:%SZ")

page = {"next": None}
while True:
    page = call("companies/search", {**FILTERS, "tools": TOOLS, "new_since": since, "limit": 100, "next": page["next"]})
    for company in page["companies"]:
        for tool in company["tools"]:
            key = f"{company['id']} {tool['id']}"
            if tool["id"] not in TOOLS or tool["first_seen_at"] <= since or key in told:
                continue
            job = tool["job"] or {}
            print(f"{company['name']} started naming {tool['name']}: {job.get('url')}")  # Send an email or a chat message here.
            told.append(key)
    if not page["next"]:
        break
with open(FILE, "w", encoding="utf-8") as file:
    json.dump(told, file)
