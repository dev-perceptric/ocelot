Before you build something, it's good to know what's allowed. This page gives you the short version of the [API terms](/terms/api), so you can check your idea in a couple of minutes. If the two ever differ, the terms count.

## What you can build

Most ideas are fine. For example, you can:

- show jobs on your website, in your app or in your newsletter, including on pages that anyone can open
- build the data into your own product and show it to your customers there
- find customers, or fill in your own customer records
- give a client the results you found for them, for their own work
- publish charts and totals, with Ocelot named as the source so readers know where the numbers come from

You don't have to show our name or logo next to the jobs.

## What isn't allowed

A few rules protect the companies and people in the data. The ones that come up most are these:

- **Selling or passing on the data by itself.** A file, a feed or an API of your own would compete with the data you're buying. Your customers can still export the records they picked in your product.
- **Public lists of companies by tool, topic or signal.** You can show those to people who log in to your product. Jobs are different, and you can show them in public.
- **Training an AI model for others.** You can use AI tools on the data for your own work, as long as the tool's maker doesn't use the data for its own purposes.
- **Deciding something about a person with it,** such as a job, a loan or a home. The data describes companies, so it isn't fair to judge a person by it.

The [full list](/terms/api#not-allowed) is in section 4 of the terms.

## When you show jobs

Someone may spend an evening on an application, so these rules are firm:

- Link each job to the employer's own page, with its `url` or `apply_url`.
- Never ask anyone to pay to apply.
- Check your jobs at least every 3 days, and take down the closed ones or label them as closed. [Check job status](/docs/api/job-status) is free, and once a day is better.

## When a job is removed

Sometimes a company or a person asks us to take something out. There are two ways you'll hear about it:

- **The job's status is removed.** Please stop showing it, and delete your copy within 7 days.
- **We email you a list of ids.** A name was taken out of those jobs, so get them again with [Get one job](/docs/api/get-job) and replace your copy within 7 days. It's free for the jobs in that email.

If you keep jobs without showing them, a check once a month is enough.

## Before you go live

If you're building something that shows jobs, here's a short list to go through first:

- Each job links to the employer's page, and the link works.
- Your program checks for closed jobs, ideally once a day.
- A `removed` job disappears from your site, and your copy is deleted too.
- Lists of companies by tool, topic or signal can only be seen after logging in.
- The email address on your Ocelot account is one that someone reads, because that's where we send the lists of ids.

## Not sure about your idea?

Write to hello@joinocelot.com and tell us what you'd like to build. We're happy to look at it with you before you spend time on it, and we can often agree on something that isn't covered here.
