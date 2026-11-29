# NOVA AI — 3D WebGL Galaxy Observatory & Gemini Assistant

An interactive 3D cosmos experience built with **Python Flask**, **Three.js + custom GLSL particle morphing shaders**, scroll-coupled space journey telemetry, and **Nova**—a multi-turn **Gemini 4 Hydrogen** astrophysics assistant.

## Architecture

- `app.py` — Flask application factory entrypoint
- `nova_app/config.py` — Cosmic sector definitions, journey chapters, and starter queries
- `nova_app/routes.py` — Flask Blueprint serving `/` and `/api/chat` (health + SSE streaming)
- `nova_app/ai_client.py` — `NovaGeminiClient` wrapping `google-genai` Interactions API with multi-turn chaining
- `templates/index.html` — Single-page observatory interface with glassmorphic Nova chat drawer
- `static/js/shaders.js` — GLSL vertex and fragment shaders for GPU particle & nebula morphing
- `static/js/cosmos_engine.js` — `CosmosEngine` (52,000 star particles + 3,000 nebula clouds + 2D Canvas fallback)
- `static/js/main.js` — Scroll-coupled morph sync, manual toggle, reduced-motion handling, and SSE chat client
- `static/css/nova.css` — Deep-space obsidian, cyan, and indigo glassmorphic theme

## Quick Start

1. Create and activate a virtual environment:
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```

2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

3. Configure your Gemini API key in `.env.local` (see `.env.example`):
   ```bash
   export GEMINI_API_KEY=your_gemini_api_key_here
   ```

4. Run the server:
   ```bash
   python app.py
   ```

5. Open [http://127.0.0.1:5000](http://127.0.0.1:5000) in your browser.
