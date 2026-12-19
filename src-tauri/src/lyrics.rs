use std::path::Path;

use lofty::file::TaggedFileExt;
use lofty::probe::Probe;
use lofty::tag::ItemKey;
use serde::Deserialize;

use crate::db::{Lyrics, Track};
use crate::net::agent;

/// ¿Hay un .lrc o .ttml con texto al lado de la canción?
pub fn has_synced_sidecar(t: &Track) -> bool {
    let path = Path::new(&t.path);
    ["lrc", "ttml"].iter().any(|ext| {
        std::fs::metadata(path.with_extension(ext)).map(|m| m.len() > 8).unwrap_or(false)
    })
}

/// Busca letras en este orden: archivo .lrc al lado de la canción, letra dentro del
/// archivo, y (si `online`) LRCLIB, una base de datos gratuita y abierta.
pub fn find(t: &Track, online: bool) -> Option<Lyrics> {
    let path = Path::new(&t.path);

    for ext in ["lrc", "ttml", "txt"] {
        let sidecar = path.with_extension(ext);
        if let Ok(text) = std::fs::read_to_string(sidecar) {
            let text = text.trim_start_matches('\u{feff}').trim();
            if !text.is_empty() {
                let synced = ext != "txt";
                return Some(Lyrics {
                    synced: synced.then(|| text.to_owned()),
                    plain: (!synced).then(|| text.to_owned()),
                    source: ext.into(),
                });
            }
        }
    }

    if let Ok(tagged) = Probe::open(path).and_then(|p| p.read()) {
        if let Some(tag) = tagged.primary_tag().or_else(|| tagged.first_tag()) {
            if let Some(text) = tag.get_string(&ItemKey::Lyrics) {
                if !text.trim().is_empty() {
                    let synced = text.contains("[0") || text.contains("[1");
                    return Some(Lyrics {
                        synced: synced.then(|| text.to_string()),
                        plain: (!synced).then(|| text.to_string()),
                        source: "tag".into(),
                    });
                }
            }
        }
    }

    if online {
        if let Some(l) = lrclib(t) {
            return Some(l);
        }
    }
    None
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct LrcLib {
    synced_lyrics: Option<String>,
    plain_lyrics: Option<String>,
    instrumental: Option<bool>,
}

fn lrclib(t: &Track) -> Option<Lyrics> {
    if t.artist.starts_with("Unknown") || t.artist == "Artista desconocido" {
        return None;
    }
    let a = agent();
    let dur = format!("{}", t.duration.round() as i64);
    let exact = a
        .get("https://lrclib.net/api/get")
        .query("artist_name", &t.artist)
        .query("track_name", &t.title)
        .query("album_name", &t.album)
        .query("duration", &dur)
        .call()
        .ok()
        .and_then(|mut r| r.body_mut().read_json::<LrcLib>().ok());
    let hit = exact.or_else(|| {
        // Sin coincidencia exacta: buscar y quedarse con el primero que tenga letra.
        a.get("https://lrclib.net/api/search")
            .query("artist_name", &t.artist)
            .query("track_name", &t.title)
            .call()
            .ok()
            .and_then(|mut r| r.body_mut().read_json::<Vec<LrcLib>>().ok())
            .and_then(|v| v.into_iter().find(|x| x.synced_lyrics.is_some() || x.plain_lyrics.is_some()))
    })?;
    if hit.instrumental == Some(true) {
        return Some(Lyrics { synced: None, plain: None, source: "instrumental".into() });
    }
    if hit.synced_lyrics.is_none() && hit.plain_lyrics.is_none() {
        return None;
    }
    Some(Lyrics { synced: hit.synced_lyrics, plain: hit.plain_lyrics, source: "lrclib".into() })
}
