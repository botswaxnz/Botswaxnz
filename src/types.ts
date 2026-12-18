export interface BotStatus {
  status: 'disconnected' | 'connecting' | 'open';
  phone: string | null;
  qr: string | null;
  uptime: number;
}

export interface LogItem {
  id: string;
  level: string;
  message: string;
  timestamp: string;
}

export interface BotSettings {
  botName: string;
  prefix: string;
  ownerNumber: string;
}
