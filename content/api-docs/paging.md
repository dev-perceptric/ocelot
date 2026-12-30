A search gives you up to 100 jobs or companies at a time. This page shows how to get the rest without missing any or paying twice.

## Ask for the next page

When there's more to get, the answer has a `next` value. Send it back with the same filters, and you'll get the page that follows.

{{sample jobs/search {"words": "salesforce", "countries": ["CA"], "limit": 100, "next": "NEXT_VALUE"}}}

On the last page, `next` is `null`, so your code knows when to stop.

## A loop that gets everything

This is the pattern most programs use. It counts first, so you know the cost before you start.

```js title="JavaScript"
const filters = { words: "salesforce", countries: ["CA"] };
const ask = async (path, body) => {
  const response = await fetch(`https://api.joinocelot.com/v1/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OCELOT_API_KEY}` },
    body: JSON.stringify(body),
  });
  const answer = await response.json();
  if (!response.ok) throw new Error(answer.error.message);
  return answer;
};

const { count } = await ask("jobs/count", filters);
console.log(`This will cost up to ${count} credits.`);

let next = null;
do {
  const page = await ask("jobs/search", { ...filters, limit: 100, next });
  for (const job of page.jobs) console.log(job.title);
  next = page.next;
} while (next);
```

```python title="Python"
import os
import requests

filters = {"words": "salesforce", "countries": ["CA"]}

def ask(path, body):
    response = requests.post(
        f"https://api.joinocelot.com/v1/{path}",
        headers={"Authorization": f"Bearer {os.environ['OCELOT_API_KEY']}"},
        json=body,
    )
    answer = response.json()
    if not response.ok:
        raise SystemExit(answer["error"]["message"])
    return answer

print(f"This will cost up to {ask('jobs/count', filters)['count']} credits.")

next_page = None
while True:
    page = ask("jobs/search", {**filters, "limit": 100, "next": next_page})
    for job in page["jobs"]:
        print(job["title"])
    next_page = page["next"]
    if not next_page:
        break
```

For companies, change `jobs` to `companies` in the addresses and in the answer. A company costs {{company}} credits, so multiply the count by {{company}} to know the most it can cost.

The scripts in the guides do the same, and they also wait when they need to.

## Good to know

- **Let next decide when to stop.** A page can have fewer jobs than you asked for, even when more are waiting. That happens when a job closes or a company asks to be left out at that moment.
- **New jobs don't get in the way.** Each page starts right where the last one ended. A job that arrives while you're reading goes at the top, so you'll get it the next time you search.
- **A company can move up.** Companies are in order of their newest job that fits. If one posts a new job while you're between pages, it moves to the top and you may not see it this time. Your next search will have it.
- **Keep the same filters.** A `next` value marks a place in the list. With other filters, it would start partway through a different list.
- **A next value keeps working.** If your program stops, you can save the value and carry on later.

## If you only want what's new

You don't need to go through every page each day. For jobs, send `first_seen_after` with the time of your last run, going back 2 days to be safe. [Keep a job board up to date](/docs/api/job-board) has a script that does this for you, and explains why the 2 days help.
