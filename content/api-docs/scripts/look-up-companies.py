# Finds companies you already know, and shows the tools they name: python look-up-companies.py
import os
import re
import time
from urllib.parse import quote

import requests

COMPANIES = [
    {"name": "Example Co.", "website": "example.com"},
    {"name": "Another Company", "website": "another.example"},
]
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


def domain(website):
    return re.sub(r"^(https?://)?(www\.)?", "", (website or "").lower()).split("/")[0]


for wanted in COMPANIES:
    # Looking up a name is free. Many companies share one, so the website decides.
    found = call(f"companies?q={quote(wanted['name'])}")["companies"]
    match = next((c for c in found if c["website"] and domain(c["website"]) == domain(wanted["website"])), None)
    if not match:
        print(f"{wanted['name']}: no match. Ocelot found {len(found)} with a similar name.")
        continue
    company = call(f"companies/{match['id']}")["company"]  # 3 credits, then free for 90 days.
    print(f"{company['name']}: {', '.join(t['name'] for t in company['tools']) or 'no tools named yet'}")
