If you already have a list of companies, such as your customers or the accounts in your CRM, this guide adds what their job posts say about them. A CRM is the app where a sales team keeps its customers.

## Match by name, then check the website

Finding a company by its name is free. Many companies share a name, though, so it helps to compare the website before you use a match. The script does that for you:

1. It looks up the name and gets up to 20 companies.
2. It picks the one with the same website.
3. It gets that company, which costs {{company}} credits the first time.

{{script look-up-companies}}

You'll need [a key](/docs/api/keys) saved as `OCELOT_API_KEY`, and either Node.js 18 or newer, or Python 3.9 or newer with the `requests` library.

## When there's no match

This can happen for a few reasons, and none of them mean that you did something wrong:

- The company has no open jobs right now. You can only find companies that are hiring.
- We don't read its career page yet. [Where the data comes from](/docs/api/about-the-data) lists the job board systems we read.
- We don't know its website. In that case, `website` is null, and you may want to check by hand.
- It goes by another name in its job posts, such as a short form or a parent company.

## Keep the id

Once you have a match, save the company's `id` next to your own record. Ids never change, so you can skip the name next time and go straight to [Get one company](/docs/api/get-company).

With the id, you can also get the company's open jobs. This shows its 5 newest:

{{sample jobs/search {"company": "COMPANY_ID", "limit": 5}}}

## What to save

These tend to be the most useful fields in a CRM:

- `open_jobs`, which shows how fast the company is hiring
- the names in `tools`, so your team knows what's already in place
- `signals`, with the `first_seen_at` date, so they know when to call

[What a company looks like](/docs/api/company-fields) has all the others.
