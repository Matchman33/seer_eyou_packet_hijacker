/**
 * 易游插件开发类型声明（plugin.d.ts）
 *
 * 在入口文件顶部添加以下注释即可激活 VSCode 代码提示：
 *
 *   /// <reference path="./plugin.d.ts" />
 *
 * 注意：以客户端（seer_eyou_client）实际 API 为准，本文件为开发期类型提示。
 */

// ==================== 插件入口导出 ====================

export interface PluginDefinition {
  meta: PluginMeta;
  lifecycle?: PluginLifecycle;
  commands?: Record<string, PluginCommandHandler>;
  ui?: PluginUi;
  menu?: PluginMenuNode[];
  shortcuts?: PluginShortcut[];
}

// ==================== 元数据（manifest.json） ====================

export interface PluginMeta {
  /** 全局唯一标识，反向域名风格，如 com.lx.my_plugin */
  id: string;
  /** 显示名称 */
  name: string;
  /** 语义化版本号 */
  version: string;
  /** 插件类型 */
  type?: "magic" | "plugin";
  /** 描述文本（不超过 50 字） */
  description?: string;
  /** 作者名 */
  author?: string;
  /** 标签列表 */
  tags?: string[];
  /** 内部插件 JS 入口文件名，默认 index.js（有 command 时为外部插件，忽略 entry） */
  entry?: string;
  /** 外部插件启动命令，如 "python main.py" / "node main.js" */
  command?: string;
  /** 外部插件是否隐藏控制台窗口（打包环境默认显示） */
  hideWindow?: boolean;
  /** 菜单排序优先级（越大越靠前） */
  priority?: number;
  /** 依赖的其他插件 ID 列表 */
  dependencies?: string[];
}

// ==================== 生命周期 ====================

export interface PluginLifecycle {
  onLoad?: (ctx: PluginContext) => void | Promise<void>;
  onEnable?: (ctx: PluginContext) => void | Promise<void>;
  onDisable?: (ctx: PluginContext) => void | Promise<void>;
  onUnload?: (ctx: PluginContext) => void | Promise<void>;
  /** 用户点击"打开"时触发 */
  onOpen?: (ctx: PluginContext) => void | Promise<void>;
  /** 每日任务执行时触发 */
  onDaily?: (ctx: PluginContext) => void | Promise<void>;
}

// ==================== 命令处理器 ====================

export type PluginCommandHandler = (ctx: PluginContext, payload: any) => any;

// ==================== 统一 Result ====================

export type ErrorCode =
  | "BAD_REQUEST"
  | "PROTOCOL_ERROR"
  | "NOT_AUTHENTICATED"
  | "FORBIDDEN"
  | "UNKNOWN_TOPIC"
  | "UNKNOWN_COMMAND"
  | "CONFLICT"
  | "TIMEOUT"
  | "STREAM_CLOSED"
  | "CONNECTION_LOST"
  | "INTERNAL";

export interface ProtocolError {
  code: ErrorCode;
  message: string;
}

export interface Result<T = any> {
  ok: boolean;
  value: T | null;
  error: ProtocolError | null;
}

// ==================== 封包 ====================

export interface Packet {
  length: number;
  version: number;
  cmdId: number;
  userId: number;
  result: number;
  body: string;
}

// ==================== watch 监听/劫持 ====================

export type WatchMode = "listen" | "hijack";
export type PacketDirection = "send" | "recv" | "all";
export type WatchCmds = number[] | "all";

export interface StreamFilter {
  mode: WatchMode;
  cmds: WatchCmds;
  direction: PacketDirection;
  timeout?: number;
}

export interface WatchPacket {
  cmdId: number;
  length: number;
  userId?: number;
  direction: "send" | "recv";
  packet: string;
}

export type HijackAction =
  | { action: "pass" }
  | { action: "drop" }
  | { action: "modify"; packet: string };

export interface PacketStream {
  streamId: string;
  filter: StreamFilter;
  onData(cb: (packet: WatchPacket & { seq: number }) => void): void;
  /** 劫持模式：按 seq 回执决策（pass / drop / modify） */
  ack(seq: number, action: HijackAction): void;
  close(): Promise<Result>;
}

// ==================== PluginContext ====================

export type GameStatus = "idle" | "connecting" | "ready" | "closed";

export interface PluginContext {
  host: { isDev: boolean };
  plugin: { id: string; dir: string };
  log: {
    info(...args: any[]): void;
    warn(...args: any[]): void;
    error(...args: any[]): void;
  };
  game: {
    /** 等待连接就绪（hello + auth 完成）。就绪 true，超时 false */
    whenReady(timeout?: number): Promise<boolean>;
    /** 连接从 ready 掉线时触发（重连前的间隙），返回取消函数 */
    onClosed(cb: () => void): () => void;
    /** 连接每次就绪时触发（含首次与重连），返回取消函数 */
    onReady(cb: () => void): () => void;
    /** 当前连接状态：idle | connecting | ready | closed */
    readonly status: GameStatus;
    /** 订阅事件（自动管理 sub，同一主题可多插件/多回调），返回退订函数 */
    on(topic: string, callback: (data: any) => void): () => void;
    /** 退订（末位退订自动通知 DLL） */
    off(topic: string, callback?: (data: any) => void): void;
    /** 命令/触发，async-first，统一 Result { ok, value, error } */
    req(topic: string, data?: any, timeout?: number): Promise<Result>;
    /** 打开流（watch 监听/劫持），返回 PacketStream（onData/ack/close） */
    streamOpen(
      filter: StreamFilter,
      onData?: (pkt: WatchPacket & { seq: number }) => void,
    ): Promise<PacketStream>;
  };
  /** 封包工具（纯函数，不依赖连接） */
  packet: {
    /** Packet 对象 → hex 字符串 */
    packPacket(params: Packet): string;
    /** hex 字符串 → Packet 对象 */
    unpackPacket(packet: string): Packet;
  };
  ui: {
    openPage(pageId: string, options?: WindowOptions): Promise<{ windowId: string }>;
    closeWindow(windowId: string): Promise<void>;
    setMenu(windowId: string, nodes?: PluginMenuNode[]): void;
    reload(windowId: string): void;
    toggleDevTools(windowId: string): void;
    setAlwaysOnTop(windowId: string, flag: boolean): void;
    getWindow(windowId: string): any;
  };
  menu: { refresh(): void };
  storage: {
    get(key: string): Promise<any>;
    set(key: string, value: any): Promise<void>;
  };
}

// ==================== UI ====================

export interface PluginUi {
  pages?: PluginUiPage[];
}

export interface PluginUiPage {
  id: string;
  title: string;
  entry: string;
  menu?: PluginMenuNode[];
  window?: {
    width?: number;
    height?: number;
    resizable?: boolean;
    title?: string;
    alwaysOnTop?: boolean;
    icon?: string;
  };
}

export interface WindowOptions {
  width?: number;
  height?: number;
}

// ==================== 菜单与快捷键 ====================

export type PluginMenuNode =
  | { type: "separator" }
  | {
      id: string;
      label: string;
      enabled?: boolean;
      visible?: boolean;
      accelerator?: string;
      role?: string;
      checked?: boolean;
      type?: "normal" | "checkbox" | "radio";
      submenu?: PluginMenuNode[];
      command?: string;
      payload?: any;
    };

export interface PluginShortcut {
  id: string;
  key: string;
  modifiers?: Array<"shift" | "control" | "alt" | "meta">;
  command: string;
  payload?: any;
  scope?: "window" | "global";
}
