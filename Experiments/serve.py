"""Optional single-user loopback service. Run from the repo root after npm run build."""
from http.server import HTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from dataclasses import fields
from math import isfinite
import json
from run import Config, initial_positions, simulate, validate

HOST = '127.0.0.1'
PORT = 4174
PAGE = Path(__file__).resolve().parents[1] / 'dist' / 'index.html'
KEYS = {f.name: f.type for f in fields(Config) if f.name not in ('hz','design')}

def config_for(data):
    if not isinstance(data,dict) or data.keys()-KEYS.keys():
        raise ValueError("Expected a JSON object with known numeric parameters.")
    for k,v in data.items():
        if type(v) not in (float,int) or abs(v)>2**32 or not isfinite(v):
            raise ValueError(f"Invalid number for {k}.")
        if KEYS[k] is int and type(v) is not int:
            raise ValueError(f"{k} must be an integer.")
    c=Config(design="custom",**data)
    validate(c)
    if c.guard>16 or c.setback>c.width-2:
        raise ValueError("Guard exceeds the assembly envelope.")
    initial_positions(c)
    return c

class Handler(BaseHTTPRequestHandler):
    def send_bytes(self,body,kind='application/json',code=200):
        self.send_response(code)
        self.send_header("Content-Type",kind)
        self.send_header("Content-Length",str(len(body)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("X-Frame-Options","DENY")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get('Host')!=f'{HOST}:{PORT}':
            self.send_error(403)
        elif self.path in ('/','/index.html'):
            self.send_bytes(PAGE.read_bytes(),'text/html; charset=utf-8')
        elif self.path=='/favicon.ico':
            self.send_bytes(b'','image/x-icon',204)
        else:
            self.send_error(404)

    def do_POST(self):
        if (self.path!='/trial' or self.headers.get('Host')!=f'{HOST}:{PORT}' or
            self.headers.get('Origin')!=f'http://{HOST}:{PORT}' or
            self.headers.get_content_type()!='application/json'):
            return self.send_error(403)
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<=2048:
                raise ValueError("Invalid input size.")
            cfg=config_for(json.loads(self.rfile.read(n)))
            self.send_bytes(json.dumps(simulate(cfg,True),allow_nan=False).encode())
        except (ValueError, ArithmeticError, RecursionError) as e:
            self.send_bytes(json.dumps({'error':str(e)}).encode(),code=422)

if __name__=='__main__':
    if not PAGE.is_file():
        raise SystemExit('Build dist/index.html first, or copy the offline HTML there.')
    with HTTPServer((HOST,PORT), Handler) as server:
        print(f'Open http://{HOST}:{PORT} in your browser. Press Ctrl+C to stop.',flush=True)
        server.serve_forever()

