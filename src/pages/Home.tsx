/**
 * Work 首页（按 Kimi Work 原厂首页：居中字标 → 输入框 → 托盘 → 场景分类胶囊 → 模板卡片）。
 * 字标为“Kimi Work”+ 右上黑色小标“证券版”（原厂为“KIMI”+“WORK”）。场景分类聚焦证券业务；
 * 通用办公能力在“+ → 技能”、Chat 侧栏与 Chat 首页的原厂对应入口。
 * 输入框的审批模式与模型 / 思考强度随任务提交，作为 KHA 会话覆盖生效，并记为个人偏好。
 */
import { useMemo, useState } from "react";
import { TitleBar, useApp } from "../App";
import { api, ApiError, type FileMeta, type Me, type Scenario, type Task, type TaskOptions } from "../api";
import { HomeWordmark } from "../components/Brand";
import { ApprovalMenu, Composer, ModelMenu, OutboundConfirm } from "../components/Composer";
import { FileIcon, I, ScenarioIcon } from "../components/Icons";
import { tint } from "../components/Tint";
import { ErrorText, fmtMoney, fmtTime, STATUS_TEXT } from "../components/ui";
import { PluginLogo } from "../components/PluginLogo";
import { usePlugins } from "../plugins";

/** Work 首页分类（不含通用办公）。 */
const RECOMMENDED = ["earnings-review", "fin-model", "industry", "macro", "dd", "compliance-review"];
const EXT_TEXT: Record<string, string> = { docx: "Word", xlsx: "Excel", pptx: "PPT", pdf: "PDF", md: "对话答复", html: "交互图表" };

export function Home({ scenarioId, prefill, chat }: { scenarioId?: string; prefill?: string; chat?: boolean }) {
  const app = useApp();
  const { catalog, me } = app;
  const locked = scenarioId ? catalog.scenarios.find((s) => s.id === scenarioId) : undefined;
  const [picked, setPicked] = useState<string | null>(locked?.id ?? null);
  const [cat, setCat] = useState<string>("rec");
  const [text, setText] = useState(prefill ?? "");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<FileMeta[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [opts, setOpts] = useState<TaskOptions>(me.account.prefs);
  const { data: plugins } = usePlugins(me.workspace.oid);

  const scenario: Scenario | undefined = catalog.scenarios.find((s) => s.id === (picked ?? "general"));
  const requiredOk = (scenario?.fields ?? []).every((f) => !f.required || (fields[f.key] ?? "").trim());
  const filesOk = !scenario?.needs_files || files.length > 0;
  const canSubmit = requiredOk && filesOk && (text.trim().length > 0 || (scenario?.fields.some((f) => f.required) ?? false) || (scenario?.needs_files ?? false));
  const allowAuto = me.workspace.policy.allow_auto === true;
  const approval = opts.approval === "auto" && !allowAuto ? "default" : opts.approval;

  const savePrefs = (o: TaskOptions) => {
    setOpts(o);
    void api<Me>("PATCH", "/v1/auth/profile", { prefs: o }).then(app.setMe).catch(() => {});
  };

  const start = async (confirmOutbound = false) => {
    if (!scenario) return;
    setBusy(true);
    setErr(null);
    try {
      const t = await api<Task>("POST", "/v1/tasks", { scenario: scenario.id, fields, text: text.trim(), files: files.map((f) => f.fid), confirm_outbound: confirmOutbound, options: { ...opts, approval } });
      await app.refreshTasks();
      app.go({ p: "task", id: t.id });
    } catch (e) {
      if (e instanceof ApiError && e.code === "outbound_confirm") setConfirm(e.message);
      else if (e instanceof ApiError && (e.code === "quota_exhausted" || e.code === "member_cap")) {
        setErr(e);
        void app.refreshMe();
      } else setErr(e);
    } finally {
      setBusy(false);
    }
  };

  const q = me.quota;
  const remainRatio = q.limit > 0 ? q.remaining / q.limit : 0;
  const notice = q.blocked
    ? { danger: true, text: q.blocked === "member_cap" ? `你本月的个人额度已用完（${fmtMoney(q.mine)}），请联系管理员调整` : `本月额度已用完，将于 ${q.resets_at.slice(5, 10)} 重置；请联系管理员` }
    : remainRatio < 0.1
      ? { danger: false, text: `月额度已不足 10%，将于 ${q.resets_at.slice(5, 10)} 重置` }
      : null;

  const secGroups = catalog.groups.filter((g) => g.id !== "office" && catalog.scenarios.some((s) => s.group === g.id));
  const cards = useMemo(() => {
    if (cat === "rec") return RECOMMENDED.map((id) => catalog.scenarios.find((s) => s.id === id)).filter(Boolean) as Scenario[];
    return catalog.scenarios.filter((s) => s.group === cat);
  }, [cat, catalog.scenarios]);
  const recent = locked ? app.tasks.filter((t) => t.scenario === locked.id).slice(0, 5) : [];
  const skillPlugins = (plugins?.items ?? []).filter((p) => scenario && picked && scenario.plugins.includes(p.key));
  const callable = (plugins?.items ?? []).filter((p) => p.state === "verified");
  const pick = (id: string | null) => {
    setPicked(id);
    setFields({});
  };

  return (
    <>
      <TitleBar>{locked && <span className="title">{locked.name}</span>}</TitleBar>
      <div className="page" style={{ display: "flex", flexDirection: "column" }}>
        <div className="home">
          <div className="home-center">
            {locked ? (
              <>
                <h1 className="hero-title">
                  <ScenarioIcon name={locked.icon} size={28} /> {locked.name}
                </h1>
                <p className="hero-sub">{locked.description}</p>
              </>
            ) : (
              <HomeWordmark />
            )}

            <div className="composer-wrap">
              {notice && (
                <div className={`notice-bar${notice.danger ? " danger" : ""}`} role="status">
                  <I.info size={14} /> {notice.text}
                  <span className="spacer" />
                  <button className="link" style={{ fontSize: "inherit" }} onClick={() => app.openSettings("usage")}>
                    查看用量
                  </button>
                </div>
              )}
              <Composer
                value={text}
                onChange={setText}
                onSubmit={() => void start(false)}
                busy={busy}
                canSubmit={canSubmit}
                files={files}
                onFiles={setFiles}
                outboundPolicy={me.workspace.policy.outbound}
                fields={scenario && picked ? scenario.fields : undefined}
                fieldValues={fields}
                onFieldValues={setFields}
                autoFocus
                placeholder={scenario && picked ? scenarioPlaceholder(scenario) : "尽管问，或做个任务..."}
                approval={<ApprovalMenu value={approval} options={catalog.approvals} allowAuto={allowAuto} onChange={(a) => savePrefs({ ...opts, approval: a })} />}
                left={
                  picked && scenario ? (
                    <span className="chip scene">
                      <ScenarioIcon name={scenario.icon} size={15} /> {scenario.name}
                      {!locked && (
                        <button className="x link" style={{ color: "inherit" }} aria-label="取消所选技能" onClick={() => pick(null)}>
                          <I.close size={13} />
                        </button>
                      )}
                    </span>
                  ) : null
                }
                right={<ModelMenu models={catalog.task_models} efforts={catalog.efforts} model={opts.model} effort={opts.effort} onChange={(m, e) => savePrefs({ ...opts, model: m, effort: e as TaskOptions["effort"] })} hint={scenario?.official ? "官方智能体使用同一模型族；所选模型与思考强度作为本次任务的会话设置生效" : undefined} />}
                skills={{ groups: catalog.groups, items: catalog.scenarios, current: picked ?? undefined, onPick: (id) => pick(id) }}
                plugins={{ items: picked ? skillPlugins : (plugins?.items ?? []).filter((p) => p.state !== "needs_license").slice(0, 8), onManage: () => app.go({ p: "plugins" }) }}
              />
              <div className="tray">
                <button className="tray-btn" onClick={() => app.go({ p: "plugins" })} title="插件与授权">
                  <span className="glyph-stack" aria-hidden="true">
                    {(picked ? skillPlugins : callable).slice(0, 3).map((p) => (
                      <PluginLogo key={p.key} p={p} size="sm" />
                    ))}
                  </span>
                  插件{picked && scenario ? ` · ${skillPlugins.length ? `${skillPlugins.filter((p) => p.state === "verified").length}/${skillPlugins.length} 可调用` : "未挂载"}` : callable.length ? ` · ${callable.length} 个可调用` : ""}
                </button>
                <span className="tray-sep" />
                <span className="tray-note">
                  <I.shield size={13} />
                  {me.workspace.policy.outbound === "confirm" ? "内部资料发送前需确认" : me.workspace.policy.outbound === "public_only" ? "仅公开资料可发送" : "资料出域逐个审计"}
                </span>
                <span className="spacer" />
                {scenario && picked && (
                  <span className="tray-note">
                    约 {scenario.minutes[0]}–{scenario.minutes[1]} 分钟 · 交付 {scenario.deliverables.map((d) => EXT_TEXT[d] ?? d).join(" / ")}
                    {scenario.needs_files && !files.length && <b className="need-file"> · 请先上传材料</b>}
                  </span>
                )}
              </div>
            </div>
            <ErrorText error={err} />

            {!locked && (
              <>
                <div className="pills wide" role="tablist" aria-label="证券业务场景">
                  <button role="tab" aria-selected={cat === "rec"} className={`pill${cat === "rec" ? " on" : ""}`} onClick={() => setCat("rec")}>
                    <I.sparkle size={15} /> 推荐
                  </button>
                  {secGroups.map((g) => (
                    <button key={g.id} role="tab" aria-selected={cat === g.id} className={`pill${cat === g.id ? " on" : ""}`} onClick={() => setCat(g.id)} title={g.note}>
                      <ScenarioIcon name={GROUP_ICON[g.id] ?? "sparkle"} size={15} /> {g.name}
                    </button>
                  ))}
                </div>
                <div className="scene-cards">
                  {cards.map((s) => (
                    <button
                      key={s.id}
                      className={`scene-card${picked === s.id ? " on" : ""}`}
                      style={tint(s.group)}
                      onClick={() => {
                        pick(s.id);
                        if (!s.fields.some((f) => f.required) && !s.needs_files && s.examples[0]) setText(s.examples[0]);
                      }}
                    >
                      <span className="sc-head">
                        <span className="sc-icon tint-tile">
                          <ScenarioIcon name={s.icon} size={17} />
                        </span>
                        <b>{s.name}</b>
                        {s.official && <span className="tag tag-blue">官方智能体</span>}
                      </span>
                      <span className="sc-desc">{s.short}</span>
                      <span className="sc-get">
                        {s.deliverables.map((d) => (
                          <span key={d} className="sc-out">
                            {["docx", "xlsx", "pptx", "pdf"].includes(d) ? <FileIcon name={`x.${d}`} size={11} /> : d === "html" ? <I.chart size={12} /> : <I.chat size={12} />}
                            {EXT_TEXT[d] ?? d}
                          </span>
                        ))}
                        <span className="sc-time">
                          <I.clock size={11} />约 {s.minutes[0]}–{s.minutes[1]} 分钟
                        </span>
                        <I.chevronRight size={14} className="sc-go" />
                      </span>
                    </button>
                  ))}
                  {cat !== "rec" && (
                    <button className="scene-card more" onClick={() => app.go({ p: "skills" })}>
                      <span className="sc-desc">全部技能与数据来源</span>
                      <I.chevronRight size={16} />
                    </button>
                  )}
                </div>
                {picked && scenario && scenario.examples.length > 0 && (
                  <div className="ex-row">
                    <span className="muted small">试试：</span>
                    {scenario.examples.map((e) => (
                      <button key={e} className="ex-chip" onClick={() => setText(e)}>
                        {e}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {locked && (
              <>
                <div className="section-title" style={{ fontSize: "var(--fs-body)" }}>
                  数据来源
                </div>
                <div className="row" style={{ flexWrap: "wrap" }}>
                  {locked.sources.map((s) => (
                    <span key={s} className="tag">
                      {s}
                    </span>
                  ))}
                  {locked.official && <span className="tag tag-blue">Kimi 官方金融智能体</span>}
                  {locked.research_product && <span className="tag tag-purple">研究类产物 · 生成前检查限制名单 · 须分析师复核</span>}
                </div>
                {locked.examples.length > 0 && (
                  <div className="ex-row" style={{ justifyContent: "flex-start" }}>
                    <span className="muted small">试试：</span>
                    {locked.examples.map((e) => (
                      <button key={e} className="ex-chip" onClick={() => setText(e)}>
                        {e}
                      </button>
                    ))}
                  </div>
                )}
                {recent.length > 0 && (
                  <>
                    <div className="section-title" style={{ fontSize: "var(--fs-body)" }}>
                      最近的{locked.name}任务
                    </div>
                    <div className="sec">
                      {recent.map((t) => (
                        <button key={t.id} className="line" style={{ width: "100%", border: 0, background: "none", textAlign: "left" }} onClick={() => app.go({ p: "task", id: t.id })}>
                          <span className={`dot dot-${t.status === "queued" ? "running" : t.status}`} />
                          <span className="grow">
                            <b>{t.title}</b>
                            <small>
                              {STATUS_TEXT[t.status]} · {fmtTime(t.created_at)} · {t.artifacts.length} 个产物
                            </small>
                          </span>
                          <I.chevronRight size={16} />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
          </div>
          <div className="home-foot">{chat ? "内容由 AI 生成，仅供参考，不构成投资建议" : "AI 生成内容仅供参考，不构成投资建议；研究类产物对外使用前须经持牌分析师复核。"}</div>
        </div>
      </div>
      {confirm && (
        <OutboundConfirm
          message={confirm}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            setConfirm(null);
            void start(true);
          }}
        />
      )}
    </>
  );
}

export const GROUP_ICON: Record<string, string> = { company: "company", industry: "industry", macro: "macro", invest: "multi", ib: "ipo", market: "morning", compliance: "compliance", office: "doc" };

function scenarioPlaceholder(s: Scenario) {
  if (s.needs_files) return "上传待处理的材料，可补充审查重点（可选）";
  if (s.fields.some((f) => f.required)) return `补充要求（可选），例如：${s.examples[0] ?? ""}`;
  return s.examples[0] ? `例如：${s.examples[0]}` : `描述你的${s.name}需求`;
}
