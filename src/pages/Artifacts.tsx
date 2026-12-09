/** 成果库：所有任务交付的文件，预览、下载、复核状态一处管理。 */
import { useState } from "react";
import { TitleBar, useApp } from "../App";
import type { Artifact } from "../api";
import { ArtifactPreview } from "../components/ArtifactPreview";
import { FileIcon } from "../components/Icons";
import { fmtSize, fmtTime } from "../components/ui";

export function Artifacts() {
  const app = useApp();
  const [filter, setFilter] = useState<"all" | "todo" | "done">("all");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<{ a: Artifact; task: string } | null>(null);
  const rows = app.tasks.flatMap((t) => t.artifacts.map((a) => ({ a, t })));
  const list = rows.filter(({ a, t }) => (filter === "all" || (filter === "todo" ? !a.review : !!a.review)) && (!q || a.name.includes(q) || t.title.includes(q)));
  return (
    <>
      <TitleBar>
        <span className="title">成果库</span>
      </TitleBar>
      <div className="task-layout">
        <div className="page">
          <div className="page-inner" style={{ maxWidth: sel ? 640 : 960 }}>
            <h1 className="page-title">成果库</h1>
            <p className="page-sub">全部由 AI 生成的交付文件。研究类产物对外使用前须经分析师复核，复核记录写入审计日志。</p>
            <div className="filters">
              <input className="input" placeholder="搜索文件或任务" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 220 }} />
              <div className="sb-seg" style={{ margin: 0, width: 240, gridTemplateColumns: "1fr 1fr 1fr" }}>
                <button className={filter === "all" ? "on" : ""} onClick={() => setFilter("all")}>
                  全部
                </button>
                <button className={filter === "todo" ? "on" : ""} onClick={() => setFilter("todo")}>
                  待复核
                </button>
                <button className={filter === "done" ? "on" : ""} onClick={() => setFilter("done")}>
                  已复核
                </button>
              </div>
            </div>
            {list.length ? (
              <div className="art-cards">
                {list.map(({ a, t }) => (
                  <button key={a.id} className="art-card" onClick={() => setSel({ a, task: t.id })} style={sel?.a.id === a.id ? { borderColor: "var(--text-primary)" } : undefined}>
                    <FileIcon name={a.name} size={30} />
                    <span className="nm">
                      <b>{a.name}</b>
                      <small>
                        {t.title} · {fmtSize(a.size)} · {fmtTime(a.delivered_at)}
                      </small>
                    </span>
                    {a.review ? <span className="tag tag-green">{a.review.name} 已复核</span> : <span className="ai-label">AI 生成 · 待复核</span>}
                  </button>
                ))}
              </div>
            ) : (
              <div className="empty">{rows.length ? "没有符合条件的文件" : "完成的任务交付的文件会出现在这里"}</div>
            )}
          </div>
        </div>
        {sel && (
          <aside className="side-panel wide">
            <ArtifactPreview
              artifact={sel.a}
              requireReview={app.me.workspace.policy.require_review}
              onClose={() => setSel(null)}
              onReviewed={(a) => {
                setSel({ a, task: sel.task });
                void app.refreshTasks();
              }}
            />
          </aside>
        )}
      </div>
    </>
  );
}
