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

asked = [x.lower() for name in ("tools", "all_tools", "topics", "signals") for x in FILTERS.get(name, [])]


def reason(company):
    """The first tool, topic or signal you asked for that the company has, by its id or its name."""
    everything = company["tools"] + company["topics"] + company["signals"]
    return next((x for x in everything if x["id"] in asked or x["name"].lower() in asked), {})


rows = []
page = {"next": None}
while len(rows) < MOST:
    page = call("companies/search", {**FILTERS, "limit": min(100, MOST - len(rows)), "next": page["next"]})
    for company in page["companies"]:
        why = reason(company)
        job = why.get("job") or company["matching_job"] or {}
        rows.append([company["name"], company["website"], company["open_jobs"], why.get("name"), why.get("quote"), job.get("url")])
    if not page["next"]:
        break

with open("companies.csv", "w", newline="", encoding="utf-8-sig") as file:  # The -sig helps Excel show accents.
    writer = csv.writer(file)
    writer.writerow(["Company", "Website", "Open jobs", "Why it's here", "What the job post says", "Job post"])
    writer.writerows(rows)
print(f"Saved {len(rows)} companies in companies.csv.")
