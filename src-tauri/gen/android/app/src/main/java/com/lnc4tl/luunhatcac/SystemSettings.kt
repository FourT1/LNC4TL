package com.lnc4tl.luunhatcac

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.webkit.JavascriptInterface

/**
 * Cầu nối JS → Android mở các trang Cài đặt hệ thống (gắn vào WebView với tên `LncSettings`).
 * Dùng khi quyền vị trí bị từ chối vĩnh viễn hoặc công tắc Vị trí của máy đang tắt.
 * Trả về false nếu máy không có trang cài đặt tương ứng.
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

  private fun open(intent: Intent): Boolean = try {
    activity.startActivity(intent)
    true
  } catch (_: Exception) {
    false
  }
}
