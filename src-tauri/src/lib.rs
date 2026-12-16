// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/

mod ai_gateway;
mod curl_runner;
mod feeds;
mod http_client;
mod sync_fs;
mod theme_fs;

#[cfg(desktop)]
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    // Định vị GPS cho thời tiết: plugin chỉ có phần thật trên Android
    #[cfg(target_os = "android")]
    let builder = builder.plugin(tauri_plugin_geolocation::init());

    builder
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(theme_fs::ThemeAllowlist::default())
        .invoke_handler(tauri::generate_handler![
            curl_runner::open_external_url,
            sync_fs::write_sync_json,
            sync_fs::read_sync_json,
            feeds::fetch_news_feed,
            feeds::translate_en_to_vi,
            feeds::fetch_gold_prices,
            feeds::fetch_weather,
            feeds::reverse_geocode_location,
            ai_gateway::call_ai_gateway,
            ai_gateway::query_ai_gateway,
            ai_gateway::ai_http_request,
            theme_fs::theme_pick_folder,
            theme_fs::theme_pick_image,
            theme_fs::theme_read_external_data_url,
            theme_fs::theme_write_slot,
            theme_fs::theme_read_slot_data_url,
            theme_fs::theme_list_slots,
            theme_fs::theme_remove_slot,
            theme_fs::theme_reset_all
        ])
        .setup(|app| {
            let _ = &app;
            // Khởi động sẵn Local AI Gateway ở nền nếu đang trên máy tính
            #[cfg(desktop)]
            ai_gateway::try_spawn_local_gateway();

            // Mặc định mở cửa sổ toàn màn hình (maximized) khi khởi động ứng dụng Desktop
            #[cfg(desktop)]
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.maximize();
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_handle, _event| {
            // Android: khi app đang chạy mà hệ thống mở lại MainActivity kèm cờ xoá task
            // (CLEAR_TASK — vd. SystemUI mở app sau khi cài, bấm thông báo), activity mới
            // được tạo trước rồi activity cũ mới bị huỷ. Tauri thấy hết cửa sổ nên phát
            // ExitRequested { code: None } và thoát → crash "destroyed mutex".
            // Ta chặn lần thoát này rồi dựng lại cửa sổ main cho activity mới.
            #[cfg(target_os = "android")]
            if let tauri::RunEvent::ExitRequested { code: None, api, .. } = &_event {
                api.prevent_exit();
                let handle = _handle.clone();
                // Dựng ở luồng phụ: gọi build() ngay trong callback của event loop dễ treo.
                // Activity mới có thể được tạo SAU khi activity cũ bị huỷ (vd. lúc màn hình
                // tắt) nên thử lại mỗi 100 ms, tối đa 50 lần (5 giây).
                std::thread::spawn(move || {
                    let mut last_err = None;
                    for _ in 0..50 {
                        match recreate_main_window(&handle) {
                            Ok(()) => return,
                            Err(e) => last_err = Some(e),
                        }
                        std::thread::sleep(std::time::Duration::from_millis(100));
                    }
                    // Sau 5 giây vẫn không có activity mới (người dùng thoát thật) → thoát như cũ.
                    if let Some(e) = last_err {
                        eprintln!("không dựng lại được cửa sổ main ({e}), thoát app");
                    }
                    handle.exit(0);
                });
            }
        });
}

/// Android: dựng lại cửa sổ chính từ cấu hình `main` trong tauri.conf.json.
/// tao tự gắn cửa sổ mới vào activity chưa có cửa sổ (`next_available_activity`);
/// nếu không có activity nào như vậy thì trả lỗi `NoAvailableActivity`.
///
/// Nhãn mới là `main-<n>` (không dùng lại `main`): activity cũ dọn webview theo id
/// qua hàng đợi bất đồng bộ (`destroy_webview`), nếu trùng id sẽ gỡ nhầm trình xử lý
/// request của webview mới → trang báo ERR_CONNECTION_REFUSED. Capability `default`
/// đã cho phép cả `main-*`. Mỗi lần thử dùng nhãn mới để không vướng nhãn của lần lỗi trước.
#[cfg(target_os = "android")]
fn recreate_main_window(handle: &tauri::AppHandle) -> tauri::Result<()> {
    use std::sync::atomic::{AtomicU32, Ordering};
    use tauri::Manager;
    static NEXT_ID: AtomicU32 = AtomicU32::new(1);

    if !handle.webview_windows().is_empty() {
        return Ok(()); // đã có cửa sổ (vd. lần thử trước thành công)
    }
    let mut config = handle
        .config()
        .app
        .windows
        .iter()
        .find(|w| w.label == "main")
        .cloned()
        .ok_or(tauri::Error::WindowNotFound)?;
    config.label = format!("main-{}", NEXT_ID.fetch_add(1, Ordering::Relaxed));
    tauri::WebviewWindowBuilder::from_config(handle, &config)?.build()?;
    Ok(())
}
