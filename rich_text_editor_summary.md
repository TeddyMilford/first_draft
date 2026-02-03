# Project Summary: Imperfect Text Editor (WriterDeck-inspired)

## Core Concept
Building a rich text editor that intentionally makes prose look "incomplete" while typing - inspired by Chuck Palahniuk's philosophy that handwritten text feels more alive and editable because it's visually imperfect. When text looks polished (12pt Times New Roman), your brain treats it as finished and resists editing.

## Technical Requirements
- Full rich text editor with markdown support
- Dynamic text styling: rotation, varying font sizes (based on settings)
- "Imperfect" aesthetic applied in real-time as user types
- GUI desktop application
- Public GitHub distribution

## Tech Stack Decision: Rust + Tauri
- **Rust backend**: Markdown parsing (pulldown-cmark or comrak), syntax parsing practice, file operations
- **Tauri frontend**: HTML/CSS/JS for rich text manipulation and visual effects
- **Why**: Professional output, learn syntax parsing techniques, lighter than Electron, aligns with Rust learning goals

## Proposed Architecture
1. Frontend: ContentEditable div or Monaco editor base, CSS transforms for rotation/styling effects
2. Rust backend: Parse markdown, manage settings, handle file I/O
3. Tauri IPC: Bridge between JS frontend and Rust backend

## Open Design Questions
1. Markdown handling: Display-only parsing, or bi-directional (write markdown syntax, see rendered)?
2. Imperfection parameters: Random rotation (±3°?), font size variation (±2pt?), baseline shifts?

## Learning Goals
- Markdown syntax parsing and AST manipulation
- Tauri command system (exposing Rust functions to frontend)
- CSS transforms for dynamic text styling
- State management across Rust/JS boundary
