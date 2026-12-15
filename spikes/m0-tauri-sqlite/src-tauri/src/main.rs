#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    if let Some(mode) = std::env::args().nth(1) {
        if mode.starts_with("--poc-selftest-") {
            nuvora_poc_lib::selftest(&mode);
            return;
        }
    }
    nuvora_poc_lib::run();
}
