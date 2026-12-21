import ctypes
import logging
import os
import socket
import sys
import threading
import time
from pathlib import Path


def main():
    root = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
    sys.path.insert(0, str(root / "backend"))

    import uvicorn
    import webview
    from fastapi.staticfiles import StaticFiles
    from app.main import app

    assets = root / "frontend_dist" if getattr(sys, "frozen", False) else root / "frontend" / "dist"
    app.mount("/", StaticFiles(directory=assets, html=True), name="frontend")

    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as server_socket:
        server_socket.bind(("127.0.0.1", 0))
        server_socket.listen(128)
        port = server_socket.getsockname()[1]
        server = uvicorn.Server(uvicorn.Config(
            app, host="127.0.0.1", port=port, loop="asyncio",
            http="h11", ws="none", log_config=None, access_log=False,
        ))
        worker = threading.Thread(target=server.run, kwargs={"sockets": [server_socket]}, daemon=True)
        worker.start()
        try:
            deadline = time.monotonic() + 20
            while not server.started:
                if not worker.is_alive() or time.monotonic() > deadline:
                    raise RuntimeError("The local server could not start.")
                time.sleep(0.05)
            webview.create_window("Genetic Algorithm", f"http://127.0.0.1:{port}", width=1200, height=800)
            webview.start()
        finally:
            server.should_exit = True
            worker.join(timeout=5)


if __name__ == "__main__":
    log_dir = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "GeneticAlgorithm"
    log_dir.mkdir(parents=True, exist_ok=True)
    logging.basicConfig(filename=log_dir / "desktop.log", level=logging.INFO)
    try:
        main()
    except Exception:
        logging.exception("Desktop application failed")
        ctypes.windll.user32.MessageBoxW(None, f"Could not start the app. See {log_dir / 'desktop.log'}", "Genetic Algorithm", 0x10)
        raise
