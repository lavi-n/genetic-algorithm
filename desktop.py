import socket
import sys
import threading
import webbrowser
from pathlib import Path

import uvicorn
from fastapi.staticfiles import StaticFiles

root = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
sys.path.insert(0, str(root / "backend"))
from app.main import app

assets = root / "frontend_dist" if getattr(sys, "frozen", False) else root / "frontend" / "dist"
app.mount("/", StaticFiles(directory=assets, html=True), name="frontend")

if __name__ == "__main__":
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as server_socket:
        server_socket.bind(("127.0.0.1", 0))
        server_socket.listen(128)
        port = server_socket.getsockname()[1]
        threading.Timer(1.0, webbrowser.open, args=[f"http://127.0.0.1:{port}"]).start()
        uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port, loop="asyncio", http="h11", ws="none")).run(sockets=[server_socket])
