use tauri::{Manager, Runtime, WebviewWindow};
use tauri_nspanel::{
    tauri_panel, CollectionBehavior, ManagerExt, PanelHandle, PanelLevel, StyleMask,
    WebviewWindowExt as WebviewPanelExt,
};
use thiserror::Error;

use crate::SPOTLIGHT_LABEL;

tauri_panel! {
    panel!(SpotlightPanel {
        config: {
            can_become_key_window: true,
            is_floating_panel: true,
        }
    })

    panel_event!(SpotlightPanelEventHandler {
        window_did_resign_key(notification: &NSNotification) -> (),
    })
}

#[derive(Error, Debug)]
enum Error {
    #[error("Unable to convert window to panel")]
    Panel,
}

pub trait WebviewWindowExt<R: Runtime> {
    fn to_spotlight_panel(&self) -> tauri::Result<PanelHandle<R>>;
}

impl<R: Runtime> WebviewWindowExt<R> for WebviewWindow<R> {
    fn to_spotlight_panel(&self) -> tauri::Result<PanelHandle<R>> {
        let panel = self
            .to_panel::<SpotlightPanel<R>>()
            .map_err(|_| tauri::Error::Anyhow(Error::Panel.into()))?;

        panel.set_level(PanelLevel::Floating.value());

        panel.set_collection_behavior(
            CollectionBehavior::new()
                .full_screen_auxiliary()
                .move_to_active_space()
                .value(),
        );

        panel.set_style_mask(StyleMask::empty().nonactivating_panel().into());

        // Auto-hide when user clicks away / Esc out of the panel.
        let handler = SpotlightPanelEventHandler::new();
        let app_handle = self.app_handle().clone();
        handler.window_did_resign_key(move |_| {
            if let Ok(panel) = app_handle.get_webview_panel(SPOTLIGHT_LABEL) {
                if panel.is_visible() {
                    panel.hide();
                }
            }
        });
        panel.set_event_handler(Some(handler.as_ref()));

        Ok(panel)
    }
}
