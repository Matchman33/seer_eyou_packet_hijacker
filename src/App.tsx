import { useState, useCallback, useRef, useEffect } from "react";
import { HijackRules } from "./components/HijackRules";
import { InterceptLog } from "./components/InterceptLog";
import { GameHandle, getStorage, isElectron } from "./api/game";
import type { HijackRule, InterceptLogEntry } from "./types";
import type { HijackAction, PacketStream, WatchPacket } from "./api/plugin";

type Tab = "rules" | "log";
const STORAGE_KEY = "hijack_rules";

function respond(
  data: WatchPacket & { seq: number },
  stream: PacketStream,
  rules: HijackRule[],
  setLogs: any,
) {
  const { cmdId, packet, direction, seq } = data;
  const rule = rules.find(
    (r) => r.cmdId === cmdId && r.direction === direction,
  );

  // 构造劫持决策，并通过 stream.ack(seq, action) 回执给 DLL
  let action: HijackAction = { action: "pass" };
  if (rule?.action === "drop") {
    action = { action: "drop" };
  } else if (rule?.action === "modify") {
    // 直接使用用户输入的完整封包 hex
    action = { action: "modify", packet: rule.bodyHex ?? packet };
  }

  try {
    stream.ack(seq, action);
    setLogs((prev: InterceptLogEntry[]) => [
      ...prev,
      {
        id: String(seq),
        timestamp: Date.now(),
        cmdId,
        direction,
        action: rule?.action ?? "pass",
        status: "handled",
        error: undefined,
      },
    ]);
  } catch (err: any) {
    setLogs((prev: InterceptLogEntry[]) => [
      ...prev,
      {
        id: String(seq),
        timestamp: Date.now(),
        cmdId,
        direction,
        action: rule?.action ?? "pass",
        status: "error",
        error: err?.message ?? String(err),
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
  const recvWatchRef = useRef<PacketStream>(null);
  const sendWatchRef = useRef<PacketStream>(null);

  rulesRef.current = rules;
  useEffect(() => {
    const s = getStorage();
    gameRef.current = window.$game;

    gameRef.current.onReady(() => console.log("game instance connect..."));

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
      const stream = await game.streamOpen({
        mode: "hijack",
        cmds: [...new Set(recv.map((r) => r.cmdId))],
        direction: "recv",
        timeout: 10000,
      });
      recvWatchRef.current = stream;
      stream.onData((pkt) => respond(pkt, stream, rulesRef.current, setLogs));
    }

    // 发包劫持
    const sent = rulesRef.current.filter((r) => r.direction === "send");
    if (sent.length) {
      const stream = await game.streamOpen({
        mode: "hijack",
        cmds: [...new Set(sent.map((r) => r.cmdId))],
        direction: "send",
        timeout: 10000,
      });
      sendWatchRef.current = stream;
      stream.onData((pkt) => respond(pkt, stream, rulesRef.current, setLogs));
    }

    setHijacking(true);
  }, []);

  const handleStop = useCallback(async () => {
    if (recvWatchRef.current) {
      await recvWatchRef.current.close().catch(() => {});
      recvWatchRef.current = null;
    }
    if (sendWatchRef.current) {
      await sendWatchRef.current.close().catch(() => {});
      sendWatchRef.current = null;
    }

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
