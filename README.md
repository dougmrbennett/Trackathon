# Trackathon

A crowdsourced tracking app where users track visits/completions against AI-generated lists.

## Tech Stack
- **Frontend**: React + Tailwind CSS + Vite
- **Backend**: Node.js + Express
- **Database**: SQLite (better-sqlite3)
- **Auth**: Passport.js (Local + Google OAuth)
- **AI**: Anthropic Claude API
- **Maps**: Leaflet.js

## Setup

### 1. Install dependencies
```bash
npm run install:all
```

### 2. Configure environment
```bash
cp server/.env.example server/.env
```

Edit `server/.env` and add:
- `ANTHROPIC_API_KEY` — your Anthropic API key (required for AI list generation)
- `SESSION_SECRET` — a random secret string
- `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` — optional, for Google OAuth

### 3. Run development servers
```bash
npm run dev
```

- Frontend: http://localhost:3000
- Backend: http://localhost:3001

## Google OAuth Setup (Optional)
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project and enable the Google+ API
3. Create OAuth 2.0 credentials
4. Set authorized redirect URI: `http://localhost:3001/api/auth/google/callback`
5. Add the client ID and secret to `server/.env`

## Features
- AI-powered list generation via Claude
- Dashboard with progress tracking
- List view + Map view (Leaflet.js) for geographic lists
- Browse and search all community lists
- Public sharing with shareable links
- User profiles at `/user/[username]`
- Google OAuth + email/password auth
