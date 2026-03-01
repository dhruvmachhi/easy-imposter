# Imposter Party (Online Companion)

Real-life party game helper: host creates a lobby, players join by room code or QR, and each player gets a hidden card where one person is the imposter.

## Features
- Host creates lobby with name
- Join via room code or QR link
- Rename while in room
- Host controls:
  - Kick players
  - Pick categories
  - Toggle category hints
  - Toggle voting
  - Toggle auto-selected starting player
- Round flow:
  - Start round (assign one imposter + secret word to others)
  - Hold-to-reveal player card
  - Host can start voting phase
  - Voting UI with player-by-player confirmation (checked/waiting)
  - End round and reveal imposter
- Mobile-friendly responsive layout

## Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Start server:
   ```bash
   npm run dev
   ```
3. Open [http://localhost:3000](http://localhost:3000)

## Modular structure
- `/Users/dhruvmachhi/imposter/server/categories.js`: category/word source of truth
- `/Users/dhruvmachhi/imposter/server/roomManager.js`: game and room state logic
- `/Users/dhruvmachhi/imposter/server/index.js`: Socket.IO + HTTP wiring
- `/Users/dhruvmachhi/imposter/public/js/*.js`: separated client modules (state, render, actions, socket)

## Add more categories and words
Edit `/Users/dhruvmachhi/imposter/server/categories.js` and add entries to `CATEGORIES`:

```js
export const CATEGORIES = {
  ...,
  "New Category": ["Word 1", "Word 2", "Word 3"]
};
```

The host category picker updates automatically from this file.
