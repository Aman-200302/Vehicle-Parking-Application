import csv
import datetime
import os

import requests  # python module not flask just like fetch in js
from celery import (
    shared_task,  # shared task is given us from celery module which connect our tasks to our app just like to use our flask app we import current_app there.
)

from .mail import send_email
from .models import *
from .utils import formate_report


@shared_task(ignore_result = False, name = 'download_csv_report')       #using name for worker to identify 
def csv_report(user_id):
    user = User.query.filter_by(id=user_id).first()
    reservations = Reservation.query.filter_by(user_id=user_id).all()   # get all reservations from database
    csv_file_name = f'reservation_{datetime.datetime.now().strftime("%f")}.csv'#reservation_123456.csv
    if not reservations:   # if no reservation found
        with open(f'static/{csv_file_name}', 'w', newline="") as csvfile:
            res_csv = csv.writer(csvfile, delimiter=",")
            res_csv.writerow(['Sr No', 'Reservation ID', 'Spot ID', 'Parking Timestamp', 'Leaving Timestamp', 'Cost'])
        return f"EMPTY::{csv_file_name}"

    with open(f'static/{csv_file_name}', 'w', newline = "") as csvfile:
    # csvfile = open(f'static/{csv_file_name}', w, newlinr = "")        # Same thing 
        sr_no = 1
        res_csv = csv.writer(csvfile, delimiter = ",")
        res_csv.writerow(['Sr No', 'Reservation ID', 'Spot ID', 'Parking Timestamp', 'Leaving Timestamp', 'Cost'])
        for res in reservations:
            this_res = [sr_no, res.id, res.spot_id, res.parking_timestamp, res.leaving_timestamp, res.parking_cost]
            res_csv.writerow(this_res)
            sr_no += 1

    return csv_file_name

@shared_task(ignore_result = False, name = 'monthly_report')
def monthly_report():
    users = User.query.all()
    for user in users[1:]:
        user_data = {}
        reservations = Reservation.query.filter_by(user_id = user.id).all()
        user_data['username'] = user.user_name
        user_data['email'] = user.email
        user_res = []
        for res in user.reservations:
            this_res = {}
            this_res["id"] = res.id
            this_res["spot_id"] = res.spot_id
            this_res["parking_timestamp"] = res.parking_timestamp
            this_res["leaving_timestamp"] = res.leaving_timestamp if res.leaving_timestamp else "Not yet left"
            this_res["parking_cost"] = res.parking_cost if res.parking_cost else "Not yet calculated"
            user_res.append(this_res)
        user_data["user_res"] = user_res
        message = formate_report('static/mail_report.html', user_data)
        send_email(user.email, subject="Monthly report - Vehicle Parking App", message=message)
    return "Monthly report sent"

GCHAT_WEBHOOK_URL = os.environ.get("GCHAT_WEBHOOK_URL")


@shared_task(ignore_result=False, name="parkingLot_update")
def parkingLot_update(user_name):
    if not GCHAT_WEBHOOK_URL:
        raise ValueError("GCHAT_WEBHOOK_URL environment variable is not set.")

    text = f"Hi Users, New Parking lot is added by {user_name}. Please check the app at https://vehicle-parking-application.onrender.com"
    response = requests.post(
        GCHAT_WEBHOOK_URL,
        json={"text": text},
        headers={"Content-Type": "application/json"},
        timeout=10,
    )

    if not response.ok:
        print(f"Google Chat webhook failed [{response.status_code}]: {response.text}")
        response.raise_for_status()

    return "Parking lot update sent to user"   



@shared_task(bind=True, max_retries=3, default_retry_delay=10, name='send_otp_email')
def send_otp_email(self, recipient_email: str, otp: str, user_name: str = "Driver") -> str:
    """
    Sends a 6-digit registration OTP email asynchronously.
    Retries up to 3 times if the SMTP server transiently fails.
    """
    subject = "Verify Your Vehicle Parking Account - OTP"
    body = f"""
    <html>
      <body style="font-family: Arial, sans-serif; color: #1e293b;">
        <h2>Welcome, {user_name}!</h2>
        <p>Use the following One-Time Password (OTP) to complete your registration:</p>
        <div style="font-size: 24px; font-weight: bold; letter-spacing: 4px; 
                    padding: 12px 20px; background: #f1f5f9; display: inline-block; 
                    border-radius: 6px; margin: 12px 0;">
          {otp}
        </div>
        <p>This code expires in <strong>5 minutes</strong>. Do not share it with anyone.</p>
      </body>
    </html>
    """
    try:
        send_email(to_address=recipient_email, subject=subject, message=body)
        return f"OTP sent to {recipient_email}"
    except Exception as exc:
        raise self.retry(exc=exc)