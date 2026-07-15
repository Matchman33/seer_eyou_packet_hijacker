import { useState, useCallback, useRef, useEffect } from "react";
import { HijackRules } from "./components/HijackRules";
import { InterceptLog } from "./components/InterceptLog";
import {
  GameHandle,
  getStorage,
  HijackResult,
  isElectron,
  PacketWatcher,
  WatchPacket,
} from "./api/game";
import type { HijackRule, InterceptLogEntry } from "./types";

type Tab = "rules" | "log";
const STORAGE_KEY = "hijack_rules";

function respond(
  data: WatchPacket,
  rules: HijackRule[],
  setLogs: any,
): HijackResult {
  const { requestId, cmdId, packet, direction } = data;
  const rule = rules.find(
    (r) => r.cmdId === cmdId && r.direction === direction,
  );
  if (!rule) return;
  try {
    let pkt: string | undefined;
    const res = { action: rule.action, packet: "" };

    if (rule.action === "modify" && rule.bodyHex) {
      pkt = rule.bodyHex;
      res["packet"] = pkt;
    } // 直接使用用户输入的完整封包 hex

    setLogs((prev: InterceptLogEntry[]) => [
      ...prev,
      {
        id: requestId,
        timestamp: Date.now(),
        cmdId,
        direction: direction,
        action: rule.action,
        status: "handled",
        error: undefined,
      },
    ]);
    return res;
    // game.emit(
    //   evt,
    //   { id: requestId, action: rule.action, ...(pkt ? { packet: pkt } : {}) },
    //   (res: any) => {
    //     setLogs((prev: InterceptLogEntry[]) => [
    //       ...prev,
    //       {
    //         id: requestId,
    //         timestamp: Date.now(),
    //         cmdId,
    //         direction: direction,
    //         action: rule.action,
    //         status: res?.success ? "handled" : "error",
    //         error: res?.success ? undefined : JSON.stringify(res),
    //       },
    //     ]);
    //   },
    // );
  } catch (err: any) {
    setLogs((prev: InterceptLogEntry[]) => [
      ...prev,
      {
        id: requestId,
        timestamp: Date.now(),
        cmdId,
        direction: direction,
        action: rule.action,
        status: "error",
        error: err.message,
      },
    ]);
  }
}

export default function App() {
  const electron = isElectron();
  const [tab, setTab] = useState<Tab>("rules");
  const [rules, setRules] = useState<HijackRule[]>([]);
  const [logs, setLogs] = useState<InterceptLogEntry[]>([]);
  const [hijacking, setHijacking] = useState(false);
  const rulesRef = useRef<HijackRule[]>([]);
  const gameRef = useRef<GameHandle>(null);
  const recvWatchRef = useRef<PacketWatcher>(null);
  const sendWatchRef = useRef<PacketWatcher>(null);

  rulesRef.current = rules;
  useEffect(() => {
    const s = getStorage();
    gameRef.current = window.$game?.getClient();

    gameRef.current.connect();
    gameRef.current.onWhenReady(() => console.log("game instance connect..."));

    if (s)
      s.get(STORAGE_KEY).then((v: any) => {
        if (Array.isArray(v)) setRules(v);
      });
  }, []);

  const handleAddRule = useCallback(
    (r: HijackRule) => setRules((p) => [...p, r]),
    [],
  );
  const handleDeleteRule = useCallback(
    (id: string) => setRules((p) => p.filter((r) => r.id !== id)),
    [],
  );
  const handleUpdateRule = useCallback(
    (id: string, a: HijackRule["action"], bh?: string) =>
      setRules((p) =>
        p.map((r) =>
          r.id === id
            ? {
                ...r,
                action: a,
                bodyHex: a === "modify" ? bh?.replace(/\s/g, "") : undefined,
              }
            : r,
        ),
      ),
    [],
  );

  const handleStart = useCallback(async () => {
    const game = gameRef.current;
    if (!rulesRef.current.length) return;
    if (!game) return;
    const storage = getStorage();
    if (storage) storage.set(STORAGE_KEY, rulesRef.current);

    // 收包劫持
    const recv = rulesRef.current.filter((r) => r.direction === "recv");
    if (recv.length) {
      recvWatchRef.current = await game.watch(
        "hijack",
        [...new Set(recv.map((r) => r.cmdId))],
        "recv",
        (data) => respond(data, rulesRef.current, setLogs),

        {
          timeout: 10000,
        },
      );
    }

    // 发包劫持
    const sent = rulesRef.current.filter((r) => r.direction === "send");
    if (sent.length) {
      sendWatchRef.current = await game.watch(
        "hijack",
        [...new Set(sent.map((r) => r.cmdId))],
        "send",
        (data) =>
          respond(
            data,
            rulesRef.current,

            setLogs,
          ),
        {
          timeout: 10000,
        },
      );
    }

    setHijacking(true);
  }, []);

  const handleStop = useCallback(() => {
    if (recvWatchRef.current) recvWatchRef.current.close();
    if (sendWatchRef.current) sendWatchRef.current.close();

    setHijacking(false);
  }, []);

  if (!electron)
    return (
      <div className="app">
        <div className="browser-warning">
          <h1>请在 Electron 客户端中打开</h1>
        </div>
      </div>
    );

  return (
    <div className="app">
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
