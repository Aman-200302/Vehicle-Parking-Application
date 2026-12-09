import hmac
import os
import secrets
from datetime import datetime

from celery.result import AsyncResult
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
from werkzeug.security import check_password_hash, generate_password_hash

from Application.extensions import cache

from .database import db
from .models import *
from .tasks import csv_report, monthly_report, parkingLot_update, send_otp_email
from .utils import role_list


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


def _otp_cache_key(email: str) -> str:
    return f"reg_otp:{email.strip().lower()}"


@app.route("/api/register/request-otp", methods=["POST"])
def request_registration_otp():
    """
    Step 1: Validate registration fields, cache hashed user data + OTP,
    and trigger the Celery email task.
    """
    data = request.get_json(silent=True) or {}

    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    user_name = (data.get("user_name") or "").strip()

    if not email or not password or not user_name:
        return jsonify({"message": "User name, email, and password are required."}), 400

    # Check existing user using Flask-Security datastore
    if app.security.datastore.find_user(email=email):
        return jsonify({"message": "An account with this email already exists."}), 409

    # Generate a cryptographically secure 6-digit OTP
    otp = f"{secrets.randbelow(1_000_000):06d}"

    # Pre-hash password so plaintext credentials are never stored in cache
    pending_registration = {
        "email": email,
        "password_hash": generate_password_hash(password),
        "user_name": user_name,
        "otp": otp,
        "attempts": 0,
    }

    cache.set(_otp_cache_key(email), pending_registration, timeout=OTP_TTL_SECONDS)

    # Dispatch email asynchronously via Celery
    send_otp_email.delay(recipient_email=email, otp=otp, user_name=user_name)

    return jsonify({
        "message": "OTP sent to your email. Please verify within 5 minutes.",
        "expires_in": OTP_TTL_SECONDS,
    }), 200


@app.route("/api/register/verify-otp", methods=["POST"])
def verify_registration_otp():
    """
    Step 2: Verify the submitted OTP against cached data and commit the new user.
    """
    data = request.get_json(silent=True) or {}

    email = (data.get("email") or "").strip().lower()
    submitted_otp = (data.get("otp") or "").strip()

    if not email or not submitted_otp:
        return jsonify({"message": "Email and OTP are required."}), 400

    cache_key = _otp_cache_key(email)
    pending_data = cache.get(cache_key)

    if not pending_data:
        return jsonify({"message": "OTP expired or no registration found. Please request a new OTP."}), 400

    # Constant-time comparison to prevent timing attacks
    if not hmac.compare_digest(submitted_otp, pending_data["otp"]):
        attempts = pending_data.get("attempts", 0) + 1
        if attempts >= MAX_OTP_ATTEMPTS:
            cache.delete(cache_key)
            return jsonify({"message": "Maximum verification attempts exceeded. Please request a new OTP."}), 429

        pending_data["attempts"] = attempts
        cache.set(cache_key, pending_data, timeout=OTP_TTL_SECONDS)
        remaining = MAX_OTP_ATTEMPTS - attempts
        return jsonify({"message": f"Invalid OTP. {remaining} attempt(s) remaining."}), 400

    # Prevent race-condition duplicates
    if app.security.datastore.find_user(email=email):
        cache.delete(cache_key)
        return jsonify({"message": "Account already registered."}), 409

    # Create user via Flask-Security datastore so fs_uniquifier, active, and roles are set properly
    try:
        app.security.datastore.create_user(
            email=pending_data["email"],
            user_name=pending_data["user_name"],
            password=pending_data["password_hash"],
            roles=["User"],
        )
        db.session.commit()
    except Exception:
        db.session.rollback()
        return jsonify({"message": "Database error while creating account."}), 500

    # Clean up temporary cache entry
    cache.delete(cache_key)

    return jsonify({"message": "Email verified and registration complete. You can now log in."}), 201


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


