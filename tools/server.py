#!/usr/bin/env python3
"""
DiveOverlay Local Server Bridge

Lightweight HTTP server that exposes the preprocessing CLI as an API endpoint
with real-time progress via Server-Sent Events (SSE).

Usage:
  python tools/server.py [--port 8787]

Endpoints:
  POST /preprocess  - Start preprocessing (JSON body with file paths + options)
  GET  /status      - Check if server is running
  GET  /files/<path> - Serve processed output files

The dashboard can call POST /preprocess and receive real-time progress updates
via SSE, then auto-load the output files.
"""

import http.server
import json
import subprocess
import sys
import urllib.parse
from pathlib import Path

PORT = 8787
TOOLS_DIR = Path(__file__).parent.resolve()
PREPROCESS_SCRIPT = TOOLS_DIR / "preprocess.py"


class PreprocessHandler(http.server.BaseHTTPRequestHandler):
    """HTTP request handler for the preprocessing server."""

    def _set_cors_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')

    def do_OPTIONS(self):
        self.send_response(200)
        self._set_cors_headers()
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)

        if parsed.path == '/status':
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self._set_cors_headers()
            self.end_headers()
            self.wfile.write(json.dumps({'status': 'ok', 'version': '1.0.0'}).encode())
            return

        if parsed.path.startswith('/files/'):
            # Serve processed files
            file_path = urllib.parse.unquote(parsed.path[7:])  # Remove '/files/'
            resolved = Path(file_path).resolve()

            if not resolved.exists() or not resolved.is_file():
                self.send_response(404)
                self._set_cors_headers()
                self.end_headers()
                self.wfile.write(b'File not found')
                return

            # Determine content type
            suffix = resolved.suffix.lower()
            content_types = {
                '.mp4': 'video/mp4',
                '.jpg': 'image/jpeg',
                '.jpeg': 'image/jpeg',
                '.png': 'image/png',
                '.webm': 'video/webm',
            }
            content_type = content_types.get(suffix, 'application/octet-stream')

            self.send_response(200)
            self.send_header('Content-Type', content_type)
            self.send_header('Content-Length', str(resolved.stat().st_size))
            self._set_cors_headers()
            self.end_headers()

            with open(resolved, 'rb') as f:
                while chunk := f.read(65536):
                    self.wfile.write(chunk)
            return

        self.send_response(404)
        self._set_cors_headers()
        self.end_headers()
        self.wfile.write(b'Not found')

    def do_POST(self):
        if self.path != '/preprocess':
            self.send_response(404)
            self._set_cors_headers()
            self.end_headers()
            self.wfile.write(b'Not found')
            return

        # Read request body
        content_length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(content_length)

        try:
            data = json.loads(body)
        except json.JSONDecodeError:
            self.send_response(400)
            self._set_cors_headers()
            self.end_headers()
            self.wfile.write(b'Invalid JSON')
            return

        # Build command
        cmd = [sys.executable, str(PREPROCESS_SCRIPT)]

        video1 = data.get('video1')
        video2 = data.get('video2')
        background = data.get('background')
        output = data.get('output', './processed')
        options = data.get('options', {})

        if not video1 or not background:
            self.send_response(400)
            self.send_header('Content-Type', 'application/json')
            self._set_cors_headers()
            self.end_headers()
            self.wfile.write(json.dumps({'error': 'video1 and background are required'}).encode())
            return

        cmd.extend(['--video', video1, '--background', background, '--output', output])

        if video2:
            cmd.extend(['--video2', video2])

        # Add options
        for key in ['threshold', 'dilate', 'blur', 'scale']:
            if key in options:
                cmd.extend([f'--{key}', str(options[key])])

        if options.get('reference_video'):
            cmd.extend(['--reference-video', options['reference_video']])

        # Set up SSE response
        self.send_response(200)
        self.send_header('Content-Type', 'text/event-stream')
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('Connection', 'keep-alive')
        self._set_cors_headers()
        self.end_headers()

        def send_event(event_type: str, data_str: str):
            try:
                msg = f"event: {event_type}\ndata: {data_str}\n\n"
                self.wfile.write(msg.encode())
                self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError):
                pass

        send_event('start', json.dumps({'command': ' '.join(cmd)}))

        try:
            process = subprocess.Popen(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
            )

            for line in process.stdout:
                line = line.rstrip()
                if line:
                    send_event('progress', json.dumps({'message': line}))

            process.wait()

            if process.returncode == 0:
                # Collect output files
                out_dir = Path(output)
                files = [str(f) for f in out_dir.iterdir() if f.is_file()]
                send_event('complete', json.dumps({
                    'success': True,
                    'output_dir': str(out_dir.resolve()),
                    'files': files,
                }))
            else:
                send_event('complete', json.dumps({
                    'success': False,
                    'error': f'Process exited with code {process.returncode}',
                }))

        except Exception as e:
            send_event('error', json.dumps({'error': str(e)}))

    def log_message(self, format, *args):
        # Quieter logging
        print(f"[server] {args[0]}")


def main():
    port = PORT
    if len(sys.argv) > 1:
        for i, arg in enumerate(sys.argv[1:], 1):
            if arg == '--port' and i < len(sys.argv) - 1:
                port = int(sys.argv[i + 1])

    server = http.server.HTTPServer(('localhost', port), PreprocessHandler)
    print(f"DiveOverlay preprocessing server running on http://localhost:{port}")
    print(f"  POST /preprocess  - Start preprocessing")
    print(f"  GET  /status      - Health check")
    print(f"  GET  /files/<path> - Serve output files")
    print(f"\nPress Ctrl+C to stop")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down...")
        server.shutdown()


if __name__ == '__main__':
    main()
