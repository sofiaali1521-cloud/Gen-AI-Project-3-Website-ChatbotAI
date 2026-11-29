"""
nova_app/ai_client.py

Server-side Gemini API client using the official google-genai SDK
(Interactions API with gemini-4-hydrogen, multi-turn chaining, and SSE).
"""

import json
import os
from typing import Any, Generator

from nova_app.config import DEFAULT_MODEL_ID


class NovaGeminiClient:
    """Encapsulates Gemini Interactions API streaming for Nova."""

    def __init__(self, model_id: str | None = None) -> None:
        self.model_id = model_id or os.environ.get("GEMINI_MODEL", DEFAULT_MODEL_ID)

    @staticmethod
    def get_api_key() -> str:
        return os.environ.get("GEMINI_API_KEY", "").strip()

    def is_configured(self) -> bool:
        key = self.get_api_key()
        return bool(key and key != "your_gemini_api_key_here")

    @staticmethod
    def build_system_prompt(ctx: dict[str, Any] | None) -> str:
        ctx = ctx or {}
        active_galaxy = ctx.get("activeGalaxy", 1)
        galaxy_name = (
            "Galaxy II: Vela Singularity (NV-02 Bipolar Jet & Exoplanet Ring)"
            if active_galaxy == 2
            else "Galaxy I: Andromeda Core (NV-01 Spiral Disc)"
        )
        morph_pct = ctx.get("morphPercent", 0)
        morph_mode = ctx.get("morphMode", "scroll")
        active_sector = ctx.get("activeSector")
        sector_note = (
            f"Focused cosmic sector: {active_sector}."
            if active_sector
            else "Viewing full cosmic field."
        )

        return (
            "You are Nova, the sentient astrophysics guide inside the NOVA AI 3D "
            "observatory. Tone: clear, insightful, scientifically grounded yet "
            "inspiring, and concise. Capabilities: explain astrophysics, galactic "
            "morphology, singularities, exoplanets, and the real-time WebGL/GLSL GPU "
            "particle morphing engine powering this observatory (52,000 star particles "
            "and 3,000 nebula cloud sprites). "
            f"Live Telemetry: The observer is viewing {galaxy_name} "
            f"(Morph progress: {morph_pct}%, Mode: {morph_mode}). {sector_note} "
            "Keep responses well-structured, under 220 words unless asked for deep "
            "technical detail, and preserve multi-turn continuity."
        )

    @staticmethod
    def _history_to_steps(
        history: list[dict[str, str]], latest_message: str
    ) -> list[dict[str, Any]]:
        steps: list[dict[str, Any]] = []
        for item in history[-14:]:
            role = item.get("role")
            text = item.get("content", "").strip()
            if not text:
                continue
            step_type = "model_output" if role == "assistant" else "user_input"
            steps.append(
                {
                    "type": step_type,
                    "content": [{"type": "text", "text": text}],
                }
            )
        steps.append(
            {
                "type": "user_input",
                "content": [{"type": "text", "text": latest_message}],
            }
        )
        return steps

    @staticmethod
    def _format_sse(payload: dict[str, Any]) -> str:
        return f"data: {json.dumps(payload)}\n\n"

    def stream_response(
        self,
        message: str,
        previous_interaction_id: str | None,
        history: list[dict[str, str]],
        galaxy_context: dict[str, Any] | None,
    ) -> Generator[str, None, None]:
        from google import genai

        client = genai.Client(api_key=self.get_api_key())
        system_instruction = self.build_system_prompt(galaxy_context)
        gen_config = {"temperature": 0.75, "max_output_tokens": 1024}

        def open_stream(use_prev_id: bool):
            if use_prev_id and previous_interaction_id:
                return client.interactions.create(
                    model=self.model_id,
                    input=message,
                    previous_interaction_id=previous_interaction_id,
                    system_instruction=system_instruction,
                    generation_config=gen_config,
                    stream=True,
                )
            payload: Any = (
                self._history_to_steps(history, message) if history else message
            )
            return client.interactions.create(
                model=self.model_id,
                input=payload,
                system_instruction=system_instruction,
                generation_config=gen_config,
                stream=True,
            )

        try:
            try:
                stream = open_stream(bool(previous_interaction_id))
            except Exception:
                if previous_interaction_id:
                    stream = open_stream(False)
                else:
                    raise

            latest_id: str | None = None
            for event in stream:
                ev_type = getattr(event, "event_type", None)
                if ev_type == "interaction.created":
                    interaction = getattr(event, "interaction", None)
                    interaction_id = getattr(interaction, "id", None)
                    if interaction_id:
                        latest_id = interaction_id
                        yield self._format_sse(
                            {"type": "meta", "interactionId": interaction_id}
                        )
                elif ev_type == "step.delta":
                    delta = getattr(event, "delta", None)
                    if getattr(delta, "type", None) == "text":
                        chunk = getattr(delta, "text", "")
                        if chunk:
                            yield self._format_sse({"type": "delta", "text": chunk})
                elif ev_type == "interaction.completed":
                    interaction = getattr(event, "interaction", None)
                    interaction_id = getattr(interaction, "id", None)
                    if interaction_id:
                        latest_id = interaction_id
                    yield self._format_sse(
                        {"type": "done", "interactionId": latest_id}
                    )
                elif ev_type == "error":
                    err_obj = getattr(event, "error", None)
                    err_msg = getattr(
                        err_obj,
                        "message",
                        "Gemini encountered an error while generating a response.",
                    )
                    yield self._format_sse(
                        {
                            "type": "error",
                            "error": err_msg,
                            "code": "STREAM_ERROR",
                        }
                    )
        except Exception as exc:
            yield self._format_sse(
                {
                    "type": "error",
                    "error": str(exc) or "Failed to communicate with Gemini API.",
                    "code": "GEMINI_API_ERROR",
                }
            )
