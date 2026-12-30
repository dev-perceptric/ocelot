{{call}}

Use this when you have a job's id and want the newest version of it. It works for closed jobs too, which is handy when someone opens an old link on your site.

## Example

Put a job's id in the address. You'll find ids in the answers from [Search jobs](/docs/api/search-jobs).

{{sample}}

{{answer}}

Here, `used` is 0 because this account already had the job.

## What you get

{{fields}}

A job has the fields in [What a job looks like](/docs/api/job-fields).

## Get a newer copy of a job

Employers sometimes edit a job after posting it. Getting the job again gives you the newest version we have, and it's free for {{repeat}} days after you paid for it. After that, it costs 1 credit again.

If you get `not_found` for a job you've had before, the company or a person may have asked us to take it out. [Check job status](/docs/api/job-status) will say `removed` when that's the case, and then it's time to delete your copy.

If you want to know whether many jobs are still open, [Check job status](/docs/api/job-status) is the better choice. It's free, and it takes up to 1,000 ids at once.

{{problems}}
