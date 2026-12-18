#!/bin/bash
cd "$(dirname "$0")" || exit 1
command -v python3 >/dev/null || { echo 'Python 3 is required'; exit 1; }
python3 - <<'PY2'
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import webbrowser, threading
class PreviewHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
try:
    server = ThreadingHTTPServer(('127.0.0.1', 8765), PreviewHandler)
except OSError:
    print('Port 8765 is busy. Close the previous Preview terminal (Control+C) and retry.')
    raise SystemExit(1)
print('DELTA LOG v3.13.3-preview — http://127.0.0.1:8765/')
threading.Timer(0.5, lambda: webbrowser.open('http://127.0.0.1:8765/?v=3.13.3-preview')).start()
try: server.serve_forever()
except KeyboardInterrupt: pass
finally: server.server_close()
PY2
