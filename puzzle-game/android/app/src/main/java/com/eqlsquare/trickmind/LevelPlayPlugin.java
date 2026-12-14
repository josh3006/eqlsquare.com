package com.eqlsquare.trickmind;

import android.app.Activity;
import android.util.Log;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.unity3d.mediation.LevelPlay;
import com.unity3d.mediation.LevelPlayAdError;
import com.unity3d.mediation.LevelPlayAdInfo;
import com.unity3d.mediation.LevelPlayConfiguration;
import com.unity3d.mediation.LevelPlayInitError;
import com.unity3d.mediation.LevelPlayInitListener;
import com.unity3d.mediation.LevelPlayInitRequest;
import com.unity3d.mediation.interstitial.LevelPlayInterstitialAd;
import com.unity3d.mediation.interstitial.LevelPlayInterstitialAdListener;
import com.unity3d.mediation.rewarded.LevelPlayReward;
import com.unity3d.mediation.rewarded.LevelPlayRewardedAd;
import com.unity3d.mediation.rewarded.LevelPlayRewardedAdListener;

/**
 * Small bridge from the web game to Unity LevelPlay (rewarded + interstitial ads).
 * JS side: Capacitor.Plugins.LevelPlay (see app/js/monetize.js).
 */
@CapacitorPlugin(name = "LevelPlay")
public class LevelPlayPlugin extends Plugin {
    private static final String TAG = "TrickleAds";

    private boolean ready = false;
    private LevelPlayRewardedAd rewarded;
    private LevelPlayInterstitialAd interstitial;

    // The JS call waiting for the ad that is on screen right now.
    private PluginCall rewardedCall;
    private PluginCall interstitialCall;
    private boolean earnedReward = false;

    @PluginMethod
    public void init(PluginCall call) {
        String appKey = call.getString("appKey", "");
        String rewardedId = call.getString("rewardedId", "");
        String interstitialId = call.getString("interstitialId", "");
        boolean consent = Boolean.TRUE.equals(call.getBoolean("consent", false));
        boolean childDirected = Boolean.TRUE.equals(call.getBoolean("childDirected", false));
        boolean debug = Boolean.TRUE.equals(call.getBoolean("debug", false));

        if (appKey.isEmpty()) {
            call.reject("missing appKey");
            return;
        }
        if (ready) {
            LevelPlay.setConsent(consent);
            call.resolve();
            return;
        }

        // Privacy signals must be set before init.
        LevelPlay.setConsent(consent);
        LevelPlay.setMetaData("do_not_sell", consent ? "false" : "true");
        LevelPlay.setMetaData("is_child_directed", childDirected ? "true" : "false");
        if (debug) {
            LevelPlay.setAdaptersDebug(true);
            LevelPlay.setMetaData("is_test_suite", "enable");
        }

        LevelPlayInitRequest request = new LevelPlayInitRequest.Builder(appKey).build();
        LevelPlay.init(getContext(), request, new LevelPlayInitListener() {
            @Override
            public void onInitSuccess(LevelPlayConfiguration configuration) {
                ready = true;
                getActivity().runOnUiThread(() -> {
                    if (!rewardedId.isEmpty()) createRewarded(rewardedId);
                    if (!interstitialId.isEmpty()) createInterstitial(interstitialId);
                });
                call.resolve();
            }

            @Override
            public void onInitFailed(LevelPlayInitError error) {
                Log.w(TAG, "init failed: " + error);
                call.reject("init failed: " + error.getErrorMessage());
            }
        });
    }

    @PluginMethod
    public void setConsent(PluginCall call) {
        boolean consent = Boolean.TRUE.equals(call.getBoolean("consent", false));
        LevelPlay.setConsent(consent);
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("ready", ready);
        r.put("rewarded", rewarded != null && rewarded.isAdReady());
        r.put("interstitial", interstitial != null && interstitial.isAdReady());
        call.resolve(r);
    }

    /** Resolves {rewarded: true} only if the player watched to the end. */
    @PluginMethod
    public void showRewarded(PluginCall call) {
        Activity activity = getActivity();
        activity.runOnUiThread(() -> {
            if (rewarded == null || !rewarded.isAdReady()) {
                if (rewarded != null) rewarded.loadAd();
                JSObject r = new JSObject();
                r.put("rewarded", false);
                r.put("error", "not_ready");
                call.resolve(r);
                return;
            }
            earnedReward = false;
            rewardedCall = call;
            rewarded.showAd(activity);
        });
    }

    /** Resolves {shown: bool} when the ad closes (or straight away if none is ready). */
    @PluginMethod
    public void showInterstitial(PluginCall call) {
        Activity activity = getActivity();
        activity.runOnUiThread(() -> {
            if (interstitial == null || !interstitial.isAdReady()) {
                if (interstitial != null) interstitial.loadAd();
                JSObject r = new JSObject();
                r.put("shown", false);
                call.resolve(r);
                return;
            }
            interstitialCall = call;
            interstitial.showAd(activity);
        });
    }

    /** Opens Unity's integration test suite (debug builds only, used from the console). */
    @PluginMethod
    public void testSuite(PluginCall call) {
        getActivity().runOnUiThread(() -> LevelPlay.launchTestSuite(getContext()));
        call.resolve();
    }

    private void createRewarded(String adUnitId) {
        rewarded = new LevelPlayRewardedAd(adUnitId);
        rewarded.setListener(new LevelPlayRewardedAdListener() {
            @Override public void onAdLoaded(LevelPlayAdInfo info) { }
            @Override public void onAdLoadFailed(LevelPlayAdError error) { Log.w(TAG, "rewarded load failed: " + error); }
            @Override public void onAdDisplayed(LevelPlayAdInfo info) { }
            @Override public void onAdRewarded(LevelPlayReward reward, LevelPlayAdInfo info) { earnedReward = true; }

            @Override public void onAdDisplayFailed(LevelPlayAdError error, LevelPlayAdInfo info) {
                finishRewarded("display_failed");
            }

            @Override public void onAdClosed(LevelPlayAdInfo info) { finishRewarded(null); }
        });
        rewarded.loadAd();
    }

    private void finishRewarded(String error) {
        if (rewardedCall != null) {
            JSObject r = new JSObject();
            r.put("rewarded", earnedReward);
            if (error != null) r.put("error", error);
            rewardedCall.resolve(r);
            rewardedCall = null;
        }
        earnedReward = false;
        if (rewarded != null) rewarded.loadAd();
    }

    private void createInterstitial(String adUnitId) {
        interstitial = new LevelPlayInterstitialAd(adUnitId);
        interstitial.setListener(new LevelPlayInterstitialAdListener() {
            @Override public void onAdLoaded(LevelPlayAdInfo info) { }
            @Override public void onAdLoadFailed(LevelPlayAdError error) { Log.w(TAG, "interstitial load failed: " + error); }
            @Override public void onAdDisplayed(LevelPlayAdInfo info) { }
            @Override public void onAdDisplayFailed(LevelPlayAdError error, LevelPlayAdInfo info) { finishInterstitial(false); }
            @Override public void onAdClosed(LevelPlayAdInfo info) { finishInterstitial(true); }
        });
        interstitial.loadAd();
    }

    private void finishInterstitial(boolean shown) {
        if (interstitialCall != null) {
            JSObject r = new JSObject();
            r.put("shown", shown);
            interstitialCall.resolve(r);
            interstitialCall = null;
        }
        if (interstitial != null) interstitial.loadAd();
    }
}
