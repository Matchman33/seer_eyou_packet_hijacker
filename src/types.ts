export type InterceptDirection = "recv" | "sent";

export interface HijackRule {
  id: string;
  cmdId: number;
  action: "pass" | "modify" | "drop";
  bodyHex?: string;
  direction: InterceptDirection;
}

export interface InterceptLogEntry {
  id: string;
  timestamp: number;
  cmdId: number;
  action: "pass" | "modify" | "drop";
  direction: InterceptDirection;
  status: "handled" | "error";
  error?: string;
}

export interface ParsedPacket {
  length: number;
  version: number;
  cmdId: number;
  userId: number;
  checksum: number;
  body: string;
  raw: string;
}
