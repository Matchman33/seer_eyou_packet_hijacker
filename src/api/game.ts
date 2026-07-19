/**
 * 易游插件开发类型声明
 *
 * 在 index.js 顶部添加以下注释即可激活 VSCode 代码提示：
 *
 *   /// <reference path="./plugin.d.ts" />
 *
 * 或在生命周期函数参数上标注 @param {PluginContext} ctx
 */

import { ParsedPacket } from "../types";

// ==================== 插件定义导出 ====================

export interface PluginDefinition {
  meta?: PluginMeta;
  lifecycle?: Lifecycle;
  commands?: Commands;
  ui?: UIDefinition;
  menu?: PluginMenuNode[];
  shortcuts?: PluginShortcut[];
}

// ==================== 元数据（manifest.json） ====================

export interface PluginMeta {
  /** 全局唯一标识，反向域名格式，如 com.matchman33.my_plugin */
  id: string;
  /** 显示名称 */
  name: string;
  /** 语义化版本号 */
  version: string;
  /** 插件类型 */
  type: "magic" | "plugin";
  /** 描述文本（不超过 50 字） */
  description?: string;
  /** 作者名 */
  author?: string;
  /** 标签列表 */
  tags?: string[];
  /** 点击"打开"时自动触发的命令名 */
  onOpen?: string;
  /** JS 入口文件名，默认 index.js */
  entry?: string;
  /** 最低宿主版本（semver） */
  minHostVersion?: string;
  /** 菜单排序优先级（越大越靠前） */
  priority?: number;
  /** 依赖的其他插件 ID 列表 */
  dependencies?: string[];
}

// ==================== 生命周期 ====================

export interface Lifecycle {
  /** 插件被加载（启动时或手动加载），只执行一次 */
  onLoad?: (ctx: PluginContext) => void | Promise<void>;
  /** 插件被启用，每次启用都执行 */
  onEnable?: (ctx: PluginContext) => void | Promise<void>;
  /** 插件被禁用，每次禁用都执行 */
  onDisable?: (ctx: PluginContext) => void | Promise<void>;
  /** 插件被卸载，只执行一次 */
  onUnload?: (ctx: PluginContext) => void | Promise<void>;
  /** 用户点击"打开"按钮时触发 */
  onOpen?: (ctx: PluginContext) => void | Promise<void>;
  /** 日常任务执行，可选 */
  onDaily?: (ctx: PluginContext) => void | Promise<void>;
}

// ==================== 命令处理器 ====================

export interface Commands {
  [command: string]: (ctx: PluginContext, payload?: any) => any;
}

// ==================== PluginContext（宿主注入的能力） ====================

export interface PluginContext {
  /** 宿主环境信息 */
  host: {
    /** 宿主是否运行在开发模式 */
    isDev: boolean;
  };

  /** 当前插件信息 */
  plugin: {
    /** 插件 ID */
    id: string;
    /** 插件目录的绝对路径 */
    dir: string;
  };

  /** 日志接口 */
  log: {
    info(...args: any[]): void;
    warn(...args: any[]): void;
    error(...args: any[]): void;
  };
}

// ==================== 游戏通信（GameHandle） ====================

export interface GameHandle {
  /**
   * 注册 DLL 事件监听。
   *
   * 可订阅事件：
   *   game.packet.recv              — 收到的封包
   *   game.packet.sent              — 已发出的封包
   *   game.packet.recv.intercepted  — 被劫持的收包
   *   game.packet.sent.intercepted  — 被劫持的发包
   *   game.login                    — 用户登录成功
   */
  on(eventName: string, callback: (data: any) => void): () => void;

  /**
   * 取消事件监听。推荐优先调用 on() 返回的取消函数，避免误删其他插件的同事件监听。
   * 不传 callback 时会取消当前 GameHandle 上该事件的全部本地回调。
   */
  off(eventName: string, callback?: (data: any) => void): void;

  /**
   * 精准监听或劫持封包。
   *
   * 监听模式允许多个客户端监听同一个 cmdId：
   *   const watcher = await game.watch("listen", [1001, 2002], "recv", (data) => {});
   *
   * 全量监听用于调试：
   *   const watcher = await game.watch("listen", "all", "all", (data) => {});
   *
   * 劫持模式同一个 cmdId + direction 只能有一个客户端：
   *   const watcher = await game.watch("hijack", [1001], "send", (data) => {
   *     return { action: "drop" };
   *   }, { timeout: 5000 });
   *
   * 注意：watch("hijack", "all", ...) 明确禁止。
   */
  watch(
    mode: WatchMode,
    cmdIds: WatchCmds,
    direction: PacketDirection,
    callback: (data: WatchPacket) => HijackResult,
    options?: WatchOptions,
  ): Promise<PacketWatcher>;

  /**
   * 向 DLL 发送命令。未连接时自动 connect() 并排队发送。
   *
   * 常用命令：
   *   game.status           — 查询游戏状态
   *   game.refresh          — 重置游戏状态
   *   game.packet.send      — 发送封包 { packet: hex }
   *   game.speed.set        — 设置倍速 { factor: number }
   *
   * 封包精准监听/劫持推荐使用 watch()，不要再手动组合 on + intercept.*。
   *
   * @param eventName 命令名
   * @param params 参数对象
   * @param callback 可选回调，收到 DLL 响应后执行。返回 { success, data?, error? }
   */
  emit(
    eventName: string,
    params?: any,
    callback?: (res: { success: boolean; data?: any; error?: string }) => void,
  ): void;

  /** 显式建立 TCP 连接 */
  connect(): void;

  /** 断开 TCP 连接（同时停止自动重连） */
  disconnect(): void;

  /** Promise，等待连接就绪（TCP 连通 + DLL 握手完成） */
  whenReady(): Promise<void>;

  /** 连接就绪时触发，返回取消注册函数 */
  onWhenReady(cb: () => void): () => void;

  /** 连接关闭时触发，返回取消注册函数 */
  onClosed(cb: () => void): () => void;

  /** 当前连接状态 */
  readonly status: "idle" | "connecting" | "running" | "closed";
}

// ==================== 封包类型 ====================

export interface PacketParams {
  /** 命令号 */
  cmd: number;
  /** 账号 ID */
  account: number;
  /** 封包体 hex */
  data: string;
  /** 协议版本（可选，默认 1） */
  version?: number;
  /** 封包总长度（可选，自动计算） */
  length?: number;
}

export interface Packet {
  /** 封包总长度 */
  length: number;
  /** 协议版本 */
  version: number;
  /** 命令号 */
  cmd: number;
  /** 账号 ID */
  account: number;
  /** 校验和 */
  checksum: number;
  /** 封包体 hex */
  data: string;
}

// ==================== watch 精准监听/劫持 ====================

export type WatchMode = "listen" | "hijack";

export type PacketDirection = "send" | "recv" | "all";

export type WatchCmds = number[] | "all";

export interface WatchOptions {
  /** 劫持等待客户端响应的超时时间，单位 ms。默认由 DLL 决定，当前默认 3000ms。 */
  timeout?: number;
}

export interface WatchPacket {
  /** watch stream ID */
  streamId: string;
  /** 劫持请求 ID，仅 hijack 模式存在；客户端内部会自动用它回复 DLL。 */
  requestId?: string;
  /** 当前 watch 模式 */
  mode: WatchMode;
  /** 实际封包方向。direction=all 时，这里会是 send 或 recv。 */
  direction: "send" | "recv";
  /** 命令号 */
  cmdId: number;
  /** 封包字节长度 */
  length: number;
  /** 账号 ID。部分发包事件可能没有该字段。 */
  userId?: number;
  /** 完整封包 hex */
  packet: string;
}

export type HijackResult =
  | void
  | { action: "pass" }
  | { action: "drop" }
  | { action: "modify"; packet: string };

export interface PacketWatcher {
  /** watch stream ID，可用于日志和调试 */
  id: string;
  mode: WatchMode;
  direction: PacketDirection;
  cmdIds: WatchCmds;
  /** 关闭该 watch stream。 */
  close(): Promise<void>;
}

// ==================== UI 定义 ====================

export interface UIDefinition {
  pages?: UIPage[];
}

export interface UIPage {
  /** 页面标识（ctx.ui.openPage(pageId) 的参数） */
  id: string;
  /** 窗口标题 */
  title: string;
  /** 页面入口，支持本地路径（"ui/index.html"）或 URL（"http://localhost:5173/"） */
  entry: string;
  /** 窗口级菜单 */
  menu?: PluginMenuNode[];
  /** 窗口配置 */
  window?: {
    width?: number;
    height?: number;
    resizable?: boolean;
    title?: string;
    alwaysOnTop?: boolean;
  };
}

export interface WindowOptions {
  width?: number;
  height?: number;
}

// ==================== 菜单与快捷键 ====================

export interface PluginMenuNode {
  /** 唯一标识 */
  id: string;
  /** 显示文本 */
  label: string;
  /** 是否可用 */
  enabled?: boolean;
  /** 是否可见 */
  visible?: boolean;
  /** 类型 */
  type?: "normal" | "separator" | "checkbox" | "radio";
  /** 点击时触发的命令名（对应 index.js 的 commands） */
  command?: string;
  /** 传给命令的额外参数 */
  payload?: any;
  /** 子菜单 */
  submenu?: PluginMenuNode[];
}

export interface PluginShortcut {
  /** 标识 */
  id: string;
  /** 按键（如 "F5", "R"） */
  key: string;
  /** 修饰键 */
  modifiers?: Array<"shift" | "control" | "alt" | "meta">;
  /** 触发的命令名 */
  command: string;
  /** 额外参数 */
  payload?: any;
  /** 作用域：window=窗口级，global=全局 */
  scope?: "window" | "global";
}

// ==================== 封包接收事件数据 ====================

export interface PacketRecvData {
  packet: string; // 完整封包 hex
  cmdId: number; // 命令号
  userId: number; // 账号 ID
  length: number; // 封包长度
}

export interface InterceptedPacketData extends PacketRecvData {
  id: string; // 劫持请求唯一 ID（用于 intercept.response）
}

declare global {
  interface Window {
    /** 游戏通信接口 */
    /** 游戏通信接口 */
    $game: {
      /**
       * 获取 DLL 通信客户端（同步，立即返回——TCP 连接需显式调用 connect()）。
       *
       * 用法：
       *   const game = ctx.game.getClient();
       *   game.on("game.packet.recv", handler); // 全量广播监听
       *   const watcher = await game.watch("listen", [1001], "recv", handler);
       *   game.connect();
       */
      getClient(port?: number, ip?: string): GameHandle;

      /**
       * 封包序列化：Packet → hex string
       */
      packPacket(params: PacketParams): string;

      /**
       * 封包反序列化：hex string → Packet
       */
      unpackPacket(hex: string): Packet;

      /** 持久化 key-value 存储（存储位置：plugins/.storage/{pluginId}.json） */
      storage: {
        /** 读取键值 */
        get(key: string): Promise<any>;
        /** 写入键值（自动 JSON 序列化） */
        set(key: string, value: any): Promise<void>;
      };
    };
  }
}

export function getStorage() {
  return window.$game?.storage ?? null;
}

export function isElectron(): boolean {
  return typeof window !== "undefined" && !!window.$game;
}

// ============================================================
// 工具函数（纯逻辑，Electron/浏览器均可使用）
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
