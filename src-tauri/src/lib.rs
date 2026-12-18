mod db;
mod scan;

use std::path::PathBuf;
use std::sync::Mutex;

use rusqlite::Connection;
use serde::Serialize;
use tauri::{AppHandle, Manager, State};

pub struct Db(pub Mutex<Connection>);

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

/// Deja que la interfaz lea archivos (audio y carátulas) de esta carpeta.
fn allow_dir(app: &AppHandle, dir: &str) {
    let _ = app.asset_protocol_scope().allow_directory(dir, true);
}

fn covers_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_cache_dir().map_err(err)?.join("covers");
    std::fs::create_dir_all(&dir).map_err(err)?;
    Ok(dir)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Settings {
    music_dir: Option<String>,
    default_music_dir: Option<String>,
}

#[tauri::command]
fn get_settings(app: AppHandle, db: State<Db>) -> Result<Settings, String> {
    let conn = db.0.lock().map_err(err)?;
    Ok(Settings {
        music_dir: db::get_setting(&conn, "music_dir"),
        default_music_dir: app
            .path()
            .audio_dir()
            .ok()
            .map(|p| p.to_string_lossy().into_owned()),
    })
}

#[tauri::command]
fn set_music_dir(app: AppHandle, db: State<Db>, path: String) -> Result<(), String> {
    let conn = db.0.lock().map_err(err)?;
    db::set_setting(&conn, "music_dir", &path).map_err(err)?;
    allow_dir(&app, &path);
    Ok(())
}

#[tauri::command]
async fn scan_library(app: AppHandle) -> Result<scan::ScanResult, String> {
    let covers = covers_dir(&app)?;
    let handle = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let db = handle.state::<Db>();
        let root = {
            let conn = db.0.lock().map_err(err)?;
            db::get_setting(&conn, "music_dir").ok_or("No music folder selected")?
        };
        scan::scan(&handle, &db.0, &root, &covers)
    })
    .await
    .map_err(err)?
}

#[tauri::command]
fn get_tracks(db: State<Db>) -> Result<Vec<db::Track>, String> {
    let conn = db.0.lock().map_err(err)?;
    db::all_tracks(&conn).map_err(err)
}

#[tauri::command]
fn set_bpm(db: State<Db>, id: i64, bpm: f64, offset: f64) -> Result<(), String> {
    let conn = db.0.lock().map_err(err)?;
    db::set_bpm(&conn, id, bpm, offset).map_err(err)
}

#[tauri::command]
fn list_playlists(db: State<Db>) -> Result<Vec<db::Playlist>, String> {
    let conn = db.0.lock().map_err(err)?;
    db::list_playlists(&conn).map_err(err)
}

#[tauri::command]
fn create_playlist(db: State<Db>, name: String) -> Result<i64, String> {
    let conn = db.0.lock().map_err(err)?;
    db::create_playlist(&conn, &name).map_err(err)
}

#[tauri::command]
fn rename_playlist(db: State<Db>, id: i64, name: String) -> Result<(), String> {
    let conn = db.0.lock().map_err(err)?;
    db::rename_playlist(&conn, id, &name).map_err(err)
}

#[tauri::command]
fn delete_playlist(db: State<Db>, id: i64) -> Result<(), String> {
    let conn = db.0.lock().map_err(err)?;
    db::delete_playlist(&conn, id).map_err(err)
}

#[tauri::command]
fn playlist_tracks(db: State<Db>, id: i64) -> Result<Vec<i64>, String> {
    let conn = db.0.lock().map_err(err)?;
    db::playlist_track_ids(&conn, id).map_err(err)
}

#[tauri::command]
fn add_to_playlist(db: State<Db>, id: i64, track_ids: Vec<i64>) -> Result<(), String> {
    let mut conn = db.0.lock().map_err(err)?;
    db::add_to_playlist(&mut conn, id, &track_ids).map_err(err)
}

#[tauri::command]
fn remove_from_playlist(db: State<Db>, id: i64, index: i64) -> Result<(), String> {
    let mut conn = db.0.lock().map_err(err)?;
    db::remove_from_playlist(&mut conn, id, index).map_err(err)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let handle = app.handle();
            let data = handle.path().app_data_dir()?;
            std::fs::create_dir_all(&data)?;
            let conn = db::open(&data.join("tundra.db"))?;

            if let Some(dir) = db::get_setting(&conn, "music_dir") {
                allow_dir(handle, &dir);
            }
            if let Ok(covers) = covers_dir(handle) {
                allow_dir(handle, &covers.to_string_lossy());
            }

            app.manage(Db(Mutex::new(conn)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            set_music_dir,
            scan_library,
            get_tracks,
            set_bpm,
            list_playlists,
            create_playlist,
            rename_playlist,
            delete_playlist,
            playlist_tracks,
            add_to_playlist,
            remove_from_playlist,
        ])
        .run(tauri::generate_context!())
        .expect("no se pudo iniciar Tundra");
}
