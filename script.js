/* ============================================================
   COUNTRY EXPLORER: TOKEN-FREE CHATBOT MAGIC
   AI for the engineering and construction, not the execution.

   This began as a class assignment where every question went to
   an AI model. Now it is a token-free chatbot. AI helped engineer
   and construct a small state machine once, and that machine
   answers every question on its own, in the same steps and the
   same order:

     Read Topic -> Get Article -> Find Section -> Pick Sentences -> Answer

   The same question about the same country always gets the same
   answer (until the Wikipedia article itself changes), so the
   answers are instant, predictable and safe, and cost no tokens.

   The country list is built into the page. Each country's facts
   (from Wikidata) and outline (from Natural Earth) are one file of
   about 1 KB, fetched only when that country is looked up.
   tools/build.py rebuilds all of it in one command.
   Answers come from the public Wikipedia API, straight from the
   visitor's browser. The page needs no key and no server of its own.
   ============================================================ */

// --- Elements ----------------------------------------------------
const searchBtn = document.getElementById("searchBtn");
const countryInput = document.getElementById("countryInput");
const countryList = document.getElementById("countryList");
const loadingEl = document.getElementById("loading");
const errorEl = document.getElementById("errorMessage");
const resultCard = document.getElementById("resultCard");
const flagImg = document.getElementById("flagImg");
const countryNameEl = document.getElementById("countryName");
const capitalEl = document.getElementById("capitalValue");
const regionEl = document.getElementById("regionValue");
const populationEl = document.getElementById("populationValue");
const languagesEl = document.getElementById("languagesValue");
const fieldGuideEl = document.getElementById("fieldGuide");
const guideCountryNameEl = document.getElementById("guideCountryName");
const questionInput = document.getElementById("questionInput");
const askBtn = document.getElementById("askBtn");
const guideResponseEl = document.getElementById("guideResponse");
const suggestionsEl = document.getElementById("suggestions");
const chatLogEl = document.getElementById("chatLog");
const suggestionsBottomEl = document.getElementById("suggestionsBottom");

const WIKI_API = "https://en.wikipedia.org/w/api.php";

let countries = [];
let currentCountry = null;
const articleCache = new Map();

// --- Short names people type ---------------------------------------
const ALIASES = {
  "china": "People's Republic of China",
  "prc": "People's Republic of China",
  "netherlands": "Kingdom of the Netherlands",
  "holland": "Kingdom of the Netherlands",
  "ireland": "Republic of Ireland",
  "usa": "United States",
  "us": "United States",
  "america": "United States",
  "united states of america": "United States",
  "uk": "United Kingdom",
  "britain": "United Kingdom",
  "great britain": "United Kingdom",
  "england": "United Kingdom",
  "scotland": "United Kingdom",
  "wales": "United Kingdom",
  "czechia": "Czech Republic",
  "cote d'ivoire": "Ivory Coast",
  "burma": "Myanmar",
  "swaziland": "Eswatini",
  "east timor": "Timor-Leste",
  "micronesia": "Federated States of Micronesia",
  "drc": "Democratic Republic of the Congo",
  "dr congo": "Democratic Republic of the Congo",
  "congo": "Republic of the Congo",
  "korea": "South Korea",
  "bahamas": "The Bahamas",
  "gambia": "The Gambia",
  "uae": "United Arab Emirates",
  "vatican": "Vatican City",
  "cabo verde": "Cape Verde",
  "sao tome": "São Tomé and Príncipe",
  "turkiye": "Turkey",
};

// --- Topics: words in a question point to sections of the article ---
// Each topic lists the words that point to it, the article section titles
// that hold its answer, and the search words for a separate article when
// the country article has no such section.
const TOPICS = [
  { id: "food", words: ["food", "foods", "dish", "dishes", "eat", "eaten", "cuisine", "meal", "meals", "cook", "cooking", "drink", "drinks", "dessert", "breakfast", "snack", "recipe", "spice", "bread", "rice"], sections: ["Cuisine", "Food", "Food and drink", "Gastronomy"], search: "cuisine" },
  { id: "wildlife", words: ["animal", "animals", "wildlife", "species", "bird", "birds", "fauna", "flora", "plant", "plants", "tree", "trees", "fish", "mammal", "mammals", "nature", "biodiversity", "live"], sections: ["Wildlife", "Biodiversity", "Flora and fauna", "Fauna", "Flora", "Environment", "Ecology", "Conservation", "Wildlife and conservation"], search: "wildlife" },
  { id: "landmarks", words: ["landmark", "landmarks", "visit", "tourist", "tourists", "tourism", "attraction", "attractions", "sight", "sights", "monument", "monuments", "heritage", "travel", "famous"], sections: ["Tourism", "World Heritage Sites", "Architecture", "Landmarks"], search: "tourism" },
  { id: "festivals", words: ["festival", "festivals", "celebration", "celebrations", "holiday", "holidays", "celebrate", "carnival", "feast", "parade"], sections: ["Festivals", "Festivals and holidays", "Public holidays", "Holidays", "Celebrations"], search: "public holidays" },
  { id: "climate", words: ["climate", "weather", "rain", "rainfall", "temperature", "temperatures", "hot", "cold", "season", "seasons", "snow", "dry", "monsoon", "humid"], sections: ["Climate"], search: "climate" },
  { id: "history", words: ["history", "historical", "founded", "independence", "colony", "colonial", "ancient", "empire", "past", "origin", "origins"], sections: ["History"], search: "history" },
  { id: "language", words: ["language", "languages", "speak", "spoken", "speaks", "dialect", "dialects"], sections: ["Languages", "Language"], search: "languages" },
  { id: "religion", words: ["religion", "religions", "religious", "faith", "church", "churches", "mosque", "temple", "temples", "belief", "beliefs"], sections: ["Religion"], search: "religion" },
  { id: "sports", words: ["sport", "sports", "football", "soccer", "olympic", "olympics", "athlete", "athletes", "cricket", "rugby", "baseball", "basketball", "running"], sections: ["Sports", "Sport"], search: "sport" },
  { id: "music", words: ["music", "song", "songs", "dance", "dances", "instrument", "instruments", "musician", "musicians", "singer"], sections: ["Music", "Music and dance", "Dance", "Performing arts"], search: "music" },
  { id: "arts", words: ["art", "arts", "literature", "book", "books", "writer", "writers", "poet", "film", "films", "cinema", "painting"], sections: ["Literature", "Arts", "Art", "Visual arts", "Cinema", "Film"], search: "culture" },
  { id: "economy", words: ["economy", "economic", "money", "export", "exports", "industry", "industries", "jobs", "trade", "gdp", "income", "currency"], sections: ["Economy"], search: "economy" },
  { id: "government", words: ["government", "president", "leader", "politics", "political", "parliament", "king", "queen", "monarch", "constitution", "democracy", "election", "elections"], sections: ["Government and politics", "Politics", "Government", "Politics and government"], search: "politics" },
  { id: "geography", words: ["geography", "mountain", "mountains", "river", "rivers", "lake", "lakes", "desert", "coast", "island", "islands", "border", "borders", "beach", "beaches", "volcano", "landscape"], sections: ["Geography", "Topography", "Physical geography"], search: "geography" },
  { id: "education", words: ["school", "schools", "education", "university", "universities", "students", "literacy"], sections: ["Education"], search: "education" },
];

// Words that make a sentence a better answer for a topic, worth as much as a word from the question
const BOOST = {
  landmarks: ["visited", "visitor", "attraction", "heritage", "ruin", "pyramid", "cathedral", "palace", "castle", "beach", "historic", "museum", "park", "site", "temple", "monument", "landmark", "known"],
  festivals: ["carnival", "celebrated", "celebration", "festival", "parade", "christma", "feast", "dance", "music", "costume", "annual"],
  food: ["dish", "staple", "made", "served", "eaten", "popular", "national", "traditional", "flavor", "flavour"],
  wildlife: ["species", "national", "park", "endemic", "native", "bird", "mammal", "home"],
};

const SKIP_SECTIONS = ["See also", "Notes", "References", "Sources", "Further reading", "External links", "Bibliography", "Citations", "Sources and further reading", "Footnotes"];

const STOP_WORDS = new Set("a an the is are was were be been of in on at to for and or but what which who whom whose where when why how do does did can could would should will this that these those here there it its they them their people country nation about tell me some any most more much many very like popular famous traditional thing things one ones kind kinds type types".split(" "));

// --- Start-up ------------------------------------------------------
init();

// The country list is written into the page by tools/build.py, so nothing loads before a lookup.
// Each country's facts and outline are one small file, data/<code>.json, fetched on lookup and kept.
const DATA_VERSION = "202612192114";
const factsCache = new Map();
let lookupCount = 0;

function init() {
  countries = [...countryList.options].map((o) => ({
    name: o.dataset.full || o.value,
    display: o.value,
    iso2: o.dataset.c,
    wiki: o.dataset.wiki || o.value,
  }));
}

async function loadFacts(country) {
  if (!factsCache.has(country.iso2)) {
    const request = fetch(`data/${country.iso2}.json?v=${DATA_VERSION}`).then((r) => {
      if (!r.ok) throw new Error("facts " + r.status);
      return r.json();
    });
    factsCache.set(country.iso2, request);
    request.catch(() => factsCache.delete(country.iso2));
  }
  Object.assign(country, await factsCache.get(country.iso2));
}

searchBtn.addEventListener("click", exploreCountry);
countryInput.addEventListener("keydown", (e) => { if (e.key === "Enter") exploreCountry(); });
askBtn.addEventListener("click", askFieldGuide);
questionInput.addEventListener("keydown", (e) => { if (e.key === "Enter") askFieldGuide(); });
// The bottom copy of the topics is the same buttons, shown from the second answer on
suggestionsBottomEl.innerHTML = suggestionsEl.innerHTML;
for (const el of [suggestionsEl, suggestionsBottomEl]) {
  el.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    questionInput.value = chip.dataset.question;
    askFieldGuide();
  });
}

// --- Country lookup, from the list in the page -----------------------
function displayName(c) {
  return c.display;
}

function normalize(text) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[’`]/g, "'").replace(/^the\s+/, "").replace(/[^a-z' -]/g, "").replace(/\s+/g, " ").trim();
}

function editDistance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}

function findCountry(typed) {
  const q = normalize(typed);
  if (!q) return null;
  const byName = (name) => countries.find((c) => c.name === name);
  if (ALIASES[q]) return byName(ALIASES[q]);
  const keyed = countries.map((c) => ({ c, key: normalize(displayName(c)), full: normalize(c.name) }));
  let hit = keyed.find((k) => k.key === q || k.full === q);
  if (!hit) hit = keyed.find((k) => k.key.startsWith(q) || k.full.startsWith(q));
  if (!hit && q.length >= 4) {
    let best = null;
    for (const k of keyed) {
      const d = editDistance(q, k.key);
      if (d <= 2 && (!best || d < best.d)) best = { k, d };
    }
    hit = best && best.k;
  }
  return hit ? hit.c : null;
}

function showShape(country, name) {
  const d = country.shape || "";
  document.getElementById("shapePath").setAttribute("d", d);
  const svg = document.getElementById("shapeSvg");
  svg.setAttribute("aria-label", d ? `Outline of ${name}` : "");
  svg.parentElement.classList.toggle("hidden", !d);
}

async function exploreCountry() {
  const typed = countryInput.value.trim();
  if (!typed) return;
  const country = findCountry(typed);
  if (!country) {
    resultCard.classList.add("hidden");
    fieldGuideEl.classList.add("hidden");
    errorEl.textContent = `We couldn't find "${typed}". Check the spelling and try again.`;
    errorEl.classList.remove("hidden");
    return;
  }
  errorEl.classList.add("hidden");
  const lookup = ++lookupCount;
  // Start the article now, alongside the facts, so the first answer is quick
  getArticle(country.wiki).catch(() => {});
  loadingEl.classList.remove("hidden");
  try {
    await loadFacts(country);
  } catch {
    errorEl.textContent = "The country file could not be reached. Check the connection and try again.";
    errorEl.classList.remove("hidden");
    return;
  } finally {
    loadingEl.classList.add("hidden");
  }
  if (lookup !== lookupCount) return; // a newer lookup started while this file loaded
  document.getElementById("introPhoto").classList.add("hidden");
  currentCountry = country;
  const name = displayName(country);
  countryNameEl.textContent = name;
  flagImg.src = `https://flagcdn.com/w320/${country.iso2}.png`;
  flagImg.alt = `Flag of ${name}`;
  showShape(country, name);
  capitalEl.textContent = country.capital.join(", ") || "None";
  regionEl.textContent = country.continent.join(", ") || "Unknown";
  populationEl.textContent = country.population ? country.population.toLocaleString() : "Unknown";
  languagesEl.textContent = country.languages.join(", ") || "Unknown";
  resultCard.classList.remove("hidden");

  guideCountryNameEl.textContent = name;
  chatLogEl.innerHTML = "";
  guideResponseEl.textContent = "";
  guideResponseEl.className = "guide-response";
  suggestionsBottomEl.classList.add("hidden");
  fieldGuideEl.classList.remove("hidden");
}

// --- The answer machine ---------------------------------------------
async function askFieldGuide() {
  const question = questionInput.value.trim();
  if (!currentCountry) { guideResponseEl.textContent = "Explore a country first."; return; }
  if (!question) { guideResponseEl.textContent = "Type a question first."; return; }

  askBtn.disabled = true;
  guideResponseEl.className = "guide-response thinking";
  guideResponseEl.textContent = "Reading the field notes...";

  try {
    const answer = await answerQuestion(currentCountry, question);
    addBubble("user", question);
    addBubble("assistant", answer.text, answer);
    if (chatLogEl.querySelectorAll(".bubble.assistant").length >= 2) suggestionsBottomEl.classList.remove("hidden");
    guideResponseEl.className = "guide-response";
    guideResponseEl.textContent = answer.trace;
    questionInput.value = "";
  } catch (error) {
    console.error(error);
    guideResponseEl.className = "guide-response guide-error";
    guideResponseEl.textContent = "The field notes could not be reached. Check the connection and try again.";
  } finally {
    askBtn.disabled = false;
  }
}

// State 1: Read Topic. Words in the question choose a topic, or none.
function readTopic(question) {
  const words = contentWords(question);
  let best = null;
  for (const topic of TOPICS) {
    const hits = words.filter((w) => topic.stems.has(w)).length;
    if (hits && (!best || hits > best.hits)) best = { topic, hits };
  }
  return { topic: best ? best.topic : null, words };
}

function contentWords(text) {
  return normalize(text).replace(/'/g, " ").split(/[\s-]+/).filter((w) => w.length > 2 && !STOP_WORDS.has(w)).map(stem);
}

// Plural to singular by a few fixed endings, so "volcanoes" matches "volcano"
function stem(w) {
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 4 && w.endsWith("oes")) return w.slice(0, -2);
  if (w.length > 4 && /(ches|shes|sses|xes)$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us") && !w.endsWith("is")) return w.slice(0, -1);
  return w;
}

for (const topic of TOPICS) {
  topic.stems = new Set(topic.words.map(stem));
  topic.boost = new Set((BOOST[topic.id] || []).map(stem));
}

// Questions the local facts answer directly, with no article needed
function factAnswer(country, words) {
  const name = displayName(country);
  if (words.includes("capital")) return `The capital of ${name} is ${country.capital.join(" and ") || "not set"}.`;
  if (words.includes("population")) return `About ${country.population.toLocaleString()} people live in ${name}, from the latest count in Wikidata.`;
  if (words.includes("continent") || words.includes("region")) return `${name} is in ${country.continent.join(" and ")}.`;
  return null;
}

async function answerQuestion(country, question) {
  const { topic, words } = readTopic(question);

  const direct = !topic && factAnswer(country, words);
  if (direct) {
    return { text: direct, sourceTitle: "Wikidata", sourceUrl: "https://www.wikidata.org/", trace: "Answered from the country facts, no article needed." };
  }

  const article = await getArticle(country.wiki);

  let source = topic && findSection(article, topic);
  if (!source && topic) {
    const sub = await getSubArticle(country, topic);
    if (sub) source = sub;
  }
  if (!source) {
    // No topic or no section: search the whole article for the question words
    source = { title: country.wiki, section: null, text: article.sections.map((s) => s.text).join("\n") };
  }

  const sentences = pickSentences(source.text, words, topic);

  if (!sentences.length) {
    return { text: `The field notes on ${displayName(country)} don't cover that yet. Try one of the topics above.`, trace: "No matching sentences were found." };
  }

  const anchor = source.section ? "#" + encodeURIComponent(source.section.replace(/ /g, "_")) : "";
  return {
    text: sentences.join(" "),
    sourceTitle: source.section ? `${source.title}, ${source.section}` : source.title,
    sourceUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(source.title.replace(/ /g, "_"))}${anchor}`,
    trace: `Topic: ${topic ? capitalize(topic.id) : "None, searched the whole article"}. Section: ${source.section || source.title}. Picked ${sentences.length} sentences.`,
  };
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// State 2: Get Article. One plain text request per country, kept for the visit.
async function getArticle(title) {
  if (articleCache.has(title)) return articleCache.get(title);
  const url = `${WIKI_API}?action=query&prop=extracts&explaintext=1&redirects=1&format=json&formatversion=2&origin=*&titles=${encodeURIComponent(title)}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Wikipedia request failed");
  const data = await response.json();
  const article = { title, sections: splitSections(data.query.pages[0].extract || "") };
  articleCache.set(title, article);
  return article;
}

function splitSections(text) {
  const sections = [{ title: "Introduction", level: 1, path: [], text: "" }];
  const path = [];
  for (const line of text.split("\n")) {
    const m = line.match(/^(={2,6})\s*(.+?)\s*\1\s*$/);
    if (m) {
      const level = m[1].length;
      path.length = level - 2;
      path.push(m[2]);
      sections.push({ title: m[2], level, path: path.slice(), text: "" });
    } else if (line.trim()) {
      sections[sections.length - 1].text += line.trim() + "\n";
    }
  }
  return sections.filter((s) => !s.path.some((p) => SKIP_SECTIONS.includes(p)));
}

// State 3: Find Section. Exact title first, then a title that contains a topic title.
function findSection(article, topic) {
  const wanted = topic.sections.map((s) => s.toLowerCase());
  const usable = article.sections.filter((s) => s.text.length >= 200);
  let hit = null;
  for (const w of wanted) {
    hit = usable.find((s) => s.title.toLowerCase() === w);
    if (hit) break;
  }
  if (!hit) hit = usable.find((s) => wanted.some((w) => s.title.toLowerCase().includes(w)));
  if (!hit) return null;
  // A section with subsections keeps their text too
  const start = article.sections.indexOf(hit);
  let text = hit.text;
  for (let i = start + 1; i < article.sections.length && article.sections[i].level > hit.level; i++) {
    text += article.sections[i].text;
  }
  return { title: article.title, section: hit.title, text };
}

// When the country article has no such section, read the top Wikipedia search
// result for "<country> <topic>", such as "Kenya cuisine", and use its introduction.
async function getSubArticle(country, topic) {
  const query = `${displayName(country)} ${topic.search}`;
  const url = `${WIKI_API}?action=query&list=search&srlimit=1&srnamespace=0&format=json&formatversion=2&origin=*&srsearch=${encodeURIComponent(query)}`;
  const response = await fetch(url);
  if (!response.ok) return null;
  const data = await response.json();
  const top = data.query.search[0];
  if (!top || top.title === country.wiki) return null;
  const article = await getArticle(top.title);
  const text = article.sections.slice(0, 2).map((s) => s.text).join("\n");
  return text.length >= 200 ? { title: top.title, section: null, text } : null;
}

// State 4: Pick Sentences. Clean the text, score each sentence by the question's
// words and the topic's words, keep the best three in their original order.
function cleanText(text) {
  return text
    .replace(/\{\\displaystyle[^}]*\}/g, "")
    .replace(/\(([^()]*)\)/g, (all, inner) =>
      /[^\u0000-ɏ‐-‧]|pronounced|listen|lit\.|;|\/|born|died/i.test(inner) || inner.trim() === "" ? "" : all)
    .replace(/\[[^\]]*\]/g, "")
    .replace(/\s+([,.;:])/g, "$1")
    .replace(/\s{2,}/g, " ");
}

// A real sentence has a verb, list and table fragments usually do not
const VERB = /\b(is|are|was|were|has|have|had|be|been|being|include[sd]?|including|became|become|becomes|consists?|known|called|held|holds?|takes?|took|makes?|made|lies?|covers?|serves?|served|eaten|eat|celebrates?|celebrated|offers?|attracts?|remains?|contains?|features?|lives?|live|grows?|uses?|used)\b/i;

function splitSentences(text) {
  return cleanText(text)
    .split("\n")
    .flatMap((para) => para.split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/))
    .map((s) => s.trim())
    .filter((s) => s.length >= 40 && s.length <= 400 && /[.!?]$/.test(s) && VERB.test(s));
}

function pickSentences(text, questionWords, topic) {
  const sentences = splitSentences(text);
  const want = new Set(questionWords);
  const topicWords = topic ? topic.stems : new Set();
  const scored = sentences.map((s, i) => {
    const words = contentWords(s);
    let score = 0;
    let asked = 0;
    for (const w of words) {
      if (want.has(w)) { score += 2; asked++; }
      else if (topic && topic.boost.has(w)) score += 2;
      else if (topicWords.has(w)) score += 1;
    }
    const numbers = (s.match(/\d[\d,.]*%?/g) || []).length;
    score -= Math.max(0, numbers - 2) * 0.75; // number-heavy statistics read badly as an answer
    if (topic && i < 2) score += 1.5;   // the opening sentences of a section set the scene
    score -= Math.max(0, words.length - 35) * 0.05; // very long sentences read badly
    return { s, i, score, asked };
  });
  const best = scored
    .filter((x) => (topic ? true : x.asked > 0))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, 3)
    .sort((a, b) => a.i - b.i);
  // Stay under about 110 words
  const out = [];
  let count = 0;
  for (const x of best) {
    const n = x.s.split(/\s+/).length;
    if (out.length && count + n > 110) break;
    out.push(x.s);
    count += n;
  }
  return out;
}

// --- Display ----------------------------------------------------------
function addBubble(role, text, answer) {
  const div = document.createElement("div");
  div.className = `bubble ${role}`;
  div.textContent = text;
  if (answer && answer.sourceUrl) {
    const src = document.createElement("a");
    src.className = "bubble-source";
    src.href = answer.sourceUrl;
    src.target = "_blank";
    src.rel = "noopener";
    src.textContent = `Source: ${answer.sourceTitle}`;
    div.appendChild(src);
  }
  chatLogEl.appendChild(div);
  div.scrollIntoView({ block: "nearest", behavior: "smooth" });
}
