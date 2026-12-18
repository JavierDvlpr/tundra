use std::path::Path;

use rusqlite::{params, Connection, OptionalExtension, Row};
use serde::Serialize;

const SCHEMA: &str = "
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tracks (
    id           INTEGER PRIMARY KEY,
    path         TEXT NOT NULL UNIQUE,
    mtime        INTEGER NOT NULL,
    title        TEXT NOT NULL,
    artist       TEXT NOT NULL,
    album        TEXT NOT NULL,
    album_artist TEXT NOT NULL,
    track_no     INTEGER,
    disc_no      INTEGER,
    year         INTEGER,
    genre        TEXT,
    duration     REAL NOT NULL,
    cover        TEXT,
    added        INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS playlists (
    id      INTEGER PRIMARY KEY,
    name    TEXT NOT NULL,
    created INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS playlist_tracks (
    playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
    track_id    INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
    position    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pt ON playlist_tracks(playlist_id, position);
";

pub fn open(path: &Path) -> rusqlite::Result<Connection> {
    let conn = Connection::open(path)?;
    conn.execute_batch(SCHEMA)?;
    migrate(&conn)?;
    Ok(conn)
}

/// Columnas agregadas después de la primera versión.
fn migrate(conn: &Connection) -> rusqlite::Result<()> {
    let mut stmt = conn.prepare("SELECT name FROM pragma_table_info('tracks')")?;
    let cols: Vec<String> = stmt.query_map([], |r| r.get(0))?.collect::<Result<_, _>>()?;
    if !cols.iter().any(|c| c == "bpm") {
        conn.execute_batch(
            "ALTER TABLE tracks ADD COLUMN bpm REAL;
             ALTER TABLE tracks ADD COLUMN beat_offset REAL;",
        )?;
    }
    if !cols.iter().any(|c| c == "music_key") {
        conn.execute_batch(
            "ALTER TABLE tracks ADD COLUMN music_key TEXT;
             ALTER TABLE tracks ADD COLUMN replay_gain REAL;",
        )?;
    }
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS plays (
            track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
            ts       INTEGER NOT NULL,
            secs     REAL NOT NULL
         );
         CREATE INDEX IF NOT EXISTS idx_plays_ts ON plays(ts);
         CREATE TABLE IF NOT EXISTS lyrics_offset (
            track_id INTEGER PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE,
            ms       INTEGER NOT NULL
         );
         CREATE TABLE IF NOT EXISTS likes (
            track_id INTEGER PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE,
            ts       INTEGER NOT NULL
         );
         CREATE TABLE IF NOT EXISTS lyrics (
            track_id INTEGER PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE,
            synced   TEXT,
            plain    TEXT,
            source   TEXT NOT NULL
         );",
    )?;
    Ok(())
}

pub fn set_bpm(conn: &Connection, id: i64, bpm: f64, offset: f64) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE tracks SET bpm = ?1, beat_offset = ?2 WHERE id = ?3",
        params![bpm, offset, id],
    )?;
    Ok(())
}

pub fn now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

pub fn get_setting(conn: &Connection, key: &str) -> Option<String> {
    conn.query_row("SELECT value FROM settings WHERE key = ?1", [key], |r| r.get(0))
        .optional()
        .ok()
        .flatten()
}

pub fn set_setting(conn: &Connection, key: &str, value: &str) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![key, value],
    )?;
    Ok(())
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Track {
    pub id: i64,
    pub path: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub album_artist: String,
    pub track_no: Option<i64>,
    pub disc_no: Option<i64>,
    pub year: Option<i64>,
    pub genre: Option<String>,
    pub duration: f64,
    pub cover: Option<String>,
    pub added: i64,
    pub bpm: Option<f64>,
    pub beat_offset: Option<f64>,
    pub music_key: Option<String>,
    pub replay_gain: Option<f64>,
}

fn track_from_row(r: &Row) -> rusqlite::Result<Track> {
    Ok(Track {
        id: r.get("id")?,
        path: r.get("path")?,
        title: r.get("title")?,
        artist: r.get("artist")?,
        album: r.get("album")?,
        album_artist: r.get("album_artist")?,
        track_no: r.get("track_no")?,
        disc_no: r.get("disc_no")?,
        year: r.get("year")?,
        genre: r.get("genre")?,
        duration: r.get("duration")?,
        cover: r.get("cover")?,
        added: r.get("added")?,
        bpm: r.get("bpm")?,
        beat_offset: r.get("beat_offset")?,
        music_key: r.get("music_key")?,
        replay_gain: r.get("replay_gain")?,
    })
}

pub fn all_tracks(conn: &Connection) -> rusqlite::Result<Vec<Track>> {
    let mut stmt = conn.prepare(
        "SELECT * FROM tracks
         ORDER BY album_artist COLLATE NOCASE, album COLLATE NOCASE,
                  COALESCE(disc_no, 1), COALESCE(track_no, 9999), title COLLATE NOCASE",
    )?;
    let rows = stmt.query_map([], track_from_row)?;
    rows.collect()
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Playlist {
    pub id: i64,
    pub name: String,
    pub count: i64,
}

pub fn list_playlists(conn: &Connection) -> rusqlite::Result<Vec<Playlist>> {
    let mut stmt = conn.prepare(
        "SELECT p.id, p.name, COUNT(pt.track_id)
         FROM playlists p LEFT JOIN playlist_tracks pt ON pt.playlist_id = p.id
         GROUP BY p.id ORDER BY p.created",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(Playlist { id: r.get(0)?, name: r.get(1)?, count: r.get(2)? })
    })?;
    rows.collect()
}

pub fn create_playlist(conn: &Connection, name: &str) -> rusqlite::Result<i64> {
    conn.execute(
        "INSERT INTO playlists (name, created) VALUES (?1, ?2)",
        params![name, now()],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn rename_playlist(conn: &Connection, id: i64, name: &str) -> rusqlite::Result<()> {
    conn.execute("UPDATE playlists SET name = ?1 WHERE id = ?2", params![name, id])?;
    Ok(())
}

pub fn delete_playlist(conn: &Connection, id: i64) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM playlists WHERE id = ?1", [id])?;
    Ok(())
}

pub fn playlist_track_ids(conn: &Connection, id: i64) -> rusqlite::Result<Vec<i64>> {
    let mut stmt = conn.prepare(
        "SELECT track_id FROM playlist_tracks WHERE playlist_id = ?1 ORDER BY position",
    )?;
    let rows = stmt.query_map([id], |r| r.get(0))?;
    rows.collect()
}

pub fn add_to_playlist(conn: &mut Connection, id: i64, track_ids: &[i64]) -> rusqlite::Result<()> {
    let tx = conn.transaction()?;
    let mut pos: i64 = tx.query_row(
        "SELECT COALESCE(MAX(position), -1) FROM playlist_tracks WHERE playlist_id = ?1",
        [id],
        |r| r.get(0),
    )?;
    for t in track_ids {
        pos += 1;
        tx.execute(
            "INSERT INTO playlist_tracks (playlist_id, track_id, position) VALUES (?1, ?2, ?3)",
            params![id, t, pos],
        )?;
    }
    tx.commit()
}

/// Quita la canción que está en la posición `index` (0 = primera) y renumera el resto.
pub fn remove_from_playlist(conn: &mut Connection, id: i64, index: i64) -> rusqlite::Result<()> {
    let ids = playlist_track_ids(conn, id)?;
    let tx = conn.transaction()?;
    tx.execute("DELETE FROM playlist_tracks WHERE playlist_id = ?1", [id])?;
    let mut pos = 0;
    for (i, t) in ids.iter().enumerate() {
        if i as i64 == index {
            continue;
        }
        tx.execute(
            "INSERT INTO playlist_tracks (playlist_id, track_id, position) VALUES (?1, ?2, ?3)",
            params![id, t, pos],
        )?;
        pos += 1;
    }
    tx.commit()
}

pub fn track(conn: &Connection, id: i64) -> rusqlite::Result<Track> {
    conn.query_row("SELECT * FROM tracks WHERE id = ?1", [id], track_from_row)
}

pub fn set_key(conn: &Connection, id: i64, key: &str) -> rusqlite::Result<()> {
    conn.execute("UPDATE tracks SET music_key = ?1 WHERE id = ?2", params![key, id])?;
    Ok(())
}

// ---------- Historial ----------

pub fn record_play(conn: &Connection, id: i64, secs: f64) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT INTO plays (track_id, ts, secs) VALUES (?1, ?2, ?3)",
        params![id, now(), secs],
    )?;
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Play {
    pub track_id: i64,
    pub ts: i64,
    pub secs: f64,
}

/// Todas las reproducciones desde `since` (segundos Unix). 0 = todas.
pub fn plays_since(conn: &Connection, since: i64) -> rusqlite::Result<Vec<Play>> {
    let mut stmt = conn.prepare("SELECT track_id, ts, secs FROM plays WHERE ts >= ?1 ORDER BY ts")?;
    let rows = stmt.query_map([since], |r| {
        Ok(Play { track_id: r.get(0)?, ts: r.get(1)?, secs: r.get(2)? })
    })?;
    rows.collect()
}

// ---------- Letras ----------

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Lyrics {
    pub synced: Option<String>,
    pub plain: Option<String>,
    pub source: String,
}

pub fn get_lyrics(conn: &Connection, id: i64) -> rusqlite::Result<Option<Lyrics>> {
    conn.query_row(
        "SELECT synced, plain, source FROM lyrics WHERE track_id = ?1",
        [id],
        |r| Ok(Lyrics { synced: r.get(0)?, plain: r.get(1)?, source: r.get(2)? }),
    )
    .optional()
}

pub fn set_lyrics(conn: &Connection, id: i64, l: &Lyrics) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT INTO lyrics (track_id, synced, plain, source) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(track_id) DO UPDATE SET synced = excluded.synced, plain = excluded.plain, source = excluded.source",
        params![id, l.synced, l.plain, l.source],
    )?;
    Ok(())
}

/// Desfase de la letra (ms). Positivo = la letra aparece más tarde.
pub fn lyrics_offset(conn: &Connection, id: i64) -> i64 {
    conn.query_row("SELECT ms FROM lyrics_offset WHERE track_id = ?1", [id], |r| r.get(0)).unwrap_or(0)
}

pub fn set_lyrics_offset(conn: &Connection, id: i64, ms: i64) -> rusqlite::Result<()> {
    if ms == 0 {
        conn.execute("DELETE FROM lyrics_offset WHERE track_id = ?1", [id])?;
    } else {
        conn.execute(
            "INSERT INTO lyrics_offset (track_id, ms) VALUES (?1, ?2) ON CONFLICT(track_id) DO UPDATE SET ms = excluded.ms",
            params![id, ms],
        )?;
    }
    Ok(())
}

pub fn set_replay_gain(conn: &Connection, id: i64, db: f64) -> rusqlite::Result<()> {
    conn.execute("UPDATE tracks SET replay_gain = ?1 WHERE id = ?2", params![db, id])?;
    Ok(())
}

// ---------- Me gusta ----------

pub fn likes(conn: &Connection) -> rusqlite::Result<Vec<i64>> {
    let mut stmt = conn.prepare("SELECT track_id FROM likes ORDER BY ts DESC")?;
    let rows = stmt.query_map([], |r| r.get(0))?;
    rows.collect()
}

pub fn set_like(conn: &Connection, id: i64, liked: bool) -> rusqlite::Result<()> {
    if liked {
        conn.execute("INSERT OR IGNORE INTO likes (track_id, ts) VALUES (?1, ?2)", params![id, now()])?;
    } else {
        conn.execute("DELETE FROM likes WHERE track_id = ?1", [id])?;
    }
    Ok(())
}
