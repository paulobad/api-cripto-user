import React, { useState, useEffect } from 'react';
import { Card, Button, Alert, Form, InputGroup } from 'react-bootstrap';
import Plot from 'react-plotly.js';

const Dashboard = () => {
  const [status, setStatus] = useState('stopped');
  const [logs, setLogs] = useState([]);
  const [price, setPrice] = useState(0);
  const [chartData, setChartData] = useState({ x: [], y: [] });
  const [strategy, setStrategy] = useState({
    buyThreshold: 40000,
    sellThreshold: 45000,
    quantity: 0.001
  });

  // Use environment variable for API URL or default to localhost
  const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:9001';

  const fetchData = async () => {
    try {
      const statusRes = await fetch(`${API_BASE_URL}/api/status`);
      const statusData = await statusRes.json();
      setStatus(statusData.status);
      setPrice(statusData.current_price);

      // Update chart data
      setChartData(prev => ({
        x: [...prev.x, new Date()].slice(-50),
        y: [...prev.y, statusData.current_price].slice(-50)
      }));

      const logsRes = await fetch(`${API_BASE_URL}/api/logs`);
      const logsData = await logsRes.json();
      setLogs(logsData.logs);
    } catch (error) {
      console.error('Error fetching data:', error);
      setLogs(prev => [...prev, `Connection error: ${error.message}`]);
    }
  };

  useEffect(() => {
    const interval = setInterval(fetchData, 3000);
    fetchData();
    return () => clearInterval(interval);
  }, []);

  const toggleBot = async () => {
    const endpoint = status === 'running' ? '/api/stop' : '/api/start';
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      const data = await response.json();
      setStatus(data.status);
    } catch (error) {
      console.error('Error toggling bot:', error);
    }
  };

  const updateStrategy = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/strategy`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(strategy),
      });
      const data = await response.json();
      alert(data.message || 'Strategy updated successfully!');
    } catch (error) {
      console.error('Error updating strategy:', error);
      alert('Error updating strategy');
    }
  };

  return (
    <div className="container-fluid py-4">
      <div className="row">
        <div className="col-12">
          <Card className="mb-4">
            <Card.Header>
              <h2 className="mb-0">🚀 Crypto Trading Bot</h2>
            </Card.Header>
            <Card.Body>
              <div className="row">
                <div className="col-md-6">
                  <Alert variant={status === 'running' ? 'success' : 'warning'}>
                    <strong>Status:</strong> {status.toUpperCase()} | 
                    <strong> BTC Price:</strong> ${price ? price.toLocaleString() : 'Loading...'}
                  </Alert>
                  
                  <Button 
                    variant={status === 'running' ? 'danger' : 'success'}
                    onClick={toggleBot}
                    className="mb-3 me-2"
                    size="lg"
                  >
                    {status === 'running' ? '🛑 Stop Bot' : '🚀 Start Bot'}
                  </Button>
                </div>
                
                <div className="col-md-6">
                  <Card>
                    <Card.Header>Strategy Configuration</Card.Header>
                    <Card.Body>
                      <InputGroup className="mb-2">
                        <InputGroup.Text>Buy Below</InputGroup.Text>
                        <Form.Control
                          type="number"
                          value={strategy.buyThreshold}
                          onChange={(e) => setStrategy({...strategy, buyThreshold: parseFloat(e.target.value)})}
                        />
                        <InputGroup.Text>$</InputGroup.Text>
                      </InputGroup>
                      
                      <InputGroup className="mb-2">
                        <InputGroup.Text>Sell Above</InputGroup.Text>
                        <Form.Control
                          type="number"
                          value={strategy.sellThreshold}
                          onChange={(e) => setStrategy({...strategy, sellThreshold: parseFloat(e.target.value)})}
                        />
                        <InputGroup.Text>$</InputGroup.Text>
                      </InputGroup>
                      
                      <InputGroup className="mb-3">
                        <InputGroup.Text>Quantity</InputGroup.Text>
                        <Form.Control
                          type="number"
                          step="0.001"
                          value={strategy.quantity}
                          onChange={(e) => setStrategy({...strategy, quantity: parseFloat(e.target.value)})}
                        />
                        <InputGroup.Text>BTC</InputGroup.Text>
                      </InputGroup>
                      
                      <Button variant="primary" onClick={updateStrategy}>
                        Update Strategy
                      </Button>
                    </Card.Body>
                  </Card>
                </div>
              </div>

              {/* Price Chart */}
              <Card className="mt-4">
                <Card.Header>
                  <h5 className="mb-0">📈 Price Chart</h5>
                </Card.Header>
                <Card.Body>
                  <Plot
                    data={[
                      {
                        x: chartData.x,
                        y: chartData.y,
                        type: 'scatter',
                        mode: 'lines+markers',
                        marker: { color: 'blue' },
                        name: 'BTC Price'
                      }
                    ]}
                    layout={{
                      width: 800,
                      height: 400,
                      title: 'BTC/USDT Price',
                      xaxis: { title: 'Time' },
                      yaxis: { title: 'Price (USD)' }
                    }}
                    config={{ responsive: true }}
                  />
                </Card.Body>
              </Card>
            </Card.Body>
          </Card>

          {/* Logs */}
          <Card>
            <Card.Header>
              <h5 className="mb-0">📝 Trading Logs</h5>
            </Card.Header>
            <Card.Body style={{ maxHeight: '400px', overflowY: 'auto' }}>
              {logs.length > 0 ? (
                logs.map((log, index) => (
                  <div key={index} className="log-entry border-bottom pb-2 mb-2">
                    <small className="text-muted">{log}</small>
                  </div>
                ))
              ) : (
                <p className="text-muted">No logs available</p>
              )}
            </Card.Body>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;