import os
import smtplib
from email import encoders
from email.mime.base import MIMEBase
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

SMTP_SERVER_HOST = "smtp.gmail.com"
SMTP_SERVER_PORT = 587
SENDER_ADDRESS = os.environ.get("SENDER_ADDRESS")  # Your @gmail.com address
SENDER_PASSWORD = os.environ.get("SENDER_PASSWORD")  # 16-char Google App Password


def send_email(to_address, subject, message, content="html", attachment_file=None):
    if not SENDER_ADDRESS or not SENDER_PASSWORD:
        raise ValueError("SENDER_ADDRESS and SENDER_PASSWORD environment variables must be set.")

    msg = MIMEMultipart()
    msg["From"] = f"Vehicle Parking App <{SENDER_ADDRESS}>"
    msg["To"] = to_address
    msg["Subject"] = subject

    if content == "html":
        msg.attach(MIMEText(message, "html"))
    else:
        msg.attach(MIMEText(message, "plain"))

    if attachment_file and os.path.exists(attachment_file):
        with open(attachment_file, "rb") as attachment:
            part = MIMEBase("application", "octet-stream")
            part.set_payload(attachment.read())
        encoders.encode_base64(part)
        part.add_header("Content-Disposition", f"attachment; filename={os.path.basename(attachment_file)}")
        msg.attach(part)

    with smtplib.SMTP(host=SMTP_SERVER_HOST, port=SMTP_SERVER_PORT, timeout=15) as server:
        server.starttls()
        server.login(SENDER_ADDRESS, SENDER_PASSWORD)
        server.send_message(msg)

    return True
