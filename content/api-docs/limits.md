Limits keep the API quick for everyone. Most programs never reach them, and this page shows what to do if yours does.

## How many calls you can make

| | Free account | Account with bought credits |
|---|---|---|
| Calls in one second | 2 | 5 |
| Calls in one day | 500 | No limit |
| Searches running at the same moment | 4 | 4 |
| Jobs or companies in one page | 100 | 100 |
| Job ids in one status check | 1,000 | 1,000 |
| Websites in one lookup | 100 | 100 |
| Characters in one request | 100,000 | 100,000 |

The limits are for your whole account, so all your keys share them. You move up when you buy a pack, and you stay there for the {{months}} months it lasts, even if you use all of its credits sooner.

A day starts at midnight UTC. That's more room than it may sound like. With 500 calls of 100 jobs each, a free account could ask for 50,000 jobs in a day, so your credits will usually run out long before your calls do.

Calls that end in an error count too, once your key has been accepted. Calls that were turned away for being too fast don't.

## See where you stand

Every answer has headers that say how much you have left:

{{headers}}

## When you reach a limit

You'll get the status `429` and an error that says which limit it was. Wait for the number of seconds in `Retry-After`, then try again. Your credits aren't touched.

A short pause between calls is usually all it takes. With a free account, half a second is enough. [Handling errors](/docs/api/errors) has code that waits for you.

## Get more from each call

- **Ask for 100 at a time.** One call for 100 jobs counts once, while 100 calls for one job each count 100 times.
- **Check 1,000 jobs in one go.** [Check job status](/docs/api/job-status) takes a long list of ids.
- **Look up 100 websites together.** [Find companies by website](/docs/api/companies-by-website) takes them all in one call.
- **Keep the lists.** The words in [the lists](/docs/api/lists) rarely change, so once a week is plenty.
- **Search companies once a day.** We go through the job posts for tools, topics and signals about once a day, so asking more often won't show you anything new.

If you need more than this, write to hello@joinocelot.com and tell us what you're building. We'd like to find a way to make it work.
