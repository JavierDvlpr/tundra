use std::path::Path;

use lofty::config::WriteOptions;
use lofty::file::{AudioFile, TaggedFileExt};
use lofty::picture::{MimeType, Picture, PictureType};
use lofty::probe::Probe;
use lofty::tag::{Accessor, ItemKey, Tag};
use serde::{Deserialize, Serialize};

use crate::net::agent;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TagEdit {
    pub title: String,
    pub artist: String,
    pub album: String,
    pub album_artist: String,
    pub year: Option<u32>,
    pub genre: String,
    pub track_no: Option<u32>,
}

fn open_tag(path: &Path) -> Result<(lofty::file::TaggedFile, lofty::tag::TagType), String> {
    let tagged = Probe::open(path).and_then(|p| p.read()).map_err(|e| e.to_string())?;
    let tt = tagged.primary_tag_type();
    Ok((tagged, tt))
}

fn tag_mut<'a>(tagged: &'a mut lofty::file::TaggedFile, tt: lofty::tag::TagType) -> &'a mut Tag {
    if tagged.tag(tt).is_none() {
        tagged.insert_tag(Tag::new(tt));
    }
    tagged.tag_mut(tt).expect("tag recién creada")
}

/// Escribe las etiquetas en el archivo de audio.
pub fn write(path: &str, e: &TagEdit) -> Result<(), String> {
    let p = Path::new(path);
    let (mut tagged, tt) = open_tag(p)?;
    let tag = tag_mut(&mut tagged, tt);
    tag.set_title(e.title.clone());
    tag.set_artist(e.artist.clone());
    tag.set_album(e.album.clone());
    if e.album_artist.trim().is_empty() {
        tag.remove_key(&ItemKey::AlbumArtist);
    } else {
        tag.insert_text(ItemKey::AlbumArtist, e.album_artist.clone());
    }
    if e.genre.trim().is_empty() {
        tag.remove_genre();
    } else {
        tag.set_genre(e.genre.clone());
    }
    match e.year {
        Some(y) => {
            tag.insert_text(ItemKey::Year, y.to_string());
            tag.insert_text(ItemKey::RecordingDate, y.to_string());
        }
        None => {
            tag.remove_key(&ItemKey::Year);
            tag.remove_key(&ItemKey::RecordingDate);
        }
    }
    match e.track_no {
        Some(n) => tag.set_track(n),
        None => tag.remove_track(),
    }
    tagged.save_to_path(p, WriteOptions::default()).map_err(|e| e.to_string())
}

/// Reemplaza la carátula del archivo.
pub fn set_cover(path: &str, bytes: &[u8]) -> Result<(), String> {
    let p = Path::new(path);
    let (mut tagged, tt) = open_tag(p)?;
    let mime = if bytes.starts_with(&[0x89, b'P', b'N', b'G']) { MimeType::Png } else { MimeType::Jpeg };
    let tag = tag_mut(&mut tagged, tt);
    tag.remove_picture_type(PictureType::CoverFront);
    tag.push_picture(Picture::new_unchecked(PictureType::CoverFront, Some(mime), None, bytes.to_vec()));
    tagged.save_to_path(p, WriteOptions::default()).map_err(|e| e.to_string())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CoverHit {
    pub url: String,
    pub thumb: String,
    pub title: String,
    pub artist: String,
    pub year: Option<String>,
}

#[derive(Deserialize)]
struct MbSearch {
    releases: Vec<MbRelease>,
}
#[derive(Deserialize)]
struct MbRelease {
    id: String,
    title: String,
    date: Option<String>,
    #[serde(rename = "artist-credit")]
    artist_credit: Option<Vec<MbCredit>>,
}
#[derive(Deserialize)]
struct MbCredit {
    name: String,
}

/// Busca carátulas en MusicBrainz + Cover Art Archive (gratis y abiertos).
pub fn search_covers(artist: &str, album: &str) -> Result<Vec<CoverHit>, String> {
    let q = format!("release:\"{}\" AND artist:\"{}\"", album.replace('"', ""), artist.replace('"', ""));
    let res: MbSearch = agent()
        .get("https://musicbrainz.org/ws/2/release/")
        .query("query", &q)
        .query("fmt", "json")
        .query("limit", "12")
        .call()
        .map_err(|e| e.to_string())?
        .body_mut()
        .read_json()
        .map_err(|e| e.to_string())?;
    Ok(res
        .releases
        .into_iter()
        .map(|r| CoverHit {
            url: format!("https://coverartarchive.org/release/{}/front-1200", r.id),
            thumb: format!("https://coverartarchive.org/release/{}/front-250", r.id),
            title: r.title,
            artist: r
                .artist_credit
                .map(|c| c.into_iter().map(|x| x.name).collect::<Vec<_>>().join(", "))
                .unwrap_or_default(),
            year: r.date.map(|d| d.chars().take(4).collect()),
        })
        .collect())
}

/// Descarga una imagen (solo desde Cover Art Archive).
pub fn download(url: &str) -> Result<Vec<u8>, String> {
    if !url.starts_with("https://coverartarchive.org/") {
        return Err("URL no permitida".into());
    }
    let mut r = agent().get(url).call().map_err(|e| e.to_string())?;
    r.body_mut()
        .with_config()
        .limit(15 * 1024 * 1024)
        .read_to_vec()
        .map_err(|e| e.to_string())
}

pub fn genre_tags(artist:String,title:String,duration:f64)->Result<Vec<String>,String>{
    let q=format!("recording:\"{}\" AND artist:\"{}\"",title.replace('"',""),artist.replace('"',""));
    let res:serde_json::Value=agent().get("https://musicbrainz.org/ws/2/recording/")
        .query("query",&q).query("fmt","json").query("limit","8")
        .call().map_err(|e|e.to_string())?.body_mut().read_json().map_err(|e|e.to_string())?;
    let mut hits=Vec::new();
    for r in res["recordings"].as_array().into_iter().flatten(){
        if r["title"].as_str().unwrap_or("").to_lowercase()!=title.to_lowercase()
            || !r["artist-credit"].as_array().into_iter().flatten().any(|a|a["name"].as_str().unwrap_or("").to_lowercase()==artist.to_lowercase())
            || !r["length"].as_f64().is_some_and(|n|(n/1000.-duration).abs()<6.) {continue}
        for t in r["tags"].as_array().into_iter().flatten(){
            if let Some(v)=t["name"].as_str(){hits.push((t["count"].as_i64().unwrap_or(0),v.to_owned()))}
        }
    }
    hits.sort_by(|a,b|b.cmp(a));
    let mut names=Vec::new();
    for (_,v) in hits {if !names.contains(&v){names.push(v)}}
    Ok(names)
}
