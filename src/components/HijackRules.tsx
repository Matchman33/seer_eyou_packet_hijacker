import { useState } from "react";
import type { HijackRule, InterceptDirection } from "../types";

interface Props {
  rules: HijackRule[];
  onAddRule: (rule: HijackRule) => void;
  onDeleteRule: (id: string) => void;
  onUpdateRule: (id: string, action: HijackRule["action"], bodyHex?: string) => void;
  hijacking: boolean;
  onStart: () => void;
  onStop: () => void;
  disabled: boolean;
}

export function HijackRules({ rules, onAddRule, onDeleteRule, onUpdateRule, hijacking, onStart, onStop, disabled }: Props) {
  const [cmdId, setCmdId] = useState("");
  const [action, setAction] = useState<"pass" | "modify" | "drop">("pass");
  const [direction, setDirection] = useState<InterceptDirection>("recv");
  const [bodyHex, setBodyHex] = useState("");

  const handleAdd = () => {
    const num = parseInt(cmdId, 10);
    if (isNaN(num) || num <= 0) return;
    if (action === "modify" && !bodyHex.trim()) return;
    onAddRule({
      direction,
      id: crypto.randomUUID(),
      cmdId: num,
      action,
      bodyHex: action === "modify" ? bodyHex.trim().replace(/\s/g, "") : undefined,
    });
    setCmdId("");
    setBodyHex("");
  };

  const canAdd = cmdId.trim() && parseInt(cmdId, 10) > 0 && (action !== "modify" || bodyHex.trim());

  return (
    <div className="hijack-rules">
      {/* 添加规则表单 */}
      <div className="rule-form">
        <h3>添加劫持规则</h3>
        <div className="form-row">
          <label>
            cmdId
            <input
              type="number"
              value={cmdId}
              onChange={(e) => setCmdId(e.target.value)}
              placeholder="例如 1001"
              disabled={hijacking}
            />
          </label>

           <label>
             方向
             <select value={direction} onChange={(e) => setDirection(e.target.value as InterceptDirection)} disabled={hijacking}>
               <option value="recv">收包</option>
               <option value="sent">发包</option>
             </select>
           </label>
          <label>
            动作
            <select value={action} onChange={(e) => setAction(e.target.value as any)} disabled={hijacking}>
              <option value="pass">放行</option>
              <option value="modify">修改</option>
              <option value="drop">丢弃</option>
            </select>
          </label>

          {action === "modify" && (
            <label>
              修改后 Body (hex)
              <input
                type="text"
                value={bodyHex}
                onChange={(e) => setBodyHex(e.target.value)}
                placeholder="输入替换 body 的 hex"
                disabled={hijacking}
              />
            </label>
          )}

          <button onClick={handleAdd} disabled={!canAdd || hijacking}>
            + 添加
          </button>
        </div>
      </div>

      {/* 规则列表 */}
      <div className="rule-list">
        <h3>
          劫持规则 ({rules.length})
          <span className="controls">
            {!hijacking ? (
              <button className="btn-start" onClick={onStart} disabled={disabled || rules.length === 0}>
                启动劫持
              </button>
            ) : (
              <button className="btn-stop" onClick={onStop}>
                停止劫持
              </button>
            )}
          </span>
        </h3>

        {rules.length === 0 ? (
          <p className="empty-hint">暂无规则，请添加至少一条规则后启动劫持</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>方向</th>
                <th>cmdId</th>
                <th>动作</th>
                <th>Body</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id}>
                  <td className={`dir-${rule.direction}`}>{rule.direction === "recv" ? "收包" : "发包"}</td>
                  <td>{rule.cmdId}</td>
                  <td className={`action-${rule.action}`}>
                    {!hijacking ? (
                      <select
                        value={rule.action}
                        onChange={(e) => onUpdateRule(rule.id, e.target.value as HijackRule["action"], rule.bodyHex)}
                        className="inline-select"
                      >
                        <option value="pass">放行</option>
                        <option value="modify">修改</option>
                        <option value="drop">丢弃</option>
                      </select>
                    ) : (
                      rule.action === "pass" ? "放行" : rule.action === "modify" ? "修改" : "丢弃"
                    )}
                  </td>
                  <td className="body-cell">
                    {rule.action === "modify" && !hijacking ? (
                      <input className="inline-body" value={rule.bodyHex ?? ""}
                        onChange={(e) => onUpdateRule(rule.id, rule.action, e.target.value)} />
                    ) : rule.bodyHex ? (
                      <code>{rule.bodyHex}</code>
                    ) : "—"}
                  </td>
                  <td>
                    {!hijacking && (
                      <button className="btn-delete" onClick={() => onDeleteRule(rule.id)}>
                        删除
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}