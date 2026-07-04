// ============================================================
// Game API — $game 封装（Electron 环境）
// ============================================================

import type { ParsedPacket } from "../types";

// ============================================================
// 类型声明
// ============================================================

declare global {
  interface Window {
    $game?: {
      getGameClientInstance: (port?: number, ip?: string) => GameClient;
      unpackPacket: (packet: string) => ParsedPacket;
      storage?: {
        get: (key: string) => Promise<any>;
        set: (key: string, value: any) => Promise<void>;
      };
    };
  }
}

export interface GameClient {
  on(event: string, cb: (data: any) => void): void;
  emit(event: string, params: any, cb?: (res: any) => void): void;
  off(event: string): void;
  stop(): void;
}

// ============================================================
// 环境检测
// ============================================================

export function isElectron(): boolean {
  return typeof window !== "undefined" && !!window.$game;
}

// ============================================================
// 封包工具（纯逻辑）
// ============================================================

export function unpackPacket(hex: string): ParsedPacket {
  const length = parseInt(hex.substring(0, 8), 16);
  const version = parseInt(hex.substring(8, 10), 16);
  const cmdId = parseInt(hex.substring(10, 18), 16);
  const userId = parseInt(hex.substring(18, 26), 16);
  const checksum = parseInt(hex.substring(26, 34), 16);
  const body = hex.substring(34);
  return { length, version, cmdId, userId, checksum, body, raw: hex };
}

/** 用新 body 重新打包封包（更新 length 字段） */
export function repackPacket(originalHex: string, newBodyHex: string): string {
  const header = originalHex.substring(0, 34);
  const newLength = 17 + newBodyHex.length / 2; // 17 字节头 + body 长度
  const lengthHex = newLength.toString(16).padStart(8, "0").toUpperCase();
  return lengthHex + header.substring(8, 34) + newBodyHex.toUpperCase();
}

// ============================================================
// 单例
// ============================================================

let instance: GameClient | null = null;

export function getStorage() {
  return window.$game?.storage ?? null;
}

export function getGame(): GameClient {
  if (instance) return instance;
  if (!isElectron()) {
    throw new Error("请在 Electron 客户端中打开此页面");
  }
  instance = window.$game!.getGameClientInstance();
  return instance;
}
