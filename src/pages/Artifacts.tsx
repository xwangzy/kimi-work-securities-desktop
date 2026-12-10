/** 成果库：所有任务交付的文件，按复核状态与文件类型筛选，预览、下载、复核一处完成。 */
import { useMemo, useState } from "react";
import { TitleBar, useApp } from "../App";
import type { Artifact, Task } from "../api";
import { ArtifactPreview } from "../components/ArtifactPreview";
import { FileIcon, I, ScenarioIcon } from "../components/Icons";
import { tint } from "../components/Tint";
import { fmtSize, fmtTime } from "../components/ui";

const KIND: Record<string, string> = { docx: "Word", doc: "Word", xlsx: "Excel", xls: "Excel", csv: "Excel", pptx: "PPT", ppt: "PPT", pdf: "PDF" };
const kindOf = (name: string) => KIND[(name.split(".").pop() ?? "").toLowerCase()] ?? "其他";
const KINDS = ["Word", "Excel", "PPT", "PDF", "其他"];

export function Artifacts() {
  const app = useApp();
  const [filter, setFilter] = useState<"all" | "todo" | "done">("all");
  const [kind, setKind] = useState("");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<{ a: Artifact; task: string } | null>(null);
  const rows = useMemo(
    () => app.tasks.flatMap((t) => t.artifacts.map((a) => ({ a, t }))).sort((x, y) => y.a.delivered_at.localeCompare(x.a.delivered_at)),
    [app.tasks],
  );
  const scMap = useMemo(() => new Map(app.catalog.scenarios.map((s) => [s.id, s])), [app.catalog.scenarios]);
  const searched = rows.filter(({ a, t }) => !q || a.name.includes(q) || t.title.includes(q));
  const byReview = (f: typeof filter) => searched.filter(({ a }) => f === "all" || (f === "todo" ? !a.review : !!a.review));
  const list = byReview(filter).filter(({ a }) => !kind || kindOf(a.name) === kind);
  const todo = rows.filter(({ a }) => !a.review).length;
  const kinds = KINDS.filter((k) => rows.some(({ a }) => kindOf(a.name) === k));
  const total = rows.reduce((n, { a }) => n + a.size, 0);
  const open = (a: Artifact, t: Task) => setSel(sel?.a.id === a.id ? null : { a, task: t.id });
  return (
    <>
      <TitleBar>
        <span className="title">成果库</span>
      </TitleBar>
      <div className="task-layout">
        <div className="page">
          <div className={`page-inner wide${sel ? " narrow" : ""}`}>
            <div className="page-head">
              <div>
                <h1 className="page-title">成果库</h1>
                <p className="page-sub">全部由 AI 生成的交付文件。研究类产物对外使用前须经分析师复核，复核记录写入审计日志。</p>
              </div>
            </div>
            {!sel && (
              <div className="kpis">
                <div className="kpi">
                  <small>交付文件</small>
                  <b>{rows.length}</b>
                  <span className="hint">共 {fmtSize(total)}</span>
                </div>
                <div className={`kpi${todo ? " warn" : ""}`}>
                  <small>
                    <i className="dot dot-waiting" />
                    待复核
                  </small>
                  <b>{todo}</b>
                  <span className="hint">{todo ? "对外使用前须复核" : "全部已复核"}</span>
                </div>
                <div className="kpi">
                  <small>
                    <i className="dot dot-done" />
                    已复核
                  </small>
                  <b>{rows.length - todo}</b>
                  <span className="hint">复核记录写入审计日志</span>
                </div>
                <div className="kpi">
                  <small>文件类型</small>
                  <span className="kpi-kinds">
                    {kinds.map((k) => (
                      <span key={k}>
                        {k} <b>{rows.filter(({ a }) => kindOf(a.name) === k).length}</b>
                      </span>
                    ))}
                    {!kinds.length && <span className="muted">—</span>}
                  </span>
                </div>
              </div>
            )}
            <div className="toolbar">
              <div className="seg-tabs pill-tabs">
                {(
                  [
                    ["all", "全部"],
                    ["todo", "待复核"],
                    ["done", "已复核"],
                  ] as const
                ).map(([k, label]) => (
                  <button key={k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>
                    {label}
                    <span className="n">{byReview(k).length}</span>
                  </button>
                ))}
              </div>
              {kinds.length > 1 && (
                <select className="select" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="按文件类型筛选">
                  <option value="">全部类型</option>
                  {kinds.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              )}
              <span className="spacer" />
              <label className="search-box">
                <I.search size={15} />
                <input placeholder="搜索文件或任务" value={q} onChange={(e) => setQ(e.target.value)} aria-label="搜索文件或任务" />
              </label>
            </div>
            {list.length ? (
              <div className="af-grid">
                {list.map(({ a, t }) => {
                  const sc = scMap.get(t.scenario);
                  const ext = (a.name.split(".").pop() ?? "").toUpperCase();
                  return (
                    <button key={a.id} className={`af-card k-${kindOf(a.name)}${sel?.a.id === a.id ? " on" : ""}`} onClick={() => open(a, t)}>
                      <span className="af-paper">
                        <FileIcon name={a.name} size={34} />
                        <span className="af-ext">{ext}</span>
                        {a.review ? (
                          <span className="tag tag-green af-state">
                            <I.check size={11} /> 已复核
                          </span>
                        ) : (
                          <span className="ai-label af-state">AI 生成 · 待复核</span>
                        )}
                      </span>
                      <span className="af-body">
                        <b title={a.name}>{a.name}</b>
                        <span className="af-src" title={t.title}>
                          <span className="tint-dot" style={tint(sc?.group)}>
                            <ScenarioIcon name={sc?.icon ?? "sparkle"} size={11} />
                          </span>
                          {t.title}
                        </span>
                        <span className="af-meta">
                          <span>{fmtSize(a.size)}</span>
                          <span>{fmtTime(a.delivered_at)}</span>
                          {a.review ? <span className="af-rev">{a.review.name} 复核</span> : <span className="af-todo">待复核</span>}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="empty-card">
                <I.file size={22} />
                <b>{rows.length ? "没有符合条件的文件" : "还没有交付文件"}</b>
                <small>{rows.length ? "换个筛选条件或关键词试试" : "完成的任务交付的文件会出现在这里"}</small>
              </div>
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
