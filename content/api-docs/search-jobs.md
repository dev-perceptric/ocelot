{{call}}

Use this to get jobs with everything we know about them. If you only need the number, [Count jobs](/docs/api/count-jobs) is free.

## Example

This asks for 5 jobs in Canada that mention Salesforce.

{{sample}}

{{answer}}

The answer above shows 1 of the 5 jobs, to keep it short. The company in it is made up.

## Filters

All of these are optional, and you can use as many as you like. A job has to fit every filter you send. When a filter takes a list, any one of the values in it is enough.

{{filters}}

[Places and job words](/docs/api/places-and-words) has every value for `countries`, `region`, `city`, `areas`, `role` and `industry`.

### Searching for words

When you send more than one word, a job needs to have all of them, in any order. You can also be more exact:

| You send | You get jobs with |
|---|---|
| `salesforce hubspot` | Both words |
| `salesforce or hubspot` | Either word |
| `"account executive"` | Those words next to each other |
| `salesforce -intern` | Salesforce, without the word intern |

Words are matched as you write them, so `engineer` and `engineers` find different job posts. Capital letters don't matter.

In JSON, put a backslash before a quote mark that's inside your text: `{ "words": "\"account executive\"" }`.

## What you get

{{fields}}

A job has the fields in [What a job looks like](/docs/api/job-fields).

Jobs come newest first, by the time Ocelot first saw them. Only open jobs are here. When a page has fewer jobs than your `limit`, look at `next` to see whether there's more. [Paging](/docs/api/paging) explains why.

{{problems}}
