package com.lnc4tl.luunhatcac

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.webkit.JavascriptInterface

/**
 * Cầu nối JS → Android mở màn hình ngoài app (gắn vào WebView với tên `LncSettings`):
 * các trang Cài đặt hệ thống khi quyền vị trí bị chặn, và trình duyệt cho liên kết web.
 * Trả về false nếu máy không có ứng dụng xử lý.
 */
class SystemSettings(private val activity: Activity) {

  /** Trang thông tin app → người dùng vào mục Quyền để bật lại Vị trí */
  @JavascriptInterface
  fun openAppPermissions(): Boolean = open(
    Intent(
      Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
      Uri.fromParts("package", activity.packageName, null),
    ),
  )

  /** Trang bật / tắt Vị trí của máy */
  @JavascriptInterface
  fun openLocationServices(): Boolean = open(Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS))

  /** Mở liên kết web bằng trình duyệt mặc định; chỉ nhận http/https */
  @JavascriptInterface
  fun openUrl(url: String): Boolean {
    val uri = Uri.parse(url.trim())
    val scheme = uri.scheme?.lowercase()
    if ((scheme != "https" && scheme != "http") || uri.host.isNullOrEmpty()) return false
    return open(Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE))
  }

  private fun open(intent: Intent): Boolean = try {
    activity.startActivity(intent)
    true
  } catch (_: Exception) {
    false
  }
}
