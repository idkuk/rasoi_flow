# RasoiFlow

## Quick Links
- **Demo Video (1:49):** https://youtu.be/RDsuK7g-o_c
- **Live Deployed App:** https://rasoi-flow.onrender.com/
- **Hackathon:** Scaler × Wispr Flow — Build for Bharat (Livelihoods & Small Business)

### Instant Local-Language Translation Bar
- One-tap Google-style language bar (`English | हिन्दी | मराठी | ગુજરાતી | தமிழ் | বাংলা`) translates English Zomato/Swiggy orders, UI labels, and dietary tags into the cook's native language.

Automatic, every-language **voice-first order & ingredient manager** for Indian home chefs and cloud kitchens.

Built with Node.js + Express and a single local JSON file for storage — **zero external API keys, zero cloud database setup.** Data survives restarts on disk at `./data/rasoiflow.json`.

## Run with Docker (recommended)

```bash
docker compose up --build
```

Then open **http://localhost:3000**.

The `./data` folder is mounted as a volume, so your kitchens, dishes, and orders persist between restarts.

## Run locally (without Docker)

```bash
npm install
npm start
```

Open **http://localhost:3000**.

## Features

### 1. Per-Cloud-Kitchen Custom Database
- Create your own cloud kitchen workspace (e.g. "Maa's Tiffin Kitchen") or click **Load Sample Cloud Kitchen** for an instant demo.
- Add your own dishes with exact ingredients and quantities per serving via the **+ Add Dish** form or by voice.
- A live **Total Raw Ingredients Needed** tracker sums up ingredients across all active (new / preparing) orders for the selected kitchen.

### 2. Short, Non-Disturbing Source Alerts
- All orders from Zomato, Swiggy, WhatsApp, and Phone calls land on one **Kitchen Prep Board**.
- Quick simulation buttons generate incoming orders from each source.
- When a new order arrives, a gentle chime plays and the app speaks **only** a short announcement — e.g. "One order from Zomato" — never the full order, so the cook is not disturbed.

### 3. Automatic Every-Language Voice Input (Wispr Flow Ready)
- No language-selection dropdowns or buttons — users speak via **Wispr Flow** (which auto-detects every language).
- A prominent, auto-focused **Wispr Flow / Hands-Free Voice Bar** auto-submits **1.2 seconds** after speech stops, plus a continuous mic button.
- Unicode script detection (Devanagari, Tamil, Telugu, Gujarati, Bengali, Arabic, Latin, code-mixed Hinglish) powers a parser that understands:
  - New orders: *"Priya ka phone order: 2 paneer tiffin, less spicy, Powai 1 PM, payment pending"*
  - Mid-sentence corrections: *"3 paneer rolls... nahi actually 4 paneer rolls kar do"*
  - Adding dishes/ingredients by voice: *"Add dish: Dal Khichdi uses 100g rice, 50g moong dal"*
  - Marking orders packed: *"Priya ka order packed mark karo"*
  - Checking ingredient totals: *"Aaj total kitna paneer lagega?"*
- An **All Voices** selector lets you pick any system voice persona for the short announcements.

### 4. One-Tap WhatsApp Confirmation Receipt
- WhatsApp and Phone order cards include a **WhatsApp Receipt** button that generates a clean confirmation message, ready to copy or share directly to WhatsApp.

## Data

All data is stored in `./data/rasoiflow.json`. Delete that file to reset.

## Environment

Copy `.env.example` to `.env` if you want to override the port (defaults to 3000).
