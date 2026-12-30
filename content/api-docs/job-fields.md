Every job has the same fields, whichever call you got it from. This page says what each one means and when it can be empty.

## An example

The company in this example is made up.

{{example job}}

## The fields

Every field is always there. When we don't know something, its value is `null`, or an empty list if it's a list. That way, your code doesn't need to check whether a field exists.

{{shape job}}

## About the dates

- `posted_at` is the employer's own date. It's only a day, since most job boards don't give a time.
- `first_seen_at` is ours. It never changes, so it's the best one to use when you ask for new jobs.
- `closed_at` is when we noticed the job was gone from the employer's page.

All times are in UTC, which is the same everywhere in the world. They look like `2026-12-16T09:12:00Z`.

## About the pay

Pay comes from what the employer shows, in their own currency. We don't guess it and we don't convert it. A range can have only one end, so it helps to plan for each case when you show it:

| `min` | `max` | You could show |
|---|---|---|
| 80000 | 95000 | $80,000 to $95,000 a year |
| 80000 | null | From $80,000 a year |
| null | 95000 | Up to $95,000 a year |

When `pay` itself is `null`, the employer didn't show any. "Pay not listed" is a fair way to say that. Remember to use `currency` and `period` too, since $40 an hour and $40 a year are very different jobs.

## About the place

A remote job usually has an empty `places` list, and `countries` tells you where people can apply from. For an office job, `places` has the cities we know, and `countries` is where the office is. A smaller city may be missing from `places`, so `regions` or `countries` is a good thing to show when the list is empty.

## About the text

`description` is plain text, so it's safe to show on a page after you escape it. That means turning characters such as `<` into text, which most web frameworks do for you. Line breaks are kept.

We take out email addresses and phone numbers to protect the people named in a post. You'll see `[email removed]` or `[phone removed]` in their place, and the original post is always at `url`. When someone asks us to take their name out, you'll see `[name removed]` instead, and it can be in the `title` too.

To see these fields with real data, try [Search jobs](/docs/api/search-jobs) with a `limit` of 1.
