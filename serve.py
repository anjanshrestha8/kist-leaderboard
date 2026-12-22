# Local dev server that tells the browser never to cache, so code edits show on a normal reload.
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class NoCache(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


print("Serving on http://localhost:8000")
ThreadingHTTPServer(("", 8000), NoCache).serve_forever()
