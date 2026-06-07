const express = require('express');
const http = require('http');
const fs = require('fs');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Create a write stream for logging
const logStream = fs.createWriteStream('activity.log', { flags: 'a' });

app.use(express.static(__dirname + '/public'));

function logToFile(entry) {
  const timestamp = new Date().toISOString();
  logStream.write(`${timestamp} ${entry}\n`, err => {
    if (err) console.error('Logging error:', err);
  });
}

io.on('connection', socket => {
  let currentUser = 'unknown', currentRole = 'unknown';

  socket.on('login', ({ user, role }) => {
    currentUser = user; 
    currentRole = role;
    logToFile(`[${socket.id}] LOGIN user=${user} role=${role}`);
  });

  socket.on('mousemove', coords => {
    logToFile(`[${socket.id}] MOVE ${coords.x},${coords.y} (${currentUser}/${currentRole})`);
    socket.broadcast.emit('mousemove', coords);
  });

  socket.on('typing', data => {
    logToFile(`[${socket.id}] TYPING ${data.field}="${data.value}" (${currentUser}/${currentRole})`);
    socket.broadcast.emit('typing', data);
  });

  socket.on('copy', ({ text }) => {
    const snippet = text.length > 50 ? text.slice(0,47)+'...' : text;
    logToFile(`[${socket.id}] COPY "${snippet}" (${currentUser}/${currentRole})`);
    socket.broadcast.emit('copy', { text });
  });

  socket.on('log-command', (data) => {
    logToFile(`[${socket.id}] COMMAND ${data.command} (${currentUser}/${currentRole})`);
    console.log('Command received:', data);
  });

  socket.on('disconnect', () => {
    logToFile(`[${socket.id}] DISCONNECT (${currentUser}/${currentRole})`);
  });
});

// Handle port in use error gracefully
const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Listening on http://localhost:${PORT}`);
}).on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use.`);
    console.log('Please try one of these solutions:');
    console.log('1. Wait a few moments and try again');
    console.log(`2. Use a different port by setting PORT environment variable`);
    console.log('3. Find and terminate the process using this port');
  } else {
    console.error('Server error:', err);
  }
});