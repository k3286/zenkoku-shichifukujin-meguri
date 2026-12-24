package jp.k3286.shichifukujinmeguri

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.JsResult
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebChromeClient.FileChooserParams
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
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
        webView.addJavascriptInterface(LocationBridge(this), "AndroidLocation")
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
        stopLocationUpdates()
        bannerAd?.destroy()
        bannerAd = null
        webView.destroy()
        super.onDestroy()
    }

    companion object {
        // AdMob バナー広告ユニット
        private const val BANNER_UNIT_ID = "ca-app-pub-9693378212132122/6050239615"
        private const val FILE_CHOOSER_REQUEST = 1001
        private const val LOCATION_PERMISSION_REQUEST = 1002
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

    /**
     * 訪問チェック時の現在地確認ブリッジ（任意機能）。
     * JS の window.AndroidLocation.requestLocation() から呼ばれ、
     * 結果は window.__onLocation(lat, lon, accuracy) /
     * window.__onLocationError(reason) で返す。
     * 現在地はこの場の距離確認だけに使い、保存も送信もしない。
     */
    class LocationBridge(private val activity: MainActivity) {
        @JavascriptInterface
        fun requestLocation() {
            activity.runOnUiThread { activity.startLocationRequest() }
        }
    }

    private var locationListener: LocationListener? = null
    private var locationTimeout: Runnable? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    private fun hasLocationPermission(): Boolean =
        checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED ||
        checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED

    private fun startLocationRequest() {
        if (!hasLocationPermission()) {
            requestPermissions(
                arrayOf(
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION
                ),
                LOCATION_PERMISSION_REQUEST
            )
            return
        }
        fetchCurrentLocation()
    }

    override fun onRequestPermissionsResult(
        requestCode: Int, permissions: Array<out String>, grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != LOCATION_PERMISSION_REQUEST) return
        if (hasLocationPermission()) fetchCurrentLocation()
        else notifyLocationError("denied")
    }

    private fun notifyLocation(loc: Location) {
        webView.evaluateJavascript(
            "window.__onLocation && window.__onLocation(" +
                loc.latitude + "," + loc.longitude + "," + loc.accuracy + ")",
            null
        )
    }

    private fun notifyLocationError(reason: String) {
        webView.evaluateJavascript(
            "window.__onLocationError && window.__onLocationError('" + reason + "')",
            null
        )
    }

    private fun stopLocationUpdates() {
        val lm = getSystemService(LocationManager::class.java)
        locationListener?.let { lm?.removeUpdates(it) }
        locationListener = null
        locationTimeout?.let { mainHandler.removeCallbacks(it) }
        locationTimeout = null
    }

    private fun fetchCurrentLocation() {
        val lm = getSystemService(LocationManager::class.java)
        if (lm == null) { notifyLocationError("unavailable"); return }
        stopLocationUpdates()
        // 直近2分以内の最後の位置があればすぐ返す（精度はJS側で判定）
        try {
            val last = listOf(
                LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER
            ).mapNotNull { provider ->
                try { lm.getLastKnownLocation(provider) } catch (e: Exception) { null }
            }.maxByOrNull { it.time }
            if (last != null &&
                System.currentTimeMillis() - last.time < 2 * 60 * 1000) {
                notifyLocation(last)
                return
            }
        } catch (e: SecurityException) {
            notifyLocationError("denied"); return
        }
        val listener = object : LocationListener {
            override fun onLocationChanged(loc: Location) {
                stopLocationUpdates()
                notifyLocation(loc)
            }
            @Deprecated("Deprecated in Java")
            override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
            override fun onProviderEnabled(provider: String) {}
            override fun onProviderDisabled(provider: String) {}
        }
        locationListener = listener
        var requested = false
        for (provider in listOf(
            LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER
        )) {
            try {
                if (lm.isProviderEnabled(provider)) {
                    lm.requestLocationUpdates(provider, 0L, 0f, listener)
                    requested = true
                }
            } catch (e: Exception) { /* 次のプロバイダを試す */ }
        }
        if (!requested) {
            stopLocationUpdates()
            notifyLocationError("unavailable")
            return
        }
        val timeout = Runnable {
            stopLocationUpdates()
            notifyLocationError("timeout")
        }
        locationTimeout = timeout
        mainHandler.postDelayed(timeout, 8000)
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
