{{call}}

Use this to keep your own copy of the jobs honest, so people never click on one that's gone. It's free, and once a day is usually enough.

## Example

{{sample}}

{{answer}}

## What you send

{{filters}}

If you have more than 1,000 jobs, send them in groups. The script in [Keep a job board up to date](/docs/api/job-board) shows how.

## What you get

{{fields}}

`closed_at` is when we noticed that the job was gone, and that can be up to about a day after it happened. It's null for a job we can't put a date on.

## What to do with each status

| Status | What to do |
|---|---|
| `open` | Keep showing the job |
| `closed` | Hide it, or say that it's closed. Keep its id for a while, because some jobs open again |
| `removed` | Stop showing it, and delete your copy within 7 days |

Ids in `unknown` are ones your account never got from us. That usually means a mix-up in your own list, such as a company's id among the jobs, or a job that came through a different Ocelot account. You can check a job for as long as you like after you got it, even when it's past the {{repeat}} free days.

Jobs don't always come back in the order you sent them, so match them by `id`.

{{problems}}
