# Saves a list of companies you can open in a spreadsheet: python find-companies.py
import csv
import os
import time

import requests

FILTERS = {"tools": ["salesforce"], "countries": ["CA"], "areas": ["sales"]}  # Who you're looking for.
MOST = 50  # Stop after this many companies. Each new one costs 3 credits.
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


count = call("companies/count", FILTERS)["count"]
print(f"{count} companies fit. Getting up to {MOST} of them.")

rows = []
page = {"next": None}
while len(rows) < MOST:
    page = call("companies/search", {**FILTERS, "limit": min(100, MOST - len(rows)), "next": page["next"]})
    for company in page["companies"]:
        tool = next(t for t in company["tools"] if t["id"] in FILTERS["tools"])
        job = tool["job"] or {}
        rows.append([company["name"], company["website"], company["open_jobs"], tool["name"], tool["quote"], job.get("url")])
    if not page["next"]:
        break

with open("companies.csv", "w", newline="", encoding="utf-8") as file:
    writer = csv.writer(file)
    writer.writerow(["Company", "Website", "Open jobs", "Tool", "What the job post says", "Job post"])
    writer.writerows(rows)
print(f"Saved {len(rows)} companies in companies.csv.")
