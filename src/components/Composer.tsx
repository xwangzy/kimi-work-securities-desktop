/**
 * 输入框（按 Kimi 原厂客户端 1:1）：
 *   [附件] [技能字段]
 *   文本区（占位“尽管问，或做个任务...”）
 *   [+] [🛡 默认 ▾] [技能标签]  ……  [K3.1 Pro 自动 ▾] [● 发送]
 * “+”菜单：添加文件与图片（⌘U）/ 技能 ›，下方列出本技能挂载的插件及其真实授权与可调用状态。
 * 审批与模型菜单的选择随任务提交到云端，作为 KHA 会话覆盖（permission_policy / model）生效，不是界面装饰。
 * 附件上传前必须选择资料密级，服务端按组织出域策略放行。
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { upload, type Field, type FileMeta, type Opt, type Scenario, type TaskOptions } from "../api";
import { pluginGlyph, STATE_SHORT, STATE_TAG, STATE_TEXT, type PluginItem } from "../plugins";
import { FileIcon, I, ScenarioIcon } from "./Icons";
import { CLASS_TEXT, ErrorText, fmtSize, Modal, Popover } from "./ui";

const isMac = typeof navigator !== "undefined" && navigator.platform.toLowerCase().includes("mac");
export const MOD = isMac ? "⌘" : "Ctrl+";

export interface ComposerProps {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  placeholder?: string;
  busy?: boolean;
  running?: boolean;
  onStop?: () => void;
  files?: FileMeta[];
  onFiles?: (f: FileMeta[]) => void;
  /** 发送按钮左侧（如 Chat 的模型菜单） */
  right?: ReactNode;
  /** “+”与发送之间、审批菜单之后（如已选技能标签） */
  left?: ReactNode;
  /** 审批菜单（Work） */
  approval?: ReactNode;
  fields?: Field[];
  fieldValues?: Record<string, string>;
  onFieldValues?: (v: Record<string, string>) => void;
  autoFocus?: boolean;
  canSubmit?: boolean;
  outboundPolicy?: string;
  compact?: boolean;
  /** “+”菜单：技能列表与当前技能的插件 */
  skills?: { groups: { id: string; name: string }[]; items: Scenario[]; current?: string; onPick: (id: string) => void };
  plugins?: { items: PluginItem[]; onManage: () => void };
}

export function Composer(p: ComposerProps) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [menu, setMenu] = useState(false);
  /** 菜单方向：上方空间够（任务页底部输入框）向上弹出，否则（首页中部）向下弹出 */
  const [up, setUp] = useState(true);
  const [sub, setSub] = useState<null | "skills">(null);
  const [pending, setPending] = useState<File[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<unknown>(null);

  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(260, el.scrollHeight) + "px";
  }, [p.value]);
  useEffect(() => {
    if (p.autoFocus) ta.current?.focus();
  }, [p.autoFocus]);
  // ⌘U / Ctrl+U：添加文件与图片（与原厂同一快捷键）
  useEffect(() => {
    if (!p.onFiles) return;
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "u") {
        e.preventDefault();
        fileInput.current?.click();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [p.onFiles]);

  const ready = p.canSubmit ?? p.value.trim().length > 0;
  const submit = () => {
    if (!ready || p.busy || p.running) return;
    p.onSubmit();
  };
  const closeMenu = () => {
    setMenu(false);
    setSub(null);
  };

  const doUpload = async (cls: string) => {
    if (!pending) return;
    setUploading(true);
    setErr(null);
    try {
      const out: FileMeta[] = [];
      for (const f of pending) out.push(await upload(f, cls));
      p.onFiles?.([...(p.files ?? []), ...out]);
      setPending(null);
    } catch (e) {
      setErr(e);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className={`composer${p.compact ? " compact" : ""}`}
      onDragOver={(e) => p.onFiles && e.preventDefault()}
      onDrop={(e) => {
        if (!p.onFiles) return;
        e.preventDefault();
        const fs = [...e.dataTransfer.files];
        if (fs.length) setPending(fs);
      }}
    >
      {p.files && p.files.length > 0 && (
        <div className="attach-list">
          {p.files.map((f) => (
            <div className="attach" key={f.fid}>
              <FileIcon name={f.name} size={22} />
              <div className="nm">
                <b title={f.name}>{f.name}</b>
                <small>
                  {fmtSize(f.size)} · <span className={f.classification === "sensitive" ? "tag tag-red" : f.classification === "internal" ? "tag tag-orange" : "tag tag-green"} style={{ height: 16 }}>{CLASS_TEXT[f.classification]}</span>
                </small>
              </div>
              <button className="icon-btn" style={{ width: 22, height: 22 }} aria-label={`移除 ${f.name}`} onClick={() => p.onFiles?.(p.files!.filter((x) => x.fid !== f.fid))}>
                <I.close size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
      {p.fields && p.fields.length > 0 && (
        <div className="fields">
          {p.fields.map((f) => (
            <label key={f.key}>
              <span>
                {f.label}
                {f.required && <i> *</i>}
              </span>
              {f.options ? (
                <select className="select input-sm" value={p.fieldValues?.[f.key] ?? ""} onChange={(e) => p.onFieldValues?.({ ...p.fieldValues, [f.key]: e.target.value })}>
                  <option value="">请选择</option>
                  {f.options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : (
                <input className="input input-sm" placeholder={f.placeholder} value={p.fieldValues?.[f.key] ?? ""} onChange={(e) => p.onFieldValues?.({ ...p.fieldValues, [f.key]: e.target.value })} onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && submit()} />
              )}
            </label>
          ))}
        </div>
      )}
      <textarea
        ref={ta}
        rows={p.compact ? 1 : 2}
        value={p.value}
        placeholder={p.placeholder ?? "尽管问，或做个任务..."}
        onChange={(e) => p.onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        aria-label="输入内容"
      />
      <ErrorText error={err} />
      <div className="composer-bar">
        {p.onFiles && (
          <div style={{ position: "relative" }}>
            <button
              className={`icon-btn plus${menu ? " on" : ""}`}
              onClick={(e) => {
                setUp(e.currentTarget.getBoundingClientRect().top > 520);
                setMenu(true);
              }} aria-label="添加" aria-haspopup="menu" aria-expanded={menu} title="添加文件、技能">
              <I.plus size={20} />
            </button>
            <Popover open={menu} onClose={closeMenu} className={`plus-menu${up ? " up" : " down"}`} style={up ? { left: -6, bottom: "calc(100% + 8px)" } : { left: -6, top: "calc(100% + 8px)" }}>
              <button
                className="menu-item two"
                onMouseEnter={() => setSub(null)}
                onClick={() => {
                  closeMenu();
                  fileInput.current?.click();
                }}
              >
                <I.image size={17} />
                <span className="mi-text">
                  添加文件与图片
                  <small>添加本地文件和图片</small>
                </span>
                <span className="sub">{MOD}U</span>
              </button>
              {p.skills && (
                <div className="menu-sub-host" onMouseEnter={() => setSub("skills")}>
                  <button className={`menu-item two${sub === "skills" ? " hover" : ""}`} onClick={() => setSub(sub === "skills" ? null : "skills")} aria-haspopup="menu" aria-expanded={sub === "skills"}>
                    <I.skill size={17} />
                    <span className="mi-text">
                      技能
                      <small>证券专业工作流与通用办公能力</small>
                    </span>
                    <I.chevronRight size={15} />
                  </button>
                  {sub === "skills" && (
                    <div className="menu submenu skills-sub" role="menu">
                      {p.skills.groups.map((g) => {
                        const list = p.skills!.items.filter((s) => s.group === g.id);
                        if (!list.length) return null;
                        return (
                          <div key={g.id}>
                            <div className="menu-label">{g.name}</div>
                            {list.map((s) => (
                              <button
                                key={s.id}
                                className="menu-item"
                                onClick={() => {
                                  p.skills!.onPick(s.id);
                                  closeMenu();
                                }}
                              >
                                <ScenarioIcon name={s.icon} size={16} />
                                <span style={{ flex: 1, minWidth: 0 }}>{s.name}</span>
                                {p.skills!.current === s.id && <I.check size={15} />}
                              </button>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
              {p.plugins && (
                <>
                  <div className="menu-sep" />
                  <div className="menu-label" onMouseEnter={() => setSub(null)}>
                    插件{p.skills?.current ? " · 本技能挂载" : ""}
                  </div>
                  <div className="plugin-rows" onMouseEnter={() => setSub(null)}>
                    {p.plugins.items.length ? (
                      p.plugins.items.map((pl) => (
                        <div key={pl.key} className="menu-item two plugin-row" title={pl.evidence ? `最近一次成功调用 ${pl.evidence.last_ok_at.slice(0, 10)}，累计 ${pl.evidence.ok_calls} 次` : STATE_TEXT[pl.state]}>
                          <span className={`pl-glyph k-${pl.kind}`}>{pluginGlyph(pl.name)}</span>
                          <span className="mi-text">
                            {pl.name}
                            <small>{pl.desc}</small>
                          </span>
                          <span className={`tag ${STATE_TAG[pl.state]}`} title={STATE_TEXT[pl.state]}>{STATE_SHORT[pl.state]}</span>
                        </div>
                      ))
                    ) : (
                      <div className="menu-item two" style={{ cursor: "default" }}>
                        <span className="mi-text">
                          <small>本技能不挂载插件，使用联网检索与沙箱完成</small>
                        </span>
                      </div>
                    )}
                  </div>
                  <button
                    className="menu-item"
                    onMouseEnter={() => setSub(null)}
                    onClick={() => {
                      closeMenu();
                      p.plugins!.onManage();
                    }}
                  >
                    <I.plug size={16} /> 查看全部插件与授权
                  </button>
                </>
              )}
            </Popover>
            <input
              ref={fileInput}
              type="file"
              multiple
              hidden
              onChange={(e) => {
                const fs = [...(e.target.files ?? [])];
                e.target.value = "";
                if (fs.length) setPending(fs);
              }}
            />
          </div>
        )}
        {p.approval}
        {p.left}
        <span className="spacer" />
        {p.right}
        {p.running ? (
          <button className="send stop" onClick={p.onStop} aria-label="停止" title="停止">
            <I.stop size={16} />
          </button>
        ) : (
          <button className="send" onClick={submit} disabled={!ready || p.busy} aria-label="发送" title="发送（Enter）">
            {p.busy ? <span className="spinner" style={{ borderTopColor: "currentColor" }} /> : <I.arrowUp size={18} />}
          </button>
        )}
      </div>
      {pending && <ClassifyDialog files={pending} busy={uploading} policy={p.outboundPolicy} onCancel={() => setPending(null)} onConfirm={doUpload} error={err} />}
    </div>
  );
}

/** 审批模式菜单（原厂“🛡 默认 ▾”）：手动批准 = 每次工具调用前询问（KHA always_ask）；默认；全自动需机构开放。 */
export function ApprovalMenu({ value, options, allowAuto, onChange }: { value: TaskOptions["approval"]; options: Opt[]; allowAuto: boolean; onChange: (v: TaskOptions["approval"]) => void }) {
  const [open, setOpen] = useState(false);
  const cur = options.find((o) => o.id === value) ?? options[1]!;
  return (
    <div style={{ position: "relative" }}>
      <button className={`chip approval${value !== "default" ? " set" : ""}`} onClick={() => setOpen(true)} aria-haspopup="menu" aria-expanded={open} aria-label={`审批模式：${cur.name}`}>
        <I.shield size={15} /> {cur.name} <I.chevronDown size={13} />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} className="opt-menu" style={{ left: 0, bottom: "calc(100% + 8px)", width: 300 }}>
        {options.map((o) => {
          const off = o.id === "auto" && !allowAuto;
          return (
            <button
              key={o.id}
              className="menu-item two"
              disabled={off}
              onClick={() => {
                onChange(o.id as TaskOptions["approval"]);
                setOpen(false);
              }}
            >
              <span className="mi-text">
                {o.name}
                <small>{off ? "本机构未开放：内部资料须逐次确认（管理员可在 设置 → 数据安全 开启）" : o.note}</small>
              </span>
              {o.id === value && <I.check size={15} />}
            </button>
          );
        })}
      </Popover>
    </div>
  );
}

/** 模型菜单（原厂“K3.1 Pro 进阶 ▾”）：模型 + 思考强度子菜单；选择作为会话覆盖提交。 */
export function ModelMenu({ models, efforts, model, effort, onChange, hint }: { models: Opt[]; efforts: Opt[]; model: string; effort: string; onChange: (m: string, e: string) => void; hint?: string }) {
  const [open, setOpen] = useState(false);
  const [sub, setSub] = useState(false);
  const cm = models.find((m) => m.id === model) ?? models[0]!;
  const ce = efforts.find((e) => e.id === effort) ?? efforts[0]!;
  const close = () => {
    setOpen(false);
    setSub(false);
  };
  return (
    <div style={{ position: "relative" }}>
      <button className="chip model-chip" onClick={() => setOpen(true)} aria-haspopup="menu" aria-expanded={open} aria-label={`模型：${cm.name}，思考强度：${ce.name}`}>
        {cm.name} <span className="muted">{ce.name}</span> <I.chevronDown size={13} />
      </button>
      <Popover open={open} onClose={close} className="opt-menu" style={{ right: 0, bottom: "calc(100% + 8px)", width: 300 }}>
        {models.map((m) => (
          <button
            key={m.id}
            className="menu-item two"
            onMouseEnter={() => setSub(false)}
            onClick={() => {
              onChange(m.id, effort);
              close();
            }}
          >
            <span className="mi-text">
              {m.name}
              <small>{m.note}</small>
            </span>
            {m.id === model && <I.check size={15} />}
          </button>
        ))}
        <div className="menu-sep" />
        <div className="menu-sub-host" onMouseEnter={() => setSub(true)}>
          <button className={`menu-item${sub ? " hover" : ""}`} onClick={() => setSub(!sub)} aria-haspopup="menu" aria-expanded={sub}>
            <span style={{ flex: 1 }}>思考强度</span>
            <span className="sub">{ce.name}</span>
            <I.chevronRight size={14} />
          </button>
          {sub && (
            <div className="menu submenu left" role="menu" style={{ width: 260 }}>
              {efforts.map((e) => (
                <button
                  key={e.id}
                  className="menu-item two"
                  onClick={() => {
                    onChange(model, e.id);
                    close();
                  }}
                >
                  <span className="mi-text">
                    {e.name}
                    <small>{e.note}</small>
                  </span>
                  {e.id === effort && <I.check size={15} />}
                </button>
              ))}
            </div>
          )}
        </div>
        {hint && <div className="menu-hint">{hint}</div>}
      </Popover>
    </div>
  );
}

const POLICY_TEXT: Record<string, string> = {
  confirm: "本机构策略：公开资料可直接发送给云端智能体；内部资料发送前需你确认；敏感资料不能发送。",
  public_only: "本机构策略：只有公开资料可以发送给云端智能体。",
  open: "本机构策略：所有资料都可以发送给云端智能体（敏感资料仍会逐个记录审计）。",
};

function ClassifyDialog({ files, busy, policy, onCancel, onConfirm, error }: { files: File[]; busy: boolean; policy?: string; onCancel: () => void; onConfirm: (cls: string) => void; error: unknown }) {
  const [cls, setCls] = useState("internal");
  const opts = [
    { v: "public", t: "公开资料", d: "已公开披露的公告、年报、研报、新闻等" },
    { v: "internal", t: "内部资料", d: "内部底稿、会议纪要、未公开的经营数据" },
    { v: "sensitive", t: "敏感资料", d: "客户信息、内幕信息、未公开的交易与项目信息" },
  ];
  return (
    <Modal onClose={busy ? undefined : onCancel}>
      <h3>上传前请标注资料密级</h3>
      <p className="desc">
        {files.length === 1 ? `「${files[0]!.name}」` : `${files.length} 个文件`}将加密存放在本机构云端空间。{POLICY_TEXT[policy ?? "confirm"]}
      </p>
      <div className="radio-cards">
        {opts.map((o) => (
          <button key={o.v} className={`radio-card${cls === o.v ? " on" : ""}`} onClick={() => setCls(o.v)} aria-pressed={cls === o.v}>
            <I.shield size={18} style={{ marginTop: 2, flex: "none" }} />
            <span>
              <b>{o.t}</b>
              <span>{o.d}</span>
            </span>
          </button>
        ))}
      </div>
      <ErrorText error={error} />
      <div className="modal-actions">
        <button className="btn" onClick={onCancel} disabled={busy}>
          取消
        </button>
        <button className="btn btn-primary" onClick={() => onConfirm(cls)} disabled={busy}>
          {busy ? "上传中…" : "上传"}
        </button>
      </div>
    </Modal>
  );
}

/** 内部资料出域确认（服务端返回 428 outbound_confirm 时）。 */
export function OutboundConfirm({ message, onCancel, onConfirm }: { message: string; onCancel: () => void; onConfirm: () => void }) {
  return (
    <Modal onClose={onCancel}>
      <h3>确认发送内部资料</h3>
      <p className="desc">{message}。确认后文件会发送给云端智能体处理，本次发送会记入审计日志（文件名、哈希、密级、确认人）。</p>
      <div className="modal-actions">
        <button className="btn" onClick={onCancel}>
          取消
        </button>
        <button className="btn btn-primary" onClick={onConfirm}>
          确认发送
        </button>
      </div>
    </Modal>
  );
}
