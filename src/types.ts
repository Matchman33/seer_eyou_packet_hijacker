// ============================================================
// 类型定义
// ============================================================

/** 劫持规则 */
export interface HijackRule {
  /** 前端生成的唯一 ID */
  id: string;
  /** 要劫持的命令号 */
  cmdId: number;
  /** 劫持动作 */
  action: "pass" | "modify" | "drop";
  /** action=modify 时，替换 body 的 hex 字符串 */
  bodyHex?: string;
}

/** 拦截日志条目 */
export interface InterceptLogEntry {
  /** 劫持事件 ID（DLL 返回） */
  id: string;
  /** 时间戳 */
  timestamp: number;
  /** 命令号 */
  cmdId: number;
  /** 执行的动作 */
  action: "pass" | "modify" | "drop";
  /** 执行状态 */
  status: "handled" | "error";
  /** 错误信息 */
  error?: string;
}

/** 解析后的封包结构 */
export interface ParsedPacket {
  length: number;
  version: number;
  cmdId: number;
  userId: number;
  checksum: number;
  body: string;
  raw: string;
}
