/* Trickle money layer: Google Play purchases (via RevenueCat) and ads (via Unity LevelPlay).
   The engine only talks to window.Monetize, so it works the same in the browser
   (simulated) and in the Android app (real). */
window.Monetize = (() => {
  'use strict';

  const C = window.TRICKLE_CONFIG || {};
  const cap = window.Capacitor;
  const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  // No bundler here, so call native plugins straight through the Capacitor bridge.
  const hasPlugin = name => native && (cap.PluginHeaders || []).some(h => h.name === name);
  const plugin = name => (hasPlugin(name) ? new Proxy({}, {
    get: (_, method) => opts => cap.nativePromise(name, method, opts || {}),
  }) : null);
  const Purchases = plugin('Purchases');
  const LevelPlay = plugin('LevelPlay');

  // Shop item key -> Google Play product ID (create these exact IDs in Play Console).
  const PRODUCT_IDS = {
    small: 'coins_100',
    medium: 'coins_600',
    large: 'coins_1500',
    starter: 'starter_pack',
    noads: 'remove_ads',
  };
  const NO_ADS_ENTITLEMENT = 'no_ads';

  const storeReal = !!(native && Purchases && C.revenueCatAndroidKey);
  const adsReal = !!(native && LevelPlay && C.levelPlayAppKey);
  const storeMode = storeReal ? 'real' : (C.testMode ? 'test' : 'off');
  const adsMode = adsReal ? 'real' : (C.testMode ? 'test' : 'off');

  let products = {};        // product ID -> RevenueCat StoreProduct
  let storeReady = null;    // promise
  let adsStarted = false;

  const log = (...a) => { try { console.log('[Trickle money]', ...a); } catch (e) { /* ignore */ } };

  /* ---------------- Store ---------------- */
  function ownedFrom(info) {
    const active = (info && info.entitlements && info.entitlements.active) || {};
    const bought = (info && info.allPurchasedProductIdentifiers) || [];
    const has = id => bought.some(p => p === id || p.split(':')[0] === id);
    return {
      noAds: !!active[NO_ADS_ENTITLEMENT] || has(PRODUCT_IDS.noads) || has(PRODUCT_IDS.starter),
      starter: has(PRODUCT_IDS.starter),
    };
  }

  /** Starts the store. onOwned({noAds, starter}) is called with what the player already owns. */
  function initStore(onOwned) {
    if (storeReady) return storeReady;
    if (!storeReal) { storeReady = Promise.resolve(); return storeReady; }
    storeReady = (async () => {
      try {
        await Purchases.configure({ apiKey: C.revenueCatAndroidKey });
        const r = await Purchases.getProducts({
          productIdentifiers: Object.values(PRODUCT_IDS),
          type: 'NON_SUBSCRIPTION',
        });
        (r.products || []).forEach(p => { products[p.identifier] = p; });
        const { customerInfo } = await Purchases.getCustomerInfo();
        if (onOwned) onOwned(ownedFrom(customerInfo));
      } catch (e) { log('store init failed', e && (e.message || e.code)); }
    })();
    return storeReady;
  }

  /** Localized price for a shop key, or null to use the default text. */
  function price(key) {
    const p = products[PRODUCT_IDS[key]];
    return p ? p.priceString : null;
  }

  /** Buys one shop item. Resolves 'ok' | 'cancel' | 'pending' | 'error' | 'off'. */
  async function buy(key) {
    if (storeMode === 'test') return 'ok';
    if (storeMode === 'off') return 'off';
    await storeReady;
    const product = products[PRODUCT_IDS[key]];
    // Test builds before the products exist in Play Console: simulate. Release builds: error.
    if (!product) return C.testMode ? 'ok' : 'error';
    try {
      await Purchases.purchaseStoreProduct({ product });
      return 'ok';
    } catch (e) {
      const code = e && (e.code || (e.data && e.data.code));
      if ((e && e.userCancelled) || String(code) === '1') return 'cancel';
      if (String(code) === '20') return 'pending'; // PAYMENT_PENDING_ERROR (e.g. cash payment)
      log('purchase failed', code, e && e.message);
      return 'error';
    }
  }

  /** Restores non-consumables (no ads / starter flag). Resolves {noAds, starter} or null. */
  async function restore() {
    if (!storeReal) return null;
    await storeReady;
    try {
      const { customerInfo } = await Purchases.restorePurchases();
      return ownedFrom(customerInfo);
    } catch (e) { log('restore failed', e && e.message); return null; }
  }

  /* ---------------- Ads ---------------- */
  /** consent: true = player allowed personalized ads. Safe to call again when consent changes. */
  async function initAds(consent) {
    if (!adsReal) return;
    if (adsStarted) { try { await LevelPlay.setConsent({ consent: !!consent }); } catch (e) { /* ignore */ } return; }
    adsStarted = true;
    try {
      await LevelPlay.init({
        appKey: C.levelPlayAppKey,
        rewardedId: C.levelPlayRewardedId || '',
        interstitialId: C.levelPlayInterstitialId || '',
        consent: !!consent,
        childDirected: !!C.childDirected,
        debug: !!C.testMode,
      });
    } catch (e) { adsStarted = false; log('ads init failed', e && e.message); }
  }

  /** Resolves true if the player earned the reward. */
  async function rewarded() {
    try { const r = await LevelPlay.showRewarded(); return !!(r && r.rewarded); } catch (e) { return false; }
  }

  /** Resolves when the ad is gone (or immediately when none is ready). */
  async function interstitial() {
    try { await LevelPlay.showInterstitial(); } catch (e) { /* ignore */ }
  }

  function openUrl(url) {
    // In the app, window.open hands http(s) links to the system browser.
    window.open(url, '_blank');
  }

  return {
    native, storeMode, adsMode, PRODUCT_IDS,
    initStore, price, buy, restore,
    initAds, rewarded, interstitial,
    privacyUrl: C.privacyUrl || 'privacy.html',
    openUrl,
  };
})();
