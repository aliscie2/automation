use std::process::Command as StdCommand;
use tauri::Manager;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

#[cfg(target_os = "macos")]
mod window;
#[cfg(target_os = "macos")]
use tauri_nspanel::ManagerExt;
#[cfg(target_os = "macos")]
use window::WebviewWindowExt as SpotlightWindowExt;

pub const SPOTLIGHT_LABEL: &str = "command-bar";

#[tauri::command]
fn run_shell(cmd: String, args: Vec<String>) -> Result<String, String> {
    let output = StdCommand::new(&cmd)
        .args(&args)
        .output()
        .map_err(|e| format!("Failed to run {cmd}: {e}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("Exit {}: {}", output.status.code().unwrap_or(-1), stderr));
    }

    Ok(String::from_utf8_lossy(&output.stdout).to_string())
}

#[tauri::command]
fn toggle_window(app: tauri::AppHandle) {
    #[cfg(target_os = "macos")]
    {
        if let Some(window) = app.get_webview_window(SPOTLIGHT_LABEL) {
            if let Ok(panel) = app
                .get_webview_panel(SPOTLIGHT_LABEL)
                .or_else(|_| window.to_spotlight_panel())
            {
                if panel.is_visible() {
                    panel.hide();
                } else {
                    let _ = window.center();
                    panel.show_and_make_key();
                }
            }
        }
    }
    #[cfg(not(target_os = "macos"))]
    {
        if let Some(window) = app.get_webview_window(SPOTLIGHT_LABEL) {
            if window.is_visible().unwrap_or(false) {
                let _ = window.hide();
            } else {
                let _ = window.center();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_notification::init());

    #[cfg(target_os = "macos")]
    let builder = builder.plugin(tauri_nspanel::init());

    builder
        .invoke_handler(tauri::generate_handler![run_shell, toggle_window])
        .setup(|app| {
            #[cfg(target_os = "macos")]
            {
                // Don't show in dock and don't steal focus on launch.
                app.set_activation_policy(tauri::ActivationPolicy::Accessory);
                if let Some(window) = app.get_webview_window(SPOTLIGHT_LABEL) {
                    let _ = window.to_spotlight_panel();
                }
            }

            use tauri_plugin_global_shortcut::Shortcut;
            let shortcut: Shortcut = "Shift+Space".parse().unwrap();
            app.global_shortcut().on_shortcut(
                shortcut,
                move |app_handle: &tauri::AppHandle, _shortcut: &Shortcut, event| {
                    if event.state == ShortcutState::Pressed {
                        toggle_spotlight(app_handle);
                    }
                },
            )?;

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

fn toggle_spotlight(app: &tauri::AppHandle) {
    #[cfg(target_os = "macos")]
    {
        if let Some(window) = app.get_webview_window(SPOTLIGHT_LABEL) {
            if let Ok(panel) = app
                .get_webview_panel(SPOTLIGHT_LABEL)
                .or_else(|_| window.to_spotlight_panel())
            {
                if panel.is_visible() {
                    panel.hide();
                } else {
                    let _ = window.center();
                    panel.show_and_make_key();
                }
            }
        }
    }
    #[cfg(not(target_os = "macos"))]
    {
        if let Some(window) = app.get_webview_window(SPOTLIGHT_LABEL) {
            if window.is_visible().unwrap_or(false) {
                let _ = window.hide();
            } else {
                let _ = window.center();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }
    }
}
