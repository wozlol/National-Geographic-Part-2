# Country Explorer: Token-Free Chatbot Magic

**A chatbot that answers instantly, spends zero AI tokens, and gives the same answer every time.**

Live site: https://woz.lol/country-explorer/

Also on GitHub Pages: https://wozlol.github.io/National-Geographic-Part-2/

Ask about any country's food, wildlife, landmarks, festivals, climate, music, history and more. Answers come straight from Wikipedia, cleaned up and trimmed to the point, with a link to the exact section they came from.

## AI for the Engineering and Construction, Not the Execution

Most chatbots call an AI model on every question. Every answer costs tokens, needs a private key and a server to hide it, takes seconds, and can come out different each time.

This one uses AI where it is strongest: engineering and constructing the tool. AI helped build a small state machine once, and now that machine does all the answering on its own. It just ticks like a clock, with low energy and predictability.

The result is a hybrid of AI-aided design and instant, valuable responses, without spending AI tokens and without unpredictable, non-deterministic answers. That makes it safe. It only says what its sources say, and the same question always gets the same answer.

## Where It Came From

Country Explorer started as a class assignment from a National Geographic APIs LiveLab, where every question went to an AI model. I picked it back up and dusted it off to demo this concept, then took it to another level. The original AI version is kept on the [`ai-demo`](https://github.com/wozlol/National-Geographic-Part-2/tree/ai-demo) branch.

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

## Token-Free vs AI on Every Question

| | AI on Every Question | Token-Free Chatbot |
| --- | --- | --- |
| Cost per question | Tokens on every question | Nothing |
| Keys and secrets | AI key behind a server | None |
| Server | A proxy to hide the key | None, a static page |
| Speed | Seconds per answer | Instant once the article is loaded |
| Requests per country | One AI call per question | One Wikipedia request per country, reused for every question |
| Same question, same answer | No | Yes |

Country facts come from `countries.json`, a snapshot of all 196 sovereign states built once from Wikidata, so looking up a country makes no request at all. Flags come from flagcdn.com.

## Files

| File | Role |
| --- | --- |
| `index.html` | The page |
| `script.js` | Country lookup and the state machine, with the topic word lists at the top |
| `styles.css` | Styles |
| `countries.json` | Country facts snapshot from Wikidata |
| `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` | Tab and home screen icons |
| `forest.webp` | Opening photo, shown until a country is looked up |
| `shapes.json` | Country outlines shown beside the flag |
| `tools/shapes.py` | Builds `shapes.json` from Natural Earth borders |

## Run It

Open `index.html` through any static web server, for example `python3 -m http.server`. No build, no key, no account.

## Data

Country facts from [Wikidata](https://www.wikidata.org/) (CC0). Outlines from [Natural Earth](https://www.naturalearthdata.com/) (public domain). Answers quote [Wikipedia](https://en.wikipedia.org/) (CC BY-SA 4.0), with a link to each source. Opening photo of Doi Pui, Thailand by [Vyacheslav Argenberg](https://commons.wikimedia.org/wiki/File:Doi_Pui_mountains,_Chiang_Mai,_Thailand.jpg) (CC BY 4.0). Built by [woz.lol](https://woz.lol).
