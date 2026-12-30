const $ = id => document.getElementById(id);

function load(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}
function store(key, value) {
  try { localStorage.setItem(key, value); } catch (e) { console.warn("Couldn't save:", e); }
}

let lang, activeSituations, favorites;
let favOnly = false;
let quizMode = false;
let searchTerm = "";
let speaker = "male";
let voicesSettled = false;

function loadFavorites(code) {
  // Favorites saved on the old chinese.html carry over the first time.
  const raw = load("phrasebookFavorites:" + code) ?? (code === "zh" ? load("learnChineseFavorites") : null);
  try { return new Set(raw ? JSON.parse(raw) : []); } catch (e) { return new Set(); }
}

// Fill in the speaker-dependent words. column 0 is the script, 1 the romanisation.
function fill(text, column) {
  if (!lang.speakers) return text;
  return text.replace(/\{(\w+)\}/g, (_, token) => lang.speakers[speaker][token][column]);
}

function phrasesOf(situation) {
  return situation.phrases.map((p, idx) => {
    const roman = p.length === 3 ? p[1] : "";
    return { text: fill(p[0], 0), roman: fill(roman, 1), en: p[p.length - 1], idx };
  });
}

// Lets "khrap" or "ni hao" match "khráp" and "nǐ hǎo".
function fold(s) {
  return s.normalize("NFD").replace(/[\u0300-\u036f-]/g, "").toLowerCase().replace(/đ/g, "d");
}

function findVoice() {
  if (!("speechSynthesis" in window)) return null;
  const want = lang.speech.toLowerCase();
  const norm = v => v.lang.toLowerCase().replace("_", "-").replace(/^in-/, "id-");
  const voices = speechSynthesis.getVoices();
  const exact = voices.filter(v => norm(v) === want);
  // Same language from another region is fine, but not Cantonese for Mandarin.
  const near = voices.filter(v => norm(v).split("-")[0] === lang.code && !norm(v).endsWith("-hk"));
  const pool = exact.length ? exact : near;
  // macOS also lists robotic-sounding voices, which sort ahead of the natural ones.
  const robotic = /^(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/;
  const natural = pool.filter(v => !robotic.test(v.name));
  return natural.find(v => v.localService) || natural[0] || pool[0] || null;
}

function voiceMissing() {
  if (!("speechSynthesis" in window)) return true;
  return voicesSettled && !findVoice();
}

function updateVoiceNote() {
  const missing = voiceMissing();
  $("voice-note").hidden = !missing;
  $("voice-note").textContent = missing
    ? `No ${lang.name} voice on this device or browser, so audio is off. Try another browser, or add a ${lang.name} voice in your system's speech settings, then reload.`
    : "";
}

function speak(text) {
  const voice = findVoice();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang.speech;
  if (voice) utter.voice = voice;
  utter.rate = 0.9;
  speechSynthesis.cancel();
  speechSynthesis.speak(utter);
}

function chip(label, active, onClick) {
  const el = document.createElement("button");
  el.className = "chip" + (active ? " active" : "");
  el.textContent = label;
  el.setAttribute("aria-pressed", active);
  el.addEventListener("click", () => onClick(el));
  return el;
}

function renderLanguageChips() {
  $("lang-chips").replaceChildren(...LANGUAGES.map(l =>
    chip(`${l.name} · ${l.nativeName}`, l === lang, () => selectLanguage(l.code))));
}

function renderSituationChips() {
  $("situation-chips").replaceChildren(...lang.situations.map(s =>
    chip(`${s.icon} ${s.title}`, activeSituations.has(s.id), el => {
      if (activeSituations.has(s.id)) activeSituations.delete(s.id);
      else activeSituations.add(s.id);
      el.classList.toggle("active", activeSituations.has(s.id));
      el.setAttribute("aria-pressed", activeSituations.has(s.id));
      render();
    })));
}

function renderSpeakerToggle() {
  $("speaker-toggle").hidden = !lang.speakers;
  if (lang.speakers) $("speaker-toggle").textContent = "🗣️ " + lang.speakers[speaker].label;
}

function selectLanguage(code) {
  lang = LANGUAGES.find(l => l.code === code) || LANGUAGES[0];
  store("phrasebookLanguage", lang.code);
  // Situation ids are shared, so keep the current filter when switching.
  activeSituations = activeSituations || new Set(lang.situations.map(s => s.id));
  favorites = loadFavorites(lang.code);
  const savedSpeaker = load("phrasebookSpeaker:" + lang.code) ?? (lang.code === "th" ? load("phrasebookSpeaker") : null);
  speaker = savedSpeaker === "female" ? "female" : "male";
  if ("speechSynthesis" in window) speechSynthesis.cancel();

  $("title").textContent = "Learn " + lang.name;
  $("blurb").textContent = lang.blurb;
  $("search").placeholder = `Search ${lang.name} or English…`;
  document.title = `Learn ${lang.name} · Situational Phrases`;

  renderLanguageChips();
  renderSituationChips();
  renderSpeakerToggle();
  render();
}

function render() {
  const content = $("content");
  content.innerHTML = "";
  let totalShown = 0;
  const noAudio = voiceMissing();
  const term = fold(searchTerm);

  lang.situations.filter(s => activeSituations.has(s.id)).forEach(s => {
    const matches = phrasesOf(s).filter(p => {
      if (favOnly && !favorites.has(s.id + ":" + p.idx)) return false;
      return !term || [p.text, p.roman, p.en].some(v => fold(v).includes(term));
    });
    if (!matches.length) return;
    totalShown += matches.length;

    const section = document.createElement("section");
    section.className = "situation";
    section.innerHTML = `<h2>${s.icon} ${escapeHtml(s.title)} <span class="situation-count">${matches.length}</span></h2>
      <div class="phrase-grid"></div>`;
    const grid = section.querySelector(".phrase-grid");

    matches.forEach(p => {
      const key = s.id + ":" + p.idx;
      const isFav = favorites.has(key);
      const card = document.createElement("div");
      card.className = "phrase-card";
      card.innerHTML = `
        <div class="phrase-text" lang="${lang.speech}">${escapeHtml(p.text)}</div>
        ${p.roman ? `<div class="phrase-roman">${escapeHtml(p.roman)}</div>` : ""}
        <div class="phrase-en${quizMode ? " quiz-hidden" : ""}">${escapeHtml(p.en)}</div>
        <div class="phrase-actions">
          <button class="icon-btn speak" title="Listen"${noAudio ? " disabled" : ""}>🔊</button>
          <button class="icon-btn fav${isFav ? " active" : ""}" title="Favorite">${isFav ? "⭐" : "☆"}</button>
        </div>
      `;
      card.querySelector(".speak").addEventListener("click", () => speak(p.text));
      card.querySelector(".fav").addEventListener("click", () => {
        if (favorites.has(key)) favorites.delete(key); else favorites.add(key);
        store("phrasebookFavorites:" + lang.code, JSON.stringify([...favorites]));
        render();
      });
      const enEl = card.querySelector(".phrase-en");
      if (quizMode) enEl.addEventListener("click", () => enEl.classList.toggle("quiz-hidden"));
      grid.appendChild(card);
    });

    content.appendChild(section);
  });

  $("empty-state").hidden = totalShown > 0;
  updateVoiceNote();
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function toggle(el, on) {
  el.classList.toggle("active", on);
  el.setAttribute("aria-pressed", on);
}
$("fav-toggle").addEventListener("click", function () { favOnly = !favOnly; toggle(this, favOnly); render(); });
$("quiz-toggle").addEventListener("click", function () { quizMode = !quizMode; toggle(this, quizMode); render(); });
$("speaker-toggle").addEventListener("click", () => {
  speaker = speaker === "male" ? "female" : "male";
  store("phrasebookSpeaker:" + lang.code, speaker);
  renderSpeakerToggle();
  render();
});
$("search").addEventListener("input", e => { searchTerm = e.target.value.trim(); render(); });

// Voices load asynchronously; only report one as missing once the list has had a chance to arrive.
if ("speechSynthesis" in window) {
  speechSynthesis.addEventListener("voiceschanged", () => {
    if (speechSynthesis.getVoices().length) voicesSettled = true;
    render();
  });
  setTimeout(() => { voicesSettled = true; render(); }, 2500);
}

selectLanguage(load("phrasebookLanguage"));
