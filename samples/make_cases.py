"""Builds the test cases that are generated rather than written by hand. Everything here is a Burn Box
test asset on reserved .test names; nothing in it can run outside the box.

  python3 samples/make_cases.py

Graduate_Job_Offer.pdf      a "job offer" PDF set to launch a program when opened (the program is not included)
CV_Template.pdf             an ordinary one-page PDF (clean control)
bursary_award.eml           a "your bursary is approved" email: forged sender, a link to the bursary phishing
                            page, and Graduate_Job_Offer.pdf attached as the "acceptance form"
"""
from email.message import EmailMessage
from pathlib import Path

here = Path(__file__).parent


def pdf(objs):
    out, offs = bytearray(b"%PDF-1.4\n"), []
    for i, o in enumerate(objs, 1):
        offs.append(len(out))
        out += f"{i} 0 obj\n".encode() + o + b"\nendobj\n"
    x = len(out)
    out += f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode() + b"".join(f"{o:010d} 00000 n \n".encode() for o in offs)
    out += f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{x}\n%%EOF\n".encode()
    return bytes(out)


def text_page(lines, catalog_extra=b""):
    body = " ".join(f"BT /F1 13 Tf 72 {720 - 22 * i} Td ({t}) Tj ET" for i, t in enumerate(lines)).encode()
    return pdf([
        b"<< /Type /Catalog /Pages 2 0 R" + catalog_extra + b" >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length " + str(len(body)).encode() + b" >>\nstream\n" + body + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ])


offer = text_page(
    ["Northbridge Analytics: Graduate Offer", "Congratulations! Open the attached form to accept.", "Burn Box test case. Not a real company."],
    # On opening, launch a program that would "accept the offer". The program does not exist in this file.
    b" /OpenAction << /S /Launch /F (accept_offer.exe) /NewWindow true >>",
)
(here / "Graduate_Job_Offer.pdf").write_bytes(offer)

cv = text_page(["Curriculum Vitae", "Name:", "Education:", "Experience:", "Skills:", "Burn Box test case: an ordinary PDF."])
(here / "CV_Template.pdf").write_bytes(cv)

msg = EmailMessage()
msg["From"] = '"Bright Futures Bursary Fund" <awards@brightfutures-bursary.lab.test>'
msg["Reply-To"] = "payouts@brightfutures-bursery.lab.test"
msg["Return-Path"] = "<bounce@mass-mailer-4410.lab.test>"
msg["To"] = "student@university.example"
msg["Subject"] = "Congratulations! Your 2027 bursary of R 45,000 is approved"
msg["Date"] = "Mon, 30 Nov 2026 07:15:00 +0000"
msg["Message-ID"] = "<award.4471@mass-mailer-4410.lab.test>"
msg["Authentication-Results"] = "mx.university.example; spf=fail smtp.mailfrom=mass-mailer-4410.lab.test; dkim=none; dmarc=fail header.from=brightfutures-bursary.lab.test"
msg.set_content(
    "Dear student,\n\nYour application for a 2027 Bright Futures bursary of R 45,000 has been approved. "
    "To release the first payment, confirm your award within 24 hours or it goes to the next applicant.\n\n"
    "Confirm your bursary: https://brightfutures-bursary.lab.test/confirm\n\nThen open the attached acceptance form.\n\n"
    "Awards Office\nBright Futures Bursary Fund\n"
)
msg.add_alternative(
    """<html><body style="font-family:Arial,sans-serif">
<p>Dear student,</p>
<p>Your application for a 2027 Bright Futures bursary of <b>R 45,000</b> has been approved. To release the first payment, confirm your award within 24 hours or it goes to the next applicant.</p>
<p><a href="http://brightfutures-bursary.lab.test/confirm?award=4471">Confirm My Bursary</a></p>
<p>Then open the attached acceptance form.</p>
<p>Awards Office<br>Bright Futures Bursary Fund</p>
</body></html>""",
    subtype="html",
)
msg.add_attachment(offer, maintype="application", subtype="pdf", filename="Bursary_Acceptance_Form.pdf")
(here / "bursary_award.eml").write_bytes(bytes(msg))
print("wrote Graduate_Job_Offer.pdf, CV_Template.pdf, bursary_award.eml")
