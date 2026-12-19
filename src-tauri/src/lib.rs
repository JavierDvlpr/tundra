mod db;
mod discord;
mod lyrics;
mod net;
mod rec;
mod remote;
mod scan;
mod lastfm;
mod tags;
mod update;
mod tray;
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
fn music_labels(db: State<Db>, value: Option<String>) -> Result<String,String> {
    let conn=db.0.lock().map_err(err)?;
    if let Some(v)=value {
        db::set_setting(&conn,"music_labels",&v).map_err(err)?;
        return Ok(v)
    }
    Ok(db::get_setting(&conn,"music_labels").unwrap_or_else(||"{}".into()))
}

#[tauri::command]
async fn genre_tags(artist:String,title:String,duration:f64)->Result<Vec<String>,String>{
    blocking(move || tags::genre_tags(artist,title,duration)).await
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
fn get_likes(db: State<Db>) -> Result<Vec<i64>, String> {
    let conn = db.0.lock().map_err(err)?;
    db::likes(&conn).map_err(err)
}

#[tauri::command]
fn set_like(db: State<Db>, id: i64, liked: bool) -> Result<(), String> {
    let conn = db.0.lock().map_err(err)?;
    db::set_like(&conn, id, liked).map_err(err)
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
fn lyrics_offset(db: State<Db>, id: i64) -> Result<i64, String> {
    let conn = db.0.lock().map_err(err)?;
    Ok(db::lyrics_offset(&conn, id))
}

#[tauri::command]
fn set_lyrics_offset(db: State<Db>, id: i64, ms: i64) -> Result<(), String> {
    let conn = db.0.lock().map_err(err)?;
    db::set_lyrics_offset(&conn, id, ms).map_err(err)
}

/// Guarda una letra pegada o sincronizada a mano. Si tiene tiempos, también la
/// deja como .lrc junto a la canción (así la encuentran otros reproductores).
#[tauri::command]
fn save_lyrics(db: State<Db>, id: i64, text: String) -> Result<db::Lyrics, String> {
    let text = text.replace("\r\n", "\n").trim().to_string();
    let ttml = text.contains("<tt ") || text.contains("<tt>") || text.contains("<tt:tt");
    let synced = ttml || text.lines().any(|l| {
        let l = l.trim_start();
        l.starts_with('[') && l[1..].chars().next().is_some_and(|c| c.is_ascii_digit()) && l.contains(':')
    });
    let l = db::Lyrics {
        synced: synced.then(|| text.clone()),
        plain: (!synced && !text.is_empty()).then(|| text.clone()),
        source: "manual".into(),
    };
    let conn = db.0.lock().map_err(err)?;
    db::set_lyrics(&conn, id, &l).map_err(err)?;
    db::set_lyrics_offset(&conn, id, 0).map_err(err)?;
    if synced && !ttml {
        if let Ok(t) = db::track(&conn, id) {
            let lrc = std::path::Path::new(&t.path).with_extension("lrc");
            let _ = std::fs::write(lrc, format!("{text}\n"));
        }
    }
    Ok(l)
}

#[tauri::command]
async fn get_lyrics(app: AppHandle, id: i64, online: bool, refresh: bool) -> Result<Option<db::Lyrics>, String> {
    blocking(move || {
        let db = app.state::<Db>();
        let track = {
            let conn = db.0.lock().map_err(err)?;
            let track = db::track(&conn, id).map_err(err)?;
            if !refresh {
                if let Some(l) = db::get_lyrics(&conn, id).map_err(err)? {
                    // Una letra guardada sin tiempos no tapa un .lrc que se agregó después.
                    let upgradable = l.synced.is_none()
                        && l.source != "manual"
                        && l.source != "instrumental"
                        && lyrics::has_synced_sidecar(&track);
                    if !upgradable {
                        return Ok(Some(l));
                    }
                }
            }
            track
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

/// Lee un archivo de texto (playlists para importar).
#[tauri::command]
fn read_text(path: String) -> Result<String, String> {
    let bytes = std::fs::read(&path).map_err(err)?;
    // UTF-16 con BOM (algunos .m3u de Windows) o UTF-8.
    if bytes.starts_with(&[0xFF, 0xFE]) {
        let u: Vec<u16> = bytes[2..].chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect();
        return Ok(String::from_utf16_lossy(&u));
    }
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

/// Muestra el archivo seleccionado en el Explorador de Windows.
#[tauri::command]
fn reveal_file(path: String) -> Result<(), String> {
    #[cfg(windows)]
    {
        std::process::Command::new("explorer").arg(format!("/select,{path}")).spawn().map_err(err)?;
    }
    #[cfg(not(windows))]
    {
        let dir = std::path::Path::new(&path).parent().map(|p| p.to_path_buf()).unwrap_or_default();
        std::process::Command::new("xdg-open").arg(dir).spawn().map_err(err)?;
    }
    Ok(())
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

#[tauri::command]
fn remote_party(remote: State<remote::Remote>, on: bool) {
    remote.set_party(on);
}

#[tauri::command]
fn remote_catalog(remote: State<remote::Remote>, json: String) {
    remote.set_catalog(json);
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

#[tauri::command]
fn tray_update(app: AppHandle, tooltip: String, labels: Vec<String>) -> Result<(), String> {
    tray::update(&app, &tooltip, &labels).map_err(err)
}

#[tauri::command]
fn set_close_to_tray(state: State<tray::CloseToTray>, on: bool) {
    state.set(on);
}

// ---------- Last.fm ----------

fn open_url(url: &str) -> Result<(), String> {
    if !url.starts_with("https://") {
        return Err("URL no permitida".into());
    }
    #[cfg(windows)]
    std::process::Command::new("explorer").arg(url).spawn().map_err(err)?;
    #[cfg(not(windows))]
    std::process::Command::new("xdg-open").arg(url).spawn().map_err(err)?;
    Ok(())
}

#[tauri::command]
fn open_link(url: String) -> Result<(), String> {
    open_url(&url)
}

fn with_db<T>(app: &AppHandle, f: impl FnOnce(&Connection) -> Result<T, String>) -> Result<T, String> {
    let db = app.state::<Db>();
    let conn = db.0.lock().map_err(err)?;
    f(&conn)
}

#[tauri::command]
fn lastfm_status(db: State<Db>) -> Result<lastfm::Status, String> {
    let conn = db.0.lock().map_err(err)?;
    Ok(lastfm::status(&conn))
}

#[tauri::command]
fn lastfm_set_keys(db: State<Db>, key: String, secret: String) -> Result<(), String> {
    let conn = db.0.lock().map_err(err)?;
    db::set_setting(&conn, "lastfm_key", key.trim()).map_err(err)?;
    db::set_setting(&conn, "lastfm_secret", secret.trim()).map_err(err)?;
    db::set_setting(&conn, "lastfm_sk", "").map_err(err)?;
    Ok(())
}

#[tauri::command]
async fn lastfm_auth_start(app: AppHandle) -> Result<String, String> {
    blocking(move || {
        let c = with_db(&app, |c| lastfm::creds(c).ok_or_else(|| "Falta la clave de API".to_string()))?;
        let (token, url) = lastfm::auth_start(&c)?;
        open_url(&url)?;
        Ok(token)
    })
    .await
}

#[tauri::command]
async fn lastfm_auth_finish(app: AppHandle, token: String) -> Result<String, String> {
    blocking(move || {
        let c = with_db(&app, |c| lastfm::creds(c).ok_or_else(|| "Falta la clave de API".to_string()))?;
        let (sk, user) = lastfm::auth_finish(&c, &token)?;
        with_db(&app, |conn| {
            db::set_setting(conn, "lastfm_sk", &sk).map_err(err)?;
            db::set_setting(conn, "lastfm_user", &user).map_err(err)
        })?;
        Ok(user)
    })
    .await
}

#[tauri::command]
fn lastfm_logout(db: State<Db>) -> Result<(), String> {
    let conn = db.0.lock().map_err(err)?;
    db::set_setting(&conn, "lastfm_sk", "").map_err(err)?;
    db::set_setting(&conn, "lastfm_user", "").map_err(err)
}

#[tauri::command]
async fn lastfm_now_playing(app: AppHandle, artist: String, title: String, album: String, duration: i64) -> Result<(), String> {
    blocking(move || {
        let Some(c) = with_db(&app, |c| Ok(lastfm::creds(c)))?.filter(|c| c.sk.is_some()) else { return Ok(()) };
        lastfm::now_playing(&c, &lastfm::Scrobble { artist, title, album, duration, ts: 0 })
    })
    .await
}

/// Guarda la escucha y envía todo lo pendiente. Si no hay internet, queda en cola.
#[tauri::command]
async fn lastfm_scrobble(app: AppHandle, artist: String, title: String, album: String, duration: i64, ts: i64) -> Result<(), String> {
    blocking(move || {
        let creds = with_db(&app, |c| {
            let creds = lastfm::creds(c).filter(|c| c.sk.is_some());
            if creds.is_some() {
                lastfm::enqueue(c, &lastfm::Scrobble { artist, title, album, duration, ts }).map_err(err)?;
            }
            Ok(creds)
        })?;
        let Some(c) = creds else { return Ok(()) };
        loop {
            let batch = with_db(&app, |conn| lastfm::pending(conn).map_err(err))?;
            if batch.is_empty() {
                return Ok(());
            }
            lastfm::send_pending(&c, &batch)?;
            let ids: Vec<i64> = batch.iter().map(|(id, _)| *id).collect();
            with_db(&app, |conn| lastfm::remove(conn, &ids).map_err(err))?;
        }
    })
    .await
}

// ---------- Actualizaciones ----------

#[tauri::command]
async fn check_update(app: AppHandle, repo: String) -> Result<Option<update::UpdateInfo>, String> {
    let current = app.package_info().version.to_string();
    blocking(move || update::check(&repo, &current)).await
}

#[tauri::command]
async fn install_update(app: AppHandle, url: String) -> Result<(), String> {
    let path = blocking(move || update::download(&url)).await?;
    std::process::Command::new(&path).spawn().map_err(err)?;
    app.exit(0);
    Ok(())
}

#[tauri::command]
fn app_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
async fn floating_lyrics(app: AppHandle, show: bool) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("lyrics") {
        if show { window.show().map_err(err)?; } else { window.close().map_err(err)?; }
    } else if show {
        tauri::WebviewWindowBuilder::new(&app, "lyrics", tauri::WebviewUrl::App("index.html?overlay=lyrics".into()))
            .title("Tundra · Lyrics")
            .inner_size(620., 154.)
            .min_inner_size(300., 108.)
            .center()
            .always_on_top(true)
            .decorations(false)
            .transparent(true)
            .shadow(false)
            .skip_taskbar(true)
            .build().map_err(err)?;
    }
    Ok(())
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
            app.manage(tray::CloseToTray::default());
            if let Err(e) = tray::create(handle) {
                eprintln!("bandeja: {e}");
            }
            if let Some(dir) = db::get_setting(&conn, "music_dir") {
                allow_dir(handle, &dir);
                let _ = watch::start(handle, &handle.state::<watch::FolderWatch>(), &dir);
            }
            if let Ok(covers) = covers_dir(handle) {
                allow_dir(handle, &covers.to_string_lossy());
            }

            lastfm::migrate(&conn)?;
            app.manage(Db(Mutex::new(conn)));
            Ok(())
        })
        .on_window_event(|window, event| {
            if matches!(event, tauri::WindowEvent::Destroyed) {
                use tauri::Emitter;
                if window.label() == "lyrics" {
                    let _ = window.app_handle().emit_to("main", "lyrics-closed", ());
                } else if window.label() == "main" {
                    if let Some(overlay) = window.app_handle().get_webview_window("lyrics") {
                        let _ = overlay.close();
                    }
                }
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" && window.app_handle().state::<tray::CloseToTray>().get() {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            floating_lyrics,
            music_labels, genre_tags,
            get_settings,
            set_music_dir,
            scan_library,
            get_tracks,
            set_bpm,
            set_key,
            set_replay_gain,
            get_likes,
            set_like,
            record_play,
            get_plays,
            get_lyrics,
            edit_tags,
            search_covers,
            set_cover,
            save_file,
            read_text,
            lyrics_offset,
            set_lyrics_offset,
            save_lyrics,
            open_link,
            lastfm_status,
            lastfm_set_keys,
            lastfm_auth_start,
            lastfm_auth_finish,
            lastfm_logout,
            lastfm_now_playing,
            lastfm_scrobble,
            check_update,
            install_update,
            app_version,
            reveal_file,
            rec_start,
            rec_append,
            rec_stop,
            remote_start,
            remote_stop,
            remote_update,
            remote_party,
            remote_catalog,
            discord_connect,
            discord_disconnect,
            discord_update,
            discord_clear,
            tray_update,
            set_close_to_tray,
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
