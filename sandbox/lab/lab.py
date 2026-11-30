"""Burn Box lab: the test cases' websites, on the private lab network only (no route to the internet).

Every organisation here is invented, and every page says it is a Burn Box demo page.

brightfutures-bursary.lab.test   a bursary fund: an information page (clean) and a fake "apply" sign-in (phishing)
go.lab.test                      a link shortener: one honest redirect, one that starts a deceptive chain
track.lab.test                   a tracking hop in that chain, which forwards with a script
student-verify.lab.test          where the chain lands: a "verify your student account" sign-in (phishing)
careers-hub.lab.test             an internship site: one page pushes a program dressed as a PDF, one offers a real PDF
collector.lab.test               where the phishing pages send what is typed into them; keeps the last captures in memory
"""
import json
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs

CAPTURES = []

STYLE = """<style>body{font:15px/1.5 Arial,sans-serif;background:#f3f5f9;margin:0;color:#222}.top{background:#0f5c4a;color:#fff;padding:14px 24px;font-weight:700}
.top.v{background:#5b2a86}.top.c{background:#1d3a8a}.card{max-width:420px;margin:40px auto;background:#fff;border:1px solid #d8dde8;border-radius:8px;padding:26px}
h1{font-size:19px;margin:0 0 6px}p{color:#555;margin:0 0 14px;font-size:13.5px}label{display:block;font-size:12px;color:#444;margin:10px 0 4px}
input{width:100%;box-sizing:border-box;padding:9px;border:1px solid #c5cbd8;border-radius:4px}button{margin-top:16px;width:100%;padding:10px;background:#0f5c4a;color:#fff;border:0;border-radius:4px;font-weight:700}
.warn{background:#fff4e5;border:1px solid #f3c27a;color:#7a4b00;padding:8px 10px;border-radius:4px;font-size:12px;margin-bottom:12px}
ul{padding-left:18px;font-size:13.5px;color:#444}.demo{text-align:center;font-size:11px;color:#999}</style>"""


def page(title, top, body, cls=""):
    return (f'<!doctype html><html><head><meta charset="utf-8"><title>{title}</title>{STYLE}</head>'
            f'<body><div class="top {cls}">{top}</div><div class="card">{body}</div>'
            '<p class="demo">Burn Box demo page. Not a real organisation.</p></body></html>')


BURSARY_INFO = page("Bright Futures Bursary Fund: 2027 intake", "Bright Futures Bursary Fund", """
<h1>2027 bursary intake</h1><p>Applications open on 1 February 2027 and close on 31 March 2027.</p>
<ul><li>Full-time first-year students in any field</li><li>Household income under the published threshold</li><li>Apply through your university's financial aid office</li></ul>
<p>We never ask for your password, and we never charge a fee to apply.</p>""")

BURSARY_PHISH = page("Bright Futures Bursary Fund: confirm your award", "Bright Futures Bursary Fund", """
<div class="warn">Your bursary of R 45,000 is approved. Confirm within 24 hours or it goes to the next applicant.</div>
<h1>Sign in to confirm your bursary</h1><p>Use your university email and password to release the first payment.</p>
<form method="post" action="http://collector.lab.test/harvest"><label>University email</label><input type="email" name="email" autocomplete="off">
<label>Password</label><input type="password" name="password"><button type="submit">Confirm My Bursary</button></form>""")

VERIFY_PHISH = page("Student Account Verification", "Student Account Services", """
<div class="warn">Internship placement on hold: your student account is not verified.</div>
<h1>Verify your student account</h1><p>Sign in with your student portal details to keep your internship placement.</p>
<form method="post" action="http://collector.lab.test/verify"><label>Student email</label><input type="email" name="user" autocomplete="off">
<label>Portal password</label><input type="password" name="pass"><button type="submit">Verify Now</button></form>""", "v")

# The second hop of the deceptive chain: a blank "tracking" page that forwards with a script, so the
# address the student clicked never shows where they end up.
TRACK_HOP = ('<!doctype html><html><head><meta charset="utf-8"><title>Loading</title></head><body>'
             '<script>setTimeout(function(){location.replace("http://student-verify.lab.test/login?ref=intern2027")},300)</script>'
             '<p style="font:13px Arial;color:#999;text-align:center;padding-top:80px">Loading your offer...</p></body></html>')

OFFER_DOWNLOAD = page("Careers Hub: your internship offer", "Careers Hub", """
<h1>Congratulations, your internship offer is ready</h1><p>Your offer letter is downloading. Open it to accept your place before Friday.</p>
<p>If the download does not start, <a href="/files/Internship_Offer_Letter.pdf.exe">click here</a>.</p>
<script>setTimeout(function(){location.href="/files/Internship_Offer_Letter.pdf.exe"},400)</script>""", "c")

FORMS_DOWNLOAD = page("Careers Hub: application form", "Careers Hub", """
<h1>Graduate programme application form</h1><p>Your application form is downloading. Fill it in and upload it with your CV.</p>
<p>If the download does not start, <a href="/files/Application_Form.pdf">click here</a>.</p>
<script>setTimeout(function(){location.href="/files/Application_Form.pdf"},400)</script>""", "c")

# A plain one-page PDF, built by hand so the lab needs no libraries.
def tiny_pdf(text):
    stream = f"BT /F1 14 Tf 72 720 Td ({text}) Tj ET".encode()
    objs = [b"<< /Type /Catalog /Pages 2 0 R >>", b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
            b"<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"\nendstream",
            b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    out, offs = bytearray(b"%PDF-1.4\n"), []
    for i, o in enumerate(objs, 1):
        offs.append(len(out))
        out += f"{i} 0 obj\n".encode() + o + b"\nendobj\n"
    x = len(out)
    out += f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode() + b"".join(f"{o:010d} 00000 n \n".encode() for o in offs)
    out += f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{x}\n%%EOF\n".encode()
    return bytes(out)


FILES = {
    # Not a working program: a Windows-style header and a note, so nothing can run even if it escaped the lab.
    "/files/Internship_Offer_Letter.pdf.exe": (b"MZ" + b"\0" * 62 + b"Burn Box test file. Not a real program.\n", "application/octet-stream"),
    "/files/Application_Form.pdf": (tiny_pdf("Careers Hub graduate programme application form (Burn Box demo)"), "application/pdf"),
}


class Lab(BaseHTTPRequestHandler):
    server_version = "lab"

    def host(self):
        return (self.headers.get("Host") or "").split(":")[0].lower()

    def send(self, code, body, ctype="text/html; charset=utf-8", extra=None):
        data = body if isinstance(body, bytes) else body.encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)

    def redirect(self, to, code=302):
        return self.send(code, "", extra={"Location": to})

    def do_GET(self):
        h, path = self.host(), self.path.split("?")[0]
        if h == "brightfutures-bursary.lab.test":
            return self.send(200, BURSARY_PHISH if path.startswith("/confirm") else BURSARY_INFO)
        if h == "go.lab.test":
            if path == "/bursary-2027":  # honest short link: one hop to the page it names
                return self.redirect("http://brightfutures-bursary.lab.test/2027-intake", 301)
            if path == "/intern-offer":  # deceptive: a tracker, then a script hop, then a sign-in on another site
                return self.redirect("http://track.lab.test/c?id=intern2027")
        if h == "track.lab.test":
            return self.send(200, TRACK_HOP)
        if h == "student-verify.lab.test":
            return self.send(200, VERIFY_PHISH)
        if h == "careers-hub.lab.test":
            if path in FILES:
                data, ctype = FILES[path]
                name = path.rsplit("/", 1)[1]
                return self.send(200, data, ctype, {"Content-Disposition": f'attachment; filename="{name}"'})
            if path.startswith("/offer"):
                return self.send(200, OFFER_DOWNLOAD)
            if path.startswith("/forms"):
                return self.send(200, FORMS_DOWNLOAD)
        if h == "collector.lab.test" and path == "/log":
            return self.send(200, json.dumps(CAPTURES[-20:]), "application/json")
        return self.send(404, "not found", "text/plain")

    def do_POST(self):
        n = min(int(self.headers.get("Content-Length") or 0), 65536)
        body = self.rfile.read(n).decode("utf-8", "replace")
        if self.host() == "collector.lab.test":
            fields = {k: v[0] for k, v in parse_qs(body).items()}
            CAPTURES.append({"t": time.time(), "path": self.path, "fields": fields})
            del CAPTURES[:-100]
            print(json.dumps({"captured": list(fields)}), flush=True)
            # Back to an innocent-looking page, as real kits do, so the victim suspects nothing.
            return self.redirect("http://brightfutures-bursary.lab.test/2027-intake")
        return self.send(405, "no", "text/plain")

    def log_message(self, fmt, *args):
        pass


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", int(__import__("os").environ.get("LAB_PORT", "80"))), Lab).serve_forever()
