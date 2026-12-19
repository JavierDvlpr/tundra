use std::collections::{HashMap, HashSet};
use std::net::IpAddr;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Emitter};
use tiny_http::{Header, Method, Response, Server};

const PAGE: &str = include_str!("remote.html");
pub const PORT: u16 = 8642;

#[derive(Default)]
struct Shared {
    state_json: String,
    voters: HashSet<(IpAddr, u64)>,
    cover: Option<String>,
    /** Lista de canciones (JSON) para buscar desde el celular. */
    catalog: String,
}

impl Shared {
    fn vote(&mut self, ip: IpAddr, id: u64) -> bool {
        let Ok(data) = serde_json::from_str::<serde_json::Value>(&self.state_json) else {return false};
        let Some(queue) = data["ballot"].as_array() else {return false};
        let pending = |n| queue.iter().any(|item| item["id"].as_u64() == Some(n));
        self.voters.retain(|(_, n)| pending(*n));
        pending(id) && self.voters.insert((ip, id))
    }
}

/// Control remoto: un servidor web chico en la red local, protegido con un código.
#[derive(Default)]
pub struct Remote {
    server: Mutex<Option<Arc<Server>>>,
    shared: Arc<Mutex<Shared>>,
    token: Mutex<String>,
    guest: Mutex<String>,
    /** Modo fiesta: los invitados pueden buscar y agregar canciones a la cola. */
    party: Arc<AtomicBool>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct RemoteInfo {
    pub url: String,
    pub token: String,
    pub guest_url: String,
}

#[derive(Serialize, Clone)]
struct Command {
    c: String,
    v: Option<f64>,
}

fn header(k: &str, v: &str) -> Header {
    Header::from_bytes(k.as_bytes(), v.as_bytes()).expect("cabecera válida")
}

fn query(url: &str, key: &str) -> Option<String> {
    let q = url.split_once('?')?.1;
    q.split('&').find_map(|kv| {
        let (k, v) = kv.split_once('=')?;
        (k == key).then(|| v.to_string())
    })
}

impl Remote {
    pub fn start(&self, app: &AppHandle) -> Result<RemoteInfo, String> {
        let ip = local_ip_address::local_ip().map_err(|e| e.to_string())?;
        if self.server.lock().map_err(|e| e.to_string())?.is_none() {
            let token = uuid::Uuid::new_v4().simple().to_string()[..8].to_string();
            let guest = uuid::Uuid::new_v4().simple().to_string()[..8].to_string();
            *self.token.lock().map_err(|e| e.to_string())? = token.clone();
            *self.guest.lock().map_err(|e| e.to_string())? = guest.clone();
            let party = self.party.clone();
            let server = Arc::new(Server::http(("0.0.0.0", PORT)).map_err(|e| e.to_string())?);
            *self.server.lock().map_err(|e| e.to_string())? = Some(server.clone());
            let shared = self.shared.clone();
            let app = app.clone();
            thread::spawn(move || {
                // Cada invitado puede agregar una canción cada pocos segundos.
                let mut last_add: HashMap<IpAddr, Instant> = HashMap::new();
                for req in server.incoming_requests() {
                    let url = req.url().to_string();
                    let path = url.split('?').next().unwrap_or("/").to_string();
                    let owner = query(&url, "t").as_deref() == Some(token.as_str());
                    let is_guest = !owner && party.load(Ordering::Relaxed) && query(&url, "g").as_deref() == Some(guest.as_str());
                    if !owner && !is_guest {
                        let _ = req.respond(Response::from_string("Tundra: abre el enlace que aparece en la app / open the link shown in the app").with_status_code(403));
                        continue;
                    }
                    let resp = match (req.method(), path.as_str()) {
                        (Method::Get, "/") => Response::from_string(PAGE)
                            .with_header(header("Content-Type", "text/html; charset=utf-8"))
                            .boxed(),
                        (Method::Get, "/state") => {
                            let s = shared.lock().map(|s| s.state_json.clone()).unwrap_or_default();
                            Response::from_string(if s.is_empty() { "{}".into() } else { s })
                                .with_header(header("Content-Type", "application/json"))
                                .with_header(header("Cache-Control", "no-store"))
                                .boxed()
                        }
                        (Method::Get, "/cover") => {
                            let c = shared.lock().ok().and_then(|s| s.cover.clone());
                            match c.and_then(|p| std::fs::read(p).ok()) {
                                Some(b) => Response::from_data(b).with_header(header("Content-Type", "image/jpeg")).boxed(),
                                None => Response::empty(404).boxed(),
                            }
                        }
                        (Method::Get, "/catalog") => {
                            let s = shared.lock().map(|s| s.catalog.clone()).unwrap_or_default();
                            Response::from_string(if s.is_empty() { "[]".into() } else { s })
                                .with_header(header("Content-Type", "application/json"))
                                .boxed()
                        }
                        (Method::Post, "/cmd") => {
                            let c = query(&url, "c").unwrap_or_default();
                            let v: Option<f64> = query(&url, "v").and_then(|v| v.parse().ok());
                            if owner {
                                let _ = app.emit("remote-command", Command { c, v });
                                Response::empty(204).boxed()
                            } else if c == "vote" {
                                let vote = req.remote_addr().map(|a| a.ip()).zip(query(&url,"v").and_then(|id| id.parse::<u64>().ok()));
                                if let Some((ip, id)) = vote {
                                    let ok = shared.lock().map(|mut s| s.vote(ip,id)).unwrap_or(false);
                                    if ok {
                                        let _ = app.emit("remote-command", Command { c:"guest-vote".into(), v:Some(id as f64) });
                                        Response::empty(204).boxed()
                                    } else {
                                        Response::empty(409).boxed()
                                    }
                                } else { Response::empty(400).boxed() }
                            } else if c == "queue" {
                                let ip = req.remote_addr().map(|a| a.ip());
                                let now = Instant::now();
                                let wait = ip
                                    .and_then(|ip| last_add.get(&ip))
                                    .map(|t| Duration::from_secs(8).saturating_sub(now - *t))
                                    .unwrap_or_default();
                                if wait.is_zero() {
                                    if let Some(ip) = ip {
                                        last_add.insert(ip, now);
                                    }
                                    let _ = app.emit("remote-command", Command { c: "guest-queue".into(), v });
                                    Response::empty(204).boxed()
                                } else {
                                    Response::from_string(wait.as_secs().max(1).to_string()).with_status_code(429).boxed()
                                }
                            } else {
                                Response::empty(403).boxed()
                            }
                        }
                        _ => Response::empty(404).boxed(),
                    };
                    let _ = req.respond(resp);
                }
            });
        }
        let token = self.token.lock().map_err(|e| e.to_string())?.clone();
        let guest = self.guest.lock().map_err(|e| e.to_string())?.clone();
        Ok(RemoteInfo {
            url: format!("http://{ip}:{PORT}/?t={token}"),
            guest_url: format!("http://{ip}:{PORT}/?g={guest}"),
            token,
        })
    }

    pub fn stop(&self) {
        if let Ok(mut s) = self.server.lock() {
            if let Some(server) = s.take() {
                server.unblock();
            }
        }
    }

    pub fn set_party(&self, on: bool) {
        self.party.store(on, Ordering::Relaxed);
        if !on {
            if let Ok(mut s) = self.shared.lock() { s.voters.clear(); }
        }
    }

    pub fn set_catalog(&self, json: String) {
        if let Ok(mut s) = self.shared.lock() {
            s.catalog = json;
        }
    }

    pub fn update(&self, state_json: String, cover: Option<String>) {
        if let Ok(mut s) = self.shared.lock() {
            s.state_json = state_json;
            s.cover = cover;
        }
    }
}

#[cfg(test)]
mod voting {
    use super::*;
    #[test]
    fn only_pending_tracks_once_per_ip() {
        let mut room = Shared { state_json: r#"{"ballot":[{"id":4}]}"#.into(), ..Default::default() };
        let ip = IpAddr::from([192,168,1,2]);
        assert!(!room.vote(ip,9));
        assert!(room.vote(ip,4));
        assert!(!room.vote(ip,4));
        assert!(room.vote(IpAddr::from([192,168,1,3]),4));
    }
}
