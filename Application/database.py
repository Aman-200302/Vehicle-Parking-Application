from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()  # reason why we create our db saparate because we need only db in resources.py , routs.py or others  