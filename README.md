# language-learning

A situational phrasebook for someone based in Singapore who travels in Southeast Asia, Korea, Japan and occasionally Europe.

**Live site:** https://nathanielng.github.io/language-learning/

## Languages

Chinese (Mandarin), Malay, Thai, Japanese, Vietnamese, Indonesian, Korean and French, each with the same 14 situations: taxi, coffee shop, work, church, daily basics, family, food, supermarket, shopping, friends, networking, directions, emergencies and small talk.

## Features

- Text-to-speech using the voices on your device or browser
- Search (accents and tone marks are optional), situation filters, favourites and quiz mode
- A speaker or listener toggle for Thai, Vietnamese and French

## Audio

Voice support varies by device and browser. If there is no voice for a language, the page says so and disables the audio buttons. Add a voice in your system's speech settings, or try another browser.

## Running locally

No build step and no dependencies: open `index.html` in a browser.

## Adding a language or phrases

1. Create `languages/xx.js` that calls `registerLanguage({...})`. Copy an existing file as a template. Use the language code for `xx`.
2. Add `<script src="languages/xx.js"></script>` to `index.html`, before `app.js`.

A phrase is `[text, English]`, or `[text, romanisation, English]` for non-Latin scripts. Situation ids are shared across languages. Favourites are stored by position, so add new phrases at the end of a situation.

## Accuracy

The phrases have not been checked by native speakers. Please verify anything important, especially the emergency phrases.

`chinese.html` is the original Chinese-only page.

## License

[MIT](LICENSE)
