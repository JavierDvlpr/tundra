use std::path::Path;
use std::sync::Mutex;
use std::time::Duration;

use notify_debouncer_mini::notify::{RecommendedWatcher, RecursiveMode};
use notify_debouncer_mini::{new_debouncer, DebounceEventResult, DebouncedEventBatch, Debouncer};
use tauri::{AppHandle, Emitter};

/// Vigila la carpeta de música y avisa a la interfaz cuando cambian archivos.
pub struct FolderWatch(pub Mutex<Option<Debouncer<RecommendedWatcher>>>);

const WATCHED: &[&str] = &["mp3", "flac", "m4a", "aac", "ogg", "opus", "wav", "lrc", "jpg", "jpeg", "png"];

fn relevant(p: &Path) -> bool {
    match p.extension().and_then(|e| e.to_str()) {
        Some(e) => WATCHED.contains(&e.to_ascii_lowercase().as_str()),
        None => true, // carpetas nuevas o borradas
    }
}

pub fn start(app: &AppHandle, state: &FolderWatch, dir: &str) -> Result<(), String> {
    let handle = app.clone();
    let mut deb = new_debouncer(Duration::from_secs(3), move |res: DebounceEventResult| {
        let changed = match res {
            Ok(DebouncedEventBatch::Events(events)) => events.iter().any(|e| relevant(&e.path)),
            Ok(_) => true, // Rescan u otros: revisar todo
            Err(_) => false,
        };
        if changed {
            let _ = handle.emit("library-changed", ());
        }
    })
    .map_err(|e| e.to_string())?;
    deb.watcher().watch(Path::new(dir), RecursiveMode::Recursive).map_err(|e| e.to_string())?;
    *state.0.lock().map_err(|e| e.to_string())? = Some(deb);
    Ok(())
}
