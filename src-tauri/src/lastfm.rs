//! Scrobbling a Last.fm. Cada persona usa su propia clave de API (gratis), así
//! no hay ningún secreto guardado en el código abierto de Tundra.

use rusqlite::{params, Connection};
use serde::Serialize;
use serde_json::Value;
use std::collections::BTreeMap;

use crate::db;
use crate::net::agent;

const API: &str = "https://ws.audioscrobbler.com/2.0/";

pub struct Creds {
    pub key: String,
    pub secret: String,
    pub sk: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    pub has_key: bool,
    pub user: Option<String>,
    pub pending: i64,
}

#[derive(Clone)]
pub struct Scrobble {
    pub artist: String,
    pub title: String,
    pub album: String,
    pub duration: i64,
    pub ts: i64,
}

pub fn migrate(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS scrobble_queue (
            id INTEGER PRIMARY KEY,
            artist TEXT NOT NULL, title TEXT NOT NULL, album TEXT NOT NULL,
            duration INTEGER NOT NULL, ts INTEGER NOT NULL
         );",
    )
}

pub fn creds(conn: &Connection) -> Option<Creds> {
    Some(Creds {
        key: db::get_setting(conn, "lastfm_key").filter(|s| !s.is_empty())?,
        secret: db::get_setting(conn, "lastfm_secret").filter(|s| !s.is_empty())?,
        sk: db::get_setting(conn, "lastfm_sk").filter(|s| !s.is_empty()),
    })
}

pub fn status(conn: &Connection) -> Status {
    let c = creds(conn);
    Status {
        has_key: c.is_some(),
        user: c.and_then(|c| c.sk).and_then(|_| db::get_setting(conn, "lastfm_user")),
        pending: conn.query_row("SELECT COUNT(*) FROM scrobble_queue", [], |r| r.get(0)).unwrap_or(0),
    }
}

/// Firma de Last.fm: md5 de los parámetros ordenados + el secreto.
fn sign(p: &BTreeMap<String, String>, secret: &str) -> String {
    let mut s = String::new();
    for (k, v) in p {
        if k != "format" && k != "callback" {
            s.push_str(k);
            s.push_str(v);
        }
    }
    s.push_str(secret);
    format!("{:x}", md5::compute(s.as_bytes()))
}

fn call(c: &Creds, method: &str, mut p: BTreeMap<String, String>, post: bool) -> Result<Value, String> {
    p.insert("method".into(), method.into());
    p.insert("api_key".into(), c.key.clone());
    if let Some(sk) = &c.sk {
        p.insert("sk".into(), sk.clone());
    }
    let sig = sign(&p, &c.secret);
    p.insert("api_sig".into(), sig);
    p.insert("format".into(), "json".into());
    let a = agent();
    let res = if post {
        a.post(API).send_form(p.iter().map(|(k, v)| (k.as_str(), v.as_str())))
    } else {
        let mut r = a.get(API);
        for (k, v) in &p {
            r = r.query(k, v);
        }
        r.call()
    };
    let v: Value = match res {
        Ok(mut r) => r.body_mut().read_json().map_err(|e| e.to_string())?,
        Err(ureq::Error::StatusCode(code)) => return Err(format!("Last.fm respondió {code}")),
        Err(e) => return Err(e.to_string()),
    };
    if let Some(e) = v.get("error") {
        let msg = v.get("message").and_then(|m| m.as_str()).unwrap_or("");
        return Err(format!("Last.fm {e}: {msg}"));
    }
    Ok(v)
}

/// Paso 1: pide un token y devuelve la página donde la persona da permiso.
pub fn auth_start(c: &Creds) -> Result<(String, String), String> {
    let v = call(&Creds { sk: None, ..clone(c) }, "auth.getToken", BTreeMap::new(), false)?;
    let token = v.get("token").and_then(|t| t.as_str()).ok_or("Sin token")?.to_string();
    let url = format!("https://www.last.fm/api/auth/?api_key={}&token={}", c.key, token);
    Ok((token, url))
}

/// Paso 2: con el permiso dado, pide la sesión.
pub fn auth_finish(c: &Creds, token: &str) -> Result<(String, String), String> {
    let mut p = BTreeMap::new();
    p.insert("token".to_string(), token.to_string());
    let v = call(&Creds { sk: None, ..clone(c) }, "auth.getSession", p, false)?;
    let s = v.get("session").ok_or("Sin sesión")?;
    let key = s.get("key").and_then(|k| k.as_str()).ok_or("Sin sesión")?.to_string();
    let name = s.get("name").and_then(|k| k.as_str()).unwrap_or("").to_string();
    Ok((key, name))
}

fn clone(c: &Creds) -> Creds {
    Creds { key: c.key.clone(), secret: c.secret.clone(), sk: c.sk.clone() }
}

pub fn now_playing(c: &Creds, s: &Scrobble) -> Result<(), String> {
    let mut p = BTreeMap::new();
    p.insert("artist".to_string(), s.artist.clone());
    p.insert("track".to_string(), s.title.clone());
    if !s.album.is_empty() {
        p.insert("album".to_string(), s.album.clone());
    }
    if s.duration > 0 {
        p.insert("duration".to_string(), s.duration.to_string());
    }
    call(c, "track.updateNowPlaying", p, true).map(|_| ())
}

/// Envía hasta 50 escuchas en un solo pedido.
fn send_batch(c: &Creds, list: &[Scrobble]) -> Result<(), String> {
    let mut p = BTreeMap::new();
    for (i, s) in list.iter().enumerate() {
        p.insert(format!("artist[{i}]"), s.artist.clone());
        p.insert(format!("track[{i}]"), s.title.clone());
        p.insert(format!("timestamp[{i}]"), s.ts.to_string());
        if !s.album.is_empty() {
            p.insert(format!("album[{i}]"), s.album.clone());
        }
        if s.duration > 0 {
            p.insert(format!("duration[{i}]"), s.duration.to_string());
        }
    }
    call(c, "track.scrobble", p, true).map(|_| ())
}

pub fn enqueue(conn: &Connection, s: &Scrobble) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT INTO scrobble_queue (artist, title, album, duration, ts) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![s.artist, s.title, s.album, s.duration, s.ts],
    )?;
    Ok(())
}

pub fn pending(conn: &Connection) -> rusqlite::Result<Vec<(i64, Scrobble)>> {
    let mut st = conn.prepare("SELECT id, artist, title, album, duration, ts FROM scrobble_queue ORDER BY ts LIMIT 50")?;
    let rows = st.query_map([], |r| {
        Ok((r.get(0)?, Scrobble { artist: r.get(1)?, title: r.get(2)?, album: r.get(3)?, duration: r.get(4)?, ts: r.get(5)? }))
    })?;
    rows.collect()
}

pub fn send_pending(c: &Creds, batch: &[(i64, Scrobble)]) -> Result<(), String> {
    let list: Vec<Scrobble> = batch.iter().map(|(_, s)| s.clone()).collect();
    send_batch(c, &list)
}

pub fn remove(conn: &Connection, ids: &[i64]) -> rusqlite::Result<()> {
    for id in ids {
        conn.execute("DELETE FROM scrobble_queue WHERE id = ?1", [id])?;
    }
    Ok(())
}
