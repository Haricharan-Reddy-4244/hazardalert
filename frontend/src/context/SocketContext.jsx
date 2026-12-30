import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { DEFAULT_CENTER } from '../utils/constants';

const SocketContext = createContext(null);

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export function SocketProvider({ children }) {
  const { token, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState(null);

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      auth: token ? { token } : undefined,
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnectionAttempts: 5
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('register_location', { lat: DEFAULT_CENTER.lat, lng: DEFAULT_CENTER.lng });
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            socket.emit('update_location', {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude
            });
          },
          () => {
            // Keep default city room silently if user denies geolocation
          },
          { timeout: 5000 }
        );
      }
    });

    socket.on('disconnect', () => setConnected(false));

    socket.on('hazard:created', (hazard) => {
      setLastEvent({ type: 'created', hazard, at: Date.now() });
      if (isAuthenticated) {
        showToast(`New ${hazard.severity} hazard reported: ${hazard.title}`, 'info', 5500);
      }
    });

    socket.on('hazard:updated', (hazard) => {
      setLastEvent({ type: 'updated', hazard, at: Date.now() });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, isAuthenticated, showToast]);

  return (
    <SocketContext.Provider value={{ socket: socketRef.current, connected, lastEvent }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext) || { socket: null, connected: false, lastEvent: null };
}
