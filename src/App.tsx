import { useState, useCallback, useRef, useEffect } from "react";
import { HijackRules } from "./components/HijackRules";
import { InterceptLog } from "./components/InterceptLog";
import { GameClient, getStorage, isElectron, repackPacket } from "./api/game";
import type {
  HijackRule,
  InterceptLogEntry,
  InterceptDirection,
} from "./types";

type Tab = "rules" | "log";
const STORAGE_KEY = "hijack_rules";

function respond(
  data: any,
  rules: HijackRule[],
  game: any,
  dir: InterceptDirection,
  evt: string,
  setLogs: any,
) {
  const { id, cmdId, packet } = data;
  const rule = rules.find((r) => r.cmdId === cmdId && r.direction === dir);
  if (!rule) return;
  try {
    let pkt: string | undefined;
    if (rule.action === "modify" && rule.bodyHex)
      pkt = repackPacket(packet, rule.bodyHex);
    game.emit(
      evt,
      { id, action: rule.action, ...(pkt ? { packet: pkt } : {}) },
      (res: any) => {
        setLogs((prev: InterceptLogEntry[]) => [
          ...prev,
          {
            id,
            timestamp: Date.now(),
            cmdId,
            direction: dir,
            action: rule.action,
            status: res?.success ? "handled" : "error",
            error: res?.success ? undefined : JSON.stringify(res),
          },
        ]);
      },
    );
  } catch (err: any) {
    setLogs((prev: InterceptLogEntry[]) => [
      ...prev,
      {
        id,
        timestamp: Date.now(),
        cmdId,
        direction: dir,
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
  const gameRef = useRef<GameClient>(null);

  rulesRef.current = rules;
  useEffect(() => {
    const s = getStorage();
    window.$game?.getGameClientInstance().then((g) => {
      gameRef.current = g;
    });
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

  const handleStart = useCallback(() => {
    const game = gameRef.current;

    if (!rulesRef.current.length) return;
    if (!game) return;
    const storage = getStorage();
    if (storage) storage.set(STORAGE_KEY, rulesRef.current);

    // 收包劫持
    const recv = rulesRef.current.filter((r) => r.direction === "recv");
    if (recv.length) {
      game.on("game.packet.recv.intercepted", (d: any) =>
        respond(
          d,
          rulesRef.current,
          game,
          "recv",
          "intercept.response",
          setLogs,
        ),
      );
      game.emit(
        "intercept.start",
        { cmds: [...new Set(recv.map((r) => r.cmdId))], timeout: 10000 },
        (res: any) => {
          if (!res?.success) console.error("intercept.start fail", res);
        },
      );
    }

    // 发包劫持
    const sent = rulesRef.current.filter((r) => r.direction === "sent");
    if (sent.length) {
      game.on("game.packet.sent.intercepted", (d: any) =>
        respond(
          d,
          rulesRef.current,
          game,
          "sent",
          "sentIntercept.response",
          setLogs,
        ),
      );
      game.emit(
        "sentIntercept.start",
        { cmds: [...new Set(sent.map((r) => r.cmdId))], timeout: 10000 },
        (res: any) => {
          if (!res?.success) console.error("sentIntercept.start fail", res);
        },
      );
    }

    setHijacking(true);
  }, []);

  const handleStop = useCallback(() => {
    const game = gameRef.current;
    if (!game) return;
    game.emit("intercept.stop", {});
    game.emit("sentIntercept.stop", {});
    game.off("game.packet.recv.intercepted");
    game.off("game.packet.sent.intercepted");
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
