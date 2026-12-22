Your key tells us which account a call belongs to. This page shows how to send it, and how to keep it safe so nobody else spends your credits.

{{doors}}

## Send your key

Put it in the `Authorization` header of every call, after the word `Bearer`:

```text title="Header"
Authorization: Bearer ocelot_live_...
```

You can check that it works with a free call. This one shows your credits:

{{sample credits}}

## Make a key

You can make up to 5 keys on [your account page](/data/account). It helps to make one for each place you use the API, such as your website and your own laptop. That way, you can switch one off without breaking the others.

We only show a key once, when you make it. We don't keep a copy that anyone can read, so if you lose it, make a new one and switch the old one off.

All your keys share one account. They use the same credits and the same [limits](/docs/api/limits), and a job you got with one key is free on the others too.

## Keep your key safe

Anyone who has your key can spend your credits, so it's worth a little care.

- **Call the API from your server.** Code that runs in a web page or a phone app can be read by anyone who uses it, and they'd find the key. Browsers can't call the API directly for the same reason.
- **Keep it out of your code.** Store it in an environment variable, which is a setting your program reads when it starts. The examples in these docs use one called `OCELOT_API_KEY`.
- **Keep it out of emails and chats.** Copies tend to stay there for years. If someone on your team needs access, it's safer to make a separate key for them.

## Replace a key

If a key may have been seen by someone else, try to replace it the same day:

1. Make a new key on your account page.
2. Put the new key in your software, and check that calls still work.
3. Switch off the old key. It stops working right away and can't be switched back on.

Making the new key first means your software keeps running while you change over.
