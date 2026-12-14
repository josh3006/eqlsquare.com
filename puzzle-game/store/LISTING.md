# Trickle: Google Play listing and money setup

Copy-paste text for Play Console, plus the exact setup for purchases and ads.

## Store listing

**App name** (30 max): `Trickle: Brain Trick Puzzles`

**Short description** (80 max):
`100 tricky puzzles that lie to you. Think sideways, tap, tilt and outsmart them!`

**Full description:**

```
Think you're clever? Trickle's puzzles are lying to you.

Every level looks simple, but the obvious answer is almost always wrong. Drag things
off the screen, turn your phone upside down, rub away the dust, pinch, shake, or read
the question one more time. The answer is always fair, and always sneaky.

• 100 hand-made brain-trick puzzles in 4 worlds
• Smart 3-step hints: a gentle nudge first, the full answer only if you want it
• "Why it works" after every level, so you learn the trick
• Daily bonus coins and streaks
• Bright, friendly look with no timers and no pressure
• Plays offline
• New puzzles added regularly

Stuck? Earn free coins by watching a short video, or grab a coin pack.
Prefer no ads between levels? One small purchase removes them forever.

Can you solve all 100?
```

**Category:** Game > Puzzle  · **Tags:** Brain games, Logic, Trivia/Riddles, Casual

**Graphics (already made):**
- App icon 512×512: `store/icon-512.png`
- Feature graphic 1024×500: `store/feature-graphic-1024x500.png`
- Phone screenshots: still needed (at least 2, 1080×1920 or similar). Ask Claude to render them.

**Privacy policy URL:** `https://eqlsquare.com/trickle/privacy.html` (live once the branch is merged and deployed)

## In-app products (Play Console > Monetize > Products > In-app products)

Create these exactly. Product IDs can never be reused or renamed.

| Product ID | Name | Price (USD base) | Type in RevenueCat |
|---|---|---|---|
| `coins_100` | 100 coins | $0.99 | Consumable |
| `coins_600` | 600 coins | $4.99 | Consumable |
| `coins_1500` | 1,500 coins | $9.99 | Consumable |
| `starter_pack` | Starter pack (300 coins + no ads) | $1.99 | Non-consumable |
| `remove_ads` | Remove ads | $2.99 | Non-consumable |

Play Console only lets you create products after an APK/AAB with billing has been uploaded to a
testing track, so upload the first signed AAB to Internal testing first.

## RevenueCat (free until $2.5k/month revenue)

1. Create a project "Trickle", add an app: Google Play, package `com.eqlsquare.trickmind`.
2. Connect Play: follow RevenueCat's "Google Play service credentials" guide (a service-account
   JSON created in Google Cloud and invited in Play Console > Users and permissions).
3. Products: import the 5 IDs above and set the type column as shown.
4. Entitlements: create `no_ads`, attach `remove_ads` and `starter_pack`.
5. Copy the **public Google Play SDK key** (starts with `goog_`) and send it to Claude. It goes in
   `app/js/config.js`. It is safe to ship in the app; never send the secret API key.

## Unity LevelPlay (ads)

1. In the LevelPlay dashboard, add an app: Android, Trickle, package `com.eqlsquare.trickmind`
   (before Play publishes it, choose "app not live yet").
2. Create two ad units: **Rewarded** and **Interstitial**.
3. Turn on the **Unity Ads** network for the app (it is the only network the app includes right now;
   more networks can be added later as Gradle lines).
4. Add your test phone under Testing > Test devices so you see test ads, not real ones.
5. Send Claude: the **App Key**, the **rewarded ad unit ID** and the **interstitial ad unit ID**.
6. Copy the lines LevelPlay gives you for app-ads.txt into `/app-ads.txt` in this repo (served at
   `https://eqlsquare.com/app-ads.txt`), and put `https://eqlsquare.com` as the developer website
   in Play Console so ad networks can find it.

## Play Console forms

**Target audience:** 13–15, 16–17, 18+ (do not tick under 13; the ad setup is not certified for
children, and the privacy policy says 13+).

**Content rating (IARC questionnaire):** Category "Game". Answer No to violence, sexuality,
language, drugs, gambling. Yes to "In-app purchases" (digital goods). Users don't interact or share
location. Expected rating: Everyone / PEGI 3.

**Ads:** "Yes, my app contains ads."

**Data safety:**

| Question | Answer |
|---|---|
| Collects or shares user data? | Yes |
| Encrypted in transit? | Yes |
| Users can request deletion? | Yes (by email, see privacy policy) |
| Device or other IDs | Collected and shared: Advertising, Fraud prevention, Analytics |
| App activity > App interactions | Collected and shared: Advertising, Analytics |
| App info and performance > Diagnostics | Collected: Analytics |
| Financial info > Purchase history | Collected: App functionality |
| Location (approximate, from IP by ad networks) | Collected and shared: Advertising |
| Personal info (name, email, etc.) | Not collected |

Collection is not optional for ads data (but ads can be non-personalized via Ad choices).

## Release checklist

- [ ] D-U-N-S number verified and organization account approved
- [ ] Payments profile done (bank + tax)
- [ ] Signing key secrets in GitHub (ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD)
- [ ] RevenueCat key and LevelPlay keys in `app/js/config.js`
- [ ] Contact email in `app/privacy.html` (replace CONTACT_EMAIL)
- [ ] app-ads.txt lines added
- [ ] Signed AAB uploaded to Internal testing, products created, test purchase with a licence tester
- [ ] Closed test with 12+ testers for 14 days (needed for new personal accounts; organization accounts are exempt)
- [ ] Phone screenshots
