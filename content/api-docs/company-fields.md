Every company has the same fields, whichever call you got it from. This page says what each one means and when it can be empty.

## An example

The company in this example is made up.

{{example company}}

## The fields

Every field is always there. When we don't know something, its value is `null`, or an empty list if it's a list.

{{shape company}}

A search also adds `matching_jobs`, which is how many of the company's open jobs fit your job filters, and `matching_job`, which is the newest one with its title and link.

## Is the tool really in use?

A tool is on the list when a job post names it, and that usually means the company uses it. Some posts say things like "HubSpot or similar", so it helps to read the `quote` first. A higher `open_jobs` is a stronger sign.

We leave out a company's own product. Otherwise, a company that makes software would seem to use it in every post.

## When something disappears

When no open job names a tool any more, it stays on the list with `open_jobs` at 0. `last_seen_at` tells you the last time an open job said it. That can mean the company stopped using the tool, or that it filled the job. A search for that tool won't find the company any more, but you'll still see it when you get the company.

[Where the data comes from](/docs/api/about-the-data) says more about how these are found.
