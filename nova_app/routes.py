"""
nova_app/routes.py

HTTP routes and SSE chat endpoint for NOVA AI Observatory.
"""

from flask import (
    Blueprint,
    Response,
    jsonify,
    render_template,
    request,
    stream_with_context,
)

from nova_app.ai_client import NovaGeminiClient
from nova_app.config import COSMIC_SECTORS, JOURNEY_CHAPTERS, STARTER_QUERIES

main_bp = Blueprint("main", __name__)
ai_client = NovaGeminiClient()


@main_bp.route("/")
def index():
    """Render the NOVA AI 3D Observatory UI."""
    return render_template(
        "index.html",
        sectors=COSMIC_SECTORS,
        journey_chapters=JOURNEY_CHAPTERS,
        starter_queries=STARTER_QUERIES,
    )


@main_bp.route("/api/chat", methods=["GET"])
def chat_status():
    """Report server Gemini API readiness without exposing secrets."""
    return jsonify(
        {
            "configured": ai_client.is_configured(),
            "model": ai_client.model_id,
        }
    )


@main_bp.route("/api/chat", methods=["POST"])
def chat_stream():
    """Validate chat request and stream multi-turn Gemini SSE events."""
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return (
            jsonify({"error": "Invalid JSON request body.", "code": "BAD_REQUEST"}),
            400,
        )

    raw_msg = body.get("message", "")
    message = raw_msg.strip() if isinstance(raw_msg, str) else ""
    if not message:
        return (
            jsonify({"error": "Message cannot be empty.", "code": "EMPTY_MESSAGE"}),
            400,
        )
    if len(message) > 4000:
        return (
            jsonify(
                {
                    "error": "Message exceeds the 4,000-character limit.",
                    "code": "MESSAGE_TOO_LONG",
                }
            ),
            400,
        )

    if not ai_client.is_configured():
        return (
            jsonify(
                {
                    "error": (
                        "Server GEMINI_API_KEY is not configured. Add GEMINI_API_KEY "
                        "to .env.local or your environment and restart the server."
                    ),
                    "code": "MISSING_API_KEY",
                }
            ),
            503,
        )

    history = []
    raw_history = body.get("history")
    if isinstance(raw_history, list):
        for entry in raw_history:
            if (
                isinstance(entry, dict)
                and entry.get("role") in ("user", "assistant")
                and isinstance(entry.get("content"), str)
                and entry["content"].strip()
            ):
                history.append(
                    {
                        "role": entry["role"],
                        "content": entry["content"].strip(),
                    }
                )

    prev_id = body.get("previousInteractionId")
    previous_interaction_id = (
        prev_id.strip() if isinstance(prev_id, str) and prev_id.strip() else None
    )

    galaxy_context = (
        body.get("galaxyContext")
        if isinstance(body.get("galaxyContext"), dict)
        else {}
    )

    return Response(
        stream_with_context(
            ai_client.stream_response(
                message=message,
                previous_interaction_id=previous_interaction_id,
                history=history,
                galaxy_context=galaxy_context,
            )
        ),
        mimetype="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
