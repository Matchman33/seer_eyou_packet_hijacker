import { useState, useCallback, useRef, useEffect } from "react";
import { HijackRules } from "./components/HijackRules";
import { InterceptLog } from "./components/InterceptLog";
import { getGame, getStorage, isElectron, repackPacket } from "./api/game";
import type { HijackRule, InterceptLogEntry } from "./types";

type Tab = "rules" | "log";

export default function App() {
  const electron = isElectron();

  const [tab, setTab] = useState<Tab>("rules");
  const [rules, setRules] = useState<HijackRule[]>([]);
  const [logs, setLogs] = useState<InterceptLogEntry[]>([]);
  const [hijacking, setHijacking] = useState(false);
  const rulesRef = useRef<HijackRule[]>([]);
  rulesRef.current = rules;

  const STORAGE_KEY = "hijack_rules";

  // 初始化：从插件存储读取规则
  useEffect(() => {
    const storage = getStorage();
    if (!storage) return;
    storage.get(STORAGE_KEY).then((saved) => {
      if (Array.isArray(saved) && saved.length > 0) {
        setRules(saved);
      }
    });
  }, []);

  // 添加规则
  const handleAddRule = useCallback((rule: HijackRule) => {
    setRules((prev) => [...prev, rule]);
  }, []);

  // 删除规则
  const handleDeleteRule = useCallback((id: string) => {
    setRules((prev) => prev.filter((r) => r.id !== id));
  }, []);

  // 更新规则操作类型
  const handleUpdateRule = useCallback(
    (id: string, action: HijackRule["action"], bodyHex?: string) => {
      setRules((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                action,
                bodyHex:
                  action === "modify" ? bodyHex?.replace(/\s/g, "") : undefined,
              }
            : r,
        ),
      );
    },
    [],
  );

  // 启动劫持
  const handleStart = useCallback(() => {
    if (rulesRef.current.length === 0) return;
    const game = getGame();
    const cmdIds = [...new Set(rulesRef.current.map((r) => r.cmdId))];

    // 先订阅拦截事件（此时 TCP 已就绪，sendRegister 不会被丢弃）
    game.on("game.packet.recv.intercepted", (data: any) => {
      const { id, cmdId, packet } = data;
      const rule = rulesRef.current.find((r) => r.cmdId === cmdId);
      if (!rule) return;

      try {
        let responsePacket: string | undefined;
        if (rule.action === "modify" && rule.bodyHex) {
          responsePacket = repackPacket(packet, rule.bodyHex);
        }

        game.emit(
          "intercept.response",
          {
            id,
            action: rule.action,
            ...(responsePacket ? { packet: responsePacket } : {}),
          },
          (res: any) => {
            const entry: InterceptLogEntry = {
              id,
              timestamp: Date.now(),
              cmdId,
              action: rule.action,
              status: res?.success ? "handled" : "error",
              error: res?.success ? undefined : JSON.stringify(res),
            };
            setLogs((prev) => [...prev, entry]);
          },
        );
      } catch (err: any) {
        const entry: InterceptLogEntry = {
          id, timestamp: Date.now(), cmdId,
          action: rule.action, status: "error",
          error: err.message ?? String(err),
        };
        setLogs((prev) => [...prev, entry]);
      }
    });

    // 持久化保存规则
    const storage = getStorage();
    if (storage) {
      storage.set(STORAGE_KEY, rulesRef.current);
    }

    // 订阅就绪后再启动劫持，timeout 设长一些防止 TCP 写缓冲延迟
    game.emit(
      "intercept.start",
      { cmds: cmdIds, timeout: 10000 },
      (res: any) => {
        console.log(res);
        if (!res?.success) {
          console.error("intercept.start 失败:", res);
          return;
        }
        setHijacking(true);
      },
    );
  }, []);

  // 停止劫持
  const handleStop = useCallback(() => {
    const game = getGame();
    game.emit("intercept.stop", {}, (res: any) => {
      if (res?.success) {
        setHijacking(false);
      }
    });
    game.off("game.packet.recv.intercepted");
  }, []);

  if (!electron) {
    return (
      <div className="app">
        <div className="browser-warning">
          <div className="warning-icon">⚠️</div>
          <h1>请在 Electron 客户端中打开</h1>
          <p>此页面需要通过赛尔号插件管理器加载，以获取游戏封包数据。</p>
          <div className="warning-steps">
            <p>1. 启动 seer_eyou_client（Electron 插件管理器）</p>
            <p>2. 确认 DLL 已注入游戏进程</p>
            <p>3. 通过插件菜单重新打开此页面</p>
          </div>
          <code>window.$game 不可用 — 当前为浏览器环境</code>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      {/* 标签切换 */}
      <div className="tabs">
        <button
          className={tab === "rules" ? "active" : ""}
          onClick={() => setTab("rules")}
        >
          劫持规则
        </button>
        <button
          className={tab === "log" ? "active" : ""}
          onClick={() => setTab("log")}
        >
          拦截日志
          {logs.length > 0 && <span className="badge">{logs.length}</span>}
        </button>
      </div>

      {/* 内容区 */}
      <div className="tab-content">
        {tab === "rules" ? (
          <HijackRules
            rules={rules}
            onAddRule={handleAddRule}
            onDeleteRule={handleDeleteRule}
            onUpdateRule={handleUpdateRule}
            hijacking={hijacking}
            onStart={handleStart}
            onStop={handleStop}
            disabled={!electron}
          />
        ) : (
          <InterceptLog logs={logs} onClear={() => setLogs([])} />
        )}
      </div>
    </div>
  );
}