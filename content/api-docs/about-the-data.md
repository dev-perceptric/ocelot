When you build on data, it helps to know where it comes from and where it can be wrong. This page tells you both, so you can decide what to rely on.

## Where jobs come from

We read jobs from companies' own career pages. Many companies run those pages on a job board system, and we read {{systems}} of them:

{{boards}}

Because each job comes from the company itself, you won't see copies from other job sites. Jobs that companies post directly on Ocelot aren't in the API.

## How fresh it is

We read most job boards about once a day. That means a new job can take up to a day to show up, and a closed one can stay open for about that long.

Edits can take longer. When an employer changes a job that's already up, most boards show us the next time we read them. On some systems we have to open each job by itself, and we do that about every two weeks.

We look for tools, topics and signals about once a day as well, so those can be a day behind the jobs.

## How far back it goes

Our records of when we first saw a job start on 20 November 2026. For a tool, a topic or a signal, "first seen" is when we first saw the oldest job that says it, so it can't be earlier than that day either.

We started looking for tools, topics and signals in December 2026. If the only post that named a tool was gone by then, we won't have it.

The API gives you jobs that are open now. You can still get a closed job by its id, but you can't search for closed ones.

## What we work out ourselves

Some fields come straight from the employer, and others are our best reading of what they wrote:

| From the employer | Worked out by us |
|---|---|
| Title, text, links, posting date | Area, role, level |
| Pay, when they show it | Countries, regions and cities, from the place they wrote |
| | Tools, topics and signals, from the text |

We'd rather leave a field empty than guess, so `null` means that we weren't sure.

## What it can't tell you

- **A company we don't have may still be hiring.** We don't read every job board system, and some companies build their own.
- **A tool that isn't listed may still be in use.** Companies don't write about everything they use.
- **An open job may already be filled.** Employers sometimes leave a post up for a while.

## How to check something yourself

You never have to take our word for it. Each job has a `url` that leads to the employer's own post, and each tool, topic and signal has the newest `job` that says it. If you're about to make a big decision, it's worth opening a few of them first.

## People's details

We take email addresses and phone numbers out of job posts before we send them. It's done by a program, so once in a while one may slip through. If you spot one, please let us know.

Names stay in, because they're part of the post. If you're named in one and want your name out, write to hello@joinocelot.com with a link to the post. We'll take it off our website and out of the API, and we'll ask customers who have a copy to update theirs.

## If your company is in the data

Job posts belong to the companies that wrote them. If you'd like us to correct your company's data or leave it out of the API, write to hello@joinocelot.com. When a company is left out, customers who already have its jobs see them as `removed`.

If something looks wrong in the data you got, we'd love to hear about it too. Send us the job's or company's `id`, and we'll take a look.
