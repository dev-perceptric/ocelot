With this guide, you'll hear about it when a company starts using a tool or begins a new project. A script checks once a day and tells you only what's new.

## How it works

`new_since` finds companies where something you asked for was first seen after a certain time. The script goes back 3 days, then leaves out anything it already told you about. That overlap means you won't miss something when a run fails or a job board is read late.

## The script

You'll need [a key](/docs/api/keys) saved as `OCELOT_API_KEY`, and either Node.js 18 or newer, or Python 3.9 or newer with the `requests` library.

{{script watch-companies}}

Save it as `watch-companies.mjs` or `watch-companies.py`, and run it with `node` or `python`. It's normal to see nothing on a quiet day. The first run is usually the longest, because it covers the last 3 days in one go.

It prints one line for each piece of news. You can replace that line with an email, a chat message, or a new task for your sales team.

## Watch topics or signals

The script looks at tools. To watch topics, change `tools` to `topics` in the search and in the loop, and use topic ids in the list, such as `soc_2`. The API also takes names, but this script compares ids, so a name like `SOC 2` would find companies and then print nothing. Signals work the same way.

If you ask for tools and topics in the same search, a company needs both, and either one can be the new part.

## "New" can mean new to us

A tool counts as new when we first see a job post that names it. The company may have used it for years and only now be hiring someone who works with it. That's still a good moment to get in touch, and it's kinder to open with the job post than to congratulate them on a new tool.

## What it costs

A company costs {{company}} credits the first time you get it, then it's free for {{repeat}} days. So if 20 companies have news this week, that's up to 60 credits.

You can check first with a count, which is free:

{{sample companies/count {"tools": ["salesforce", "hubspot"], "countries": ["US", "CA"], "new_since": "2026-12-15"}}}

## How often to run it

Once a day is enough. We go through the job posts for tools, topics and signals about once a day, so a second run on the same day would usually find the same things.

[Run it every day](/docs/api/job-board#run-it-every-day) shows how to put a script on a schedule.

If the list gets long, try adding `areas` or `min_open_jobs`, so you only hear about the companies you'd really call. [Search companies](/docs/api/search-companies) has every filter you can add.
