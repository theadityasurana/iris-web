"""Run python3 preview.py to preview the design over the current public site."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from io import BytesIO
import json, re, lookup
from urllib.parse import parse_qsl

here = Path(__file__).resolve().parent
public = here.parents[2] / "public"

class Preview(SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory=str(public))

    def send_head(self):
        path = urlsplit(self.path).path
        file = Path(self.translate_path(path))
        if file.is_dir():
            file = file / 'index.html'
        if file.suffix == '.html' and file.is_file() and file.resolve().is_relative_to(public):
            page = file.read_text()
            home = file == public / 'index.html'
            page = page.replace('<a href="/#pricing">Pricing</a>', '')
            if home:
                page = re.sub(r'<section class="sec wrap" id="pricing">.*?</section>', '', page, count=1, flags=re.S)
            theme = 'street' if home else 'pages'
            styles = f'<link rel="stylesheet" href="/{theme}.css"><link rel="stylesheet" href="/shared.css">'
            scripts = '<script src="/street.js"></script>' if home else ''
            page = page.replace('</head>', styles+'</head>')
            page = page.replace('</body>', scripts+'<script src="/shared.js"></script></body>')
            page = page.replace('trackVisit();', '')
            if 'iris-og.jpg' in page or home:
                page = re.sub(r'<meta (?:property="og:image[^"]*"|name="twitter:image[^"]*")[^>]*>', '', page)
                url = 'https://irisjobs.live/media/iris-hero.jpg?v=1'
                alt = 'Iris job search with interview notifications above an illustrated city street'
                page = page.replace('</head>', f"""
  <meta property="og:image" content="{url}">
  <meta property="og:image:secure_url" content="{url}">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="{alt}">
  <meta name="twitter:image" content="{url}">
  <meta name="twitter:image:alt" content="{alt}">
</head>""")
            data = page.encode()
            mime = 'text/html; charset=utf-8'
        elif path == '/media/iris-hero.jpg':
            data, mime = (here / 'iris-hero.jpg').read_bytes(), 'image/jpeg'
        elif path in ['/street.css','/street.js','/street.webp','/shared.css','/shared.js','/pages.css','/comparison-art.png','/mail-art.png','/mercor.png']:
            data = (here / path[1:]).read_bytes()
            mime = self.guess_type(path)
        elif path == '/api/jobs':
            params = {k:v[:80] for k,v in parse_qsl(urlsplit(self.path).query)
                      if k in {'q','loc','type','level','mode','offset','days'}}
            data, mime = json.dumps(lookup.jobs(params)).encode(), 'application/json'
        elif path.startswith('/api/'):
            data, mime = b'{}', 'application/json'
        else:
            return super().send_head()
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        return BytesIO(data)

ThreadingHTTPServer.request_queue_size = 128
ThreadingHTTPServer(('127.0.0.1', 4827), Preview).serve_forever()
