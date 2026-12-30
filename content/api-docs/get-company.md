{{call}}

Use this when you know which company you want. You'll get the same fields as in a search, and you'll see the sentence behind every tool and topic.

## Example

Put a company's id in the address. [Find a company by name](/docs/api/find-company) gives you the id for free.

{{sample}}

{{answer}}

Here, `used` is 0 because this account already had the company.

## What you get

{{fields}}

A company has the fields in [What a company looks like](/docs/api/company-fields).

It also works for a company that had jobs before and has none open right now. `open_jobs` is 0 then, and its tools and topics are still there with the date we last saw them.

Getting a company again shows you what has changed since last time, and it's free for {{repeat}} days after you paid for it. That makes it a handy call to run right before a sales call, so you go in with the latest.

To get the company's jobs, use [Search jobs](/docs/api/search-jobs) with the `company` filter.

{{problems}}
