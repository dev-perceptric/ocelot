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

It also stops when the wait is longer than a minute. That's for `daily_limit`, where the wait can be hours.

## You won't pay twice

Sometimes a connection drops before the answer reaches you, and you can't tell whether the call went through. You can make the same call again. If the first one did go through, those jobs are already yours, so they're free the second time. That's true for companies too.
