package com.lnc4tl.luunhatcac

import android.os.Bundle
import android.view.View
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  // Gắn cầu nối tự cập nhật (window.LncUpdater) vào WebView của app
  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    webView.addJavascriptInterface(ApkUpdater(this, webView), "LncUpdater")
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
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
