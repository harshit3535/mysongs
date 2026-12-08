package com.harshit.sur;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;
import android.os.PowerManager;
import android.provider.DocumentsContract;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/** Sur: WebView shell. Serves the bundled web app at https://sur.local/app/ and the user's songs
 *  (picked with the system folder picker) at https://sur.local/f/<path> with Range support. */
public class MainActivity extends Activity {
    static final String HOST = "sur.local";
    static final String START = "https://" + HOST + "/app/index.html";
    static final int REQ_TREE = 11;
    static final Pattern KEEP = Pattern.compile("\\.(mp3|m4a|aac|wav|flac|ogg|oga|opus|weba|webm|mp4|lrc|jpe?g|png|webp)$", Pattern.CASE_INSENSITIVE);

    WebView wv;
    SharedPreferences sp;
    Uri tree;
    final Map<String, String> docs = new HashMap<String, String>();
    PowerManager.WakeLock wake;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        sp = getSharedPreferences("sur", 0);
        String t = sp.getString("tree", null);
        if (t != null) tree = Uri.parse(t);
        getWindow().setStatusBarColor(0xFF0D0D12);
        getWindow().setNavigationBarColor(0xFF0D0D12);
        wv = new WebView(this);
        wv.setBackgroundColor(0xFF0D0D12);
        setContentView(wv);
        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        wv.addJavascriptInterface(new Bridge(), "__sur");
        wv.setWebChromeClient(new WebChromeClient());
        wv.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                String p = u.getPath() == null ? "" : u.getPath();
                try {
                    if (p.startsWith("/app/")) {
                        String n = p.substring(5);
                        if (n.length() == 0) n = "index.html";
                        return new WebResourceResponse(mime(n), "utf-8", getAssets().open("web/" + n));
                    }
                    if (p.startsWith("/f/")) return serveFile(p.substring(3), r.getRequestHeaders().get("Range"));
                } catch (Exception e) { /* fall through */ }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new java.io.ByteArrayInputStream(new byte[0]));
            }
            @SuppressWarnings("deprecation")
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
                Uri uri = Uri.parse(url);
                String host = uri.getHost();
                String link = sp.getString("link", "");
                boolean ok = HOST.equals(host) || (link.length() > 0 && host != null && host.equals(Uri.parse(link).getHost()));
                if (!ok) { try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception e) { } }
                return !ok;
            }
        });
        loadStart();
    }

    void loadStart() {
        String link = sp.getString("link", "");
        wv.loadUrl(link.startsWith("https://") ? link : START);
    }

    static String mime(String n) {
        String x = n.substring(n.lastIndexOf('.') + 1).toLowerCase();
        if (x.equals("html")) return "text/html"; if (x.equals("js")) return "application/javascript"; if (x.equals("css")) return "text/css";
        if (x.equals("json")) return "application/json"; if (x.equals("mp3")) return "audio/mpeg";
        if (x.equals("m4a") || x.equals("mp4")) return "audio/mp4"; if (x.equals("aac")) return "audio/aac"; if (x.equals("wav")) return "audio/wav";
        if (x.equals("flac")) return "audio/flac"; if (x.equals("ogg") || x.equals("oga") || x.equals("opus")) return "audio/ogg";
        if (x.equals("weba") || x.equals("webm")) return "audio/webm"; if (x.equals("jpg") || x.equals("jpeg")) return "image/jpeg";
        if (x.equals("png")) return "image/png"; if (x.equals("webp")) return "image/webp"; if (x.equals("svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    /** InputStream limited to `left` bytes that closes the file descriptor when done. */
    static class Bounded extends InputStream {
        final InputStream in; final ParcelFileDescriptor pfd; long left;
        Bounded(InputStream in, long left, ParcelFileDescriptor pfd) { this.in = in; this.left = left; this.pfd = pfd; }
        @Override public int read() throws IOException { if (left <= 0) return -1; int c = in.read(); if (c >= 0) left--; return c; }
        @Override public int read(byte[] b, int o, int l) throws IOException {
            if (left <= 0) return -1; int n = in.read(b, o, (int) Math.min(l, left)); if (n > 0) left -= n; return n;
        }
        @Override public void close() throws IOException { try { in.close(); } finally { try { pfd.close(); } catch (Exception e) { } } }
    }

    WebResourceResponse serveFile(String rel, String range) throws Exception {
        String id = docs.get(rel);
        if (id == null || tree == null) throw new IOException("unknown file");
        Uri doc = DocumentsContract.buildDocumentUriUsingTree(tree, id);
        ParcelFileDescriptor pfd = getContentResolver().openFileDescriptor(doc, "r");
        FileInputStream fin = new FileInputStream(pfd.getFileDescriptor());
        long size = pfd.getStatSize();
        if (size < 0) size = fin.getChannel().size();
        long s = 0, e = size - 1; int code = 200;
        if (range != null) {
            java.util.regex.Matcher m = Pattern.compile("bytes=(\\d*)-(\\d*)").matcher(range);
            if (m.find()) {
                if (m.group(1).length() > 0) { s = Long.parseLong(m.group(1)); if (m.group(2).length() > 0) e = Math.min(Long.parseLong(m.group(2)), size - 1); }
                else if (m.group(2).length() > 0) s = Math.max(0, size - Long.parseLong(m.group(2)));
                code = 206;
            }
        }
        if (s > e) { pfd.close(); throw new IOException("bad range"); }
        fin.getChannel().position(s);
        Map<String, String> h = new HashMap<String, String>();
        h.put("Accept-Ranges", "bytes");
        h.put("Content-Length", String.valueOf(e - s + 1));
        h.put("Access-Control-Allow-Origin", "*");
        if (code == 206) h.put("Content-Range", "bytes " + s + "-" + e + "/" + size);
        return new WebResourceResponse(mime(rel), null, code, code == 206 ? "Partial Content" : "OK", h, new Bounded(fin, e - s + 1, pfd));
    }

    boolean hasTree() {
        if (tree == null) return false;
        for (android.content.UriPermission p : getContentResolver().getPersistedUriPermissions())
            if (p.getUri().equals(tree) && p.isReadPermission() && p.isWritePermission()) return true;
        return false;
    }

    String rootId() { return DocumentsContract.getTreeDocumentId(tree); }

    String folderName() {
        String id = rootId();
        int i = Math.max(id.lastIndexOf('/'), id.lastIndexOf(':'));
        String n = id.substring(i + 1);
        return n.length() == 0 ? "Songs" : n;
    }

    void walk(String docId, String pre, JSONArray out) {
        Uri ch = DocumentsContract.buildChildDocumentsUriUsingTree(tree, docId);
        Cursor c = getContentResolver().query(ch, new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                DocumentsContract.Document.COLUMN_DISPLAY_NAME, DocumentsContract.Document.COLUMN_MIME_TYPE}, null, null, null);
        if (c == null) return;
        try {
            while (c.moveToNext()) {
                String id = c.getString(0), n = c.getString(1), m = c.getString(2);
                if (n == null || n.startsWith(".")) continue;
                if (DocumentsContract.Document.MIME_TYPE_DIR.equals(m)) walk(id, pre + n + "/", out);
                else if (KEEP.matcher(n).find()) { out.put(pre + n); docs.put(pre + n, id); }
            }
        } finally { c.close(); }
    }

    String findInRoot(String name) {
        Uri ch = DocumentsContract.buildChildDocumentsUriUsingTree(tree, rootId());
        Cursor c = getContentResolver().query(ch, new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null);
        if (c == null) return null;
        try { while (c.moveToNext()) if (name.equals(c.getString(1))) return c.getString(0); } finally { c.close(); }
        return null;
    }

    class Bridge {
        @JavascriptInterface public String get() { return hasTree() ? folderName() : ""; }
        @JavascriptInterface public void pick() {
            runOnUiThread(new Runnable() { public void run() {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
                startActivityForResult(i, REQ_TREE);
            }});
        }
        @JavascriptInterface public String scan() {
            try { JSONArray a = new JSONArray(); docs.clear(); walk(rootId(), "", a); return a.toString(); }
            catch (Exception e) { return "[]"; }
        }
        @JavascriptInterface public String read(String rel) {
            try {
                String id = docs.get(rel);
                if (id == null) id = findInRoot(rel);
                if (id == null) return null;
                InputStream in = getContentResolver().openInputStream(DocumentsContract.buildDocumentUriUsingTree(tree, id));
                ByteArrayOutputStream bo = new ByteArrayOutputStream(); byte[] buf = new byte[8192]; int n;
                while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
                in.close();
                return bo.toString("UTF-8");
            } catch (Exception e) { return null; }
        }
        @JavascriptInterface public String write(String rel, String text) {
            try {
                if (!"playlists.json".equals(rel)) return "Only playlists.json can be written";
                String id = findInRoot(rel);
                Uri doc = id != null ? DocumentsContract.buildDocumentUriUsingTree(tree, id)
                        : DocumentsContract.createDocument(getContentResolver(), DocumentsContract.buildDocumentUriUsingTree(tree, rootId()), "application/json", rel);
                if (doc == null) return "Could not create playlists.json";
                OutputStream o = getContentResolver().openOutputStream(doc, "wt");
                o.write(text.getBytes("UTF-8")); o.close();
                return "";
            } catch (Exception e) { return String.valueOf(e.getMessage()); }
        }
        @JavascriptInterface public String getLink() { return sp.getString("link", ""); }
        @JavascriptInterface public void setLink(final String u) {
            runOnUiThread(new Runnable() { public void run() {
                sp.edit().putString("link", u == null ? "" : u.trim()).apply(); loadStart();
            }});
        }
        @JavascriptInterface public void setPlaying(final boolean on) {
            runOnUiThread(new Runnable() { public void run() {
                if (on) {
                    if (wake == null) { wake = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "sur:play"); }
                    if (!wake.isHeld()) wake.acquire();
                } else if (wake != null && wake.isHeld()) wake.release();
            }});
        }
    }

    @Override protected void onActivityResult(int req, int res, Intent d) {
        super.onActivityResult(req, res, d);
        if (req != REQ_TREE) return;
        String name = "";
        if (res == RESULT_OK && d != null && d.getData() != null) {
            tree = d.getData();
            try { getContentResolver().takePersistableUriPermission(tree, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); } catch (Exception e) { }
            sp.edit().putString("tree", tree.toString()).apply();
            name = folderName();
        }
        wv.evaluateJavascript("window.__surPicked&&window.__surPicked(" + JSONObject.quote(name) + ")", null);
    }

    @Override public void onBackPressed() { if (wv.canGoBack()) wv.goBack(); else moveTaskToBack(true); }
    @Override protected void onDestroy() { if (wake != null && wake.isHeld()) wake.release(); super.onDestroy(); }
}
