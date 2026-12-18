mod db;
mod discord;
mod lyrics;
mod net;
mod rec;
mod remote;
mod scan;
mod tags;
mod watch;

use std::path::PathBuf;
use std::sync::Mutex;

use rusqlite::Connection;
use serde::Serialize;
use tauri::ipc::{InvokeBody, Request};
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
    let _ = watch::start(&app, &app.state::<watch::FolderWatch>(), &path);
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

fn blocking<T: Send + 'static>(
    f: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> impl std::future::Future<Output = Result<T, String>> {
    async move { tauri::async_runtime::spawn_blocking(f).await.map_err(err)? }
}

// ---------- Historial y tonalidad ----------

#[tauri::command]
fn set_replay_gain(db: State<Db>, id: i64, gain: f64) -> Result<(), String> {
    let conn = db.0.lock().map_err(err)?;
    db::set_replay_gain(&conn, id, gain).map_err(err)
}

#[tauri::command]
fn record_play(db: State<Db>, id: i64, secs: f64) -> Result<(), String> {
    let conn = db.0.lock().map_err(err)?;
    db::record_play(&conn, id, secs).map_err(err)
}

#[tauri::command]
fn get_plays(db: State<Db>, since: i64) -> Result<Vec<db::Play>, String> {
    let conn = db.0.lock().map_err(err)?;
    db::plays_since(&conn, since).map_err(err)
}

#[tauri::command]
fn set_key(db: State<Db>, id: i64, key: String) -> Result<(), String> {
    let conn = db.0.lock().map_err(err)?;
    db::set_key(&conn, id, &key).map_err(err)
}

// ---------- Letras ----------

#[tauri::command]
async fn get_lyrics(app: AppHandle, id: i64, online: bool, refresh: bool) -> Result<Option<db::Lyrics>, String> {
    blocking(move || {
        let db = app.state::<Db>();
        let track = {
            let conn = db.0.lock().map_err(err)?;
            if !refresh {
                if let Some(l) = db::get_lyrics(&conn, id).map_err(err)? {
                    return Ok(Some(l));
                }
            }
            db::track(&conn, id).map_err(err)?
        };
        let found = lyrics::find(&track, online);
        if let Some(l) = &found {
            let conn = db.0.lock().map_err(err)?;
            db::set_lyrics(&conn, id, l).map_err(err)?;
        }
        Ok(found)
    })
    .await
}

// ---------- Editar etiquetas y carátulas ----------

#[tauri::command]
async fn edit_tags(app: AppHandle, id: i64, tags: tags::TagEdit) -> Result<(), String> {
    blocking(move || {
        let db = app.state::<Db>();
        let path = db::track(&*db.0.lock().map_err(err)?, id).map_err(err)?.path;
        tags::write(&path, &tags)?;
        scan::rescan_one(&db.0, &path, &covers_dir(&app)?)
    })
    .await
}

#[tauri::command]
async fn search_covers(artist: String, album: String) -> Result<Vec<tags::CoverHit>, String> {
    blocking(move || tags::search_covers(&artist, &album)).await
}

/// Pone una carátula a varias canciones. `source` es una URL de Cover Art Archive o una ruta local.
#[tauri::command]
async fn set_cover(app: AppHandle, ids: Vec<i64>, source: String) -> Result<(), String> {
    blocking(move || {
        let bytes = if source.starts_with("https://") {
            tags::download(&source)?
        } else {
            std::fs::read(&source).map_err(err)?
        };
        let db = app.state::<Db>();
        let covers = covers_dir(&app)?;
        for id in ids {
            let path = db::track(&*db.0.lock().map_err(err)?, id).map_err(err)?.path;
            tags::set_cover(&path, &bytes)?;
            scan::rescan_one(&db.0, &path, &covers)?;
        }
        Ok(())
    })
    .await
}

// ---------- Archivos (tarjeta para compartir, grabaciones) ----------

fn pct_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' && i + 2 < b.len() + 0 && i + 2 <= b.len() - 1 {
            if let Ok(v) = u8::from_str_radix(&s[i + 1..i + 3], 16) {
                out.push(v);
                i += 3;
                continue;
            }
        }
        out.push(b[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

#[tauri::command]
fn save_file(request: Request<'_>) -> Result<(), String> {
    let path = request
        .headers()
        .get("x-path")
        .and_then(|v| v.to_str().ok())
        .map(pct_decode)
        .ok_or("Falta la ruta")?;
    let InvokeBody::Raw(data) = request.body() else { return Err("Se esperaban bytes".into()) };
    std::fs::write(path, data).map_err(err)
}

#[tauri::command]
fn rec_start(rec: State<rec::Recorder>, path: String, sample_rate: u32, channels: u16) -> Result<(), String> {
    rec.start(&path, sample_rate, channels)
}

#[tauri::command]
fn rec_append(rec: State<rec::Recorder>, request: Request<'_>) -> Result<(), String> {
    let InvokeBody::Raw(data) = request.body() else { return Err("Se esperaban bytes".into()) };
    rec.append(data)
}

#[tauri::command]
fn rec_stop(rec: State<rec::Recorder>) -> Result<u32, String> {
    rec.stop()
}

// ---------- Control desde el celular ----------

#[tauri::command]
fn remote_start(app: AppHandle, remote: State<remote::Remote>) -> Result<remote::RemoteInfo, String> {
    remote.start(&app)
}

#[tauri::command]
fn remote_stop(remote: State<remote::Remote>) {
    remote.stop();
}

#[tauri::command]
fn remote_update(remote: State<remote::Remote>, state: String, cover: Option<String>) {
    remote.update(state, cover);
}

// ---------- Discord ----------

#[tauri::command]
async fn discord_connect(app: AppHandle, app_id: String) -> Result<(), String> {
    blocking(move || app.state::<discord::Discord>().connect(&app_id)).await
}

#[tauri::command]
fn discord_disconnect(d: State<discord::Discord>) {
    d.disconnect();
}

#[tauri::command]
fn discord_update(
    d: State<discord::Discord>,
    title: String,
    artist: String,
    album: String,
    start: Option<i64>,
    end: Option<i64>,
) -> Result<(), String> {
    d.update(&title, &artist, &album, start, end)
}

#[tauri::command]
fn discord_clear(d: State<discord::Discord>) {
    d.clear();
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

            app.manage(watch::FolderWatch(Mutex::new(None)));
            app.manage(remote::Remote::default());
            app.manage(discord::Discord::default());
            app.manage(rec::Recorder::default());
            if let Some(dir) = db::get_setting(&conn, "music_dir") {
                allow_dir(handle, &dir);
                let _ = watch::start(handle, &handle.state::<watch::FolderWatch>(), &dir);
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
            set_key,
            set_replay_gain,
            record_play,
            get_plays,
            get_lyrics,
            edit_tags,
            search_covers,
            set_cover,
            save_file,
            rec_start,
            rec_append,
            rec_stop,
            remote_start,
            remote_stop,
            remote_update,
            discord_connect,
            discord_disconnect,
            discord_update,
            discord_clear,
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
