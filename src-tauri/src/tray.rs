//! Ícono en la bandeja de Windows: controles rápidos y "cerrar a la bandeja".

use std::sync::atomic::{AtomicBool, Ordering};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, Runtime};

const ID: &str = "tundra";

/// Si es verdadero, la X de la ventana la esconde en lugar de cerrar Tundra.
#[derive(Default)]
pub struct CloseToTray(pub AtomicBool);

impl CloseToTray {
    pub fn get(&self) -> bool {
        self.0.load(Ordering::Relaxed)
    }
    pub fn set(&self, v: bool) {
        self.0.store(v, Ordering::Relaxed)
    }
}

/// Textos del menú: [reproducir/pausar, siguiente, anterior, mostrar, salir].
fn menu<R: Runtime>(app: &AppHandle<R>, labels: &[String]) -> tauri::Result<Menu<R>> {
    let l = |i: usize, def: &str| labels.get(i).cloned().unwrap_or_else(|| def.to_string());
    Menu::with_items(
        app,
        &[
            &MenuItem::with_id(app, "toggle", l(0, "Reproducir / Pausar"), true, None::<&str>)?,
            &MenuItem::with_id(app, "next", l(1, "Siguiente"), true, None::<&str>)?,
            &MenuItem::with_id(app, "prev", l(2, "Anterior"), true, None::<&str>)?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "show", l(3, "Mostrar Tundra"), true, None::<&str>)?,
            &MenuItem::with_id(app, "quit", l(4, "Salir"), true, None::<&str>)?,
        ],
    )
}

pub fn show_main<R: Runtime>(app: &AppHandle<R>) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

pub fn create<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let mut b = TrayIconBuilder::with_id(ID)
        .tooltip("Tundra")
        .menu(&menu(app, &[])?)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, e| match e.id.as_ref() {
            "show" => show_main(app),
            "quit" => app.exit(0),
            c => {
                let _ = app.emit("remote-command", serde_json::json!({ "c": c, "v": null }));
            }
        })
        .on_tray_icon_event(|tray, e| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                show_main(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        b = b.icon(icon.clone());
    }
    b.build(app)?;
    Ok(())
}

/// Actualiza el texto al pasar el mouse y los textos del menú (idioma).
pub fn update<R: Runtime>(app: &AppHandle<R>, tooltip: &str, labels: &[String]) -> tauri::Result<()> {
    if let Some(tray) = app.tray_by_id(ID) {
        tray.set_tooltip(Some(tooltip))?;
        if !labels.is_empty() {
            tray.set_menu(Some(menu(app, labels)?))?;
        }
    }
    Ok(())
}
