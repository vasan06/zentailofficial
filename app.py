"""Gunicorn entrypoint. Configure environment before importing this module."""

import os

from zentail import create_app

app = create_app(
    {"LOCAL_DEVELOPMENT": __name__ == "__main__" or os.environ.get("FLASK_RUN_FROM_CLI") == "true"}
)

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
