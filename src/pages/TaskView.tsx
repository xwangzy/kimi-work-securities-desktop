/** 任务页：实时进度（消息、思考、工具步骤）、产物卡片与预览、取数台账、附件与用量；可追问、停止、确认工具调用。 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TitleBar, useApp } from "../App";
import { api, sse, type Artifact, type DataCall, type Task } from "../api";
import { ArtifactPreview } from "../components/ArtifactPreview";
import { Composer } from "../components/Composer";
import { FileIcon, I, ScenarioIcon } from "../components/Icons";
import { CLASS_TEXT, ErrorText, fmtDuration, fmtMoney, fmtSize, fmtTime, fmtTokens, Markdown, STATUS_TEXT, useNow, useToast } from "../components/ui";

type Ev = { id?: string; type: string; at?: string | null; thread?: string | null; [k: string]: any };
type Detail = Task & { events: Ev[]; sources: DataCall[]; files: { fid: string; name: string; size: number; classification: string }[]; kha_session?: string };

const TIER: Record<string, [string, string]> = {
  licensed: ["已授权数据", "tag-green"],
  disclosure: ["法定披露", "tag-blue"],
  free_web: ["免费网页源·须核对", "tag-amber"],
  derived: ["计算值", ""],
  search: ["联网检索", ""],
};

const TIER_ORDER: [string, string][] = [["licensed", "已授权"], ["disclosure", "法定披露"], ["free_web", "免费网页源"], ["derived", "计算"], ["search", "检索"]];
function tierSummary(list: { tier?: string }[]): string {
  const n = (t: string) => list.filter((s) => (s.tier ?? "unknown") === t).length;
  const parts = TIER_ORDER.filter(([t]) => n(t) > 0).map(([t, label]) => `${label} ${n(t)}`);
  const other = list.filter((s) => !TIER_ORDER.some(([t]) => t === (s.tier ?? "unknown"))).length;
  if (other) parts.push(`待核 ${other}`);
  return parts.join(" · ");
}

export function TaskView({ id }: { id: string }) {
  const app = useApp();
  const toast = useToast();
  const [task, setTask] = useState<Detail | null>(null);
  const [events, setEvents] = useState<Ev[]>([]);
  const [live, setLive] = useState("");
  const [err, setErr] = useState<unknown>(null);
  const [panel, setPanel] = useState<"artifacts" | "sources" | "files" | "info" | null>(null);
  const [preview, setPreview] = useState<Artifact | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const streamCtl = useRef<AbortController | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  const load = useCallback(async () => {
    const t = await api<Detail>("GET", `/v1/tasks/${id}`);
    setTask(t);
    setEvents(t.events);
    return t;
  }, [id]);

  const connect = useCallback(() => {
    streamCtl.current?.abort();
    const ctl = new AbortController();
    streamCtl.current = ctl;
    const seen = new Set<string>();
    void sse(
      "GET",
      `/v1/tasks/${id}/stream`,
      undefined,
      (ev, data) => {
        if (ev === "snapshot") {
          setTask((t) => (t ? { ...t, ...data } : t));
          return;
        }
        if (ev === "delta") {
          setLive((s) => s + (data.text ?? ""));
          return;
        }
        if (ev === "done") {
          setLive("");
          void load().then(() => app.refreshTasks());
          return;
        }
        if (data.id && seen.has(data.id)) return;
        if (data.id) seen.add(data.id);
        if (ev === "message") setLive("");
        if (ev === "status") setTask((t) => (t ? { ...t, status: data.status === "idle" ? t.status : data.status === "running" ? "running" : t.status } : t));
        setEvents((list) => (data.id && list.some((x) => x.id === data.id) ? list : [...list, data]));
      },
      ctl.signal,
    ).catch(() => {});
  }, [id, load, app]);

  useEffect(() => {
    load()
      .then((t) => {
        if (t.artifacts.length) setPanel("artifacts");
        if (t.status === "running" || t.status === "queued" || t.status === "waiting") connect();
      })
      .catch(setErr);
    return () => streamCtl.current?.abort();
  }, [load, connect]);

  useEffect(() => {
    const el = threadRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [events, live, task?.status]);

  const active = task?.status === "running" || task?.status === "queued" || task?.status === "waiting";
  const now = useNow(!!active);
  const elapsed = task ? (task.ended_at ? task.run_seconds || (Date.parse(task.ended_at) - Date.parse(task.started_at ?? task.created_at)) / 1000 : (now - Date.parse(task.started_at ?? task.created_at)) / 1000) : 0;

  const blocks = useMemo(() => buildBlocks(events), [events]);
  const sources = useMemo(() => {
    const m = new Map<string, DataCall>();
    for (const s of task?.sources ?? []) m.set(s.tool_use_id, s);
    return [...m.values()];
  }, [task?.sources]);

  if (err) return <><TitleBar /><div className="center-msg"><ErrorText error={err} /></div></>;
  if (!task) return <><TitleBar /><div className="center-msg"><span className="spinner" /></div></>;
  const scenario = app.catalog.scenarios.find((s) => s.id === task.scenario);
  const requireReview = app.me.workspace.policy.require_review;

  const send = async () => {
    const t = text.trim();
    if (!t) return;
    setSending(true);
    try {
      await api("POST", `/v1/tasks/${id}/messages`, { text: t });
      setText("");
      setTask({ ...task, status: "running", ended_at: null });
      connect();
      void app.refreshTasks();
    } catch (e: any) {
      toast(e.message, true);
    } finally {
      setSending(false);
    }
  };
  const stop = async () => {
    try {
      await api("POST", `/v1/tasks/${id}/interrupt`);
      toast("已请求停止");
    } catch (e: any) {
      toast(e.message, true);
    }
  };
  const confirmTool = async (eventId: string, allow: boolean) => {
    try {
      await api("POST", `/v1/tasks/${id}/confirm`, { event_id: eventId, allow });
      setTask({ ...task, status: "running" });
      connect();
    } catch (e: any) {
      toast(e.message, true);
    }
  };
  const openArtifact = (a: Artifact) => {
    setPreview(a);
    setPanel("artifacts");
  };
  const onReviewed = (a: Artifact) => {
    setTask({ ...task, artifacts: task.artifacts.map((x) => (x.id === a.id ? a : x)) });
    setPreview(a);
    void app.refreshTasks();
  };
  const okSources = sources.filter((s) => s.ok !== false);
  const bySource = new Map<string, number>();
  for (const s of sources) bySource.set(s.source_name, (bySource.get(s.source_name) ?? 0) + 1);
  const freeWeb = sources.filter((s) => s.tier === "free_web").length;
  const lastConfirm = task.status === "waiting" ? [...events].reverse().find((e) => e.type === "confirm") : undefined;

  return (
    <>
      <TitleBar
        right={
          <>
            <span className="row muted small" style={{ marginRight: 6 }}>
              <span className={`dot dot-${task.status === "queued" ? "running" : task.status}`} /> {STATUS_TEXT[task.status]} · {fmtDuration(elapsed)}
            </span>
            <button className={`icon-btn${panel ? " on" : ""}`} onClick={() => setPanel(panel ? null : "artifacts")} aria-label={panel ? "隐藏侧边栏" : "显示侧边栏"} title={panel ? "隐藏侧边栏" : "显示侧边栏"}>
              <I.panelRight size={17} />
            </button>
          </>
        }
      >
        <ScenarioIcon name={scenario?.icon ?? "sparkle"} size={16} />
        <span className="title" title={task.title}>
          {task.title}
        </span>
      </TitleBar>
      <div className="task-layout">
        <div className="task-main">
          <div
            className="thread"
            ref={threadRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
            }}
          >
            <div className="thread-inner">
              <div className="msg-user">
                <div className="bubble">
                  {task.input && Object.keys(task.input.fields).length > 0 && (
                    <div className="fields-line">
                      <span className="tag tag-blue">{task.scenario_name}</span>
                      {Object.entries(task.input.fields).map(([k, v]) => (
                        <span key={k} className="tag">
                          {scenario?.fields.find((f) => f.key === k)?.label ?? k}：{v}
                        </span>
                      ))}
                    </div>
                  )}
                  {task.input?.text || (Object.keys(task.input?.fields ?? {}).length ? "" : task.title)}
                  {task.files.length > 0 && (
                    <div className="attach-list" style={{ margin: "8px 0 0" }}>
                      {task.files.map((f) => (
                        <span key={f.fid} className="attach">
                          <FileIcon name={f.name} size={18} />
                          <span className="nm">
                            <b>{f.name}</b>
                            <small>
                              {fmtSize(f.size)} · {CLASS_TEXT[f.classification]}
                            </small>
                          </span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              {blocks.map((b, i) =>
                b.kind === "user" ? (
                  i === 0 ? null : (
                    <div className="msg-user" key={i}>
                      <div className="bubble">{b.text}</div>
                    </div>
                  )
                ) : b.kind === "message" ? (
                  <div className="msg-ai" key={i}>
                    <Markdown text={b.text} />
                  </div>
                ) : b.kind === "steps" ? (
                  <Steps key={i} steps={b.steps} running={!!active && i === blocks.length - 1} />
                ) : b.kind === "error" ? (
                  <div className="error-box" key={i}>
                    {b.text}
                  </div>
                ) : null,
              )}
              {live && (
                <div className="msg-ai">
                  <Markdown text={live} streaming />
                </div>
              )}
              {lastConfirm && (
                <div className="confirm-box">
                  <div className="row" style={{ marginBottom: 8 }}>
                    <I.warn size={16} /> <b>Kimi 需要你确认这一步</b>
                  </div>
                  <div className="small" style={{ marginBottom: 10 }}>
                    {lastConfirm.name}：{lastConfirm.summary}
                  </div>
                  <div className="row">
                    <button className="btn btn-primary btn-sm" onClick={() => confirmTool(lastConfirm.event_id, true)}>
                      允许
                    </button>
                    <button className="btn btn-sm" onClick={() => confirmTool(lastConfirm.event_id, false)}>
                      拒绝
                    </button>
                  </div>
                </div>
              )}
              {active && !live && (
                <div className="status-line">
                  <span className="spinner" /> {task.status === "queued" ? "正在准备智能体与运行环境…" : task.status === "waiting" ? "等待你的确认" : "Kimi 正在工作…"}
                </div>
              )}
              {task.status === "failed" && task.error && <div className="error-box">任务未完成：{task.error}</div>}
              {task.status === "stopped" && (task.error ? <div className="error-box">{task.error}</div> : <div className="status-line">任务已停止，可以在下方补充要求让 Kimi 继续。</div>)}
              {task.artifacts.length > 0 && (
                <div className="art-cards">
                  {task.artifacts.map((a) => (
                    <button key={a.id} className="art-card" onClick={() => openArtifact(a)}>
                      <FileIcon name={a.name} size={28} />
                      <span className="nm">
                        <b>{a.name}</b>
                        <small>
                          {fmtSize(a.size)} · {fmtTime(a.delivered_at)}
                        </small>
                      </span>
                      {a.review ? <span className="tag tag-green">已复核</span> : <span className="ai-label">AI 生成 · 待复核</span>}
                      <I.chevronRight size={16} />
                    </button>
                  ))}
                </div>
              )}
              {!active && (task.status === "done" || task.status === "stopped") && (
                <div className="row muted xs" style={{ marginTop: 6, flexWrap: "wrap" }}>
                  <span>用时 {fmtDuration(elapsed)}</span>·<span>{fmtTokens(task.usage.tokens)} tokens</span>·<span>计入额度 {fmtMoney(task.usage.cost)}</span>
                  {sources.length > 0 && (
                    <>
                      ·
                      <button className="link" style={{ fontSize: "inherit", textAlign: "left" }} onClick={() => setPanel("sources")}>
                        {sources.length} 次取数（{tierSummary(sources)}）
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="task-foot">
            <Composer
              compact
              value={text}
              onChange={setText}
              onSubmit={send}
              busy={sending}
              running={!!active && task.status !== "waiting"}
              onStop={stop}
              placeholder={active ? "Kimi 正在工作，完成后可以继续追问" : "继续追问或让 Kimi 修改产物"}
              right={
                <span className="chip" style={{ cursor: "default" }} title={task.options?.approval === "manual" ? "手动批准：每次工具调用前询问" : undefined}>
                  {task.options?.approval === "manual" && <I.shield size={14} />}
                  {app.catalog.task_models.find((m) => m.id === (task.options?.model ?? "kimi-k3.1-pro"))?.name ?? "K3.1 Pro"}
                  {task.options && task.options.effort !== "auto" && <span className="muted">{app.catalog.efforts.find((e) => e.id === task.options!.effort)?.name}</span>}
                  {scenario?.official && <span className="muted">· 官方智能体</span>}
                </span>
              }
            />
          </div>
        </div>
        {panel && (
          <aside className={`side-panel${preview && panel === "artifacts" ? " wide" : ""}`} aria-label="任务详情">
            {preview && panel === "artifacts" ? (
              <ArtifactPreview
                artifact={preview}
                requireReview={requireReview}
                onClose={() => setPreview(null)}
                onReviewed={onReviewed}
                onRevise={(a) => {
                  setText(`请修改「${a.name}」：`);
                  setPreview(null);
                }}
              />
            ) : (
              <>
                <div className="tabs" role="tablist">
                  <button className={`tab${panel === "artifacts" ? " on" : ""}`} onClick={() => setPanel("artifacts")}>
                    产物 <span className="count">{task.artifacts.length}</span>
                  </button>
                  <button className={`tab${panel === "sources" ? " on" : ""}`} onClick={() => setPanel("sources")}>
                    取数台账 <span className="count">{sources.length}</span>
                  </button>
                  <button className={`tab${panel === "files" ? " on" : ""}`} onClick={() => setPanel("files")}>
                    附件 <span className="count">{task.files.length}</span>
                  </button>
                  <button className={`tab${panel === "info" ? " on" : ""}`} onClick={() => setPanel("info")}>
                    详情
                  </button>
                </div>
                <div className="panel-body">
                  {panel === "artifacts" &&
                    (task.artifacts.length ? (
                      <div className="art-cards" style={{ margin: 0 }}>
                        {task.artifacts.map((a) => (
                          <button key={a.id} className="art-card" onClick={() => setPreview(a)}>
                            <FileIcon name={a.name} size={28} />
                            <span className="nm">
                              <b>{a.name}</b>
                              <small>
                                {fmtSize(a.size)} · 版本 {a.version}
                              </small>
                            </span>
                            {a.review ? <span className="tag tag-green">已复核</span> : <span className="ai-label">待复核</span>}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="empty">{active ? "完成后产物会出现在这里" : "这个任务没有生成文件"}</div>
                    ))}
                  {panel === "sources" && (
                    <>
                      <p className="small muted" style={{ marginTop: 0 }}>
                        按智能体实际发出的工具调用记录（不是模型自述），用于核对正文中的每个数字来自哪个数据源、哪个接口。
                      </p>
                      {sources.length > 0 && (
                        <div className="src-summary">
                          {[...bySource.entries()].map(([k, v]) => (
                            <span key={k} className="tag tag-blue">
                              {k} × {v}
                            </span>
                          ))}
                          <span className="tag">{okSources.length} 次成功</span>
                          {freeWeb > 0 && <span className="tag tag-amber" title="免费网页源的数字须用机构源或法定披露原文再核对">{freeWeb} 次免费网页源</span>}
                          {sources.length - okSources.length > 0 && <span className="tag tag-red">{sources.length - okSources.length} 次失败</span>}
                        </div>
                      )}
                      {sources.length ? (
                        sources.map((s) => (
                          <div className="ledger-item" key={s.tool_use_id}>
                            <div className="lh">
                              <b>{s.source_name}</b>
                              {s.api && <span className="mono">{s.api}</span>}
                              <span className="spacer" />
                              {s.tier && TIER[s.tier] && <span className={`tag ${TIER[s.tier]![1]}`}>{TIER[s.tier]![0]}</span>}
                              {s.ok === null ? <span className="tag">进行中</span> : s.ok ? <span className="tag tag-green">成功</span> : <span className="tag tag-red">失败</span>}
                            </div>
                            <div className="muted xs">{fmtTime(s.at)}</div>
                            {s.params && <pre>参数 {s.params}</pre>}
                            {s.preview && <pre>{s.preview}</pre>}
                          </div>
                        ))
                      ) : (
                        <div className="empty">{active ? "还没有调用数据源" : "这个任务没有调用金融数据源"}</div>
                      )}
                    </>
                  )}
                  {panel === "files" &&
                    (task.files.length ? (
                      task.files.map((f) => (
                        <div className="art-card" key={f.fid} style={{ marginBottom: 8 }}>
                          <FileIcon name={f.name} size={26} />
                          <span className="nm">
                            <b>{f.name}</b>
                            <small>
                              {fmtSize(f.size)} · 密级：{CLASS_TEXT[f.classification]} · 已按策略发送
                            </small>
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="empty">没有上传附件</div>
                    ))}
                  {panel === "info" && (
                    <dl className="kv">
                      <dt>能力</dt>
                      <dd>
                        {task.scenario_name} {scenario?.official && <span className="tag tag-blue">官方智能体</span>}
                      </dd>
                      <dt>状态</dt>
                      <dd>{STATUS_TEXT[task.status]}</dd>
                      <dt>创建时间</dt>
                      <dd>{fmtTime(task.created_at)}</dd>
                      <dt>运行时长</dt>
                      <dd>{fmtDuration(elapsed)}</dd>
                      <dt>Token</dt>
                      <dd>{task.usage.tokens.toLocaleString()}</dd>
                      <dt>取数调用</dt>
                      <dd>{Object.entries(task.usage.plugin_calls).map(([k, v]) => `${k} ${v} 次`).join("，") || "—"}</dd>
                      <dt>计入额度</dt>
                      <dd>{fmtMoney(task.usage.cost)}</dd>
                      <dt>任务编号</dt>
                      <dd className="mono">{task.id}</dd>
                    </dl>
                  )}
                </div>
              </>
            )}
          </aside>
        )}
      </div>
    </>
  );
}

type Step = { id: string; kind: "tool" | "thinking"; name?: string; summary?: string; source?: string | null; ok?: boolean | null; preview?: string; text?: string; tool_use_id?: string };
type Block = { kind: "user"; text: string } | { kind: "message"; text: string } | { kind: "steps"; steps: Step[] } | { kind: "error"; text: string };

function buildBlocks(events: Ev[]): Block[] {
  const out: Block[] = [];
  let steps: Step[] | null = null;
  const byTool = new Map<string, Step>();
  const flush = () => {
    if (steps && steps.length) out.push({ kind: "steps", steps });
    steps = null;
  };
  for (const e of events) {
    if (e.type === "user") {
      flush();
      out.push({ kind: "user", text: e.text ?? "" });
    } else if (e.type === "message") {
      if (!(e.text ?? "").trim()) continue;
      flush();
      out.push({ kind: "message", text: e.text });
    } else if (e.type === "tool" || e.type === "confirm") {
      steps ??= [];
      const s: Step = { id: e.id ?? String(Math.random()), kind: "tool", name: e.name, summary: e.summary, source: e.source, ok: null, tool_use_id: e.tool_use_id };
      steps.push(s);
      if (e.tool_use_id) byTool.set(`${e.thread ?? ""}|${e.tool_use_id}`, s);
    } else if (e.type === "tool_result") {
      const s = byTool.get(`${e.thread ?? ""}|${e.tool_use_id}`);
      if (s) {
        s.ok = e.ok;
        s.preview = e.preview;
      }
    } else if (e.type === "thinking") {
      if (!(e.text ?? "").trim()) continue;
      steps ??= [];
      steps.push({ id: e.id ?? String(Math.random()), kind: "thinking", text: e.text });
    } else if (e.type === "error") {
      flush();
      out.push({ kind: "error", text: `${e.error_type}${e.message ? `：${e.message}` : ""}` });
    }
  }
  flush();
  return out;
}

const TOOL_NAMES: Record<string, string> = { bash: "执行命令", read: "读取文件", write: "写入文件", edit: "编辑文件", glob: "查找文件", grep: "搜索内容", web_search: "联网搜索", web_fetch: "读取网页", save_artifact: "登记产物" };

function Steps({ steps, running }: { steps: Step[]; running: boolean }) {
  const [open, setOpen] = useState(running);
  useEffect(() => setOpen(running), [running]);
  const tools = steps.filter((s) => s.kind === "tool");
  const data = tools.filter((s) => s.source).length;
  const last = [...steps].reverse().find((s) => s.kind === "tool");
  return (
    <div className="steps">
      <button className="steps-h" onClick={() => setOpen(!open)} aria-expanded={open}>
        {running ? <span className="spinner" /> : <I.check size={14} />}
        <span>
          {running ? (steps[steps.length - 1]?.kind === "thinking" || !last ? "正在思考…" : `${last.source ?? TOOL_NAMES[last.name ?? ""] ?? last.name}：${(last.summary ?? "").slice(0, 60)}`) : tools.length ? `已执行 ${tools.length} 个步骤${data ? `，其中 ${data} 次取数` : ""}` : "思考过程"}
        </span>
        <span className="spacer" />
        {open ? <I.chevronDown size={14} /> : <I.chevronRight size={14} />}
      </button>
      {open && (
        <div className="steps-b">
          {steps.map((s) =>
            s.kind === "thinking" ? (
              <details className="step thinking" key={s.id} style={{ display: "block", margin: 0 }}>
                <summary>
                  <I.brain size={13} /> 思考
                </summary>
                <div className="tb">{s.text}</div>
              </details>
            ) : (
              <div className="step" key={s.id}>
                <span className="si">{s.source ? <I.database size={14} /> : s.name === "web_search" || s.name === "web_fetch" ? <I.globe size={14} /> : s.name === "bash" ? <I.terminal size={14} /> : <I.file size={14} />}</span>
                <span className="st">
                  <b style={{ fontWeight: 500 }}>{s.source ?? TOOL_NAMES[s.name ?? ""] ?? s.name}</b> {s.summary}
                  {s.ok === false && s.preview && <span className="pv">{s.preview.slice(0, 300)}</span>}
                </span>
                {s.ok === true && <I.check size={13} className="ok" />}
                {s.ok === false && <I.x size={13} className="bad" />}
              </div>
            ),
          )}
        </div>
      )}
    </div>
  );
}
