fn main() {
    // Sin esto Cargo no nota que cambió el ícono y el .exe sale con el anterior.
    println!("cargo:rerun-if-changed=icons");
    tauri_build::build()
}
