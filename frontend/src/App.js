import { useState, useRef, useEffect } from 'react';
import io from 'socket.io-client';

const socket = io('http://localhost:3000');

function App() {
  const [view, setView] = useState('lobby');
  const [roomId, setRoomId] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [players, setPlayers] = useState(1);
  const [readyCount, setReadyCount] = useState(0);
  const [gameStarted, setGameStarted] = useState(false);
  const [color, setColor] = useState('#000000');
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [status, setStatus] = useState('');

  const canvasRef = useRef(null);
  const isDrawing = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    socket.on('roomCreated', (id) => {
      setRoomId(id);
      setStatus('Waiting for another player to join...');
    });

    socket.on('playerCount', (count) => {
      setPlayers(count);
      if (count === 2) {
        setStatus('Both players joined! Click "I\'m Ready"');
      }
    });

    socket.on('readyUpdate', (count) => setReadyCount(count));

    socket.on('gameStart', () => {
      setGameStarted(true);
      setView('game');
    });

    socket.on('playerLeft', (msg) => {
      alert(msg);
      resetToLobby();
    });

    // Fixed Drawing Receiver
    socket.on('draw', (data) => {
      const ctx = canvasRef.current?.getContext('2d');
      if (!ctx) return;

      ctx.strokeStyle = data.color;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(data.x0, data.y0);
      ctx.lineTo(data.x1, data.y1);
      ctx.stroke();
    });

    socket.on('clearCanvas', () => {
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, 900, 600);
    });

    socket.on('chat', (data) => {
      setChatMessages(prev => [...prev, data]);
    });

    socket.on('error', (msg) => setStatus(`❌ ${msg}`));

    return () => socket.off();
  }, []);

  const createRoom = () => socket.emit('createRoom');

  const joinRoom = () => {
    const code = joinCode.trim().toUpperCase();
    if (!code) return setStatus('Please enter room code');
    socket.emit('joinRoom', code);
    setStatus('Joining...');
  };

  const playerReady = () => {
    socket.emit('playerReady');
    setStatus('Waiting for other player to be ready...');
  };

  const resetToLobby = () => {
    setView('lobby');
    setGameStarted(false);
    setReadyCount(0);
    setChatMessages([]);
    setStatus('');
    setRoomId('');
    setJoinCode('');
  };

  const leaveRoom = () => {
    socket.emit('leaveRoom');
    resetToLobby();
  };

  // ==================== DRAWING FUNCTIONS ====================
  const startDrawing = (e) => {
    if (!gameStarted) return;
    isDrawing.current = true;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    lastPos.current = { x, y };
  };

  const draw = (e) => {
    if (!isDrawing.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(lastPos.current.x, lastPos.current.y);
    ctx.lineTo(x, y);
    ctx.stroke();

    // Send proper line segment to other player
    socket.emit('draw', {
      x0: lastPos.current.x,
      y0: lastPos.current.y,
      x1: x,
      y1: y,
      color
    });

    lastPos.current = { x, y };
  };

  const stopDrawing = () => {
    isDrawing.current = false;
  };

  const clearCanvas = () => {
    const ctx = canvasRef.current.getContext('2d');
    ctx.clearRect(0, 0, 900, 600);
    socket.emit('clearCanvas');
  };

  const sendChat = () => {
    if (chatInput.trim()) {
      socket.emit('chat', chatInput.trim());
      setChatInput('');
    }
  };

  // ==================== LOBBY ====================
  if (view === 'lobby') {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #1e3a8a, #3b82f6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'Arial, sans-serif'
      }}>
        <div style={{
          background: 'white',
          padding: '40px 50px',
          borderRadius: '16px',
          boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
          textAlign: 'center',
          maxWidth: '450px',
          width: '90%'
        }}>
          <h1 style={{ fontSize: '42px', margin: '0 0 8px 0', color: '#1e3a8a' }}>🎨 Draw Together</h1>
          <p style={{ color: '#555', marginBottom: '30px' }}>Real-time drawing with friends</p>

          <button onClick={createRoom} style={{
            width: '100%', padding: '16px', fontSize: '18px', background: '#1e40af',
            color: 'white', border: 'none', borderRadius: '8px', marginBottom: '20px'
          }}>
            Create New Room
          </button>

          <div style={{ margin: '20px 0', color: '#666' }}>OR</div>

          <input
            type="text"
            placeholder="Enter Room Code"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            onKeyPress={(e) => e.key === 'Enter' && joinRoom()}
            style={{
              width: '100%', padding: '14px', fontSize: '16px', border: '2px solid #ddd',
              borderRadius: '8px', marginBottom: '15px', textTransform: 'uppercase'
            }}
          />

          <button onClick={joinRoom} style={{
            width: '100%', padding: '16px', fontSize: '18px', background: '#16a34a',
            color: 'white', border: 'none', borderRadius: '8px'
          }}>
            Join Room
          </button>

          {roomId && <p style={{ marginTop: '15px', fontWeight: 'bold' }}>Room: <span style={{ color: '#22c55e' }}>{roomId}</span></p>}
          {status && <p style={{ marginTop: '15px', color: '#eab308', fontWeight: 'bold' }}>{status}</p>}

          {players === 2 && (
            <button onClick={playerReady} style={{
              marginTop: '20px', padding: '14px 40px', fontSize: '18px', background: '#eab308',
              color: 'black', border: 'none', borderRadius: '8px', fontWeight: 'bold'
            }}>
              I'm Ready ({readyCount}/2)
            </button>
          )}
        </div>
      </div>
    );
  }

  // ==================== GAME ====================
  return (
    <div style={{ padding: '20px', background: '#0f172a', color: 'white', minHeight: '100vh' }}>
      <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
          <h2>Room: <span style={{ color: '#22c55e' }}>{roomId}</span></h2>
          <h3>Players: {players}/2</h3>
          <button onClick={leaveRoom} style={{
            padding: '10px 20px', background: '#ef4444', color: 'white', border: 'none', borderRadius: '6px'
          }}>
            Exit Room
          </button>
        </div>

        <div style={{ marginBottom: '10px' }}>
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            style={{ width: '70px', height: '45px', marginRight: '15px' }}
          />
          <button onClick={clearCanvas} style={{
            padding: '10px 20px', background: '#64748b', color: 'white', border: 'none', borderRadius: '6px'
          }}>
            Clear Canvas
          </button>
        </div>

        <canvas
          ref={canvasRef}
          width={900}
          height={600}
          style={{
            border: '4px solid #334155',
            borderRadius: '12px',
            background: 'white',
            boxShadow: '0 10px 20px rgba(0,0,0,0.4)'
          }}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
        />

        <div style={{ marginTop: '25px', maxWidth: '900px' }}>
          <h3>💬 Chat</h3>
          <div style={{ height: '220px', overflowY: 'scroll', background: '#1e2937', padding: '15px', borderRadius: '10px' }}>
            {chatMessages.map((msg, i) => (
              <p key={i}><strong style={{ color: '#60a5fa' }}>{msg.id}:</strong> {msg.message}</p>
            ))}
          </div>
          <div style={{ display: 'flex', marginTop: '10px' }}>
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && sendChat()}
              placeholder="Type a message..."
              style={{ flex: 1, padding: '14px', borderRadius: '8px 0 0 8px' }}
            />
            <button onClick={sendChat} style={{ padding: '0 25px', background: '#3b82f6', color: 'white', borderRadius: '0 8px 8px 0' }}>
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;