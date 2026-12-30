By the end of this guide, you'll have a script that keeps your own copy of the jobs you want. Run it once a day, and new jobs come in while closed ones get marked.

It works for a job board, a careers newsletter, or any product that shows jobs.

## How it works

The script does two things each time it runs:

1. **It gets the new jobs.** It asks for jobs that Ocelot first saw since the last run. You pay 1 credit for each new job, and only once.
2. **It checks the ones you have.** It sends the ids of your saved jobs and hears which are still open. This part is free.

## Before you start

You'll need [a key](/docs/api/keys) saved as `OCELOT_API_KEY`, and either Node.js 18 or newer, or Python 3.9 or newer with the `requests` library.

It also helps to [count your jobs](/docs/api/count-jobs) first with the filters you plan to use. The first run gets every open job that fits, so the count tells you what it will cost.

## The script

Change `FILTERS` near the top to the jobs you want. [Search jobs](/docs/api/search-jobs) has every filter.

{{script job-board}}

The script saves everything in a file called `jobs.json`, so you can see it work without setting up a database. When you're ready, swap that part for your own.

Save the script as `job-board.mjs` or `job-board.py`, and run it with `node job-board.mjs` or `python job-board.py`. At the end, it tells you how many open jobs you have.

## Why it goes back 2 days

Ocelot reads most job boards about once a day. A job's `first_seen_at` is the moment we started reading that board, and it can take a few minutes until the job shows up in the API. If you asked only for jobs that are newer than your last run, you could miss some of those.

Going back 2 days closes that gap. The overlap doesn't cost anything, because a job you already have is free for {{repeat}} days.

## Take closed jobs down

Nobody likes to apply for a job that's gone, so this step matters to the people using your site. The status tells you what to do:

| Status | What it means | What to do |
|---|---|---|
| `open` | The employer still shows it | Keep it up |
| `closed` | It's gone from the employer's career page | Hide it, or say that it's closed |
| `removed` | Someone asked us to stop sharing it, or we can't show it any more | Please delete your copy |

A job usually shows as closed within a day of when the employer takes it down.

Sometimes a closed job opens again. It keeps its old `first_seen_at`, so a search for new jobs won't bring it back. The status check will, as long as you keep the ids of your closed jobs for a while.

## When an employer edits a job

An edited job keeps its `first_seen_at` too, so a search for new jobs won't bring you the changes. If you'd like fresh text and pay, get the job again with [Get one job](/docs/api/get-job). It's free for {{repeat}} days after you paid for it, and costs 1 credit after that.

You don't need to do this for every job each day. Once a week is a good place to start. For some job boards, we only open a saved job again about every two weeks, so an edit can take that long to reach you.

## Run it every day

On a server, a scheduler called cron can run it for you. This line runs it every day at 6:10 in the morning, server time:

```text title="crontab"
10 6 * * * cd /home/you/jobs && OCELOT_API_KEY=ocelot_live_... node job-board.mjs
```

If you'd rather not manage a server, GitHub Actions and most hosting services can run a script on a schedule too.

## Send people to the employer

Each job has an `apply_url`, which goes to the employer's own application page. It's best to send people there, since that's the only place their application counts.

Before you open your site to visitors, take a minute to read [What you can do with the data](/docs/api/using-the-data). It has a few firm rules for showing jobs, such as how often to check for closed ones, and this script already helps you keep most of them.

Once this runs smoothly, you could show more on each job. [What a job looks like](/docs/api/job-fields) lists everything you have to work with, from pay to the tools a job names.
