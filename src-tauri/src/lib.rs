use docx_rs::*;
use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub struct TextSegment {
    text: String,
    bold: Option<bool>,
    italic: Option<bool>,
    underline: Option<bool>,
    color: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct Paragraph {
    segments: Vec<TextSegment>,
}

#[derive(Debug, Deserialize)]
pub struct DocumentContent {
    paragraphs: Vec<Paragraph>,
}

fn rgb_string_to_hex(rgb: &str) -> Option<String> {
    // Parse "rgb(r, g, b)" format
    let rgb = rgb.trim();
    if rgb.starts_with("rgb(") && rgb.ends_with(")") {
        let inner = &rgb[4..rgb.len() - 1];
        let parts: Vec<&str> = inner.split(',').collect();
        if parts.len() == 3 {
            let r: u8 = parts[0].trim().parse().ok()?;
            let g: u8 = parts[1].trim().parse().ok()?;
            let b: u8 = parts[2].trim().parse().ok()?;
            return Some(format!("{:02X}{:02X}{:02X}", r, g, b));
        }
    }
    // If it's already a hex color, return it without the #
    if rgb.starts_with('#') {
        return Some(rgb[1..].to_string());
    }
    None
}

#[tauri::command]
async fn save_as_docx(content: DocumentContent, path: String) -> Result<(), String> {
    let mut docx = Docx::new();

    for para in content.paragraphs {
        let mut p = docx_rs::Paragraph::new();

        for segment in para.segments {
            let mut run = Run::new().add_text(&segment.text);

            if segment.bold.unwrap_or(false) {
                run = run.bold();
            }

            if segment.italic.unwrap_or(false) {
                run = run.italic();
            }

            if segment.underline.unwrap_or(false) {
                run = run.underline("single");
            }

            if let Some(ref color) = segment.color {
                // Handle both hex (#dc2626) and rgb(r,g,b) formats
                let hex_color = if color.starts_with("rgb") {
                    rgb_string_to_hex(color)
                } else if color.starts_with('#') {
                    Some(color[1..].to_string())
                } else {
                    Some(color.clone())
                };

                if let Some(hex) = hex_color {
                    run = run.color(&hex);
                }
            }

            p = p.add_run(run);
        }

        docx = docx.add_paragraph(p);
    }

    let file = std::fs::File::create(&path).map_err(|e| format!("Failed to create file: {}", e))?;

    docx.build()
        .pack(file)
        .map_err(|e| format!("Failed to write DOCX: {}", e))?;

    Ok(())
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![greet, save_as_docx])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
