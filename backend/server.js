const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: "*" }
});

const rooms = new Map();

io.on('connection', (socket) => {
  let currentRoom = null;

  console.log("Connected:", socket.id);

  // CREATE ROOM
  socket.on('createRoom', () => {
    const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();

    rooms.set(roomId, {
      players: [socket.id],
      ready: new Set()
    });

    currentRoom = roomId;
    socket.join(roomId);

    socket.emit('roomCreated', roomId);

    // FIX: send initial count
    io.to(roomId).emit('playerCount', 1);
  });

  // JOIN ROOM
  socket.on('joinRoom', (roomId) => {
    const room = rooms.get(roomId);

    if (!room) return socket.emit('error', 'Room not found');
    if (room.players.length >= 2) return socket.emit('error', 'Room is full');

    room.players.push(socket.id);
    currentRoom = roomId;

    socket.join(roomId);

    io.to(roomId).emit('playerCount', room.players.length);

    if (room.players.length === 2) {
      io.to(roomId).emit('bothJoined');
    }
  });

  // READY
  socket.on('playerReady', () => {
    const room = rooms.get(currentRoom);
    if (!room) return;

    room.ready.add(socket.id);

    io.to(currentRoom).emit('readyUpdate', room.ready.size);

    if (room.ready.size === 2) {
      io.to(currentRoom).emit('gameStart');
    }
  });

  // DRAW
  socket.on('draw', (data) => {
    if (currentRoom) socket.to(currentRoom).emit('draw', data);
  });

  // CLEAR
  socket.on('clearCanvas', () => {
    if (currentRoom) socket.to(currentRoom).emit('clearCanvas');
  });

  // CHAT
  socket.on('chat', (message) => {
    if (currentRoom) {
      io.to(currentRoom).emit('chat', {
        id: socket.id.slice(0, 6),
        message
      });
    }
  });

  // LEAVE ROOM
  const leaveRoom = () => {
    if (!currentRoom) return;

    const room = rooms.get(currentRoom);

    if (room) {
      room.players = room.players.filter(id => id !== socket.id);
      room.ready.delete(socket.id);

      io.to(currentRoom).emit('playerCount', room.players.length);
      io.to(currentRoom).emit('playerLeft', 'A player left');

      if (room.players.length === 0) {
        rooms.delete(currentRoom);
      }
    }

    socket.leave(currentRoom);
    currentRoom = null;
  };

  socket.on('leaveRoom', leaveRoom);

  socket.on('disconnect', () => {
    console.log("Disconnected:", socket.id);
    leaveRoom();
  });
});

server.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
});