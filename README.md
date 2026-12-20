# Country Explorer: Ask the Field Guide

Live site: https://woz.lol/country-explorer/

Also on GitHub Pages: https://wozlol.github.io/National-Geographic-Part-2/

Look up any country, see its capital, continent, population and languages, then ask the field guide about its food, wildlife, landmarks, festivals, climate, music, history and more. Every answer comes from Wikipedia with a link to the exact section it came from.

## A Hybrid of AI-Aided Design and Instant Answers

This project began as an AI demo for a National Geographic APIs class project. Every question went to an AI model, which wrote an answer from scratch. That works, but every question costs tokens, needs a private key and a server to hide it, takes seconds, and can give a different answer each time it is asked.

Now it demonstrates a hybrid: AI-aided design, and instant, valuable answers without spending AI tokens on every question, and without unpredictable, non-deterministic responses. That makes it safe. It answers only with what the sources say, and the same question always gets the same answer.

AI is used where it is best, for design instead of continuously. AI helped design a state machine once, and now that machine does the work on its own. It just ticks like a clock, with low energy and predictability.

## How an Answer Is Found

Every question runs the same five steps in the same order.

| Step | What It Does |
| --- | --- |
| 1. Read Topic | Words in the question choose a topic such as Food, Wildlife or Climate, from a fixed word list. |
| 2. Get Article | One plain text request to Wikipedia for the country article, kept for the rest of the visit. |
| 3. Find Section | The topic points to section titles such as Cuisine or Wildlife. When the country article has none, the top Wikipedia search result for the country and topic is read instead, such as Fijian cuisine. |
| 4. Pick Sentences | References, pronunciations and table fragments are removed. Each sentence is scored by the question's words and the topic's words, and the best three are kept in their original order. |
| 5. Answer | The sentences are shown with a link to their source section. |

Questions about the capital, population or continent are answered from the country facts directly, with no article needed.

The same question about the same country always gets the same answer, until the Wikipedia article itself is edited.

## Cost and Load

| | AI on Every Question | This Version |
| --- | --- | --- |
| Cost per question | Tokens on every question | Nothing |
| Keys and secrets | OpenAI key behind a server | None |
| Server | A proxy to hide the key | None, a static page |
| Speed | Seconds per answer | Instant once the article is loaded |
| Requests per country | One AI call per question | One Wikipedia request per country, reused for every question |
| Same question, same answer | No | Yes |

Country facts come from `countries.json`, a snapshot of all 196 sovereign states built once from Wikidata, so looking up a country makes no request at all. Flags come from flagcdn.com.

## Files

| File | Role |
| --- | --- |
| `index.html` | The page |
| `script.js` | Country lookup and the answer machine, with the topic word lists at the top |
| `styles.css` | Styles |
| `countries.json` | Country facts snapshot from Wikidata |
| `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` | Tab and home screen icons |

## Run It

Open `index.html` through any static web server, for example `python3 -m http.server`. No build, no key, no account.

## The AI Version

The original AI demo is kept on the [`ai-demo`](https://github.com/wozlol/National-Geographic-Part-2/tree/ai-demo) branch.

## Data

Country facts from [Wikidata](https://www.wikidata.org/) (CC0). Answers quote [Wikipedia](https://en.wikipedia.org/) (CC BY-SA 4.0), with a link to each source. Built by [woz.lol](https://woz.lol).
