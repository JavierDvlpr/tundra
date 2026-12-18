use std::sync::{Arc, Mutex};
use std::thread;

use serde::Serialize;
use tauri::{AppHandle, Emitter};
use tiny_http::{Header, Method, Response, Server};

const PAGE: &str = include_str!("remote.html");
pub const PORT: u16 = 8642;

#[derive(Default)]
struct Shared {
    state_json: String,
    cover: Option<String>,
}

/// Control remoto: un servidor web chico en la red local, protegido con un código.
#[derive(Default)]
pub struct Remote {
    server: Mutex<Option<Arc<Server>>>,
    shared: Arc<Mutex<Shared>>,
    token: Mutex<String>,
}

#[derive(Serialize, Clone)]
pub struct RemoteInfo {
    pub url: String,
    pub token: String,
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
            *self.token.lock().map_err(|e| e.to_string())? = token.clone();
            let server = Arc::new(Server::http(("0.0.0.0", PORT)).map_err(|e| e.to_string())?);
            *self.server.lock().map_err(|e| e.to_string())? = Some(server.clone());
            let shared = self.shared.clone();
            let app = app.clone();
            thread::spawn(move || {
                for req in server.incoming_requests() {
                    let url = req.url().to_string();
                    let path = url.split('?').next().unwrap_or("/").to_string();
                    if query(&url, "t").as_deref() != Some(token.as_str()) {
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
                        (Method::Post, "/cmd") => {
                            if let Some(c) = query(&url, "c") {
                                let v = query(&url, "v").and_then(|v| v.parse().ok());
                                let _ = app.emit("remote-command", Command { c, v });
                            }
                            Response::empty(204).boxed()
                        }
                        _ => Response::empty(404).boxed(),
                    };
                    let _ = req.respond(resp);
                }
            });
        }
        let token = self.token.lock().map_err(|e| e.to_string())?.clone();
        Ok(RemoteInfo { url: format!("http://{ip}:{PORT}/?t={token}"), token })
    }

    pub fn stop(&self) {
        if let Ok(mut s) = self.server.lock() {
            if let Some(server) = s.take() {
                server.unblock();
            }
        }
    }

    pub fn update(&self, state_json: String, cover: Option<String>) {
        if let Ok(mut s) = self.shared.lock() {
            s.state_json = state_json;
            s.cover = cover;
        }
    }
}
