package ch.lambotour.schweiz;

import android.app.Activity;
import android.content.Context;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;

/** Zeigt das Spiel aus den App-Assets im Vollbild. Es werden keine Daten aus dem Internet geladen; der Netzzugriff dient nur dem Spiel im WLAN. */
public class MainActivity extends Activity {
    private static final String HOST = "https://spiel.invalid/";
    private WebView web;
    private final Lan lan = new Lan();
    private WifiManager.MulticastLock lock;

    /** Für das Spiel als window.LAN sichtbar. Der WebView zeigt ausschliesslich die mitgelieferten Dateien. */
    public class Bridge {
        @JavascriptInterface public String host(String name) { listen(true); return lan.host(name); }
        @JavascriptInterface public String scan() { listen(true); return lan.scan(); }
        @JavascriptInterface public void join(String addr) { lan.join(addr); }
        @JavascriptInterface public void send(int id, String line) { lan.send(id, line); }
        @JavascriptInterface public void kick(int id) { lan.kick(id); }
        @JavascriptInterface public String poll() { return lan.poll(); }
        @JavascriptInterface public String address() { return lan.address(); }
        @JavascriptInterface public void close() { lan.close(); listen(false); }
    }

    private synchronized void listen(boolean on) { // Rundrufe empfangen
        try {
            if (lock == null) { lock = ((WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE)).createMulticastLock("lambotour"); lock.setReferenceCounted(false); }
            if (on) lock.acquire(); else lock.release();
        } catch (RuntimeException ignored) { }
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            try { // Bild bis unter die Kameraaussparung (Feld ab API 28)
                WindowManager.LayoutParams p = getWindow().getAttributes();
                WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, 1);
                getWindow().setAttributes(p);
            } catch (Exception ignored) { }
        }
        web = new WebView(this);
        web.setBackgroundColor(0xff0f4fa8);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String url = r.getUrl().toString();
                if (!url.startsWith(HOST)) return none();
                String path = r.getUrl().getPath().substring(1);
                if (path.isEmpty()) path = "index.html";
                String mime = path.endsWith(".html") ? "text/html" : path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css" : "application/octet-stream";
                try { return new WebResourceResponse(mime, "utf-8", getAssets().open(path)); }
                catch (IOException e) { return none(); }
            }
            /* ab API 24, im 23er-SDK noch unbekannt */ public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !r.getUrl().toString().startsWith(HOST); /* Neuladen für Grafikstufe und Rennstrecke erlauben */ }
        });
        web.addJavascriptInterface(new Bridge(), "LAN");
        setContentView(web);
        immersive();
        web.loadUrl(HOST + "index.html");
    }

    private static WebResourceResponse none() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
    }

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }
    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); immersive(); }
    @Override protected void onDestroy() { lan.close(); listen(false); web.destroy(); super.onDestroy(); }
    @Override public void onBackPressed() { web.evaluateJavascript("window.appBack?window.appBack():false", new android.webkit.ValueCallback<String>() { @Override public void onReceiveValue(String v) { if (!"true".equals(v)) finish(); } }); }
}
