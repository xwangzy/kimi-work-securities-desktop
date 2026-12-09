import { useState } from "react";
import { useApp } from "../App";
import { I, ScenarioIcon } from "./Icons";
import { fmtTime } from "./ui";

export function SearchDialog({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const [q, setQ] = useState("");
  const s = q.trim();
  const tasks = app.tasks.filter((t) => !s || t.title.includes(s) || t.artifacts.some((a) => a.name.includes(s))).slice(0, 12);
  const chats = app.chats.filter((c) => !s || c.title.includes(s)).slice(0, 8);
  const scenes = s ? app.catalog.scenarios.filter((x) => x.name.includes(s) || x.short.includes(s)).slice(0, 5) : [];
  const pick = (f: () => void) => () => {
    onClose();
    f();
  };
  return (
    <div className="modal-layer" onMouseDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="search-pop" role="dialog" aria-label="全局搜索">
        <input className="input" autoFocus placeholder="搜索任务、产物、会话和智能体" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="search-res">
          {scenes.map((x) => (
            <button key={x.id} className="menu-item" onClick={pick(() => app.go({ p: "home", scenario: x.id }))}>
              <ScenarioIcon name={x.icon} size={16} /> {x.name} <span className="sub">智能体</span>
            </button>
          ))}
          {tasks.length > 0 && <div className="menu-label">任务</div>}
          {tasks.map((t) => (
            <button key={t.id} className="menu-item" onClick={pick(() => app.go({ p: "task", id: t.id }))}>
              <I.tasks size={16} /> <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</span>
              <span className="sub">{fmtTime(t.created_at)}</span>
            </button>
          ))}
          {chats.length > 0 && <div className="menu-label">会话</div>}
          {chats.map((c) => (
            <button key={c.id} className="menu-item" onClick={pick(() => app.go({ p: "chat", id: c.id }))}>
              <I.chat size={16} /> <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.title}</span>
              <span className="sub">{fmtTime(c.updated_at)}</span>
            </button>
          ))}
          {!tasks.length && !chats.length && !scenes.length && <div className="empty">没有找到相关内容</div>}
        </div>
      </div>
    </div>
  );
}
