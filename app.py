from dotenv import load_dotenv

load_dotenv()


from celery.schedules import crontab  # crontab is a custome shedular
from flask import Flask
from flask_cors import CORS
from flask_security import (  # API's of flask security which contains various methods 
    Security,
    SQLAlchemyUserDatastore,
)
from werkzeug.security import generate_password_hash

from Application.celery_init import celery_init_app
from Application.config import LocalDevelopmentConfig
from Application.database import db
from Application.extensions import cache
from Application.models import Role, User

from sqlalchemy.exc import IntegrityError, OperationalError


def create_app():
    app = Flask(__name__)       
    app.config.from_object(LocalDevelopmentConfig)  
    db.init_app(app)  
    cache.init_app(app)     
    datastore = SQLAlchemyUserDatastore(db, User, Role)  
    app.security = Security(app, datastore) 
    app.app_context().push()       
    return app      



app = create_app()
celery = celery_init_app(app)

# Allow Vite frontend (localhost:5173) and custom auth headers
CORS(app, resources={
    r"/api/*": {
        "origins": ["http://localhost:5173", "http://127.0.0.1:5173"],
        "allow_headers": ["Content-Type", "Authentication-Token"]
    }
})

with app.app_context():  

    try:
        db.create_all()
    except OperationalError:
        db.session.rollback()

    try:
        app.security.datastore.find_or_create_role(name="Admin", description="Superuser")
        app.security.datastore.find_or_create_role(name="User", description="General User")
        db.session.commit()
    except IntegrityError:
        db.session.rollback()

   
    try:
        if not app.security.datastore.find_user(email="user0@admin.com"):
            app.security.datastore.create_user(
                email="user0@admin.com",
                user_name="Admin",
                password=generate_password_hash("1234"),
                roles=["Admin"],
            )
            db.session.commit()
    except IntegrityError:
        db.session.rollback()

from Application.routes import *
        

@celery.on_after_finalize.connect
def setup_peroidic_task(sender, **kwargs):
    sender.add_periodic_task(
        crontab(minute = '*/2' ),   # minute = '*/2' every 2 minutes     #hour = 7, minute = 30, day_of_week = 1  check on periodic tasks celery
        monthly_report.s(),     # .s for shedule just like .delay() in time module
    )        
if __name__ == '__main__':
    app.run()
 