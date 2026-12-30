You pay with credits, and you only pay for what's new to you. This page shows what uses them, so a bill never surprises you.

{{doors}}

## What uses credits

| What you get | Credits |
|---|---:|
| A new job | 1 |
| A new company, with its tools, topics and signals | {{company}} |
| A job or company you already had in the last {{repeat}} days | 0 |
| Counting jobs or companies | 0 |
| Checking whether your jobs are still open | 0 |
| Finding a company by name | 0 |
| The lists of filter words, and your own credits | 0 |

Jobs and companies use the same credits. They're separate, though: a company doesn't come with all of its jobs, and a job doesn't come with everything we know about its company.

## What that looks like in practice

A few examples can make it easier to guess what you'll need:

| What you do | Credits |
|---|---:|
| Fill a job board with 1,000 jobs | 1,000 |
| Add 20 new jobs to it each day for 30 days | 600 |
| Check all of those jobs every day | 0 |
| Get 50 companies for your sales team | 150 |
| Look at the same 50 companies again next week | 0 |

To know the number for your own search, [count the jobs](/docs/api/count-jobs) or [count the companies](/docs/api/count-companies) first. Both are free.

## When something counts as new

A job is new when your account hasn't paid for it in the last {{repeat}} days. The {{repeat}} days start when you pay, and getting it again in between doesn't restart them. Companies work the same way.

It doesn't matter which key you used or which search found it. That's why it's safe to run the same search again after a mistake, or to let your searches overlap a little.

## See what a call cost

Every answer with jobs or companies has this in it:

```json title="Part of the answer"
"credits": { "used": 3, "left": 1997 }
```

Here, you asked for more than 3 jobs, and only 3 were new. [Get your credits](/docs/api/get-credits) also shows what you used each day.

## When you run low

If a page costs more than you have left, we don't send it and we don't charge you. You'll get a `not_enough_credits` error that says how many you can afford, so your code can ask for a smaller page.

We'll also email you when under a fifth of your credits are left. You can turn that email off in your settings.

## Free credits

Every account gets {{free}} free credits a month. They arrive on the 1st, and unused ones don't carry over. We go by UTC, a clock that's the same everywhere in the world, so for you it may be a few hours earlier or later. You don't need a card for them.

## Buying more

Packs are one-time payments by card, and nothing renews by itself. Bigger packs cost less per credit.

{{packs}}

Bought credits last {{months}} months. We always use the ones that end soonest first, so your free credits go before the ones you paid for. An account with bought credits also gets [higher limits](/docs/api/limits).

## Refunds

If you change your mind within 30 days and haven't used any credits from a pack, you can have all of your money back. Write to hello@joinocelot.com from the email address on your account.

Once you've used some of a pack, we usually can't refund it, so it helps to try things out with your free credits first. If we charged you by mistake or the data was badly wrong, tell us within 30 days and we'll make it right. The [API terms](/terms/api#payment) have the full rules.

## Before you buy

You can see whether packs are on sale today on the [pricing page](/pricing). If you need something bigger than our largest pack, write to hello@joinocelot.com and we'll work it out together.
