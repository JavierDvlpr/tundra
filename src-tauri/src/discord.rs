use std::sync::Mutex;

use discord_rich_presence::activity::{Activity, ActivityType, Assets, Timestamps};
use discord_rich_presence::{DiscordIpc, DiscordIpcClient};

/// "Escuchando … en Tundra" en el perfil de Discord.
#[derive(Default)]
pub struct Discord(pub Mutex<Option<DiscordIpcClient>>);

impl Discord {
    pub fn connect(&self, app_id: &str) -> Result<(), String> {
        let mut c = DiscordIpcClient::new(app_id);
        c.connect().map_err(|e| e.to_string())?;
        *self.0.lock().map_err(|e| e.to_string())? = Some(c);
        Ok(())
    }

    pub fn disconnect(&self) {
        if let Ok(mut g) = self.0.lock() {
            if let Some(mut c) = g.take() {
                let _ = c.clear_activity();
                let _ = c.close();
            }
        }
    }

    pub fn update(&self, title: &str, artist: &str, album: &str, start: Option<i64>, end: Option<i64>) -> Result<(), String> {
        let mut g = self.0.lock().map_err(|e| e.to_string())?;
        let Some(c) = g.as_mut() else { return Ok(()) };
        let details = title.chars().take(120).collect::<String>();
        let state = artist.chars().take(120).collect::<String>();
        let mut ts = Timestamps::new();
        if let Some(s) = start {
            ts = ts.start(s);
        }
        if let Some(e) = end {
            ts = ts.end(e);
        }
        let act = Activity::new()
            .activity_type(ActivityType::Listening)
            .details(&details)
            .state(&state)
            .timestamps(ts)
            .assets(Assets::new().large_image("tundra").large_text(album));
        c.set_activity(act).map_err(|e| e.to_string())
    }

    pub fn clear(&self) {
        if let Ok(mut g) = self.0.lock() {
            if let Some(c) = g.as_mut() {
                let _ = c.clear_activity();
            }
        }
    }
}
