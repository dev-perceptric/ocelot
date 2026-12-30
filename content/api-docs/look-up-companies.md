If you already have a list of companies, such as your customers or the accounts in your CRM, this guide adds what their job posts say about them. A CRM is the app where a sales team keeps its customers.

## Match by website

Many companies share a name, while a website usually belongs to one company. That's why this script goes by website:

1. It sends your websites, 100 at a time.
2. It gets back the companies we know, which cost {{company}} credits each the first time.
3. It tells you which websites had no match. Those cost nothing.

You'll need [a key](/docs/api/keys) saved as `OCELOT_API_KEY`, and either Node.js 18 or newer, or Python 3.9 or newer with the `requests` library. Put your own websites in `WEBSITES`, near the top.

{{script look-up-companies}}

## Try a few first

There isn't a free count for this one, so it helps to start with 10 or 20 websites. That shows you how many of your companies we have, and from there you can guess the cost of the whole list. For example, if 6 out of 20 match, a list of 500 would have about 150 matches and cost about 450 credits.

If a group of websites costs more than you have left, nothing is sent and nothing is charged. The error says how many companies you can afford.

A common slip is to leave an email address or an empty line in the list. One entry that isn't a website stops the whole call, so it's worth a quick look before you run it. Nothing is charged when that happens, and the message says which one it was.

## When there's no match

This can happen for a few reasons, and none of them mean that you did something wrong:

- The company has no open jobs right now. You can only find companies that are hiring.
- We don't read its career page yet. [Where the data comes from](/docs/api/about-the-data) lists the job board systems we read.
- We don't know its website yet. You can still [find it by name](/docs/api/find-company), which is free. There, `website` is null when we don't know it, so you may want to check by hand.
- Its jobs are listed under another website, such as a parent company's.

## Keep the id

Once you have a match, save the company's `id` next to your own record. Ids never change, so next time you can go straight to [Get one company](/docs/api/get-company).

With the id, you can also get the company's open jobs. This shows its 5 newest:

{{sample jobs/search {"company": "COMPANY_ID", "limit": 5}}}

## What to save

These tend to be the most useful fields in a CRM:

- `open_jobs`, which shows how fast the company is hiring
- the names in `tools`, so your team knows what's already in place
- `signals`, with the `first_seen_at` date, so they know when to call

[What a company looks like](/docs/api/company-fields) has all the others.
