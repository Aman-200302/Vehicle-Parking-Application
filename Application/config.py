import os

# all configration of application will be here like connecting our app to database(flask-sqlalchemy) or with flask-security
class Config:
    DEBUG = False
    SQLALCHEMY_TRACK_MODIFICATIONS = True   #these are just variables here
    

class LocalDevelopmentConfig(Config):
    # configurtion for database
    SQLALCHEMY_DATABASE_URI =  "sqlite:///PV2.sqlite3"  #it tells that where to create the db and what will be the name of db 

    # configuration for security
    SECRET_KEY = "this-is-a-secret-key"      #secret key helps us to encrypt the user credentials in the session
    SECURITY_PASSWORD_HASH = "bcrypt"        # documents of flask security use bcrypt as a machenism for hashing password
    SECURITY_PASSWORD_SALT = "this-is-password-salt"                #Helps in encrypting(hashing) the password. work like secret key
    WTF_CSRF_ENABLED = False  # cheaking for forms , are they come from same application because in mad 2 we have exclusive front and back end
    SECURITY_TOKEN_AUTHENTICATION_HEADER = "Authentication-Token"

    # configuration for Flask-Caching with Redis
    REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")
    CACHE_TYPE = "RedisCache"
    CACHE_DEFAULT_TIMEOUT = 300
    CACHE_REDIS_URL = REDIS_URL
