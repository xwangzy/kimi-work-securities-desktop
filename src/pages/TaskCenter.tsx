/** 任务中心：全部任务（概览、按状态筛选、搜索、按日期分组、归档）；管理员 / 合规可切换查看本机构全部任务。 */
import { useEffect, useMemo, useState } from "react";
import { TitleBar, useApp } from "../App";
import { api, type Task } from "../api";
import { FileIcon, I, ScenarioIcon } from "../components/Icons";
import { tint } from "../components/Tint";
import { dayGroup, fmtDuration, fmtMoney, fmtTime, STATUS_TEXT, useToast } from "../components/ui";

type StatusKey = "" | "active" | "waiting" | "done" | "ended";
const STATUS_FILTER: [StatusKey, string][] = [
  ["", "全部"],
  ["active", "进行中"],
  ["waiting", "等你确认"],
  ["done", "已完成"],
  ["ended", "失败 / 已停止"],
];
const inStatus = (t: Task, k: StatusKey) =>
  !k || (k === "active" ? t.status === "queued" || t.status === "running" : k === "ended" ? t.status === "failed" || t.status === "stopped" : t.status === k);
const PILL: Record<Task["status"], string> = { queued: "st-run", running: "st-run", waiting: "st-wait", done: "st-done", failed: "st-fail", stopped: "st-stop" };
const GROUPS = ["今天", "昨天", "近 7 天", "更早"];

export function TaskCenter() {
  const app = useApp();
  const toast = useToast();
  const canOrg = app.me.workspace.kind === "enterprise" && ["owner", "admin", "compliance"].includes(app.me.workspace.role);
  const [scope, setScope] = useState<"mine" | "org">("mine");
  const [items, setItems] = useState<Task[]>(app.tasks);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusKey>("");
  const [scenario, setScenario] = useState("");

  useEffect(() => {
    if (scope === "mine") setItems(app.tasks);
    else api<{ items: Task[] }>("GET", "/v1/tasks?scope=org").then((r) => setItems(r.items)).catch((e) => toast(e.message, true));
  }, [scope, app.tasks, toast]);

  const base = items.filter((t) => (!q || t.title.includes(q)) && (!scenario || t.scenario === scenario));
  const list = base.filter((t) => inStatus(t, status));
  const sum = useMemo(
    () => ({
      n: items.length,
      active: items.filter((t) => inStatus(t, "active") || t.status === "waiting").length,
      done: items.filter((t) => t.status === "done").length,
      files: items.reduce((n, t) => n + t.artifacts.length, 0),
      cost: items.reduce((n, t) => n + t.usage.cost, 0),
    }),
    [items],
  );
  const scMap = useMemo(() => new Map(app.catalog.scenarios.map((s) => [s.id, s])), [app.catalog.scenarios]);
  const archive = async (t: Task) => {
    await api("DELETE", `/v1/tasks/${t.id}`);
    await app.refreshTasks();
    toast("已归档");
  };
  return (
    <>
      <TitleBar>
        <span className="title">任务中心</span>
      </TitleBar>
      <div className="page">
        <div className="page-inner wide">
          <div className="page-head">
            <div>
              <h1 className="page-title">任务中心</h1>
              <p className="page-sub">所有任务都在云端运行，关闭客户端不影响进行中的任务。</p>
            </div>
            {canOrg && (
              <div className="sb-seg head-seg">
                <button className={scope === "mine" ? "on" : ""} onClick={() => setScope("mine")}>
                  我的
                </button>
                <button className={scope === "org" ? "on" : ""} onClick={() => setScope("org")}>
                  本机构
                </button>
              </div>
            )}
          </div>
          <div className="kpis">
            <div className="kpi">
              <small>{scope === "org" ? "本机构任务" : "我的任务"}</small>
              <b>{sum.n}</b>
            </div>
            <div className="kpi">
              <small>
                <i className="dot dot-running" />
                进行中 / 待确认
              </small>
              <b>{sum.active}</b>
            </div>
            <div className="kpi">
              <small>
                <i className="dot dot-done" />
                已完成
              </small>
              <b>{sum.done}</b>
            </div>
            <div className="kpi">
              <small>交付文件</small>
              <b>{sum.files}</b>
            </div>
            <div className="kpi">
              <small>累计计入额度</small>
              <b>{fmtMoney(sum.cost)}</b>
            </div>
          </div>
          <div className="toolbar">
            <div className="seg-tabs pill-tabs">
              {STATUS_FILTER.map(([k, label]) => (
                <button key={k || "all"} className={status === k ? "on" : ""} onClick={() => setStatus(k)}>
                  {label}
                  <span className="n">{base.filter((t) => inStatus(t, k)).length}</span>
                </button>
              ))}
            </div>
            <span className="spacer" />
            <select className="select" value={scenario} onChange={(e) => setScenario(e.target.value)} aria-label="按技能筛选">
              <option value="">全部技能</option>
              {app.catalog.scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <label className="search-box">
              <I.search size={15} />
              <input placeholder="搜索任务" value={q} onChange={(e) => setQ(e.target.value)} aria-label="搜索任务" />
            </label>
          </div>
          {list.length ? (
            GROUPS.map((gname) => {
              const rows = list.filter((t) => dayGroup(t.created_at) === gname);
              if (!rows.length) return null;
              return (
                <section key={gname} className="tc-group">
                  <div className="list-h">
                    {gname}
                    <span>{rows.length}</span>
                  </div>
                  <div className={`tc-list${scope === "org" ? " org" : ""}`}>
                    {rows.map((t) => {
                      const sc = scMap.get(t.scenario);
                      const reviewed = t.artifacts.filter((a) => a.review).length;
                      return (
                        <div key={t.id} className="tc-row" role="button" tabIndex={0} onClick={() => app.go({ p: "task", id: t.id })} onKeyDown={(e) => e.key === "Enter" && app.go({ p: "task", id: t.id })}>
                          <span className="tint-tile" style={tint(sc?.group)}>
                            <ScenarioIcon name={sc?.icon ?? "sparkle"} size={16} />
                          </span>
                          <span className="tc-main">
                            <b title={t.title}>{t.title}</b>
                            <small>
                              {t.scenario_name}
                              {scope === "org" && t.owner ? ` · ${t.owner}` : ""}
                              {t.run_seconds > 0 ? ` · 用时 ${fmtDuration(t.run_seconds)}` : ""}
                            </small>
                          </span>
                          <span className="tc-files" title={t.artifacts.map((a) => a.name).join("\n")}>
                            {t.artifacts.length ? (
                              <>
                                <span className="file-stack">
                                  {t.artifacts.slice(0, 3).map((a) => (
                                    <FileIcon key={a.id} name={a.name} size={14} />
                                  ))}
                                </span>
                                <span>
                                  {t.artifacts.length} 个文件
                                  <em className={reviewed === t.artifacts.length ? "ok" : ""}>
                                    {reviewed}/{t.artifacts.length} 已复核
                                  </em>
                                </span>
                              </>
                            ) : (
                              <span className="muted">无文件交付</span>
                            )}
                          </span>
                          <span className={`st-pill ${PILL[t.status]}`}>
                            <i />
                            {STATUS_TEXT[t.status]}
                          </span>
                          <span className="tc-cost">{fmtMoney(t.usage.cost)}</span>
                          <span className="tc-time">{fmtTime(t.created_at)}</span>
                          <span className="tc-act" onClick={(e) => e.stopPropagation()}>
                            {scope === "mine" && t.status !== "running" && t.status !== "queued" && (
                              <button className="icon-btn" title="归档" aria-label="归档" onClick={() => void archive(t)}>
                                <I.trash size={15} />
                              </button>
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })
          ) : (
            <div className="empty-card">
              <I.tasks size={22} />
              <b>{items.length ? "没有符合条件的任务" : "还没有任务"}</b>
              <small>{items.length ? "换个状态或关键词试试" : "从 Work 首页选择一个证券业务场景开始"}</small>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
