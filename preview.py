"""Serve this preview on this computer only. Run with Python 3.10+."""
import argparse
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
PREFIX = '/mavic3-flight-trainer/'

class Pages(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.m3d': 'application/octet-stream',
                      '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2'}

    def send_head(self):
        path = urlsplit(self.path).path
        if path in ('/', PREFIX.rstrip('/')):
            self.send_response(302)
            self.send_header('Location', PREFIX)
            self.send_header('Content-Length', '0')
            self.end_headers()
            return
        if not path.startswith(PREFIX):
            return self.send_error(404)
        return super().send_head()

    def translate_path(self, path):
        return super().translate_path('/' + path[len(PREFIX):])

    def list_directory(self, path):
        return self.send_error(404)

    def log_message(self, *args):
        pass

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (ConnectionResetError, ConnectionAbortedError, BrokenPipeError):
            pass

class Preview(ThreadingHTTPServer):
    request_queue_size = 64

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=0)
    parser.add_argument('--no-browser', action='store_true')
    args = parser.parse_args()
    serve = functools.partial(Pages, directory=str(ROOT / 'docs'))
    with Preview(('127.0.0.1', args.port), serve) as server:
        url = f'http://127.0.0.1:{server.server_port}{PREFIX}'
        print(f'{url}\nPress Ctrl+C to stop the preview.', flush=True)
        if not args.no_browser:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
