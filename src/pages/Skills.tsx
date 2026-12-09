/**
 * 技能：按证券业务分类（公司研究 / 行业研究 / 宏观策略 / 投资研究 / 投资银行 / 市场跟踪 / 合规风控）与通用办公列出全部技能。
 * 每个技能是一条真实的 KHA 智能体链路：挂载的插件（含授权与可调用状态）、交付格式、预计时长、是否须分析师复核。
 */
import { useMemo, useState } from "react";
import { TitleBar, useApp } from "../App";
import { I, ScenarioIcon } from "../components/Icons";
import { pluginGlyph, STATE_TAG, STATE_TEXT, usePlugins } from "../plugins";
import { GROUP_ICON } from "./Home";

const EXT_TEXT: Record<string, string> = { docx: "Word", xlsx: "Excel", pptx: "PPT", pdf: "PDF", md: "对话答复", html: "交互图表" };

export function Skills() {
  const app = useApp();
  const { catalog, me } = app;
  const [q, setQ] = useState("");
  const [g, setG] = useState("all");
  const { data } = usePlugins(me.workspace.oid);
  const pmap = useMemo(() => new Map((data?.items ?? []).map((p) => [p.key, p])), [data]);
  const groups = catalog.groups.filter((x) => catalog.scenarios.some((s) => s.group === x.id));
  const match = (s: (typeof catalog.scenarios)[number]) => !q.trim() || `${s.name}${s.short}${s.description}${s.examples.join("")}`.toLowerCase().includes(q.trim().toLowerCase());
  return (
    <>
      <TitleBar>
        <span className="title">技能</span>
      </TitleBar>
      <div className="page">
        <div className="page-inner">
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
          <div className="seg-tabs" role="tablist">
            <button role="tab" aria-selected={g === "all"} className={g === "all" ? "on" : ""} onClick={() => setG("all")}>
              全部
            </button>
            {groups.map((x) => (
              <button key={x.id} role="tab" aria-selected={g === x.id} className={g === x.id ? "on" : ""} onClick={() => setG(x.id)}>
                {x.name}
              </button>
            ))}
          </div>
          {groups
            .filter((x) => g === "all" || g === x.id)
            .map((grp) => {
              const list = catalog.scenarios.filter((s) => s.group === grp.id && match(s));
              if (!list.length) return null;
              return (
                <section key={grp.id}>
                  <div className="section-title row">
                    <ScenarioIcon name={GROUP_ICON[grp.id] ?? "sparkle"} size={16} /> {grp.name}
                    <span className="muted small" style={{ fontWeight: 400 }}>
                      {grp.note}
                    </span>
                  </div>
                  <div className="grid">
                    {list.map((s) => (
                      <button key={s.id} className="card skill-card" onClick={() => app.go({ p: "home", scenario: s.id })}>
                        <div className="card-h">
                          <span className="card-icon">
                            <ScenarioIcon name={s.icon} size={18} />
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <h4>
                              {s.name} {s.official && <span className="tag tag-blue">官方智能体</span>}
                            </h4>
                            <span className="muted xs">
                              得到：{s.deliverables.map((d) => EXT_TEXT[d] ?? d).join(" + ")} · 约 {s.minutes[0]}–{s.minutes[1]} 分钟
                            </span>
                          </div>
                        </div>
                        <p>{s.description}</p>
                        <div className="meta">
                          {s.plugins.map((k) => {
                            const p = pmap.get(k);
                            if (!p) return null;
                            return (
                              <span key={k} className="pl-chip" title={`${p.name} · ${STATE_TEXT[p.state]}`}>
                                <span className={`pl-glyph sm k-${p.kind}`}>{pluginGlyph(p.name)}</span>
                                {p.name}
                                <i className={`st ${STATE_TAG[p.state]}`} />
                              </span>
                            );
                          })}
                          {s.web_search && <span className="pl-chip">联网检索</span>}
                          {s.research_product && <span className="tag tag-purple">须分析师复核</span>}
                          {s.needs_files && <span className="tag">需上传材料</span>}
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}
        </div>
      </div>
    </>
  );
}
