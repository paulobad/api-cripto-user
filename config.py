import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    API_KEY = os.getenv('.env_API_KEY')
    API_SECRET = os.getenv('.env_API_SECRET')
    BASE_URL = "https://api-testnet.bybit.com"