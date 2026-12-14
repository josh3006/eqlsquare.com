/* Trickle money settings. These keys are public client keys (they ship inside
   every app), so it is fine to keep them in the repo. Never put secret/server keys here.

   Leave a key empty and that part runs in test mode (fake purchases / fake ads),
   which only works in debug builds and in the browser. The signed release build
   (CI) switches testMode off, so an empty key there means "shop/ads unavailable"
   instead of free coins. */
window.TRICKLE_CONFIG = {
  // RevenueCat > Project > API keys > "Google Play" public SDK key (starts with goog_).
  revenueCatAndroidKey: 'goog_KsVDyGJmJUjqJUzbPbqaldyXyZA',

  // Unity LevelPlay > Apps > Trickle (Android): App Key and the two ad unit IDs.
  levelPlayAppKey: '',
  levelPlayRewardedId: '',
  levelPlayInterstitialId: '',

  // true = the game is NOT aimed at children under 13 (matches the Play Console target audience 13+).
  childDirected: false,

  // Allow simulated purchases/ads when a key above is missing. CI sets this to false for release builds.
  testMode: true,

  privacyUrl: 'https://eqlsquare.com/trickle/privacy.html',
};
