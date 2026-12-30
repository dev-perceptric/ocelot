You're building on this API, so it shouldn't move under your feet. Here's what we promise to keep, what we may add, and what has changed so far.

## What stays the same

Inside `/v1`, we don't rename or remove calls, filters, fields, error codes, or the ids of tools, topics and signals. An `id` for a job or a company never changes either.

If we ever need to change one of those, it'll go into a new version with its own address. That way, the code you've already written keeps working.

If we ever had to close the API, we'd email you at least 90 days before and refund the bought credits you hadn't used. Big changes to the [API terms](/terms/api#changes) come with an email too, usually at least 30 days ahead.

## What we may add

New things can show up at any time. A good rule is to have your code ignore anything it doesn't know, so an update never breaks it. We may add:

- new calls and new filters
- new fields in an answer
- new tools, topics, signals, countries, cities, roles and industries
- new error codes

We may also make error messages clearer, so it helps to check `code` and leave the words of `message` for people to read.

## What has changed

| Date | Change |
|---|---|
| 30 December 2026 | The script in [Find companies to sell to](/docs/api/find-companies) works with topics and signals as well as tools, and Excel shows its accents correctly. If you copied it before, it's worth getting it again. The API itself hasn't changed |
| 23 December 2026 | [Find companies by website](/docs/api/companies-by-website), up to 100 at a time |
| 23 December 2026 | A company search sends `matching_job`, the newest job that fits your job filters |
| 23 December 2026 | The `job` behind each tool, topic and signal has `posted_at`, the day the employer posted it |
| 23 December 2026 | `[name removed]` can show up in a job's `title` and `description`, and in a `quote`, when a person asked us to take their name out. No field has changed |
| 23 December 2026 | The [API terms](/terms/api), which you agree to when you make an account or buy credits |
| 22 December 2026 | These docs, the [OpenAPI file](/docs/api/openapi), and a `docs` link in every error |
| 22 December 2026 | Companies: search, count and get companies by tool, topic and signal. Jobs now list the tools and topics they name |
| 22 December 2026 | Jobs: search, count, get one and check status |

This page always has the newest list, so it's a good one to bookmark. If you're hoping for something that isn't here yet, write to hello@joinocelot.com. Hearing what you need helps us decide what to build next.
