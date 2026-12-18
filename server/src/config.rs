//! Server-Konfiguration (Ausnahmen für Bestenlisten, Admin-Zugang).

use serde::Deserialize;
use std::{
    collections::BTreeSet,
    path::{Path, PathBuf},
    sync::Mutex,
    time::SystemTime,
};

#[derive(Deserialize, Default)]
struct RawConfig {
    #[serde(default)]
    leaderboard_excluded: Vec<String>,
    #[serde(default)]
    admin_token: Option<String>,
}

#[derive(Clone, Default)]
pub struct ConfigData {
    pub leaderboard_excluded: Vec<String>,
    pub admin_token: Option<String>,
}

struct Cached {
    path: Option<PathBuf>,
    modified: Option<SystemTime>,
    data: ConfigData,
}

pub struct ConfigStore {
    inner: Mutex<Cached>,
}

impl ConfigStore {
    pub fn load(db_path: &str) -> Self {
        let path = resolve_path(db_path);
        let (modified, data) = read_config(path.as_deref());
        Self {
            inner: Mutex::new(Cached { path, modified, data }),
        }
    }

    /// Liest die aktuelle Konfiguration und lädt sie bei Dateiänderung automatisch neu.
    pub fn snapshot(&self) -> ConfigData {
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        let current_mod = guard.path.as_deref().and_then(file_modified);
        if current_mod != guard.modified {
            let (modified, data) = read_config(guard.path.as_deref());
            guard.modified = modified;
            guard.data = data;
        }
        guard.data.clone()
    }

    pub fn excluded_names(&self) -> Vec<String> {
        self.snapshot().leaderboard_excluded
    }

    pub fn admin_token(&self) -> Option<String> {
        self.snapshot().admin_token
    }

    pub fn set_leaderboard_excluded(&self, name: &str, exclude: bool) -> Result<Vec<String>, String> {
        let key = name.trim().to_lowercase();
        if key.is_empty() {
            return Err("Name darf nicht leer sein.".into());
        }
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        let path = guard.path.clone().unwrap_or_else(|| PathBuf::from("config.json"));
        let mut doc: serde_json::Map<String, serde_json::Value> = match std::fs::read_to_string(&path) {
            Ok(text) => serde_json::from_str(text.trim_start_matches('\u{feff}')).unwrap_or_default(),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => serde_json::Map::new(),
            Err(e) => return Err(format!("Konfiguration nicht lesbar: {e}")),
        };
        let mut set: BTreeSet<String> = guard.data.leaderboard_excluded.iter().cloned().collect();
        if exclude {
            set.insert(key);
        } else {
            set.remove(&key);
        }
        let list: Vec<String> = set.into_iter().collect();
        doc.insert("leaderboard_excluded".into(), serde_json::json!(list));
        let json_text = serde_json::to_string_pretty(&doc).map_err(|e| e.to_string())? + "\n";
        std::fs::write(&path, json_text).map_err(|e| format!("Konfiguration nicht speicherbar: {e}"))?;
        guard.path = Some(path.clone());
        guard.modified = file_modified(&path);
        guard.data.leaderboard_excluded = list.clone();
        Ok(list)
    }
}

fn resolve_path(db_path: &str) -> Option<PathBuf> {
    if let Ok(p) = std::env::var("GAMEBOX_CONFIG") {
        let trimmed = p.trim();
        if !trimmed.is_empty() {
            return Some(PathBuf::from(trimmed));
        }
    }
    if let Some(dir) = Path::new(db_path).parent() {
        let candidate = dir.join("config.json");
        if candidate.exists() {
            return Some(candidate);
        }
    }
    let local = PathBuf::from(concat!(env!("CARGO_MANIFEST_DIR"), "/config.json"));
    if local.exists() {
        return Some(local);
    }
    let cwd = PathBuf::from("config.json");
    if cwd.exists() {
        return Some(cwd);
    }
    None
}

fn file_modified(path: &Path) -> Option<SystemTime> {
    std::fs::metadata(path).and_then(|m| m.modified()).ok()
}

fn normalize_names(items: impl IntoIterator<Item = String>) -> Vec<String> {
    let mut set = BTreeSet::new();
    for item in items {
        let key = item.trim().to_lowercase();
        if !key.is_empty() {
            set.insert(key);
        }
    }
    set.into_iter().collect()
}

fn read_config(path: Option<&Path>) -> (Option<SystemTime>, ConfigData) {
    let mut raw = RawConfig::default();
    let mut modified = None;

    if let Some(p) = path {
        modified = file_modified(p);
        match std::fs::read_to_string(p) {
            Ok(text) => match serde_json::from_str::<RawConfig>(text.trim_start_matches('\u{feff}')) {
                Ok(parsed) => raw = parsed,
                Err(e) => eprintln!("Konfiguration {} ungültig: {e}", p.display()),
            },
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
            Err(e) => eprintln!("Konfiguration {} nicht lesbar: {e}", p.display()),
        }
    }

    let mut names = raw.leaderboard_excluded;
    if let Ok(extra) = std::env::var("GAMEBOX_LEADERBOARD_EXCLUDED") {
        names.extend(extra.split(',').map(str::to_string));
    }

    let admin_token = std::env::var("GAMEBOX_ADMIN_TOKEN")
        .ok()
        .or(raw.admin_token)
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    (
        modified,
        ConfigData {
            leaderboard_excluded: normalize_names(names),
            admin_token,
        },
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_and_deduplicates_excluded_names() {
        let out = normalize_names([" Wolfiku ".into(), "WOLFIKU".into(), "".into(), "Test".into()]);
        assert_eq!(out, vec!["test".to_string(), "wolfiku".to_string()]);
    }
}
