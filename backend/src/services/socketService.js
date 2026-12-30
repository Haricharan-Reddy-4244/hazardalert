'use strict';

const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const { env } = require('../config/env');
const { isOriginAllowed } = require('../config/cors');
const { getSurroundingGridRooms, isValidCoordinates } = require('../utils/geo');

let ioInstance = null;

/**
 * Attaches Socket.IO to the HTTP server using the same strict CORS policy
 * as Express and 3x3 ~1.1 km grid rooms for real-time proximity alerts.
 */
function initSocket(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (isOriginAllowed(origin)) return callback(null, true);
        return callback(new Error('Origin not allowed by CORS policy'));
      },
      credentials: true,
      methods: ['GET', 'POST']
    }
  });

  // Optional JWT decoding so authenticated sockets know their userId/role
  ioInstance.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token || !env.jwtSecret) {
      socket.data.user = null;
      return next();
    }
    try {
      const payload = jwt.verify(token, env.jwtSecret);
      socket.data.user = { id: payload.sub, role: payload.role };
    } catch {
      socket.data.user = null;
    }
    return next();
  });

  ioInstance.on('connection', (socket) => {
    const joinLocationRooms = ({ lat, lng }) => {
      const latitude = Number(lat);
      const longitude = Number(lng);
      if (!isValidCoordinates(latitude, longitude)) return;

      for (const room of socket.rooms) {
        if (room.startsWith('zone_')) socket.leave(room);
      }

      const rooms = getSurroundingGridRooms(latitude, longitude);
      rooms.forEach((room) => socket.join(room));
      socket.data.location = { lat: latitude, lng: longitude };
    };

    socket.on('register_location', joinLocationRooms);
    socket.on('update_location', joinLocationRooms);

    // Admins may join a dedicated admin channel for live queue refreshes
    if (socket.data.user?.role === 'admin') {
      socket.join('admins');
    }
  });

  return ioInstance;
}

function getIO() {
  return ioInstance;
}

function emitHazardCreated(hazardJson) {
  if (!ioInstance) return;
  const lat = Number(hazardJson.latitude);
  const lng = Number(hazardJson.longitude);
  const payload = {
    id: hazardJson.id,
    title: hazardJson.title,
    category: hazardJson.category,
    severity: hazardJson.severity,
    status: hazardJson.status,
    priorityScore: hazardJson.priorityScore,
    priorityBand: hazardJson.priorityBand,
    latitude: lat,
    longitude: lng,
    address: hazardJson.address
  };

  const rooms = getSurroundingGridRooms(lat, lng);
  if (rooms.length > 0) {
    ioInstance.to(rooms).emit('hazard:created', payload);
  }
  ioInstance.to('admins').emit('hazard:created', payload);
}

function emitHazardUpdated(hazardJson) {
  if (!ioInstance) return;
  const payload = {
    id: hazardJson.id,
    status: hazardJson.status,
    confirmCount: hazardJson.confirmCount,
    disputeCount: hazardJson.disputeCount,
    priorityScore: hazardJson.priorityScore,
    priorityBand: hazardJson.priorityBand
  };
  ioInstance.emit('hazard:updated', payload);
}

module.exports = {
  initSocket,
  getIO,
  emitHazardCreated,
  emitHazardUpdated
};
