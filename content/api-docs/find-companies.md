This guide helps you build a list of companies that are likely to need what you sell. Each one comes with a sentence from its own job post, so your first message can start from something real.

## Start with the question

Think about what a good customer would write in a job post. Here are a few examples to borrow from:

| You sell | Good companies to look for | Filters |
|---|---|---|
| A Salesforce add-on | They use Salesforce and are hiring in sales | `"tools": ["salesforce"], "areas": ["sales"]` |
| Security audits | They're getting ready for SOC 2 | `"topics": ["soc_2"]` |
| A tool that replaces HubSpot | They use HubSpot | `"tools": ["hubspot"]` |
| Payroll for new countries | They're entering new markets | `"signals": ["entering_new_markets"]` |
| Training for new teams | They're making a first hire | `"signals": ["first_hire"]` |

[Tools, topics and signals](/docs/api/tools-and-topics) has the whole list to search.

## Count before you search

Counting is free, so you can try out filters until the number feels right. If it's in the thousands, a country or a team narrows it down. If it's close to zero, try more tools or take a filter away.

{{sample companies/count {"tools": ["salesforce"], "countries": ["CA"], "areas": ["sales"]}}}

## Get the list

This script counts first, then saves up to 50 companies in a file that opens in Excel or Google Sheets. Each new company costs {{company}} credits, so 50 cost up to 150.

You'll need [a key](/docs/api/keys) saved as `OCELOT_API_KEY`, and either Node.js 18 or newer, or Python 3.9 or newer with the `requests` library.

Change `FILTERS` to the companies you want, and `MOST` to how many. Then save the script as `find-companies.mjs` or `find-companies.py`, and run it with `node` or `python`.

{{script find-companies}}

Your list will be in `companies.csv`, in the same folder. The column "Why it's here" shows the tool, topic or signal that matched, and it's empty when your filters don't name one.

## Read the sentence first

`quote` is the sentence that named the tool. It's worth a look before you write to anyone, because posts can mean different things:

- "You'll manage our Salesforce" means they use it.
- "Experience with Salesforce or a similar CRM" means they might.

`open_jobs` helps as well. A tool that's in 9 open jobs is a much stronger sign than one that's in a single post.

## Pick the right moment

You can ask for things that are new, so you hear about them early. This finds companies that started talking about SOC 2 since a certain day:

{{sample companies/search {"topics": ["soc_2"], "new_since": "2026-12-15", "limit": 5}}}

For now, "new" can sometimes mean new to us. Our records only start in late 2026, so the dates get more useful as time goes by.

## Leave some out

- `without_tools` leaves out companies that already name a tool, such as your own product or one that rules you out.
- `no_agencies` is meant for recruiting agencies. Very few are marked that way so far, so it's worth looking out for them in your list, because they name the tools their clients use.
- `min_open_jobs` and `max_open_jobs` leave out companies that are too small or too big for you.

Remember that a company can use a tool without writing about it. `without_tools` means that no job post has named it, which is a hint and never a promise.

When your list looks good, [Watch for new tools and signals](/docs/api/watch-companies) shows how to keep it fresh.
