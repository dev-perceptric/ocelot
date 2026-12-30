{{call}}

Use this when you already have a list of companies, such as the accounts in your CRM (the app where a sales team keeps its customers). A website usually belongs to one company, so it's a safer match than a name.

## Example

{{sample}}

{{answer}}

## What you send

{{filters}}

You can send addresses the way you have them. We turn `https://www.example.com/about` into `example.com` before we compare, so a `www.` in front makes no difference, and neither do capital letters. Other parts in front of the address do count, so `careers.example.com` won't find `example.com`.

Every entry has to be a website. If one of them is an email address or an empty text, the whole call stops with a `bad_request` that names it, and nothing is charged. Sending the same website twice is fine, because we only look for it once.

## What you get

{{fields}}

`matched_website` is the one from your list, so you can use it to put each company next to the right record of your own.

When 2 companies share a website, you'll get the one with the most open jobs.

A website ends up in `unknown` when the company has no open jobs, when we don't read its career page yet, or when we don't know its website. So it's best to read it as "we can't tell" and keep the company on your list. You can still try [its name](/docs/api/find-company), and that's free.

The `quote` of each tool, topic and signal is null here, which keeps a big list quick. When you want to see the sentence, [get that one company](/docs/api/get-company). It's free for {{repeat}} days once you've had it.

[Look up companies you know](/docs/api/look-up-companies) has a script that goes through a longer list for you.

{{problems}}
