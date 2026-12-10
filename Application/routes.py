import hmac
import os
import secrets
from datetime import datetime

from celery.result import AsyncResult
from dotenv import load_dotenv
from flask import current_app as app
from flask import jsonify, render_template, request, send_from_directory
from flask_security import (  #login_user() load user to session after logged in
    auth_required,
    current_user,
    login_user,
    logout_user,
    roles_accepted,
    roles_required,
)
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from werkzeug.security import check_password_hash, generate_password_hash

from Application.extensions import cache

from .database import db
from .models import *
from .tasks import csv_report, parkingLot_update
from .utils import role_list

load_dotenv()


@app.route('/')  # starting point of application on which our Vue js will run
def home():
    return render_template('index.html')


@app.route('/api/user')
@auth_required("token")
@roles_accepted("User", "Admin")        #Authorization for both user and admin
def user_home():
    user = current_user      #retrieve user from session in from of object not quary from database
    return jsonify({
        "email": user.email,
        "user_name": user.user_name,
        "password" : user.password
    })

@app.route('/api/login',methods=['POST'])
def login():
    body = request.get_json()
    email = body['email']
    password = body['password']

    if not email or not password:
        return jsonify({
            "message": "Email and Password are required !"
        }), 400
    
    user = app.security.datastore.find_user(email = email)

    if user:
        
        if check_password_hash(user.password , password):
            login_user(user)            #add this user to session
            return jsonify({
                "id": user.id,
                "user_name": user.user_name,
                "auth-token": user.get_auth_token(),
                "roles" : role_list(user.roles)
            }), 200
        
        else:
            return jsonify({
                "message":"Invalid password"
            }), 400
    else:
        return jsonify({
            "message":"User not found! Please register"
        })    , 404


############################################# Registration Layer ##########################################

OTP_TTL_SECONDS = 300  # 5 minutes
MAX_OTP_ATTEMPTS = 3

GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID")

@app.route("/api/auth/google", methods=["POST"])
def google_auth():
    """
    Verifies a Google Identity Services ID token, finds or creates the User
    via Flask-Security datastore, and returns a standard auth-token.
    """
    data = request.get_json(silent=True) or {}
    token = data.get("credential")

    if not token:
        return jsonify({"message": "Missing Google credential token."}), 400

    if not GOOGLE_CLIENT_ID:
        return jsonify({"message": "Google OAuth is not configured on the server."}), 500

    try:
        # Verifies signature, expiry, issuer, and audience against your Client ID
        idinfo = id_token.verify_oauth2_token(
            token,
            google_requests.Request(),
            GOOGLE_CLIENT_ID,
        )
    except ValueError:
        return jsonify({"message": "Invalid or expired Google token."}), 401

    if not idinfo.get("email_verified"):
        return jsonify({"message": "Google account email is not verified."}), 400

    email = idinfo["email"].strip().lower()
    user_name = idinfo.get("name") or email.split("@")[0]

    user = app.security.datastore.find_user(email=email)

    # First-time Google user: auto-register with a random unguessable password hash
    if not user:
        user = app.security.datastore.create_user(
            email=email,
            user_name=user_name,
            password=generate_password_hash(secrets.token_urlsafe(32)),
            roles=["User"],
        )
        db.session.commit()

    if not user.active:
        return jsonify({"message": "Account is disabled."}), 403

    login_user(user)
    return jsonify({
        "id": user.id,
        "user_name": user.user_name,
        "auth-token": user.get_auth_token(),
        "roles": role_list(user.roles),
    }), 200



def _otp_cache_key(email: str) -> str:
    return f"reg_otp:{email.strip().lower()}"


@app.post('/api/register')
def create_user():
    credential = request.get_json() or {}
    email = (credential.get("email") or "").strip().lower()
    user_name = (credential.get("user_name") or "").strip()
    password = credential.get("password") or ""

    if not email or not user_name or not password:
        return jsonify({
            "message": "Email, username, and password are required!"
        }), 400

    if not app.security.datastore.find_user(email=email):
        app.security.datastore.create_user(
            email=email,
            user_name=user_name,
            password=generate_password_hash(password),
            roles=["User"]
        )
        db.session.commit()
        return jsonify({
            "message": "User created successfully!"
        }), 201
    else:
        return jsonify({
            "message": "User already exists!"
        }), 400


@app.route('/api/logout', methods=['POST'])
@auth_required("token")
def logout():
    logout_user()
    return jsonify({"message": "User logged out successfully"}), 200



# ---------------- Admin Routes ----------------

@app.route('/admin/parkinglots', methods=['POST'])
@roles_required('Admin')
@auth_required('token')
def create_parking_lot():
    data = request.json
    lot = ParkingLot(
        name=data['name'],
        address=data['address'],
        pin_code=data['pin_code'],
        price=data['price'],
        number_of_spots=data.get('number_of_spots', 0)  
    )
    db.session.add(lot)
    db.session.commit()

    # Create spots based on number_of_spots
    for _ in range(lot.number_of_spots):
        spot = ParkingSpot(lot_id=lot.id, status='A')
        db.session.add(spot)

    db.session.commit()
    cache.delete('parking_lots')  #  Invalidate after create
    result = parkingLot_update.delay(current_user.user_name)
    return jsonify({'message': 'Parking lot and spots created'}), 201


@app.route('/admin/parkinglots', methods=['GET'])
@cache.cached(timeout = 300, key_prefix = 'parking_lots')  # Cache the parking lots for 5 minutes
@roles_required('Admin')
@auth_required('token')
def get_parking_lots():
    lots = ParkingLot.query.all()
    if not lots:
        return jsonify({'message': 'No parking lots found'})    
    return jsonify([{
        'id': lot.id,
        'name': lot.name,
        'address': lot.address,
        'pin_code': lot.pin_code,
        'price': lot.price,
        'number_of_spots': len(lot.spots),
    } for lot in lots])

@app.route('/admin/parkinglots/<int:lot_id>', methods=['PUT'])
@roles_required('Admin')
@auth_required('token')
def update_parking_lot(lot_id):
    lot = ParkingLot.query.get_or_404(lot_id)
    data = request.json

    current_total_spots = len(lot.spots)
    occupied_spots = len([s for s in lot.spots if s.status == 'O'])
    new_total_spots = int(data["number_of_spots"])

    if new_total_spots < occupied_spots:
        return jsonify({'message': f'Cannot set number of spots below currently occupied spots ({occupied_spots})'}), 400

    # Update lot info
    lot.name = data["name"]
    lot.address = data["address"]
    lot.pin_code = data["pin_code"]
    lot.price = data["price"]

    # Add or remove spots to match new total
    if new_total_spots > current_total_spots:
        for _ in range(new_total_spots - current_total_spots):
            spot = ParkingSpot(lot_id=lot.id, status='A')
            db.session.add(spot)
    elif new_total_spots < current_total_spots:
        # Remove available (non-occupied) spots first
        removable_spots = [s for s in lot.spots if s.status == 'A'][:current_total_spots - new_total_spots]
        for s in removable_spots:
            db.session.delete(s)

    lot.number_of_spots = new_total_spots
    db.session.commit()
    cache.delete('parking_lots')
    return jsonify({'message': 'Parking lot updated'})


@app.route('/admin/parkinglots/<int:lot_id>', methods=['DELETE'])
@roles_required('Admin')
@auth_required('token')
def delete_parking_lot(lot_id):
    lot = ParkingLot.query.get_or_404(lot_id)
    db.session.delete(lot)
    db.session.commit()
    cache.delete('parking_lots')
    return jsonify({'message': 'Parking lot deleted'})

@app.route('/admin/parkinglots/<int:lot_id>/spots', methods=['GET'])
@roles_required('Admin')
@auth_required('token')
def get_parking_spots(lot_id):
    lot = ParkingLot.query.get_or_404(lot_id)
    return jsonify([{
        'id': spot.id,
        'status': spot.status
    } for spot in lot.spots])


@app.route('/admin/spot/<int:spot_id>/reservation', methods=['GET'])
@roles_required('Admin')
@auth_required('token')
def get_reservation_by_spot(spot_id):
    # Get the current active reservation for this spot (i.e. not yet left)
    reservation = Reservation.query.filter_by(spot_id=spot_id).filter(Reservation.leaving_timestamp == None).first()
    user = User.query.get(reservation.user_id) if reservation else None
    if reservation:
        return jsonify({
            'id': reservation.id,
            'user_id': reservation.user_id,
            'user_name': user.user_name if user else None,
            'parking_timestamp': reservation.parking_timestamp.strftime("%Y-%m-%d %H:%M:%S"),
            'leaving_timestamp': reservation.leaving_timestamp.strftime("%Y-%m-%d %H:%M:%S") if reservation.leaving_timestamp else None,
            'cost': reservation.parking_cost
        })
    return jsonify({'message': 'No active reservation found'}), 404


@app.route('/admin/users', methods=['GET'])
@roles_required('Admin')
def get_all_users():
    users = User.query.all()
    return jsonify([{'id': user.id, 'user_name': user.user_name, 'email': user.email} for user in users])

@app.route('/admin/reservations', methods=['GET'])
@roles_required('Admin')
@auth_required('token')
def view_all_reservations():
    res = Reservation.query.all()
    return jsonify([{
        'id': r.id,
        'spot_id': r.spot_id,
        'user_id': r.user_id,
        'parking_timestamp': r.parking_timestamp,
        'leaving_timestamp': r.leaving_timestamp,
        'cost': (r.parking_timestamp - r.leaving_timestamp)* r.spot.lot.price if r.leaving_timestamp else "Not yet left",
    } for r in res])

@app.route('/admin/summary', methods=['GET'])
@roles_required('Admin')
@auth_required('token')
def admin_summary():
    lots = ParkingLot.query.all()
    total_lots = len(lots)
    total_spots = sum(len(lot.spots) for lot in lots)
    
    reservations = Reservation.query.all()
    total_reservations = len(reservations)
    
    revenue = round(sum(r.parking_cost for r in reservations if r.parking_cost) , 2)

    return jsonify({
        "total_lots": total_lots,
        "total_spots": total_spots,
        "total_reservations": total_reservations,
        "revenue": revenue 
    })


# ---------------- User Routes ----------------

@app.route('/user/parkinglots', methods=['GET'])
@roles_required('User')
@auth_required('token')
def get_available_lots():
    lots = ParkingLot.query.all()
    return jsonify([{
        'id': lot.id,
        'name': lot.name,
        'price': lot.price,
        'address': lot.address,
        'pin_code': lot.pin_code,
        'available_spots': len([s for s in lot.spots if s.status == 'A'])
    } for lot in lots])

@app.route('/user/parkinglots/<int:lot_id>', methods=['GET'])
@roles_required('User')
@auth_required('token')
def get_parking_lot_details(lot_id):
    lot = ParkingLot.query.get_or_404(lot_id)
    return jsonify({
        'id': lot.id,
        'name': lot.name,
        'address': lot.address,
        'pin_code': lot.pin_code,
        'price': lot.price,
        'available_spots': len([s for s in lot.spots if s.status == 'A'])
    })

@app.route('/user/reserve/<int:lot_id>', methods=['POST'])
@roles_required('User')
@auth_required('token')
def reserve_spot(lot_id):
    lot = ParkingLot.query.get_or_404(lot_id)
    available_spot = []
    for s in lot.spots:
        if s.status == 'A':
            available_spot.append(s)
    if not available_spot:
        return jsonify({'message': 'No available spot'})

    available_spot[0].status = 'O'
    lot.number_of_spots -= 1
    reservation = Reservation(
        spot_id=available_spot[0].id,
        user_id=current_user.id,
        parking_timestamp=datetime.utcnow(),
        parking_cost=0.0,
    )
    db.session.add(reservation)
    db.session.commit()
    return jsonify({'message': 'Spot reserved', 'spot_id': available_spot[0].id})

@app.route('/user/release/<int:reservation_id>', methods=['POST'])
@roles_required('User')
@auth_required('token')
def release_spot(reservation_id):
    res = Reservation.query.get_or_404(reservation_id)
    res.leaving_timestamp = datetime.utcnow()
    duration = (res.leaving_timestamp - res.parking_timestamp).total_seconds() / 3600.0
    res.parking_cost = duration * res.spot.lot.price
    res.spot.status = 'A'
    db.session.commit()
    return jsonify({'message': 'Spot released', 'cost': res.parking_cost})

@app.route('/user/history', methods=['GET'])
@roles_required('User')
@auth_required('token')
def get_parking_history():
    history = Reservation.query.filter(
        Reservation.user_id == current_user.id,
        Reservation.leaving_timestamp != None
    ).all()

    return jsonify([{
        'spot_id': r.spot_id,
        'start': r.parking_timestamp.strftime("%Y-%m-%d %H:%M"),
        'end': r.leaving_timestamp.strftime("%Y-%m-%d %H:%M"),
        'cost': round(
            (r.leaving_timestamp - r.parking_timestamp).total_seconds() / 3600.0 * r.spot.lot.price, 2
        ),
        'lot_name': r.spot.lot.name
    } for r in history])


@app.route('/user/current_reservations', methods=['GET'])
@roles_required('User')
@auth_required('token')
def get_my_reservation():
    res = Reservation.query.filter_by(user_id=current_user.id, leaving_timestamp=None ).all()
    if res:
            return jsonify([{
                        'id': r.id,
                        'spot_id': r.spot_id,
                        'lot_name': r.spot.lot.name,
                        'parking_timestamp': r.parking_timestamp,
                        'leaving_timestamp': r.leaving_timestamp if r.leaving_timestamp else None,
                        'cost': round(
                            (r.leaving_timestamp - r.parking_timestamp).total_seconds() / 3600.0 * r.spot.lot.price, 2
                        ) if r.leaving_timestamp else "Not yet left"
                    } for r in res])
    return jsonify(None)  # No active reservation



@app.route('/api/export')   # this for trigger a task
@auth_required('token')    
@roles_required('User')
def export_csv():
    user = current_user
    result = csv_report.delay(user.id) # async func call and this return a object which contain id , success, result etc.
    return jsonify({
        "id" : result.id,
        "result" : result.result
    })

@app.route('/api/csv_result/<id>')
@auth_required('token')    
@roles_required('User')  
def csv_result(id):
    result = csv_report.AsyncResult(id)

    if result.state == 'SUCCESS':
        return send_from_directory('static', result.result)
    else:
        return jsonify({"error": "File not ready"}), 202


