import type { InterceptLogEntry } from "../types";

interface Props {
  logs: InterceptLogEntry[];
  onClear: () => void;
}

export function InterceptLog({ logs, onClear }: Props) {
  return (
    <div className="intercept-log">
      <h3>
        拦截日志 ({logs.length})
        {logs.length > 0 && (
          <span className="controls">
            <button className="btn-clear" onClick={onClear}>清空</button>
          </span>
        )}
      </h3>

      {logs.length === 0 ? (
        <p className="empty-hint">暂无拦截记录。启动劫持后，匹配的封包会在日志中出现。</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>方向</th>
              <th>时间</th>
              <th>事件 ID</th>
              <th>cmdId</th>
              <th>动作</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            {[...logs].reverse().map((entry) => (
              <tr key={entry.id} className={entry.status === "error" ? "row-error" : ""}>
                <td className={`dir-${entry.direction}`}>{entry.direction === "recv" ? "收包" : "发包"}</td>
                <td>{new Date(entry.timestamp).toLocaleTimeString()}</td>
                <td><code>{entry.id}</code></td>
                <td>{entry.cmdId}</td>
                <td className={`action-${entry.action}`}>
                  {entry.action === "pass" ? "放行" : entry.action === "modify" ? "修改" : "丢弃"}
                </td>
                <td>
                  {entry.status === "handled" ? (
                    <span className="status-ok">已处理</span>
                  ) : (
                    <span className="status-err" title={entry.error}>{entry.error ?? "失败"}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
