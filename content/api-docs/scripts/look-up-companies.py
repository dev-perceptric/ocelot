# Finds companies you already know by their website, and shows the tools they name: python look-up-companies.py
import os
import time

import requests

WEBSITES = ["example.com", "another.example"]
API = "https://api.joinocelot.com/v1"


def call(path, body):
    """Makes one call. When Ocelot asks to wait, it waits and tries again."""
    for tries in range(1, 6):
        response = requests.post(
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


for start in range(0, len(WEBSITES), 100):
    # Each company costs 3 credits, then it's free for 90 days.
    found = call("companies/by-website", {"websites": WEBSITES[start:start + 100]})
    for company in found["companies"]:
        print(f"{company['name']}: {', '.join(t['name'] for t in company['tools']) or 'no tools named yet'}")
    for website in found["unknown"]:
        print(f"{website}: no match")
