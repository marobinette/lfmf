# lfmf

Share up to 4 pictures or 4 words. Everyone on the thread picks their **most favorite** (♥) and **least favorite** (✕), then sees the results live.

Vite + React + TypeScript, Firebase Auth (Google), Firestore, Firebase Hosting. Runs on the free Spark plan: images are shrunk in the browser and stored in the thread document, so Firebase Storage isn't needed.

## Setup (one time)

1. Create a project at https://console.firebase.google.com
2. **Authentication → Sign-in method → Google → Enable.**
3. **Firestore Database → Create database** (production mode, any region).
4. **Project settings → Your apps → Web (</>)** → register an app and copy the config.
5. `cp .env.example .env.local` and paste in `apiKey`, `authDomain`, `projectId`, `appId`.
6. Install the CLI and deploy the rules and index:
   ```sh
   npm i -g firebase-tools
   firebase login
   firebase use --add          # pick your project
   firebase deploy --only firestore
   ```

## Run

```sh
npm install
npm run dev        # http://localhost:5173
```

## Deploy

```sh
npm run deploy     # builds and deploys hosting + rules
```
Then add your hosting domain (and any custom domain) under **Authentication → Settings → Authorized domains**. `localhost` is already allowed.

## How it works

- `polls/{id}`: title, `kind` (`text`|`image`), 2–4 `items`, `participants` (uids of creator + voters).
- `polls/{id}/votes/{uid}`: one doc per person: `{ mf, lf }` item ids.
- The share link (`/t/{id}`) is the invite. Anyone signed in with the link can vote.
- Your results unlock after you vote; you can change your picks any time.
- `firestore.rules` enforces: one vote per person, MF ≠ LF, picks must be real items, and only the creator can delete.
