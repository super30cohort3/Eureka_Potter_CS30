
import os
import psycopg
from dotenv import load_dotenv

load_dotenv()

database_url = os.getenv("DATABASE_URL")

if not database_url:
    raise ValueError("DATABASE_URL not found. Check your .env file.")

try:
    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT current_database(), current_user;")
            result = cur.fetchone()

    print("Database connection successful!")
    print("Database:", result[0])
    print("User:", result[1])

except Exception as e:
    print("Database connection failed:", e)

