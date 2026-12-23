package jp.k3286.shichifukujinmeguri

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.JsResult
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient.FileChooserParams
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast

/**
 * 全国七福神めぐり
 *
 * 単一 Activity + WebView の構成です（既存アプリと同じ方式）。
 * 本体は assets/app/ 以下の HTML/CSS/JS で実装し、
 * 地図リンクなどの外部リンクと更新案内（Playページ）だけを
 * ブリッジで Android 側へ委ねます。更新確認は JS 側が
 * GitHub Pages の version.json を取得して行います（他アプリと同じ方式）。
 * 訪問記録は WebView の localStorage に保存されます。
 * バナー広告（AdMob）は「バッジ」と「設定」の下部にだけ出し、
 * 地図・順路（コース）と七福神紹介の画面には出しません（表示可否は JS 側が通知）。
 */
class MainActivity : Activity() {

    private lateinit var webView: WebView
    private var bannerAd: BannerAd? = null
    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null
    private var mainFrameErrorReloaded = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.webView)
        // targetSdk 35 以降のエッジツーエッジ対策：システムバーと
        // キーボード（IME）のインセットをルートビューのパディングにする。
        val rootView = webView.parent as? View
        if (rootView != null) {
            rootView.setOnApplyWindowInsetsListener { v, insets ->
                val bars = insets.getInsets(
                    android.view.WindowInsets.Type.systemBars()
                )
                val ime = insets.getInsets(android.view.WindowInsets.Type.ime())
                v.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, ime.bottom))
                insets
            }
            rootView.requestApplyInsets()
        }
        webView.webViewClient = object : WebViewClient() {
            // WebView描画プロセスが落ちたら読み直して復旧する（記録はlocalStorageに残る）
            override fun onRenderProcessGone(
                view: WebView?, detail: RenderProcessGoneDetail?
            ): Boolean {
                view?.loadUrl("file:///android_asset/app/index.html")
                return true
            }
            override fun onReceivedError(
                view: WebView?, request: WebResourceRequest?, error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true && !mainFrameErrorReloaded) {
                    mainFrameErrorReloaded = true
                    view?.loadUrl("file:///android_asset/app/index.html")
                }
            }
        }
        // JavaScript の confirm()/alert() を Android のダイアログで表示する。
        webView.webChromeClient = object : WebChromeClient() {
            override fun onJsConfirm(
                view: WebView?, url: String?, message: String?, result: JsResult?
            ): Boolean {
                AlertDialog.Builder(this@MainActivity)
                    .setMessage(message)
                    .setPositiveButton("OK") { _, _ -> result?.confirm() }
                    .setNegativeButton("キャンセル") { _, _ -> result?.cancel() }
                    .setOnCancelListener { result?.cancel() }
                    .show()
                return true
            }

            // 記録の読み込み（ファイル選択）
            override fun onShowFileChooser(
                webView: WebView?, filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileChooserCallback?.onReceiveValue(null)
                fileChooserCallback = filePathCallback
                val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
                    type = "application/json"
                    addCategory(Intent.CATEGORY_OPENABLE)
                }
                return try {
                    @Suppress("DEPRECATION")
                    startActivityForResult(intent, FILE_CHOOSER_REQUEST)
                    true
                } catch (e: Exception) {
                    fileChooserCallback = null
                    false
                }
            }

            override fun onJsAlert(
                view: WebView?, url: String?, message: String?, result: JsResult?
            ): Boolean {
                AlertDialog.Builder(this@MainActivity)
                    .setMessage(message)
                    .setPositiveButton("OK") { _, _ -> result?.confirm() }
                    .setOnCancelListener { result?.confirm() }
                    .show()
                return true
            }
        }
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true // localStorage による訪問記録の保存
            builtInZoomControls = true
            displayZoomControls = false
            loadWithOverviewMode = true
            useWideViewPort = true
        }
        webView.addJavascriptInterface(LinkBridge(this), "AndroidLink")
        webView.addJavascriptInterface(UpdateBridge(this), "AndroidUpdate")
        webView.addJavascriptInterface(ShareBridge(this), "AndroidShare")
        // バナー広告（表示切り替えは JS の AndroidAd ブリッジ経由）
        val ad = BannerAd(this, findViewById<FrameLayout>(R.id.adContainer), BANNER_UNIT_ID)
        bannerAd = ad
        webView.addJavascriptInterface(ad.bridge(), "AndroidAd")
        webView.loadUrl("file:///android_asset/app/index.html")
    }

    override fun onPause() {
        bannerAd?.pause()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        bannerAd?.resume()
    }

    override fun onDestroy() {
        bannerAd?.destroy()
        bannerAd = null
        super.onDestroy()
    }

    companion object {
        // AdMob バナー広告ユニット
        private const val BANNER_UNIT_ID = "ca-app-pub-9693378212132122/6050239615"
        private const val FILE_CHOOSER_REQUEST = 1001
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        // 詳細→一覧→終了の順にJS側で処理し、処理できなければ終了する
        webView.evaluateJavascript(
            "(window.__handleBack && window.__handleBack()) ? 'handled' : 'exit'"
        ) { result ->
            if (result != "\"handled\"") {
                @Suppress("DEPRECATION")
                super.onBackPressed()
            }
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == FILE_CHOOSER_REQUEST) {
            val uri = if (resultCode == RESULT_OK) data?.data else null
            fileChooserCallback?.onReceiveValue(
                if (uri != null) arrayOf(uri) else null
            )
            fileChooserCallback = null
        }
    }

    /**
     * JavaScript 側の window.AndroidLink.open(url) から呼ばれ、
     * 地図リンクなどの外部リンクを標準のアプリ/ブラウザで開くブリッジ。
     */
    class LinkBridge(private val activity: MainActivity) {
        @JavascriptInterface
        fun open(url: String) {
            activity.openExternal(url, showError = true)
        }
    }

    /**
     * JavaScript 側の window.AndroidUpdate.openStorePage() から呼ばれ、
     * 更新のお知らせバナーの「Playで更新」で Play ストアのページを開くブリッジ。
     */
    class UpdateBridge(private val activity: MainActivity) {
        @JavascriptInterface
        fun openStorePage() {
            activity.openExternal(
                "https://play.google.com/store/apps/details?id=" + activity.packageName,
                showError = false
            )
        }
    }

    /** 記録バックアップ（JSON）を共有シートで書き出すブリッジ。 */
    class ShareBridge(private val activity: MainActivity) {
        @JavascriptInterface
        fun shareText(title: String, text: String) {
            activity.runOnUiThread {
                try {
                    val intent = Intent(Intent.ACTION_SEND).apply {
                        type = "application/json"
                        putExtra(Intent.EXTRA_SUBJECT, title)
                        putExtra(Intent.EXTRA_TEXT, text)
                    }
                    activity.startActivity(Intent.createChooser(intent, title))
                } catch (e: Exception) {
                    Toast.makeText(activity, "共有を開けませんでした", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    private fun openExternal(url: String, showError: Boolean) {
        runOnUiThread {
            try {
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
            } catch (e: Exception) {
                if (showError) {
                    Toast.makeText(this, "リンクを開けませんでした", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }
}
