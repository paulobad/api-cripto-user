import hmac
import hashlib
import requests
import json
import time
import threading
from datetime import datetime

class BybitBot:
    def __init__(self):
        self.api_key = ".env_API_KEY"
        self.api_secret = ".env_API_SECRET"
        self.base_url = "https://api-testnet.bybit.com"
        self.is_running = False
        self.current_price = 0
        self.logs = []
        self.websocket_thread = None
        
    def generate_signature(self, params):
        param_str = str(int(time.time() * 1000)) + self.api_key + "5000" + params
        return hmac.new(
            bytes(self.api_secret, "utf-8"),
            param_str.encode("utf-8"),
            hashlib.sha256
        ).hexdigest()
    
    def add_log(self, message):
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        log_entry = f"[{timestamp}] {message}"
        self.logs.append(log_entry)
        print(log_entry)
        
        # Keep only last 1000 logs
        if len(self.logs) > 1000:
            self.logs.pop(0)
    
    def get_current_price(self):
        try:
            endpoint = "/v5/market/tickers"
            params = "category=linear&symbol=BTCUSDT"
            signature = self.generate_signature(params)
            
            headers = {
                'X-BAPI-API-KEY': self.api_key,
                'X-BAPI-SIGN': signature,
                'X-BAPI-SIGN-TYPE': '2',
                'X-BAPI-TIMESTAMP': str(int(time.time() * 1000)),
                'X-BAPI-RECV-WINDOW': '5000'
            }
            
            response = requests.get(f"{self.base_url}{endpoint}?{params}", headers=headers)
            data = response.json()
            
            if data['retCode'] == 0:
                self.current_price = float(data['result']['list'][0]['lastPrice'])
                return self.current_price
        except Exception as e:
            self.add_log(f"Error getting price: {str(e)}")
        return 0
    
    def place_order(self, side, qty, price, order_type="Limit"):
        try:
            endpoint = "/v5/order/create"
            payload = {
                "category": "linear",
                "symbol": "BTCUSDT",
                "side": side,
                "orderType": order_type,
                "qty": str(qty),
                "price": str(price),
                "timeInForce": "GoodTillCancel"
            }
            
            signature = self.generate_signature(json.dumps(payload))
            headers = {
                'X-BAPI-API-KEY': self.api_key,
                'X-BAPI-SIGN': signature,
                'X-BAPI-SIGN-TYPE': '2',
                'X-BAPI-TIMESTAMP': str(int(time.time() * 1000)),
                'X-BAPI-RECV-WINDOW': '5000',
                'Content-Type': 'application/json'
            }
            
            response = requests.post(f"{self.base_url}{endpoint}", headers=headers, json=payload)
            return response.json()
        except Exception as e:
            self.add_log(f"Error placing order: {str(e)}")
            return None
    
    def trading_strategy(self):
        while self.is_running:
            try:
                price = self.get_current_price()
                
                # Simple strategy: Buy when price drops 1%, Sell when rises 1%
                if price > 0:
                    # Your trading logic here
                    if price < 40000:  # Example condition
                        self.add_log("🚀 Buy condition met")
                        # self.place_order("Buy", "0.001", str(price))
                    
                    if price > 45000:  # Example condition
                        self.add_log("📉 Sell condition met")
                        # self.place_order("Sell", "0.001", str(price))
                
                time.sleep(5)  # Check every 5 seconds
                
            except Exception as e:
                self.add_log(f"Strategy error: {str(e)}")
                time.sleep(10)
    
    def start(self):
        self.is_running = True
        self.websocket_thread = threading.Thread(target=self.trading_strategy)
        self.websocket_thread.daemon = True
        self.websocket_thread.start()
        self.add_log("Bot started 🚀")
    
    def stop(self):
        self.is_running = False
        self.add_log("Bot stopped ⏹️")
    
    def get_logs(self):
        return self.logs[-50:]  # Return last 50 logs
    
    def get_positions(self):
        # Implement position tracking
        return []
    
    def update_strategy(self, strategy_config):
        # Update trading strategy parameters
        self.add_log(f"Strategy updated: {strategy_config}")