{{call}}

Use this to find companies by what their job posts say. You can combine the tools they name, the projects they talk about and the people they're hiring.

## Example

This asks for companies in Canada that name Salesforce and are hiring in sales.

{{sample}}

{{answer}}

The answer above shows 1 of the 5 companies, to keep it short. The company in it is made up.

## Searches to borrow

If you'd like a starting point, copy one of these and change the values:

| You're looking for | Send this |
|---|---|
| Companies getting ready for SOC 2 | `{ "topics": ["soc_2"] }` |
| Snowflake users that don't name dbt | `{ "tools": ["snowflake"], "without_tools": ["dbt"] }` |
| Companies in the US making a first hire in a team | `{ "signals": ["first_hire"], "countries": ["US"] }` |
| Companies that newly name HubSpot | `{ "tools": ["hubspot"], "new_since": "2026-12-15" }` |

## Filters about the company

{{filters company}}

You can write a tool by its id or its name, so `power_bi` and `Power BI` both work. [Tools, topics and signals](/docs/api/tools-and-topics) has them all.

## Filters about its jobs

These are the same as in [Search jobs](/docs/api/search-jobs). A company fits when at least one of its open jobs fits all of them.

{{filters jobs}}

## How filters work together

A company has to fit every filter you send. The two groups look at different things, though, and that's easy to miss. With `tools: ["salesforce"]` and `areas: ["sales"]`, you'll get companies that name Salesforce in any job post and have an open sales job. The two don't have to be in the same post.

If you do want them in the same post, use `words: "salesforce"` with `areas: ["sales"]`.

`tools`, `all_tools`, `topics` and `signals` look at jobs that are open now. `without_tools` looks further back: it also leaves out a company that named the tool in a job that has closed since.

### New tools or new jobs

Two filters sound alike and do different things, so here's how to choose:

- `new_since` finds companies where a tool, topic or signal is new. Use it to hear about a change at the company.
- `first_seen_after` finds companies with a new job. Use it to see who's hiring this week.

## What you get

{{fields}}

A company has the fields in [What a company looks like](/docs/api/company-fields).

You'll see the `quote` for the first 5 things you asked for. If you'd like the sentence behind everything else, [get that one company](/docs/api/get-company), which is free for {{repeat}} days once you've had it.

{{problems}}
