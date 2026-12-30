In about 5 minutes, you'll go from no key to real jobs on your screen. You don't need to write a program for this. You'll paste a few lines into a terminal, which is the app on your computer for typing commands.

{{doors}}

## 1. Make a key

A key is like a password for your software. Open [your account page](/data/account), give your account a name, and make a key. You'll only see it once, so copy it right away.

Every account gets {{free}} free credits a month, so you can follow along without paying. Everything on this page uses up to 11 of them: 5 for jobs and 6 for companies.

## 2. Save the key in your terminal

This keeps the key out of your code, which makes it harder to share by accident. Put your own key in place of the example.

```bash title="Mac or Linux"
export OCELOT_API_KEY="ocelot_live_..."
```

```powershell title="Windows (PowerShell)"
$env:OCELOT_API_KEY = "ocelot_live_..."
```

It lasts until you close the terminal window. On Windows, the JavaScript and Python examples are easier to use, because PowerShell reads the quotes in curl commands differently.

## 3. Pick how you'll run the examples

Each example below comes in three versions, and they all do the same thing. If you're not sure which to use, try curl on a Mac or Linux, and Python or JavaScript on Windows.

| Version | What you need | How to run it |
|---|---|---|
| curl | Nothing, it's usually there already | Paste it into the terminal |
| JavaScript | [Node.js](https://nodejs.org) 18 or newer | Save it as `try.mjs`, then run `node try.mjs` |
| Python | [Python](https://www.python.org) 3.9 or newer, and `pip install requests` | Save it as `try.py`, then run `python try.py` |

The `.mjs` ending matters, because it tells Node.js to accept the way these examples are written. On some computers, Python's commands are called `python3` and `pip3`.

## 4. Count jobs first

Counting is free, so it's a good first call. It also tells you what a search would cost before you spend anything. This one counts open jobs in Canada that mention Salesforce.

{{sample jobs/count}}

You'll get an answer like this:

{{answer jobs/count}}

Your number will be different, since jobs open and close all day.

## 5. Get the jobs

The same filters give you the jobs themselves, newest first. Each new job costs 1 credit, so it helps to start with a small `limit` and look at the answer before you ask for more.

{{sample jobs/search}}

Each job comes with its title, place, dates and full text, and with the pay when the employer shows it. You'll also see `credits`, which says what the call cost and what you have left. If you run the same search again, the jobs you already have are free for {{repeat}} days.

## 6. Find companies too

Job posts say a lot about the company that wrote them. This finds companies in Canada that name Salesforce in their posts and are hiring in sales. Each new company costs {{company}} credits.

{{sample companies/search {"tools": ["salesforce"], "countries": ["CA"], "areas": ["sales"], "limit": 2}}}

## If something goes wrong

A first call often needs a second try, so don't worry if you see an error. Its `message` says what went wrong. These are the ones people usually meet first:

| What you see | What to try |
|---|---|
| `no_key`, or `KeyError: 'OCELOT_API_KEY'` in Python | The terminal doesn't have your key, or only a part of it. Do step 2 again in the same window, since a new window starts without it. |
| `unknown_key` | The key was switched off, or a letter in it changed. Copy it again, or make a new one. |
| `command not found` | The program isn't installed yet, or it has another name, such as `python3`. |
| `await is only valid in async functions` | The JavaScript file needs a name that ends in `.mjs`. |

[Handle errors](/docs/api/errors) has all the others.

## What to do next

You've now used the main parts of the API. From here, pick the guide that's closest to what you're building:

- [Keep a job board up to date](/docs/api/job-board), if you want fresh jobs every day.
- [Find companies to sell to](/docs/api/find-companies), if you want a list for your sales team.
- [Watch for new tools and signals](/docs/api/watch-companies), if you want to hear when something changes.
- [Look up companies you know](/docs/api/look-up-companies), if you already have a list.
