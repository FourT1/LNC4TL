package com.lnc4tl.luunhatcac

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/**
 * Cầu nối JS ↔ Android để tự cập nhật app (gắn vào WebView với tên `LncUpdater`).
 *
 * Luồng: JS gọi download(url) → tải APK về bộ nhớ đệm riêng của app (báo % tiến độ)
 * → mở trình cài của Android. Nếu Android chưa cho phép app "cài ứng dụng không rõ nguồn",
 * mở trang cài đặt quyền và báo "need-permission"; người dùng cấp quyền rồi JS gọi install().
 *
 * Sự kiện gửi về JS: window.__lncUpdaterEvent(type, value)
 *   type = "progress" (0–100) | "downloaded" | "need-permission" | "installing" | "error" (thông báo)
 *
 * An toàn: chỉ tải qua HTTPS từ các tên miền GitHub tin cậy (kiểm tra cả từng bước chuyển hướng).
 * Android tự từ chối cài nếu APK ký khác khóa với bản đang cài.
 */
class ApkUpdater(private val activity: Activity, private val webView: WebView) {

  companion object {
    private val ALLOWED_HOSTS = setOf(
      "github.com",
      "objects.githubusercontent.com",
      "release-assets.githubusercontent.com",
    )
    private const val MAX_REDIRECTS = 5
  }

  @Volatile private var busy = false

  private fun apkFile(): File = File(File(activity.cacheDir, "updates"), "LuuNhatCac-update.apk")

  /** Gửi sự kiện về JS (trên luồng giao diện) */
  private fun emit(type: String, value: String = "") {
    val js = "window.__lncUpdaterEvent && window.__lncUpdaterEvent(" +
      JSONObject.quote(type) + "," + JSONObject.quote(value) + ")"
    webView.post { webView.evaluateJavascript(js, null) }
  }

  private fun isAllowed(url: URL): Boolean =
    url.protocol == "https" && ALLOWED_HOSTS.contains(url.host.lowercase())

  @JavascriptInterface
  fun isAvailable(): Boolean = true

  /** Bắt đầu tải APK từ url (GitHub Release) rồi mở trình cài */
  @JavascriptInterface
  fun download(rawUrl: String) {
    if (busy) return
    busy = true
    Thread {
      try {
        var url = URL(rawUrl)
        var conn: HttpURLConnection
        var hops = 0
        // Tự đi theo chuyển hướng để kiểm tra tên miền ở từng bước
        while (true) {
          if (!isAllowed(url)) throw IllegalStateException("Nguồn tải không hợp lệ: ${url.host}")
          conn = (url.openConnection() as HttpURLConnection).apply {
            instanceFollowRedirects = false
            connectTimeout = 15000
            readTimeout = 30000
            setRequestProperty("Accept", "application/octet-stream")
          }
          val code = conn.responseCode
          if (code in 300..399) {
            val next = conn.getHeaderField("Location") ?: throw IllegalStateException("Chuyển hướng thiếu địa chỉ")
            conn.disconnect()
            url = URL(url, next)
            if (++hops > MAX_REDIRECTS) throw IllegalStateException("Quá nhiều lần chuyển hướng")
            continue
          }
          if (code != 200) throw IllegalStateException("Máy chủ trả về mã $code")
          break
        }

        val total = conn.contentLengthLong
        val out = apkFile()
        out.parentFile?.mkdirs()
        val tmp = File(out.parentFile, out.name + ".part")
        conn.inputStream.use { input ->
          tmp.outputStream().use { output ->
            val buf = ByteArray(64 * 1024)
            var done = 0L
            var lastPct = -1
            while (true) {
              val n = input.read(buf)
              if (n < 0) break
              output.write(buf, 0, n)
              done += n
              if (total > 0) {
                val pct = ((done * 100) / total).toInt()
                if (pct != lastPct) { lastPct = pct; emit("progress", pct.toString()) }
              }
            }
          }
        }
        conn.disconnect()
        if (out.exists()) out.delete()
        if (!tmp.renameTo(out)) throw IllegalStateException("Không lưu được tệp cập nhật")
        emit("downloaded")
        activity.runOnUiThread { installInternal() }
      } catch (e: Exception) {
        emit("error", e.message ?: "Tải bản cập nhật thất bại")
      } finally {
        busy = false
      }
    }.start()
  }

  /** Mở lại trình cài cho tệp đã tải (dùng sau khi người dùng cấp quyền cài) */
  @JavascriptInterface
  fun install() {
    activity.runOnUiThread { installInternal() }
  }

  private fun installInternal() {
    val file = apkFile()
    if (!file.exists()) { emit("error", "Chưa có tệp cập nhật, hãy tải lại"); return }
    // Android 8+: phải được cấp quyền "cài ứng dụng không rõ nguồn" cho riêng app này
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
      !activity.packageManager.canRequestPackageInstalls()
    ) {
      emit("need-permission")
      val intent = Intent(
        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
        Uri.parse("package:" + activity.packageName)
      )
      activity.startActivity(intent)
      return
    }
    val uri = FileProvider.getUriForFile(activity, activity.packageName + ".fileprovider", file)
    val intent = Intent(Intent.ACTION_VIEW).apply {
      setDataAndType(uri, "application/vnd.android.package-archive")
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    emit("installing")
    activity.startActivity(intent)
  }
}
