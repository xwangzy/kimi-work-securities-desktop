/** 任务中心：全部任务（筛选、搜索、归档）；管理员 / 合规可切换查看本机构全部任务。 */
import { useEffect, useState } from "react";
import { TitleBar, useApp } from "../App";
import { api, type Task } from "../api";
import { I, ScenarioIcon } from "../components/Icons";
import { fmtMoney, fmtTime, STATUS_TEXT, useToast } from "../components/ui";

export function TaskCenter() {
  const app = useApp();
  const toast = useToast();
  const canOrg = app.me.workspace.kind === "enterprise" && ["owner", "admin", "compliance"].includes(app.me.workspace.role);
  const [scope, setScope] = useState<"mine" | "org">("mine");
  const [items, setItems] = useState<Task[]>(app.tasks);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [scenario, setScenario] = useState("");

  useEffect(() => {
    if (scope === "mine") setItems(app.tasks);
    else api<{ items: Task[] }>("GET", "/v1/tasks?scope=org").then((r) => setItems(r.items)).catch((e) => toast(e.message, true));
  }, [scope, app.tasks, toast]);

  const list = items.filter((t) => (!q || t.title.includes(q)) && (!status || t.status === status) && (!scenario || t.scenario === scenario));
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
        <div className="page-inner">
          <h1 className="page-title">任务中心</h1>
          <p className="page-sub">所有任务都在云端运行，关闭客户端不影响进行中的任务。</p>
          <div className="filters">
            <input className="input" placeholder="搜索任务" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 220 }} />
            <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">全部状态</option>
              {Object.entries(STATUS_TEXT).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <select className="select" value={scenario} onChange={(e) => setScenario(e.target.value)}>
              <option value="">全部能力</option>
              {app.catalog.scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <span className="spacer" />
            {canOrg && (
              <div className="sb-seg" style={{ margin: 0, width: 200 }}>
                <button className={scope === "mine" ? "on" : ""} onClick={() => setScope("mine")}>
                  我的
                </button>
                <button className={scope === "org" ? "on" : ""} onClick={() => setScope("org")}>
                  本机构
                </button>
              </div>
            )}
          </div>
          <div className="sec">
            {list.length ? (
              <table className="table">
                <thead>
                  <tr>
                    <th>任务</th>
                    {scope === "org" && <th>发起人</th>}
                    <th>状态</th>
                    <th>产物</th>
                    <th className="num">计入额度</th>
                    <th>时间</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {list.map((t) => {
                    const sc = app.catalog.scenarios.find((s) => s.id === t.scenario);
                    return (
                      <tr key={t.id} className="click" onClick={() => app.go({ p: "task", id: t.id })}>
                        <td>
                          <div className="tc-task">
                            <span className="tc-ico">
                              <ScenarioIcon name={sc?.icon ?? "sparkle"} size={15} />
                            </span>
                            <span className="tc-t">
                              <span className="tt" title={t.title}>{t.title}</span>
                              <span className="muted xs">{t.scenario_name}</span>
                            </span>
                          </div>
                        </td>
                        {scope === "org" && <td className="small">{t.owner}</td>}
                        <td style={{ whiteSpace: "nowrap" }}>
                          <span className="row small">
                            <span className={`dot dot-${t.status === "queued" ? "running" : t.status}`} /> {STATUS_TEXT[t.status]}
                          </span>
                        </td>
                        <td className="small nowrap">
                          {t.artifacts.length ? (
                            <>
                              {t.artifacts.length} 个<span className="muted"> · {t.artifacts.filter((a) => a.review).length} 已复核</span>
                            </>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>
                        <td className="num small">{fmtMoney(t.usage.cost)}</td>
                        <td className="small muted" style={{ whiteSpace: "nowrap" }}>
                          {fmtTime(t.created_at)}
                        </td>
                        <td onClick={(e) => e.stopPropagation()}>
                          {scope === "mine" && t.status !== "running" && t.status !== "queued" && (
                            <button className="icon-btn" title="归档" aria-label="归档" onClick={() => void archive(t)}>
                              <I.trash size={15} />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <div className="empty">没有符合条件的任务</div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
