# froidement.ai

![Froidement.ai · Project House](assets/project-house-hero.svg)


`froidement.ai` is a two-way workplace-message transformer inspired by cordialement.ai. It can turn a raw, unfiltered message into something professionally sendable, or do the opposite: start from a polished corporate reply and recover the likely original meaning underneath.

Live app: [https://froidement-ai.vercel.app](https://froidement-ai.vercel.app)

Static GitHub Pages version: [https://benclawbot.github.io/Froidement.ai/](https://benclawbot.github.io/Froidement.ai/)

![froidement.ai while decoding a polite workplace message](assets/froidement-in-use.png)

## What it does

The app has two modes. `Civiliser` takes a blunt message and rewrites it as a colleague-safe response. `Décoder` takes a final, polite message and translates it back into the more direct intent behind it.

The tone selector changes depending on the mode. In normal mode, it offers workplace tones like `Diplomatique`, `Professionnel`, and `Assertif`. In inverse mode, it switches to inverse tones like `Brutal / Frontal`, `Familier / Désinvolte`, `Soumis / Hésitant`, `Lourd / Explicite`, and `Agressif direct`.

Dynamic responses are generated through a server-side MiniMax M2.5 proxy so the API key is never exposed in browser JavaScript.

## How to use it

Open the Vercel app, choose either `Civiliser` or `Décoder`, pick a tone, paste your message into the left panel, then click the action button. The result appears in the right panel and can be copied with the `Copier` button or run again with `Régénérer`.

Use the `EN` / `FR` button in the top-right corner to switch the whole interface between French and English. The active language is also sent to the MiniMax proxy so generated answers stay consistent with the interface.

For the public Vercel deployment to generate real LLM responses, the Vercel project must have `MINIMAX_API_KEY` configured in its environment variables. Without that key, the UI still loads, but the transform API cannot call MiniMax.

## Run locally

Create a `.env.local` file next to `froidement-server.mjs`:

```env
MINIMAX_API_KEY=your_key_here
MINIMAX_MODEL=MiniMax-M2.5
```

Then start the local server:

```bash
npm run dev
```

The app will be available at `http://127.0.0.1:8026/`.

## Vercel

The Vercel serverless function lives in `api/transform.js`. Add these environment variables to the `froidement-ai` Vercel project:

```env
MINIMAX_API_KEY=your_key_here
MINIMAX_MODEL=MiniMax-M2.5
```

Then redeploy the project. The frontend automatically calls `/api/transform`.

You can verify the deployed environment with:

```text
https://froidement-ai.vercel.app/api/health
```

When configured correctly, the response should include `"keyPresent": true`.

## Project structure

`index.html` is the public app entry point. `froidement-ai.html` is the same standalone page kept under the original artifact name. `api/transform.js` is the Vercel function that calls MiniMax. `froidement-server.mjs` is the local development server with the same proxy behavior.
