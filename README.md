# Muse — AI Songwriting Studio

A responsive Next.js songwriting workspace with original AI lyric generation, detailed AI music prompts, password-based accounts, a persistent generation library, and server-enforced credits.

## What is included

- **Lyric generator:** topic, genre, mood, and language; costs 5 credits.
- **Music-prompt generator:** idea, genre, mood, instruments, vocal style, and tempo/energy; costs 2 credits.
- **Accounts:** signup and login with bcrypt password hashes, random opaque sessions, hashed session tokens, and HttpOnly/SameSite cookies.
- **Credits:** each new account starts with 10 credits. An atomic MongoDB update reserves capacity before calling the model, so concurrent requests cannot overspend. Credits are charged and the generation is saved in one transaction only after the AI returns usable text. Errors release the reservation.
- **History:** the last 50 saved generations per account, with a quick preview, copy, and text-file download.
- **Server-side AI:** choose Gemini or OpenAI in the server-only environment configuration. API keys are never sent to client code.
- **Accessible, responsive UI:** keyboard focus states, mobile layout, form feedback, loading states, and reduced-motion support.

## Run locally

Requirements: Node.js 22.13+ (Node 22.23+ recommended) and npm.

1. Copy `.env.example` to `.env`.
2. The recommended free-tier option is Gemini: create a key in [Google AI Studio](https://aistudio.google.com/apikey), keep `AI_PROVIDER=gemini`, and add it as `GEMINI_API_KEY` in `.env`.
3. If you have **unused OpenAI promotional API credits**, set `AI_PROVIDER=openai`, add your key as `OPENAI_API_KEY`, and use `OPENAI_MODEL=gpt-6-luna` (or a model available to your account). Confirm no paid balance or billing is enabled and turn off auto-recharge before testing. OpenAI API keys use separate API billing; a ChatGPT subscription is not API credit. Do not prefix either key with `NEXT_PUBLIC_`.
4. Configure `MONGODB_URI` and, optionally, `MONGODB_DATABASE` in `.env`. Use a MongoDB replica set that supports multi-document transactions.
5. Install and start:

   ```sh
   npm install
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000) and create an account. New accounts receive 10 credits.

To create a local-only demo login, run `npm run seed:demo` after configuring MongoDB. The demo seeder is blocked in production.

MongoDB collections and indexes are initialized automatically on first connection. Keep the connection URL server-only; never prefix it with `NEXT_PUBLIC_`.

### Local demo login

Run `npm run seed:demo` once, then sign in with **demo@muse.studio** / **MuseDemo2026!**. This account is for local testing only and cannot be seeded in production. For the live site, use the evaluator account credentials shared separately; never put production login credentials in this repository.

### AI provider and free-tier setup

The default provider is **Google Gemini Developer API, model `gemini-3.5-flash-lite`**. The official [model and pricing page](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite) currently lists text input and output as free of charge on its free tier. A key is created in AI Studio; no paid API key or billing setup is needed to try this option. The provider applies per-project RPM/TPM/RPD limits, which vary and can change. If the quota is reached, the app shows an error and does not charge app credits.

The Gemini free tier is the safest choice for assessment because it has published no-cost text usage. The app also supports OpenAI's Responses API via `AI_PROVIDER=openai`. OpenAI currently lists `gpt-6-luna` at **$0.10 per million input tokens and $0.50 per million output tokens**; it is not a generally free API tier. Use it only while your account has promotional credits, with no paid balance/billing and auto-recharge disabled. Those grants are account-specific and can expire or run out; after that, switch back to Gemini's free tier rather than enabling paid usage. Model IDs and API availability can change.

**Privacy/eligibility caveats:** Google's [Gemini API terms](https://ai.google.dev/gemini-api/docs/terms) state that data submitted through unpaid services may be used to provide, improve, and develop Google products, and that human reviewers may process prompts and responses. OpenAI has separate API data policies; review its [API data controls](https://developers.openai.com/api/docs/guides/your-data). Do not submit sensitive, confidential, or personal information. Gemini's terms also require Gemini API clients to be for users aged 18 or older; free-tier use is not allowed for API clients made available in the EEA, Switzerland, or UK. Confirm current terms, available regions, model availability, and the actual quota/credit balance before sharing a deployment.

## Persistence and deployment

The app stores users, sessions, credits, and generation history in MongoDB. A MongoDB replica set with multi-document transaction support is required for safe credit charging. Create a database with MongoDB Atlas or another compatible provider, then set `MONGODB_URI` and optionally `MONGODB_DATABASE` in the hosting provider's server-side environment settings. The app can run on a Node.js host or a serverless Next.js host such as Vercel; MongoDB persists data independently of the app filesystem.

### Live application

The deployed application is available at [https://songwritingstudio.vercel.app/](https://songwritingstudio.vercel.app/). The evaluator login is provided separately and is not stored in this repository. OpenAI is an optional provider and API requests may consume account credit; use the Gemini free-tier configuration when the assessment must avoid paid API usage.

### Migrating an existing local SQLite database

The one-time migration script copies users, sessions, and generations to an **empty** MongoDB database. Set `MONGODB_URI` (and optionally `MONGODB_DATABASE`) in your environment, then run:

```sh
npm run migrate:sqlite
```

By default, it reads `data/studio.sqlite`. To select another source, set `SQLITE_DATABASE_PATH` to its path. The destination must support transactions. The script refuses to import into non-empty collections and leaves the SQLite file unchanged. Back up both databases before migration.

Keep the MongoDB URI and AI provider keys in the host's secret environment-variable settings. Do not commit `.env` or paste secret values into the README.

## Security and operational notes

- Passwords use bcrypt; session identifiers are cryptographically random and only their SHA-256 digests are stored.
- Auth cookies are HttpOnly, SameSite=Lax, and Secure in production. API inputs are validated and length-capped server-side.
- Credit reservation uses one atomic conditional MongoDB document update; final debit and history insert run in a MongoDB transaction. A model failure or failed save releases the reservation.
- The server sets a 60-second AI timeout, reports configuration/quota/provider failures, and never returns provider keys to the browser.
- Configure HTTPS, backups, rate limiting, database monitoring, privacy disclosures, and a transaction-capable MongoDB deployment before public production use.
- Review the applicable Gemini API terms and do not use unpaid Gemini for users in restricted regions or users under 18.

## Assessment answers

### 1. How did you find and select your free AI model/API? What are its limitations, and how would you replace it later?

I compared the providers using their official model, pricing, limits, and terms pages. I chose Gemini Flash-Lite as the default because Google's pricing page lists a free tier for text generation, and it can handle both lyrics and music prompts. Its limits and model availability can change, and Google says unpaid-tier content may be reviewed or used to improve its services. I also implemented and tested an OpenAI adapter, but OpenAI API usage can cost money, so I would use it only when eligible free credits cover the requests; provider and model settings let me switch without changing the app features.

### 2. Two requests arrive simultaneously when a user has enough credits for only one. How do you prevent both from spending them?

I reserve credits with one conditional MongoDB update: increase `reserved_credits` only when the document still has enough unreserved credits. MongoDB applies each single-document update atomically, so concurrent requests cannot both reserve the same balance. After the model returns valid text, a transaction deducts the credits, clears the reservation, and saves the generation together. If the model or save fails, the reservation is released and no credits are charged.

### 3. Which AI coding tools did you use? Give one example where AI helped and one where its output needed fixing.

I used GitHub Copilot in VS Code to help build the interface, API routes, and tests. It helped turn the assessment requirements into working forms and server-side generation flows. I checked provider and model details against official documentation rather than relying on an outdated model name from an early draft. I also changed the original local SQLite approach to MongoDB for deployment and verified that credit reservation is enforced by the database rather than only by the UI.

### 4. How would you introduce a monthly subscription with recurring credits using Stripe?

I would create Stripe Products and Prices, then use Checkout for the subscription signup and the Stripe Billing Portal for plan changes and cancellations. A verified webhook would handle subscription lifecycle and invoice-paid events; I would grant each month's credits only on the appropriate paid invoice event. I would store Stripe customer/subscription IDs and record every grant, spend, refund, and adjustment in an append-only credit ledger. Webhook event IDs and invoice IDs would be unique so retries cannot grant credits twice, and subscription state would be reconciled with Stripe rather than trusted from the browser.

### 5. Your application is live but suddenly becomes slow. What would you investigate first?

I would first confirm the timing and scope using request latency, error-rate, traffic, and deployment metrics, then trace a slow request end to end. I would separate time spent waiting on the AI provider from application, MongoDB, and network time. I would check recent deployments, logs, slow queries, CPU/memory, and traffic spikes, then reproduce the issue and fix the measured bottleneck. I would avoid adding caching or scaling until the traces identify the cause.

## AI usage note

- **Tool used:** GitHub Copilot in VS Code / Copilot coding assistant.
- **Useful prompts used:** “Build a responsive songwriting studio with lyric and music-prompt forms”; “Keep model requests server-side, validate inputs, and preserve credits when the provider fails”; “Research the official current Gemini free-tier model, quotas, and terms”; “Review concurrency behavior when two generation requests share one user's balance.”
- **Review/fix example:** the provider's model catalog showed that `gemini-2.5-flash` had been deprecated and automatically routes to the current `gemini-3.5-flash-lite`; the code and provider explanation were updated to use the current stable model. The MongoDB reservation logic was also reviewed against the simultaneous-request requirement.

## Three improvements with two more hours

1. Add versioned MongoDB schema migrations, automated backup/restore checks, and monitoring for a production deployment.
2. Add focused automated tests for account/session behavior, failure refunds, and concurrent credit reservations, plus provider-mocked generation tests.
3. Add a richer draft editor with autosave/revision history and shareable exports, alongside production rate limits and operational monitoring.

## Tests and verification

```sh
npm test
npm run typecheck
npm run build
```

The credit integration tests use a separate replica-set database configured with `MONGODB_TEST_URI`; they create and drop a uniquely named test database. Without that variable, those integration tests are skipped.
