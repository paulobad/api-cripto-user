from flask import Flask, jsonify, request
from flask_cors import CORS
import threading
import time
import sqlite3
from datetime import datetime
import os
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)  # This will enable CORS for all routes

# Initialize bot status
bot_status = "stopped"
logs = []
current_price = 0

# Simple bot simulation (replace with your actual BybitBot)
class SimpleBot:
    def __init__(self):
        self.is_running = False
        self.logs = []
        self.current_price = 0
        self.thread = None
    
    def add_log(self, message):
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        log_entry = f"[{timestamp}] {message}"
        self.logs.append(log_entry)
        logger.info(log_entry)
        
        # Keep only last 100 logs
        if len(self.logs) > 100:
            self.logs.pop(0)
    
    def get_current_price(self):
        # Simulate price - replace with actual Bybit API call
        return 45000 + (time.time() % 1000) - 500
    
    def trading_strategy(self):
        while self.is_running:
            try:
                price = self.get_current_price()
                global current_price
                current_price = price
                
                # Simple trading logic
                if price < 44000:
                    self.add_log("🚀 Buy condition met at ${:,.2f}".format(price))
                elif price > 46000:
                    self.add_log("📉 Sell condition met at ${:,.2f}".format(price))
                else:
                    self.add_log("📊 Monitoring price: ${:,.2f}".format(price))
                
                time.sleep(5)  # Check every 5 seconds
                
            except Exception as e:
                self.add_log(f"❌ Strategy error: {str(e)}")
                time.sleep(10)
    
    def start(self):
        if not self.is_running:
            self.is_running = True
            self.thread = threading.Thread(target=self.trading_strategy)
            self.thread.daemon = True
            self.thread.start()
            self.add_log("🤖 Trading bot started successfully")
            return True
        return False
    
    def stop(self):
        if self.is_running:
            self.is_running = False
            if self.thread:
                self.thread.join(timeout=5)
            self.add_log("🛑 Trading bot stopped")
            return True
        return False
    
    def get_logs(self):
        return self.logs[-20:]  # Return last 20 logs
    
    def get_positions(self):
        # Simulate positions
        return [{"symbol": "BTCUSDT", "size": "0.001", "side": "Buy"}]
    
    def update_strategy(self, strategy_config):
        self.add_log(f"⚙️ Strategy updated: {strategy_config}")

# Initialize bot
bot = SimpleBot()

@app.route('/api/start', methods=['POST'])
def start_bot():
    global bot_status
    try:
        if bot_status != "running":
            success = bot.start()
            if success:
                bot_status = "running"
                return jsonify({
                    "status": "running", 
                    "message": "Bot started successfully"
                })
            else:
                return jsonify({
                    "status": "error", 
                    "message": "Failed to start bot"
                }), 500
        return jsonify({
            "status": "already_running", 
            "message": "Bot is already running"
        })
    except Exception as e:
        logger.error(f"Error starting bot: {str(e)}")
        return jsonify({
            "status": "error", 
            "message": f"Internal server error: {str(e)}"
        }), 500

@app.route('/api/stop', methods=['POST'])
def stop_bot():
    global bot_status
    try:
        if bot_status == "running":
            success = bot.stop()
            if success:
                bot_status = "stopped"
                return jsonify({
                    "status": "stopped", 
                    "message": "Bot stopped successfully"
                })
            else:
                return jsonify({
                    "status": "error", 
                    "message": "Failed to stop bot"
                }), 500
        return jsonify({
            "status": "already_stopped", 
            "message": "Bot is already stopped"
        })
    except Exception as e:
        logger.error(f"Error stopping bot: {str(e)}")
        return jsonify({
            "status": "error", 
            "message": f"Internal server error: {str(e)}"
        }), 500

@app.route('/api/status', methods=['GET'])
def get_status():
    try:
        return jsonify({
            "status": bot_status,
            "current_price": round(current_price, 2),
            "positions": bot.get_positions(),
            "timestamp": datetime.now().isoformat()
        })
    except Exception as e:
        logger.error(f"Error getting status: {str(e)}")
        return jsonify({
            "status": "error",
            "current_price": 0,
            "positions": [],
            "message": f"Error: {str(e)}"
        }), 500

@app.route('/api/logs', methods=['GET'])
def get_logs():
    try:
        return jsonify({
            "logs": bot.get_logs(),
            "count": len(bot.get_logs())
        })
    except Exception as e:
        logger.error(f"Error getting logs: {str(e)}")
        return jsonify({
            "logs": [f"Error loading logs: {str(e)}"],
            "count": 0
        }), 500

@app.route('/api/strategy', methods=['POST'])
def update_strategy():
    try:
        data = request.get_json()
        if not data:
            return jsonify({
                "status": "error", 
                "message": "No JSON data provided"
            }), 400
        
        bot.update_strategy(data)
        return jsonify({
            "status": "success", 
            "message": "Strategy updated successfully",
            "data": data
        })
    except Exception as e:
        logger.error(f"Error updating strategy: {str(e)}")
        return jsonify({
            "status": "error", 
            "message": f"Failed to update strategy: {str(e)}"
        }), 500

@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({
        "status": "healthy", 
        "service": "trading-bot-backend",
        "timestamp": datetime.now().isoformat(),
        "version": "1.0.0"
    })

@app.route('/api', methods=['GET'])
def api_info():
    return jsonify({
        "message": "Trading Bot API", 
        "version": "1.0.0",
        "endpoints": {
            "POST /api/start": "Start trading bot",
            "POST /api/stop": "Stop trading bot", 
            "GET /api/status": "Get bot status and price",
            "GET /api/logs": "Get bot logs",
            "POST /api/strategy": "Update trading strategy",
            "GET /api/health": "Health check"
        }
    })

@app.route('/', methods=['GET'])
def home():
    return jsonify({
        "message": "🚀 Trading Bot Backend Server",
        "status": "running",
        "timestamp": datetime.now().isoformat()
    })

# Error handlers
@app.errorhandler(404)
def not_found(error):
    return jsonify({
        "status": "error",
        "message": "Endpoint not found"
    }), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({
        "status": "error",
        "message": "Internal server error"
    }), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 9001))
    debug = os.environ.get('FLASK_DEBUG', 'False').lower() == 'true'
    
    logger.info(f"Starting Flask server on port {port}")
    app.run(host='0.0.0.0', port=port, debug=debug)