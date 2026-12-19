import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { BotStatus, LogItem } from '../types';

interface SocketContextType {
  socket: Socket | null;
  botStatus: BotStatus;
  logs: LogItem[];
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [botStatus, setBotStatus] = useState<BotStatus>({
    status: 'disconnected',
    phone: null,
    qr: null,
    uptime: 0
  });
  const [logs, setLogs] = useState<LogItem[]>([]);

  useEffect(() => {
    const sockInstance = io();
    setSocket(sockInstance);

    sockInstance.on('status', (data: { status: any; phone: string | null }) => {
      setBotStatus(prev => ({ ...prev, status: data.status, phone: data.phone }));
    });

    sockInstance.on('qr', (qrData: string) => {
      setBotStatus(prev => ({ ...prev, qr: qrData }));
    });

    sockInstance.on('log', (log: LogItem) => {
      setLogs(prev => [log, ...prev.slice(0, 99)]);
    });

    // Fetch initial logs
    fetch('/api/logs')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setLogs(data);
      })
      .catch(() => {});

    return () => {
      sockInstance.disconnect();
    };
  }, []);

  return (
    <SocketContext.Provider value={{ socket, botStatus, logs }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) throw new Error('useSocket must be used within SocketProvider');
  return context;
};
