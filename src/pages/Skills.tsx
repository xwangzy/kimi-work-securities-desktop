/**
 * 技能：按证券业务分类（公司研究 / 行业研究 / 宏观策略 / 投资研究 / 投资银行 / 市场跟踪 / 合规风控）与通用办公列出全部技能。
 * 每个技能是一条真实的 KHA 智能体链路：挂载的插件（含授权与可调用状态）、交付格式、预计时长、是否须分析师复核。
 */
import { useMemo, useState } from "react";
import { TitleBar, useApp } from "../App";
import { FileIcon, I, ScenarioIcon } from "../components/Icons";
import { tint } from "../components/Tint";
import { PluginLogo } from "../components/PluginLogo";
import { STATE_TEXT, usePlugins } from "../plugins";
import { GROUP_ICON } from "./Home";

const EXT_TEXT: Record<string, string> = { docx: "Word", xlsx: "Excel", pptx: "PPT", pdf: "PDF", md: "对话答复", html: "交互图表" };

/** 交付格式：文档类用文件图标，回答 / 交互图表用线性图标。 */
function Deliverable({ ext }: { ext: string }) {
  const doc = ["docx", "xlsx", "pptx", "pdf"].includes(ext);
  return (
    <span className="sk-out-i">
      {doc ? <FileIcon name={`x.${ext}`} size={12} /> : ext === "html" ? <I.chart size={13} /> : <I.chat size={13} />}
      {EXT_TEXT[ext] ?? ext}
    </span>
  );
}

export function Skills() {
  const app = useApp();
  const { catalog, me } = app;
  const [q, setQ] = useState("");
  const [g, setG] = useState("all");
  const { data } = usePlugins(me.workspace.oid);
  const pmap = useMemo(() => new Map((data?.items ?? []).map((p) => [p.key, p])), [data]);
  const groups = catalog.groups.filter((x) => catalog.scenarios.some((s) => s.group === x.id));
  const match = (s: (typeof catalog.scenarios)[number]) => !q.trim() || `${s.name}${s.short}${s.description}${s.examples.join("")}`.toLowerCase().includes(q.trim().toLowerCase());
  const shown = catalog.scenarios.filter(match);
  const count = (id: string) => shown.filter((s) => s.group === id).length;
  return (
    <>
      <TitleBar>
        <span className="title">技能</span>
      </TitleBar>
      <div className="page">
        <div className="page-inner wide">
          <div className="page-head">
            <div>
              <h1 className="page-title">技能</h1>
              <p className="page-sub">每个技能都在 Kimi 云端沙箱中真实执行：按专业工作流调用已授权的金融数据库，交付可编辑的 Word、Excel、PPT 文件，并逐条记录取数来源。</p>
            </div>
            <label className="search-box">
              <I.search size={15} />
              <input placeholder="搜索技能" value={q} onChange={(e) => setQ(e.target.value)} aria-label="搜索技能" />
            </label>
          </div>
          <div className="seg-tabs pill-tabs" role="tablist">
            <button role="tab" aria-selected={g === "all"} className={g === "all" ? "on" : ""} onClick={() => setG("all")}>
              全部<span className="n">{shown.length}</span>
            </button>
            {groups.map((x) => (
              <button key={x.id} role="tab" aria-selected={g === x.id} className={g === x.id ? "on" : ""} onClick={() => setG(x.id)} disabled={!count(x.id)}>
                <ScenarioIcon name={GROUP_ICON[x.id] ?? "sparkle"} size={14} />
                {x.name}
                <span className="n">{count(x.id)}</span>
              </button>
            ))}
          </div>
          {!shown.length && <div className="empty">没有匹配“{q}”的技能</div>}
          {groups
            .filter((x) => g === "all" || g === x.id)
            .map((grp) => {
              const list = shown.filter((s) => s.group === grp.id);
              if (!list.length) return null;
              return (
                <section key={grp.id} className="sk-sec" style={tint(grp.id)}>
                  <div className="sk-sec-h">
                    <span className="tint-tile sm">
                      <ScenarioIcon name={GROUP_ICON[grp.id] ?? "sparkle"} size={15} />
                    </span>
                    <b>{grp.name}</b>
                    <span className="count">{list.length}</span>
                    {grp.note && <span className="note">{grp.note}</span>}
                  </div>
                  <div className="sk-grid">
                    {list.map((s) => {
                      const pls = s.plugins.map((k) => pmap.get(k)).filter((p) => !!p);
                      const ok = pls.filter((p) => p.state === "verified").length;
                      return (
                        <button key={s.id} className="sk-card" onClick={() => app.go({ p: "home", scenario: s.id })}>
                          <div className="sk-top">
                            <span className="tint-tile">
                              <ScenarioIcon name={s.icon} size={19} />
                            </span>
                            <span className="sk-badges">
                              {s.official && <span className="tag tag-blue">官方智能体</span>}
                              {s.research_product && <span className="tag tag-purple">须分析师复核</span>}
                              {s.needs_files && <span className="tag">需上传材料</span>}
                            </span>
                          </div>
                          <h4>{s.name}</h4>
                          <p>{s.description}</p>
                          <div className="sk-out">
                            {s.deliverables.map((d) => (
                              <Deliverable key={d} ext={d} />
                            ))}
                            <span className="sk-time">
                              <I.clock size={12} />约 {s.minutes[0]}–{s.minutes[1]} 分钟
                            </span>
                          </div>
                          <div className="sk-foot" title={pls.length ? pls.map((p) => `${p.name}：${STATE_TEXT[p.state]}`).join("\n") : undefined}>
                            {pls.length ? (
                              <>
                                <span className="glyph-stack md">
                                  {pls.slice(0, 5).map((p) => (
                                    <PluginLogo key={p.key} p={p} size="sm" />
                                  ))}
                                </span>
                                <span className="pl-sum">
                                  {pls.length} 个插件
                                  <i className={`st ${ok === pls.length ? "tag-green" : "tag-amber"}`} />
                                  {ok}/{pls.length} 可调用
                                </span>
                              </>
                            ) : (
                              <span className="pl-sum">不挂载插件</span>
                            )}
                            {s.web_search && <span className="pl-sum muted">· 联网检索</span>}
                            <span className="go">
                              发起
                              <I.chevronRight size={13} />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
        </div>
      </div>
    </>
  );
}
