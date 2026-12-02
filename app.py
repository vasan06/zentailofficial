"""Gunicorn entrypoint. Configure environment before importing this module."""

from zentail import create_app

app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
