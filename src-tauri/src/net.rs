use std::time::Duration;

/// Cliente HTTP con el TLS del sistema. El User-Agent identifica a la app, no al usuario.
pub fn agent() -> ureq::Agent {
    ureq::Agent::config_builder()
        .tls_config(
            ureq::tls::TlsConfig::builder()
                .provider(ureq::tls::TlsProvider::NativeTls)
                .build(),
        )
        .timeout_global(Some(Duration::from_secs(12)))
        .user_agent("Tundra/0.2 (open-source desktop music player)")
        .build()
        .into()
}
