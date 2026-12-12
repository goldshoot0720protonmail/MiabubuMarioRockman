package com.miabubu.arcade;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;

public final class MainActivity extends Activity {
    private WebView game;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        game = new WebView(this);
        setContentView(game);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccess(false);
        game.setWebChromeClient(new WebChromeClient());
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().startsWith("file:///android_asset/");
            }
        });
        game.loadUrl("file:///android_asset/index.html");
    }

    @Override public void onBackPressed() {
        if (game.canGoBack()) game.goBack();
        else super.onBackPressed();
    }

    @Override protected void onPause() {
        game.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        game.onResume();
    }
}
