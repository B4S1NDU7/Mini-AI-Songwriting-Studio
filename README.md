# Muse — AI Songwriting Studio

Live app: [songwritingstudio.vercel.app](https://songwritingstudio.vercel.app/)

Muse makes song lyrics and music-generation prompts from a short brief. Sign up to get 10 credits. Lyrics cost 5 credits; music prompts cost 2.

## Run locally

You need Node.js 22.13+ and MongoDB with transaction support.

1. Copy `.env.example` to `.env`.
2. Set `MONGODB_URI` and `MONGODB_DATABASE`.
3. For the free-tier setup, get a Gemini key from [Google AI Studio](https://aistudio.google.com/apikey). Set `AI_PROVIDER=gemini` and `GEMINI_API_KEY` in `.env`.
4. Install and start the app:

   ```sh
   npm install
   npm run dev
   ```

Open [localhost:3000](http://localhost:3000) and create an account. The app creates its MongoDB collections and indexes when it connects. Keep keys in `.env`; do not commit them.

To make a local demo account, run `npm run seed:demo`. It is disabled in production. Live evaluator credentials should be shared privately, not stored in this repository.

## AI provider

Gemini Flash-Lite is the default because Google's pricing page lists a free tier for text generation. Free-tier limits and model availability can change; check the [current pricing and limits](https://ai.google.dev/gemini-api/docs/pricing) before using it. Google may review or use unpaid-tier content to improve its services, so don't submit sensitive information.

The app also supports OpenAI through `AI_PROVIDER=openai`. OpenAI API requests may cost money; a ChatGPT subscription does not include API credit. Use it only if you understand the billing for your account.

## Database and deployment

Users, sessions, credits, and generation history are stored in MongoDB. Credit reservation is an atomic update, and charging credits plus saving a generation happens in a transaction. Use MongoDB Atlas or another replica-set deployment that supports transactions.

The app is deployed on Vercel. Set `MONGODB_URI`, `MONGODB_DATABASE`, `AI_PROVIDER`, and the selected provider's key in Vercel's server-side environment settings. Redeploy after changing variables. Never use a `NEXT_PUBLIC_` prefix for secrets.

To import an old local SQLite database into an empty MongoDB database, set the MongoDB variables and run:

```sh
npm run migrate:sqlite
```

By default, the script reads `data/studio.sqlite`; set `SQLITE_DATABASE_PATH` to use another file. It leaves the SQLite file unchanged.

## Assessment answers

### 1. How did you choose the free AI model? What are its limits, and how could you replace it?

I checked Google's official pricing and model pages and chose Gemini Flash-Lite because its free tier supports the text generation this app needs. The free quota and model availability can change, and Google may review unpaid-tier prompts. The app also has an OpenAI adapter, but that API can cost money. I can switch providers with environment settings without changing the app's generation forms.

### 2. How do you stop two simultaneous requests from spending the same credits?

The app reserves credits with one conditional MongoDB update that only succeeds if enough unreserved credits remain. MongoDB applies that update atomically, so concurrent requests can't both reserve the same balance. On success, a transaction deducts the credits and saves the generation together; on failure, the reservation is released.

### 3. Which AI coding tools did you use? Give one example of a useful suggestion and one that needed fixing.

I used GitHub Copilot in VS Code to help build the forms, API routes, and tests. It helped me turn the requirements into a working app. An early version used local SQLite, which isn't suitable for Vercel's temporary filesystem, so I moved persistence to MongoDB and tested the credit transactions.

### 4. How would you add a monthly Stripe subscription with recurring credits?

I would create Stripe plans and use Checkout for sign-up, then handle subscription and paid-invoice events with a verified webhook. I'd grant credits only after a successful invoice and record grants and spending in a ledger. Unique event and invoice IDs would prevent webhook retries from granting credits twice.

### 5. What would you check first if the live app became slow?

I'd check request latency, errors, traffic, and recent deployments, then trace a slow request through the app and database. I'd compare time spent waiting on the AI provider with MongoDB and server time. After finding the bottleneck, I'd reproduce it and fix that specific issue.

## AI use and next steps

- **Tool:** GitHub Copilot in VS Code.
- **Example prompts:** “Build lyric and music-prompt forms”; “Keep generation server-side and don't charge credits when it fails.”
- **Review:** I checked the provider details against its official documentation and tested that concurrent requests cannot overspend credits.
- **With two more hours:** add rate limiting and monitoring; expand auth and failure-path tests; improve the editing and export tools.

## Checks

```sh
npm test
npm run typecheck
npm run build
```

Set `MONGODB_TEST_URI` to a separate transaction-capable test database to run the MongoDB integration tests.
