const express = require("express");
const cors = require("cors");
const sqlite3 = require("sqlite3").verbose();
const { open } = require("sqlite");
const WebSocket = require("ws");

const app = express();
app.use(cors());
app.use(express.json());

let botRunning = false;
let tradingInterval = null;
let db;
let ws;

// Initialize SQLite database
(async () => {
  db = await open({
    filename: "./logs.db",
    driver: sqlite3.Database
  });
  await db.exec(`
    CREATE TABLE IF NOT EXISTS logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT,
      message TEXT
    )
  `);
})();

// Add log function
const addLog = async (message) => {
  const timestamp = new Date().toLocaleTimeString();
  await db.run("INSERT INTO logs (timestamp, message) VALUES (?, ?)", [timestamp, message]);
  console.log(`[${timestamp}] ${message}`);
};

// WebSocket for real-time price data
const startWebSocket = () => {
  ws = new WebSocket("wss://stream-testnet.bybit.com/realtime_public");
  
  ws.on("open", () => {
    console.log("WebSocket connected to Bybit");
    ws.send(JSON.stringify({ 
      op: "subscribe", 
      args: ["instrument_info.100ms.BTCUSDT"] 
    }));
  });

  ws.on("message", async (data) => {
    try {
      const parsed = JSON.parse(data);
      if (parsed.topic === "instrument_info.100ms.BTCUSDT" && parsed.data) {
        const price = parseFloat(parsed.data.last_price);
        // You can store price in memory or database for frontend access
        await addLog(`Preço BTC/USDT: $${price}`);
      }
    } catch (error) {
      console.error("WebSocket message error:", error);
    }
  });

  ws.on("close", () => {
    console.log("WebSocket disconnected");
    if (botRunning) {
      setTimeout(startWebSocket, 5000); // Reconnect after 5 seconds
    }
  });

  ws.on("error", (error) => {
    console.error("WebSocket error:", error);
  });
};

// Trading bot logic
const startTradingBot = () => {
  if (tradingInterval) clearInterval(tradingInterval);
  
  tradingInterval = setInterval(async () => {
    if (!botRunning) return;
    
    try {
      // Simulate trading logic - replace with your actual strategy
      const mockPrice = 40000 + Math.random() * 2000; // Random price between 40k-42k
      
      // Example trading conditions
      if (mockPrice < 40100) {
        await addLog("🚀 Condição de compra atingida - Preço abaixo de $40,100");
        // Add your buy logic here
      }
      
      if (mockPrice > 40900) {
        await addLog("📉 Condição de venda atingida - Preço acima de $40,900");
        // Add your sell logic here
      }
      
      await addLog(`📊 Bot verificando mercado - Preço: $${mockPrice.toFixed(2)}`);
      
    } catch (error) {
      await addLog(`❌ Erro no bot: ${error.message}`);
    }
  }, 5000); // Check every 5 seconds
};

// API Routes
app.post("/api/start", async (req, res) => {
  if (botRunning) {
    return res.json({ status: "Rodando 🚀", message: "Bot já está rodando" });
  }
  
  botRunning = true;
  startWebSocket();
  startTradingBot();
  await addLog("Bot iniciado 🚀");
  
  res.json({ status: "Rodando 🚀", message: "Bot iniciado com sucesso" });
});

app.post("/api/stop", async (req, res) => {
  if (!botRunning) {
    return res.json({ status: "Parado ⏹", message: "Bot já está parado" });
  }
  
  botRunning = false;
  if (tradingInterval) {
    clearInterval(tradingInterval);
    tradingInterval = null;
  }
  if (ws) {
    ws.close();
  }
  await addLog("Bot parado ⏹");
  
  res.json({ status: "Parado ⏹", message: "Bot parado com sucesso" });
});

app.get("/api/status", (req, res) => {
  res.json({ 
    status: botRunning ? "Rodando 🚀" : "Parado ⏹",
    timestamp: new Date().toISOString()
  });
});

app.get("/api/logs", async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const size = parseInt(req.query.size) || 50;
    const offset = (page - 1) * size;
    
    // Get total count
    const totalCount = await db.get("SELECT COUNT(*) as count FROM logs");
    
    // Get logs with pagination
    const logs = await db.all(
      "SELECT * FROM logs ORDER BY id DESC LIMIT ? OFFSET ?",
      [size, offset]
    );
    
    res.json({
      logs: logs.reverse(), // Show oldest first
      totalPages: Math.ceil(totalCount.count / size),
      currentPage: page
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/targets", async (req, res) => {
  const { target, stopLoss } = req.body;
  
  if (!target || !stopLoss) {
    return res.status(400).json({ error: "Target e Stop-loss são obrigatórios" });
  }
  
  await addLog(`🎯 Targets atualizados - Alvo: $${target}, Stop-loss: $${stopLoss}`);
  res.json({ 
    message: `Targets atualizados com sucesso! Alvo: $${target}, Stop-loss: $${stopLoss}` 
  });
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({ 
    status: "healthy", 
    botRunning,
    service: "bybit-trading-bot"
  });
});

// Root endpoint
app.get("/", (req, res) => {
  res.json({ 
    message: "Bybit Trading Bot API", 
    version: "1.0.0",
    endpoints: [
      "POST /api/start - Iniciar bot",
      "POST /api/stop - Parar bot",
      "GET /api/status - Status do bot",
      "GET /api/logs - Logs do sistema",
      "POST /api/targets - Atualizar targets"
    ]
  });
});

const PORT = process.env.PORT || 9001;

app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando na porta ${PORT}`);
  console.log(`📊 Acesse: http://localhost:${PORT}`);
});