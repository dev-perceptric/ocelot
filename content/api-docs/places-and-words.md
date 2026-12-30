These are the values you can use in filters for places and kinds of work. You'll also see them in the answers.

In your code, use the id. The name is there to show people.

## Country, region or city

Each one treats remote jobs a little differently, so it's worth picking with care:

| Filter | What it finds |
|---|---|
| `countries` | Office jobs in those countries, and remote jobs that people there can apply for |
| `region` | Jobs in one state or province, and remote jobs that are open to the whole country |
| `city` | Jobs with an office in that city. Remote jobs are left out |

If you're not sure, start with `countries` and count. You can always narrow it down from there.

## Countries

{{list countries}}

## Cities

This is a list of larger cities. A job in a smaller one still has its country, and in the US and Canada it usually has its state or province, so you can search by those.

{{list cities}}

## States and provinces

{{list regions}}

## Areas

An area is the kind of work. The area called `other` is for jobs that don't fit any of the rest.

{{list areas}}

## Roles

Roles are more exact than areas. Marketing, sales, customer success, engineering and design have them.

{{list roles}}

## Industries

An industry belongs to the company. Most companies don't have one yet, so a search with this filter misses some that would fit.

{{list industries}}

## Levels, types and workplaces

{{list words}}

If you need these lists in your code, [Get the lists](/docs/api/lists) gives you all of them in one free call.
