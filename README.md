# CourtQueue

Fair queues for badminton and pickleball doubles. Players tap **I'm here**, and the app decides who plays next: winners play winners, losers play losers.

Built with Expo (React Native), TypeScript and Supabase (PostgreSQL).

## 1. Try it now (demo mode)

You need [Node.js 22 or newer](https://nodejs.org). No account and no server.

```bash
npm ci
```

Don't run `npm audit fix` in this project. It swaps Expo between versions 52 and 58 and breaks the app.

```bash
npx expo start
```

- **In a browser:** press `w`.
- **On your phone:** install **Expo Go** and scan the code. Your phone and computer must be on the same Wi-Fi. If Expo Go says the project needs a different version, use a development build (step 6).

You play as Ren. Open **Kapitolyo Smash**, tap **I'm here**, and wait a few seconds for your turn. To try the host side, open **Marikina Open Play**, then **Host controls**.

Demo data lives in memory, so it resets when you reload.

## 2. Make it real with Supabase

1. Create a free project at [supabase.com](https://supabase.com).
2. In the **SQL Editor**, run these files one at a time, in this order:
   - `supabase/migrations/0001_schema.sql`
   - `supabase/migrations/0002_functions.sql`
   - `supabase/migrations/0003_security.sql`
3. Open `supabase/seed.sql`, **replace the sample courts with real ones**, then run it. The app can't add courts, so clubs can only pick from this list.
4. Copy `.env.example` to `.env` and fill in the project URL and the **publishable** (anon) key. Never use the secret or service_role key.
5. Restart with `npx expo start --clear`. The demo message on the sign-in screen disappears.

## 3. Turn on sign in

In Supabase, go to **Authentication**.

- **Google (free):** follow Supabase's Google guide. Under **URL Configuration**, add `courtqueue://sign-in` as a redirect URL, and `http://localhost:8081/sign-in` for testing in a browser. Google sign in on a phone needs a development build, not Expo Go.
- **SMS codes:** turn on **Phone** and connect an SMS provider. Each message costs money, so set a rate limit and turn on CAPTCHA before you launch.
- **iPhone:** Apple generally expects apps with Google sign in to offer a private option too, such as Sign in with Apple. That button isn't built yet.

## 4. Set up building for phones

```bash
npx eas-cli@latest login
```

```bash
npx eas-cli@latest init
```

`init` saves your project ID in `app.json`. "Your turn" alerts need it. Also change `com.example.courtqueue` in `app.json` (two places) to your own ID. You can't change it after publishing.

## 5. Turn on "Your turn" alerts

Alerts work while the app is open without this step. To reach phones when the app is closed:

1. Make up a long random password. Save it as a secret, then upload the function:

```bash
npx supabase login
```

```bash
npx supabase link
```

```bash
npx supabase secrets set PUSH_WEBHOOK_SECRET=paste-your-password-here
```

```bash
npx supabase functions deploy send-push --no-verify-jwt
```

2. In Supabase, open **Database > Webhooks** and create one: table `notifications`, event **Insert**, type **Supabase Edge Function**, function `send-push`. Add an HTTP header named `x-webhook-secret` with the same password.
3. For Android, add Firebase (FCM) credentials with `npx eas-cli@latest credentials`. For iPhone, EAS sets this up when you build.

## 6. Build it for real phones

```bash
npx eas-cli@latest build --profile development
```

Use `--profile preview` for an app you can hand to testers, and `--profile production` for the stores. iPhone builds need a paid Apple developer account.

**Map on Android:** built apps need a Google Maps key. Add this to `plugins` in `app.json`:
`["react-native-maps", { "androidGoogleMapsApiKey": "YOUR_KEY" }]`

## How the queue decides

1. The pair that has waited longest and has an opponent plays next. Winners need winners, losers need losers.
2. A new pair prefers another new pair, but plays whoever is next. New players are never skipped.
3. If nobody is playing, the first two pairs go on, so courts never sit empty for good.

A winning pair waits for a winner from another court, even if a court is free. With only 8 players on 2 courts that means some waiting. The host can switch to **Winners stay on** or **Fixed pairs** any time.

**Taking a break:** your partner keeps your place and gets the next solo player. When you come back, you join as a solo player.

**Someone's missing:** the host taps it, that player goes on a break, and the other three keep their places.

All of this runs in the database, one change at a time, so two phones can't put two games on one court.

## Where things are

| Folder | What's inside |
|---|---|
| `src/app` | Screens. Each file is one screen |
| `src/components` | Shared parts: buttons, tags, courts, the panda |
| `src/data` | `demo.ts` (demo mode), `supabase.ts` (real server), `hooks.tsx` |
| `src/queue` | Queue rules for demo mode, and wait estimates |
| `supabase` | Database, queue rules, security, and the alert sender |
| `tests` | The same queue tests run on demo mode and the real SQL |

If you change a queue rule, change it in **both** `src/queue/engine.ts` and `supabase/migrations/0002_functions.sql`. The tests fail if they stop agreeing.

```bash
npm test
```

```bash
npm run typecheck
```

## Not built yet

Cups, direct messages between players, profile photos, Sign in with Apple, blocking or reporting people, and deleting your account inside the app. The app stores generally require account deletion, and reporting for apps with chat, so build those two before you publish.
