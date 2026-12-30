You don't have to write every call by hand. These files let other tools set themselves up from our docs.

## The OpenAPI file

OpenAPI is a standard way to describe an API, and many tools can read it. Ours lists every call, filter, field and error, and it's always in step with these docs.

```text title="OpenAPI file"
https://joinocelot.com/docs/api/openapi.json
```

[Open the file](/docs/api/openapi.json)

## Try calls in Postman

Postman is an app for trying out APIs with buttons and forms. It's handy when you'd like to look around before you write code. Insomnia and Bruno work in much the same way.

1. In Postman, choose **Import** and paste the address of the OpenAPI file.
2. Open the new collection. A collection is Postman's word for a group of calls.
3. Under **Authorization**, choose **Bearer Token** and paste your key.
4. Pick **Count jobs** and send it. It's free, so it's a safe first try.

## Make a client for your language

A client is a small library with a ready-made function for each call. Generators such as `openapi-typescript` and `openapi-generator` can make one from our file. For example, this makes types for TypeScript:

```bash title="TypeScript types"
npx openapi-typescript https://joinocelot.com/docs/api/openapi.json -o ocelot.d.ts
```

## Use the docs with an AI assistant

If you write code with an assistant such as Claude, ChatGPT or Cursor, give it these docs first. Without them, it may guess at names that don't exist. This file has every page in one plain text document:

```text title="All the docs in one file"
https://joinocelot.com/docs/api/llms.txt
```

You can paste the address into your chat and say what you'd like to build. For example:

```text title="A first message to try"
Read https://joinocelot.com/docs/api/llms.txt, then write a Python script that
saves new sales jobs in Canada to a CSV file every day. Count the jobs before
searching, read the key from OCELOT_API_KEY, and only use filters in the docs.
```

Asking it to count first is a good habit, because you'll see what a script would cost before it spends anything.

Each page also has a **View as text** link, for when you only need one. You can get there by adding `.md` to the page's address too, such as `/docs/api/search-jobs.md`.

Please keep your key out of the chat. The assistant can write code that reads `OCELOT_API_KEY`, and it never needs to see the key itself.

When the code is ready, try it with a small `limit` and compare the answer with [What a job looks like](/docs/api/job-fields). Assistants are quick, and they still slip now and then.
