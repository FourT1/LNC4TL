// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/

mod ai_gateway;
mod curl_runner;
mod feeds;
mod sync_fs;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            curl_runner::open_external_url,
            sync_fs::write_sync_json,
            sync_fs::read_sync_json,
            feeds::fetch_news_feed,
            feeds::translate_en_to_vi,
            feeds::fetch_gold_prices,
            feeds::fetch_weather,
            feeds::get_device_location,
            feeds::get_windows_default_location,
            feeds::open_windows_location_settings,
            feeds::reverse_geocode_location,
            feeds::fetch_ip_location,
            ai_gateway::call_ai_gateway,
            ai_gateway::query_ai_gateway,
            ai_gateway::ai_http_request
        ])
        .setup(|app| {
            // Khởi động sẵn Local AI Gateway ở nền nếu đang trên máy tính
            ai_gateway::try_spawn_local_gateway();
            // Mặc định mở cửa sổ toàn màn hình (maximized) khi khởi động ứng dụng
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.maximize();
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
