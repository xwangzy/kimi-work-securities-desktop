/**
 * 插件：金融数据库 / 金融工作流 / 通用办公。状态只看证据——
 * “可调用”= 取数台账里有成功返回的调用（办公 / 工作流插件 = 挂载它的任务实际交付了产物）；
 * “已授权 · 暂无调用记录”= 平台已开通、本机构未停用，但还没有成功调用证据；“未授权”= 须机构自有许可；“机构已停用”= 管理员关闭，发起任务时从会话中卸载。
 * 机构管理员可在此停用 / 启用（写入数据安全策略并记审计）。
 */
import { useState } from "react";
import { TitleBar, useApp } from "../App";
import { api } from "../api";
import { ErrorText, fmtTime, useToast } from "../components/ui";
import { I } from "../components/Icons";
import { PluginLogo } from "../components/PluginLogo";
import { invalidatePlugins, KIND_TEXT, STATE_TAG, STATE_TEXT, usePlugins, type PluginItem, type PluginState } from "../plugins";

const STATS: [PluginState, string][] = [
  ["verified", "有成功调用记录"],
  ["unverified", "已开通，待首次调用"],
  ["disabled", "管理员关闭，不再挂载"],
  ["needs_license", "须机构自有许可"],
];
/** 卡片内的短状态（完整含义见 title；“已授权”卡片底部同时写明“尚无成功调用记录”）。 */
const CARD_STATE: Record<PluginState, string> = { verified: "可调用", unverified: "已授权", disabled: "已停用", needs_license: "未授权" };
const KIND_ICON = { data: I.database, workflow: I.agents, office: I.doc } as const;
const KIND_SUB: Record<PluginItem["kind"], string> = {
  data: "行情、财务、资讯与监管数据，按次计费",
  workflow: "企业版金融工作流与终端",
  office: "Word、Excel、PPT、PDF 与图像",
};

export function Plugins() {
  const app = useApp();
  const toast = useToast();
  const { me } = app;
  const { data, err } = usePlugins(me.workspace.oid);
  const [busy, setBusy] = useState<string | null>(null);
  const toggle = async (p: PluginItem) => {
    setBusy(p.key);
    try {
      const off = me.workspace.policy.data_sources_off;
      const next = p.state === "disabled" ? off.filter((k) => k !== p.key) : [...off, p.key];
      await api("PATCH", "/v1/org/policy", { data_sources_off: next });
      await app.refreshMe();
      invalidatePlugins();
      toast(p.state === "disabled" ? `已启用「${p.name}」` : `已停用「${p.name}」，新任务将不再挂载`);
    } catch (e: any) {
      toast(e.message, true);
    } finally {
      setBusy(null);
    }
  };
  const items = data?.items ?? [];
  const n = (s: string) => items.filter((p) => p.state === s).length;
  return (
    <>
      <TitleBar>
        <span className="title">插件</span>
      </TitleBar>
      <div className="page">
        <div className="page-inner">
          <h1 className="page-title">插件</h1>
          <p className="page-sub">插件随技能挂载到云端智能体。目录可见不等于已授权，已授权也不等于可调用：这里的“可调用”只依据真实的成功调用记录。</p>
          {data && (
            <div className="stats pl-stats">
              {STATS.map(([st, hint]) => (
                <div className={`stat st-${st}`} key={st}>
                  <small>
                    <i className="sd" />
                    {STATE_TEXT[st]}
                  </small>
                  <b>{n(st)}</b>
                  <span className="hint">{hint}</span>
                </div>
              ))}
            </div>
          )}
          <ErrorText error={err} />
          {!data && !err && (
            <div className="empty">
              <span className="spinner" />
            </div>
          )}
          {(["data", "workflow", "office"] as const).map((kind) => {
            const list = items.filter((p) => p.kind === kind);
            if (!list.length) return null;
            const K = KIND_ICON[kind];
            return (
              <section key={kind}>
                <div className="section-title">
                  <span className="st-ico">
                    <K size={15} />
                  </span>
                  {KIND_TEXT[kind]}
                  <span className="count">{list.length}</span>
                  <span className="sub">{KIND_SUB[kind]}</span>
                </div>
                <div className="pl-grid">
                  {list.map((p) => (
                    <div className={`pl-card s-${p.state}`} key={p.key}>
                      <div className="pl-card-h">
                        <PluginLogo p={p} size="lg" />
                        <div className="nm">
                          <b title={p.name}>{p.name}</b>
                          <span className="sub">
                            <span className={`tag ${STATE_TAG[p.state]}`} title={STATE_TEXT[p.state]}>
                              {CARD_STATE[p.state]}
                            </span>
                            <small>{p.price ?? KIND_TEXT[kind]}</small>
                          </span>
                        </div>
                        {data?.can_manage && p.state !== "needs_license" && (
                          <button className="btn btn-sm" disabled={busy === p.key} onClick={() => toggle(p)}>
                            {p.state === "disabled" ? "启用" : "停用"}
                          </button>
                        )}
                      </div>
                      <p className="desc">{p.desc}</p>
                      <div className="pl-card-f">
                        <span className="ev">
                          {p.evidence ? (
                            <>
                              <I.check size={12} />
                              {p.kind === "data" ? `成功调用 ${p.evidence.ok_calls} 次` : `交付产物 ${p.evidence.ok_calls} 个`} · {p.evidence.tasks} 个任务 · 最近 {fmtTime(p.evidence.last_ok_at)}
                            </>
                          ) : p.state === "needs_license" ? (
                            <>
                              <I.lock size={12} />
                              {p.note ?? "需机构自有许可"}
                            </>
                          ) : (
                            "尚无成功调用记录"
                          )}
                        </span>
                      </div>
                      <div className="used">{p.used_by.length ? `用于 ${p.used_by.map((u) => u.name).join("、")}` : "当前未被技能挂载"}</div>
                    </div>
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
