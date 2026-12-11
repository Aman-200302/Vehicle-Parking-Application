import os

# all configration of application will be here like connecting our app to database(flask-sqlalchemy) or with flask-security
class Config:
    DEBUG = False
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_DATABASE_URI = get_database_uri()
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_pre_ping": True,
        "pool_recycle": 280,
    }
    

class LocalDevelopmentConfig(Config):
    # configurtion for database
    def get_database_uri():
        db_url = os.environ.get("DATABASE_URL")
        if db_url:
            if db_url.startswith("postgres://"):
                db_url = db_url.replace("postgres://", "postgresql://", 1)
            return db_url
        return "sqlite:///PV2.sqlite3"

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
