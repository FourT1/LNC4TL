package com.lnc4tl.luunhatcac

import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.webkit.WebView
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  // Gắn cầu nối tự cập nhật (window.LncUpdater) vào WebView của app
  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    webView.addJavascriptInterface(ApkUpdater(this, webView), "LncUpdater")
    // Cầu nối mở trang Cài đặt hệ thống (window.LncSettings) cho quyền vị trí
    webView.addJavascriptInterface(SystemSettings(this), "LncSettings")
    // Nền WebView màu giấy ngà (#f3ede0) để không chớp trắng/đen trước khi trang vẽ xong
    webView.setBackgroundColor(Color.rgb(0xF3, 0xED, 0xE0))
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    // Giao diện Sáng duy nhất: SystemBarStyle.light → biểu tượng thanh trạng thái / điều hướng
    // luôn TỐI màu (kể cả khi máy đang bật chế độ tối), nền hai thanh trong suốt.
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
    )
    super.onCreate(savedInstanceState)

    // Edge-to-edge (targetSdk >= 35): hệ thống không còn tự co cửa sổ khi bàn phím mở,
    // WebView giữ nguyên chiều cao và trang bị đẩy cả lên. Ta tự thêm đệm dưới bằng phần
    // bàn phím chiếm chỗ để WebView co lại ngay trên bàn phím (100dvh giảm theo).
    // Dùng đủ chiều cao bàn phím (đã gồm thanh điều hướng): trừ đi thì WebView lấn xuống
    // dưới bàn phím ~15px và trang vẫn bị cuộn nhẹ (đo trên Z Fold5).
    val root = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
      val ime = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom
      val bottom = ime
      if (view.paddingBottom != bottom) {
        view.setPadding(view.paddingLeft, view.paddingTop, view.paddingRight, bottom)
      }
      // Không tiêu thụ insets: WebView vẫn nhận safe-area cho thanh trạng thái/điều hướng.
      insets
    }
  }
}
