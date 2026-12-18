use std::fs::File;
use std::io::{Seek, SeekFrom, Write};
use std::sync::Mutex;

/// Graba la salida del modo DJ a un WAV de 16 bits, escribiendo a disco en tiempo real.
#[derive(Default)]
pub struct Recorder(pub Mutex<Option<Rec>>);

pub struct Rec {
    file: File,
    bytes: u32,
}

fn header(sr: u32, ch: u16, data: u32) -> Vec<u8> {
    let mut h = Vec::with_capacity(44);
    let byte_rate = sr * ch as u32 * 2;
    h.extend_from_slice(b"RIFF");
    h.extend_from_slice(&(36 + data).to_le_bytes());
    h.extend_from_slice(b"WAVEfmt ");
    h.extend_from_slice(&16u32.to_le_bytes());
    h.extend_from_slice(&1u16.to_le_bytes());
    h.extend_from_slice(&ch.to_le_bytes());
    h.extend_from_slice(&sr.to_le_bytes());
    h.extend_from_slice(&byte_rate.to_le_bytes());
    h.extend_from_slice(&(ch * 2).to_le_bytes());
    h.extend_from_slice(&16u16.to_le_bytes());
    h.extend_from_slice(b"data");
    h.extend_from_slice(&data.to_le_bytes());
    h
}

impl Recorder {
    pub fn start(&self, path: &str, sr: u32, ch: u16) -> Result<(), String> {
        let mut f = File::create(path).map_err(|e| e.to_string())?;
        f.write_all(&header(sr, ch, 0)).map_err(|e| e.to_string())?;
        *self.0.lock().map_err(|e| e.to_string())? = Some(Rec { file: f, bytes: 0 });
        // Guardar sr/ch dentro del encabezado ya escrito; se corrige el tamaño al terminar.
        Ok(())
    }

    pub fn append(&self, data: &[u8]) -> Result<(), String> {
        let mut g = self.0.lock().map_err(|e| e.to_string())?;
        let r = g.as_mut().ok_or("No hay grabación en curso")?;
        r.file.write_all(data).map_err(|e| e.to_string())?;
        r.bytes = r.bytes.saturating_add(data.len() as u32);
        Ok(())
    }

    pub fn stop(&self) -> Result<u32, String> {
        let mut g = self.0.lock().map_err(|e| e.to_string())?;
        let mut r = g.take().ok_or("No hay grabación en curso")?;
        r.file.seek(SeekFrom::Start(4)).map_err(|e| e.to_string())?;
        r.file.write_all(&(36 + r.bytes).to_le_bytes()).map_err(|e| e.to_string())?;
        r.file.seek(SeekFrom::Start(40)).map_err(|e| e.to_string())?;
        r.file.write_all(&r.bytes.to_le_bytes()).map_err(|e| e.to_string())?;
        Ok(r.bytes)
    }
}
