{{call}}

Use this to find companies by what their job posts say. You can combine the tools they name, the projects they talk about and the people they're hiring.

## Example

This asks for companies in Canada that name Salesforce and are hiring in sales.

{{sample}}

{{answer}}

The answer above shows 1 of the 5 companies, to keep it short. The company in it is made up.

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

## What you get

{{fields}}

A company has the fields in [What a company looks like](/docs/api/company-fields).

{{problems}}
