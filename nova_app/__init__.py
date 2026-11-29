"""NOVA AI Observatory Flask package."""

from flask import Flask
from dotenv import load_dotenv
import os


def create_app() -> Flask:
    """Create and configure the NOVA AI Flask application."""
    root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    load_dotenv(os.path.join(root_dir, ".env.local"))
    load_dotenv(os.path.join(root_dir, ".env"))

    app = Flask(
        __name__,
        template_folder=os.path.join(root_dir, "templates"),
        static_folder=os.path.join(root_dir, "static"),
    )

    from nova_app.routes import main_bp
    app.register_blueprint(main_bp)

    return app
