//! Buscar versiones nuevas en GitHub Releases e instalarlas.

use serde::{Deserialize, Serialize};

use crate::net::{agent, agent_timeout};

#[derive(Deserialize)]
struct Release {
    tag_name: String,
    html_url: String,
    body: Option<String>,
    draft: bool,
    prerelease: bool,
    assets: Vec<Asset>,
}

#[derive(Deserialize)]
struct Asset {
    name: String,
    browser_download_url: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    pub version: String,
    pub notes: String,
    pub page: String,
    /// El instalador para Windows, si la versión trae uno.
    pub installer: Option<String>,
}

fn parse(v: &str) -> Vec<u64> {
    v.trim_start_matches(['v', 'V']).split(['.', '-']).take(3).map(|p| p.parse().unwrap_or(0)).collect()
}

pub fn newer(remote: &str, current: &str) -> bool {
    parse(remote) > parse(current)
}

pub fn check(repo: &str, current: &str) -> Result<Option<UpdateInfo>, String> {
    let ok = repo.split('/').count() == 2 && repo.chars().all(|c| c.is_ascii_alphanumeric() || "-_./".contains(c));
    if !ok {
        return Err("Repositorio no válido".into());
    }
    let url = format!("https://api.github.com/repos/{repo}/releases/latest");
    let r: Release = agent()
        .get(&url)
        .header("Accept", "application/vnd.github+json")
        .call()
        .map_err(|e| e.to_string())?
        .body_mut()
        .read_json()
        .map_err(|e| e.to_string())?;
    if r.draft || r.prerelease || !newer(&r.tag_name, current) {
        return Ok(None);
    }
    let installer = r
        .assets
        .iter()
        .find(|a| a.name.ends_with("-setup.exe"))
        .or_else(|| r.assets.iter().find(|a| a.name.ends_with(".msi")))
        .map(|a| a.browser_download_url.clone());
    Ok(Some(UpdateInfo {
        version: r.tag_name.trim_start_matches(['v', 'V']).to_string(),
        notes: r.body.unwrap_or_default(),
        page: r.html_url,
        installer,
    }))
}

/// Descarga el instalador de GitHub a la carpeta temporal y devuelve su ruta.
pub fn download(url: &str) -> Result<std::path::PathBuf, String> {
    if !url.starts_with("https://github.com/") {
        return Err("URL no permitida".into());
    }
    let name = url.rsplit('/').next().unwrap_or("Tundra-setup.exe");
    if !(name.ends_with(".exe") || name.ends_with(".msi")) {
        return Err("Archivo no válido".into());
    }
    let mut r = agent_timeout(600).get(url).call().map_err(|e| e.to_string())?;
    let bytes = r.body_mut().with_config().limit(200 * 1024 * 1024).read_to_vec().map_err(|e| e.to_string())?;
    let path = std::env::temp_dir().join(name);
    std::fs::write(&path, bytes).map_err(|e| e.to_string())?;
    Ok(path)
}

#[cfg(test)]
mod tests {
    use super::newer;
    #[test]
    fn versions() {
        assert!(newer("v0.3.0", "0.2.0"));
        assert!(newer("0.10.0", "0.9.9"));
        assert!(!newer("v0.2.0", "0.2.0"));
        assert!(!newer("0.1.9", "0.2.0"));
    }
}
