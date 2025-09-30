import { useState, useEffect } from "react";
import Plot from "react-plotly.js";

export default function Dashboard() {
  const [status, setStatus] = useState("Parado");
  const [logs, setLogs] = useState([]);
  const [price, setPrice] = useState(0);
  const [chartData, setChartData] = useState({ x: [], y: [] });
  const [target, setTarget] = useState("");
  const [stopLoss, setStopLoss] = useState("");
  const [loading, setLoading] = useState(false);

  const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:9001";

  // Fetch status and logs
  const fetchData = async () => {
    try {
      const resStatus = await fetch(`${API_BASE}/api/status`);
      const statusData = await resStatus.json();
      setStatus(statusData.status);

      const resLogs = await fetch(`${API_BASE}/api/logs?page=1&size=50`);
      const logsData = await resLogs.json();
      setLogs(logsData.logs || []);
    } catch (error) {
      console.error("Error fetching data:", error);
      setLogs(prev => [...prev, {
        id: Date.now(),
        timestamp: new Date().toLocaleTimeString(),
        message: "Erro de conexão com o backend"
      }]);
    }
  };

  useEffect(() => {
    const interval = setInterval(fetchData, 3000);
    fetchData();
    return () => clearInterval(interval);
  }, []);

  const toggleBot = async () => {
    setLoading(true);
    try {
      const action = status === "Rodando 🚀" ? "stop" : "start";
      const res = await fetch(`${API_BASE}/api/${action}`, { 
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        }
      });
      const data = await res.json();
      setStatus(data.status);
    } catch (error) {
      console.error("Error toggling bot:", error);
      alert("Erro ao controlar o bot");
    } finally {
      setLoading(false);
    }
  };

  // WebSocket for real-time chart
  useEffect(() => {
    const ws = new WebSocket("wss://stream-testnet.bybit.com/realtime_public");
    
    ws.onopen = () => {
      console.log("Connected to Bybit WebSocket");
      ws.send(JSON.stringify({ 
        op: "subscribe", 
        args: ["instrument_info.100ms.BTCUSDT"] 
      }));
    };

    ws.onmessage = (msg) => {
      try {
        const data = JSON.parse(msg.data);
        if (data.topic === "instrument_info.100ms.BTCUSDT" && data.data && data.data.update) {
          const latestUpdate = data.data.update[0];
          if (latestUpdate && latestUpdate.last_price_e4) {
            const p = parseFloat(latestUpdate.last_price_e4) / 10000;
            setPrice(p);
            setChartData(prev => ({
              x: [...prev.x, new Date()].slice(-100), // Keep last 100 points
              y: [...prev.y, p].slice(-100)
            }));
          }
        }
      } catch (error) {
        console.error("WebSocket message error:", error);
      }
    };

    ws.onerror = (error) => {
      console.error("WebSocket error:", error);
    };

    return () => {
      ws.close();
    };
  }, []);

  const updateTargets = async () => {
    if (!target || !stopLoss) {
      alert("Por favor, preencha ambos os campos: Alvo e Stop-loss");
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/targets`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          target: parseFloat(target),
          stopLoss: parseFloat(stopLoss)
        })
      });
      
      const data = await res.json();
      alert(data.message);
      
      // Clear inputs
      setTarget("");
      setStopLoss("");
    } catch (error) {
      console.error("Error updating targets:", error);
      alert("Erro ao atualizar targets");
    }
  };

  return (
    <div style={{ padding: 20, fontFamily: "Arial", maxWidth: 1200, margin: "0 auto" }}>
      <h1>🚀 Bybit Bot Profissional</h1>
      
      {/* Control Section */}
      <div style={{ 
        padding: 20, 
        backgroundColor: "#f5f5f5", 
        borderRadius: 10, 
        marginBottom: 20 
      }}>
        <button 
          onClick={toggleBot} 
          disabled={loading}
          style={{ 
            padding: "10px 20px", 
            backgroundColor: status === "Rodando 🚀" ? "#f44336" : "#4caf50", 
            color: "#fff", 
            border: "none", 
            borderRadius: 5,
            fontSize: 16,
            cursor: loading ? "not-allowed" : "pointer",
            opacity: loading ? 0.6 : 1
          }}
        >
          {loading ? "Carregando..." : (status === "Rodando 🚀" ? "🛑 Parar Bot" : "🚀 Iniciar Bot")}
        </button>
        
        <div style={{ marginTop: 10, fontSize: 16 }}>
          <strong>Status:</strong> {status} | 
          <strong> Preço BTC/USDT:</strong> ${price ? price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "Carregando..."}
        </div>
      </div>

      {/* Targets Section */}
      <div style={{ marginBottom: 20 }}>
        <h3>🎯 Configuração de Targets</h3>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <input 
            placeholder="Preço Alvo (USD)"
            value={target}
            onChange={e => setTarget(e.target.value)}
            type="number"
            style={{ padding: 8, border: "1px solid #ccc", borderRadius: 4 }}
          />
          <input 
            placeholder="Stop-loss (USD)"
            value={stopLoss}
            onChange={e => setStopLoss(e.target.value)}
            type="number"
            style={{ padding: 8, border: "1px solid #ccc", borderRadius: 4 }}
          />
          <button 
            onClick={updateTargets}
            style={{ 
              padding: "8px 16px", 
              backgroundColor: "#2196f3", 
              color: "#fff", 
              border: "none", 
              borderRadius: 4,
              cursor: "pointer"
            }}
          >
            Atualizar Targets
          </button>
        </div>
      </div>

      {/* Chart Section */}
      <div style={{ marginBottom: 20 }}>
        <h3>📈 Gráfico BTC/USDT em Tempo Real</h3>
        <Plot 
          data={[
            { 
              x: chartData.x, 
              y: chartData.y, 
              type: "scatter", 
              mode: "lines",
              line: { color: "#2196f3", width: 2 },
              name: "BTC/USDT"
            }
          ]} 
          layout={{ 
            width: 800, 
            height: 400, 
            title: "Preço em Tempo Real",
            xaxis: { title: "Tempo" },
            yaxis: { title: "Preço (USD)" },
            showlegend: false
          }}
          config={{ responsive: true }}
        />
      </div>

      {/* Logs Section */}
      <div>
        <h3>📝 Logs do Sistema</h3>
        <div style={{ 
          border: "1px solid #ccc", 
          height: 300, 
          overflowY: "scroll", 
          padding: 10, 
          backgroundColor: "#f9f9f9",
          borderRadius: 5
        }}>
          {logs.length > 0 ? (
            logs.map(log => (
              <div key={log.id} style={{ marginBottom: 8 }}>
                <b style={{ color: "#666" }}>[{log.timestamp}]</b> {log.message}
              </div>
            ))
          ) : (
            <div style={{ textAlign: "center", color: "#666", marginTop: 50 }}>
              Nenhum log disponível
            </div>
          )}
        </div>
      </div>
    </div>
  );
}