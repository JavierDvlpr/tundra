use std::collections::hash_map::DefaultHasher;
use std::collections::{HashMap, HashSet};
use std::hash::{Hash, Hasher};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use lofty::file::{AudioFile, TaggedFileExt};
use lofty::picture::{MimeType, PictureType};
use lofty::probe::Probe;
use lofty::tag::{Accessor, ItemKey};
use rusqlite::{params, Connection};
use serde::Serialize;
use tauri::{AppHandle, Emitter};
use walkdir::WalkDir;

use crate::db;

const EXTENSIONS: &[&str] = &["mp3", "flac", "m4a", "aac", "ogg", "opus", "wav"];
/// Valores guardados cuando falta la etiqueta; la interfaz los traduce.
pub const UNKNOWN_ARTIST: &str = "Unknown Artist";
pub const UNKNOWN_ALBUM: &str = "Unknown Album";
const FOLDER_COVERS: &[&str] = &["cover", "folder", "front", "album", "portada"];

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanResult {
    pub total: usize,
    pub added: usize,
    pub updated: usize,
    pub removed: usize,
}

#[derive(Serialize, Clone)]
struct Progress {
    done: usize,
    total: usize,
}

struct Meta {
    title: String,
    artist: String,
    album: String,
    album_artist: String,
    track_no: Option<u32>,
    disc_no: Option<u32>,
    year: Option<u32>,
    genre: Option<String>,
    duration: f64,
    cover: Option<String>,
    replay_gain: Option<f64>,
}

fn mtime(path: &Path) -> i64 {
    std::fs::metadata(path)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

fn is_audio(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| EXTENSIONS.contains(&e.to_ascii_lowercase().as_str()))
        .unwrap_or(false)
}

fn clean(s: Option<std::borrow::Cow<str>>) -> Option<String> {
    s.map(|v| v.trim().to_string()).filter(|v| !v.is_empty())
}

fn parse_year(s: &str) -> Option<u32> {
    let digits: String = s.chars().take_while(|c| c.is_ascii_digit()).collect();
    digits.parse().ok().filter(|y| *y > 0)
}

/// Busca una imagen tipo cover.jpg en la carpeta del archivo.
fn folder_cover(dir: &Path) -> Option<String> {
    let entries = std::fs::read_dir(dir).ok()?;
    for entry in entries.flatten() {
        let p = entry.path();
        let stem = p.file_stem().and_then(|s| s.to_str()).unwrap_or("").to_lowercase();
        let ext = p.extension().and_then(|s| s.to_str()).unwrap_or("").to_lowercase();
        if FOLDER_COVERS.contains(&stem.as_str()) && matches!(ext.as_str(), "jpg" | "jpeg" | "png" | "webp") {
            return Some(p.to_string_lossy().into_owned());
        }
    }
    None
}

fn read_meta(
    path: &Path,
    covers_dir: &Path,
    cover_cache: &mut HashMap<u64, Option<String>>,
) -> Option<Meta> {
    let tagged = Probe::open(path).ok()?.read().ok()?;
    let duration = tagged.properties().duration().as_secs_f64();
    let tag = tagged.primary_tag().or_else(|| tagged.first_tag());

    let file_stem = path
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_default();

    let (mut title, mut artist, mut album, mut album_artist) = (None, None, None, None);
    let (mut track_no, mut disc_no, mut year, mut genre) = (None, None, None, None);
    let mut replay_gain = None;
    if let Some(t) = tag {
        title = clean(t.title());
        artist = clean(t.artist());
        album = clean(t.album());
        album_artist = t.get_string(&ItemKey::AlbumArtist).map(str::trim).filter(|s| !s.is_empty()).map(String::from);
        track_no = t.track();
        disc_no = t.disk();
        genre = clean(t.genre());
        year = t
            .get_string(&ItemKey::RecordingDate)
            .or_else(|| t.get_string(&ItemKey::Year))
            .and_then(parse_year);
        // "−6.48 dB" → -6.48
        replay_gain = t.get_string(&ItemKey::ReplayGainTrackGain).and_then(|g| {
            let n: String = g.replace('\u{2212}', "-").chars().filter(|c| c.is_ascii_digit() || *c == '.' || *c == '-' || *c == '+').collect();
            n.parse::<f64>().ok()
        });
    }

    let artist = artist.unwrap_or_else(|| UNKNOWN_ARTIST.into());
    let album = album.unwrap_or_else(|| UNKNOWN_ALBUM.into());
    let album_artist = album_artist.unwrap_or_else(|| artist.clone());

    // Una carátula por álbum (o por carpeta si no tiene álbum).
    let mut h = DefaultHasher::new();
    album_artist.to_lowercase().hash(&mut h);
    album.to_lowercase().hash(&mut h);
    if album == UNKNOWN_ALBUM {
        path.parent().hash(&mut h);
    }
    let key = h.finish();

    let cover = cover_cache
        .entry(key)
        .or_insert_with(|| {
            let embedded = tag.and_then(|t| {
                let pics = t.pictures();
                pics.iter()
                    .find(|p| p.pic_type() == PictureType::CoverFront)
                    .or_else(|| pics.first())
            });
            if let Some(pic) = embedded {
                let ext = match pic.mime_type() {
                    Some(MimeType::Png) => "png",
                    _ => "jpg",
                };
                let out = covers_dir.join(format!("{key:016x}.{ext}"));
                if out.exists() || std::fs::write(&out, pic.data()).is_ok() {
                    return Some(out.to_string_lossy().into_owned());
                }
            }
            path.parent().and_then(folder_cover)
        })
        .clone();

    Some(Meta {
        title: title.unwrap_or(file_stem),
        artist,
        album,
        album_artist,
        track_no,
        disc_no,
        year,
        genre,
        duration,
        cover,
        replay_gain,
    })
}

pub fn scan(
    app: &AppHandle,
    db: &Mutex<Connection>,
    root: &str,
    covers_dir: &PathBuf,
) -> Result<ScanResult, String> {
    let files: Vec<PathBuf> = WalkDir::new(root)
        .follow_links(true)
        .into_iter()
        .filter_map(Result::ok)
        .filter(|e| e.file_type().is_file() && is_audio(e.path()))
        .map(|e| e.into_path())
        .collect();
    let total = files.len();

    let known: HashMap<String, i64> = {
        let conn = db.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn.prepare("SELECT path, mtime FROM tracks").map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?)))
            .map_err(|e| e.to_string())?;
        rows.filter_map(Result::ok).collect()
    };

    let mut seen = HashSet::new();
    let mut cover_cache = HashMap::new();
    let mut pending: Vec<(String, i64, Meta)> = Vec::new();
    let (mut added, mut updated) = (0, 0);

    for (i, file) in files.iter().enumerate() {
        let path = file.to_string_lossy().into_owned();
        let mt = mtime(file);
        seen.insert(path.clone());

        match known.get(&path) {
            Some(old) if *old == mt => {}
            prev => {
                if let Some(meta) = read_meta(file, covers_dir, &mut cover_cache) {
                    if prev.is_some() { updated += 1 } else { added += 1 }
                    pending.push((path, mt, meta));
                }
            }
        }

        if i % 25 == 0 || i + 1 == total {
            let _ = app.emit("scan-progress", Progress { done: i + 1, total });
        }
    }

    let mut conn = db.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    let now = db::now();
    for (path, mt, m) in &pending {
        tx.execute(
            "INSERT INTO tracks (path, mtime, title, artist, album, album_artist, track_no, disc_no,
                                 year, genre, duration, cover, added, replay_gain)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)
             ON CONFLICT(path) DO UPDATE SET
                mtime = excluded.mtime, title = excluded.title, artist = excluded.artist,
                album = excluded.album, album_artist = excluded.album_artist,
                track_no = excluded.track_no, disc_no = excluded.disc_no, year = excluded.year,
                genre = excluded.genre, duration = excluded.duration, cover = excluded.cover,
                replay_gain = excluded.replay_gain",
            params![
                path, mt, m.title, m.artist, m.album, m.album_artist, m.track_no, m.disc_no,
                m.year, m.genre, m.duration, m.cover, now, m.replay_gain
            ],
        )
        .map_err(|e| e.to_string())?;
    }

    let removed_paths: Vec<&String> = known.keys().filter(|p| !seen.contains(*p)).collect();
    for p in &removed_paths {
        tx.execute("DELETE FROM tracks WHERE path = ?1", [p]).map_err(|e| e.to_string())?;
    }
    tx.commit().map_err(|e| e.to_string())?;

    Ok(ScanResult { total, added, updated, removed: removed_paths.len() })
}

/// Vuelve a leer un solo archivo (después de editar sus etiquetas o su carátula).
pub fn rescan_one(db: &Mutex<Connection>, path: &str, covers_dir: &Path) -> Result<(), String> {
    let file = Path::new(path);
    // Borrar la carátula en caché de ese álbum para que se vuelva a extraer.
    {
        let conn = db.lock().map_err(|e| e.to_string())?;
        let old: Option<String> = conn
            .query_row("SELECT cover FROM tracks WHERE path = ?1", [path], |r| r.get(0))
            .ok()
            .flatten();
        if let Some(c) = old {
            if Path::new(&c).starts_with(covers_dir) {
                let _ = std::fs::remove_file(&c);
            }
        }
    }
    let mut cache = HashMap::new();
    let m = read_meta(file, covers_dir, &mut cache).ok_or("No se pudo leer el archivo")?;
    let conn = db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE tracks SET mtime = ?2, title = ?3, artist = ?4, album = ?5, album_artist = ?6,
            track_no = ?7, disc_no = ?8, year = ?9, genre = ?10, duration = ?11, cover = ?12,
            replay_gain = ?13
         WHERE path = ?1",
        params![
            path, mtime(file), m.title, m.artist, m.album, m.album_artist, m.track_no, m.disc_no,
            m.year, m.genre, m.duration, m.cover, m.replay_gain
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}
