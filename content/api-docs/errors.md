When something goes wrong, the answer says what happened and what you can do about it. This page lists every error, so your code can handle each one well.

## What an error looks like

```json title="Status 400"
{
  "error": {
    "code": "bad_request",
    "message": "\"country\" isn't a filter. Did you mean countries? The filters are words, company, countries, ...",
    "docs": "https://joinocelot.com/docs/api/errors#bad_request"
  }
}
```

- `code` is a fixed word that your code can check. We won't change it.
- `message` is a sentence for people. We improve these over time, so it's best to show it or log it and let your code look at `code`.
- `docs` is a link to the part of this page that explains it.

A misspelled filter is always an error. If we ignored it, you'd get the wrong jobs and pay for them.

## Every error

{{errors}}

## Common slips, and how to fix them

Most `bad_request` errors come from a small mix-up in the filters. These are easy to make, and the message will point you to the right one:

| What was sent | What works | Why |
|---|---|---|
| `"country": "CA"` | `"countries": ["CA"]` | Most filters with a name in the plural take a list |
| `"tools": "salesforce"` | `"tools": ["salesforce"]` | A list needs square brackets, even with one thing in it |
| `"areas": []` | Leave `areas` out | An empty list could mean everything or nothing, so we ask |
| `"has_pay": "true"` | `"has_pay": true` | True and false go without quotes |
| `"posted_after": "15/12/2026"` | `"posted_after": "2026-12-15"` | Dates start with the year |
| `"new_since"` by itself | Add `tools`, `topics` or `signals` | It needs to know what should be new |

## Try again when it helps

Errors with the status `429`, and most with `503`, go away by themselves. They come with a `Retry-After` header that says how many seconds to wait. For the others, trying again won't help until something changes in the request or your account.

This waits when it should, and gives up when it shouldn't:

```js title="JavaScript"
async function call(path, body) {
  for (let tries = 1; ; tries++) {
    const response = await fetch(`https://api.joinocelot.com/v1/${path}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${process.env.OCELOT_API_KEY}` },
      body: body && JSON.stringify(body),
    });
    const answer = await response.json();
    if (response.ok) return answer;
    const wait = Number(response.headers.get("retry-after"));
    if (!wait || wait > 60 || tries === 5) throw new Error(answer.error.message);
    await new Promise((go) => setTimeout(go, wait * 1000));
  }
}
```

```python title="Python"
import os
import time
import requests

def call(path, body=None):
    for tries in range(1, 6):
        response = requests.request(
            "POST" if body else "GET",
            f"https://api.joinocelot.com/v1/{path}",
            headers={"Authorization": f"Bearer {os.environ['OCELOT_API_KEY']}"},
            json=body,
        )
        answer = response.json()
        if response.ok:
            return answer
        wait = int(response.headers.get("Retry-After", 0))
        if not wait or wait > 60 or tries == 5:
            raise SystemExit(answer["error"]["message"])
        time.sleep(wait)
```

It also stops when the wait is longer than a minute. That's for `daily_limit`, where the wait can be hours.

## You won't pay twice

Sometimes a connection drops before the answer reaches you, and you can't tell whether the call went through. You can make the same call again. If the first one did go through, those jobs are already yours, so they're free the second time. That's true for companies too.

## Still stuck?

Write to hello@joinocelot.com with the `code`, the `message` and roughly when it happened, and we'll look into it with you. You can include the filters you sent, but please leave your key out of the email.
