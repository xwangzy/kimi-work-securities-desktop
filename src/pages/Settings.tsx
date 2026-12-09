/**
 * 设置（按 Kimi 原厂：整页视图，左侧“‹ 返回”+ 搜索设置 + 分组导航，右侧内容）。
 * 角色边界：个人（所有人）/ 机构管理（企业空间的所有者与管理员；合规审核只读用量与审计）/ 平台运营（具备平台角色的账号）。
 * 每一项都接真实接口或本机能力，没有占位开关。
 */
import { useEffect, useMemo, useState } from "react";
import { useApp } from "../App";
import { api, bridge, getBase, type Me, type Policy, type TaskOptions } from "../api";
import { BrandLockup, PRODUCT_NAME, versionSkew } from "../components/Brand";
import { I } from "../components/Icons";
import { ErrorText, fmtMoney, fmtSize, fmtTime, fmtTokens, initials, Modal, useToast } from "../components/ui";
import { invalidatePlugins, KIND_TEXT, STATE_TAG, STATE_TEXT, usePlugins } from "../plugins";
import { ServerDialog } from "./Auth";

type Item = { id: string; label: string; icon: keyof typeof I; keys: string };

export function Settings({ tab, onTab, onClose }: { tab: string; onTab: (t: string) => void; onClose: () => void }) {
  const { me } = useApp();
  const [q, setQ] = useState("");
  const ent = me.workspace.kind === "enterprise";
  const admin = ent && (me.workspace.role === "owner" || me.workspace.role === "admin");
  const compliance = ent && me.workspace.role === "compliance";
  const ops = me.account.platform_roles.length > 0;
  const groups: [string, Item[]][] = [
    [
      "",
      [
        { id: "account", label: "账号与安全", icon: "user", keys: "姓名 手机号 密码 登录设备 退出 安全" },
        { id: "workspace", label: "工作空间", icon: "users", keys: "切换 加入机构 邀请码 组织" },
        { id: "prefs", label: "模型与任务", icon: "brain", keys: "默认模型 思考强度 审批 手动批准 全自动 任务偏好" },
        { id: "appearance", label: "外观", icon: "eye", keys: "主题 深色 浅色 跟随系统" },
        { id: "shortcuts", label: "快捷键", icon: "terminal", keys: "快捷键 键盘" },
      ],
    ],
    ["订阅", [{ id: "usage", label: "套餐与用量", icon: "chart", keys: "套餐 额度 用量 账单 计费 明细" }]],
    [
      "数据与授权",
      [
        { id: "privacy", label: "数据与隐私", icon: "lock", keys: "本地文件 存储 缓存 数据流向 出域 加密 隐私" },
        { id: "plugins", label: "插件与授权", icon: "plug", keys: "插件 金融数据库 授权 第三方 数据源" },
      ],
    ],
    [
      ent ? `机构管理 · ${me.workspace.name}` : "机构管理",
      [
        ...(admin
          ? ([
              { id: "members", label: "成员与角色", icon: "users", keys: "成员 角色 邀请码 席位 额度上限" },
              { id: "policy", label: "数据安全", icon: "shield", keys: "出域策略 限制名单 复核 全自动 开放技能" },
            ] as Item[])
          : []),
        ...(admin || compliance
          ? ([
              { id: "org-usage", label: "机构用量", icon: "chart", keys: "机构 用量 成员 能力" },
              { id: "audit", label: "审计日志", icon: "tasks", keys: "审计 日志 哈希链 出域 下载 复核" },
            ] as Item[])
          : []),
      ],
    ],
    ...(ops ? ([["平台运营", [{ id: "ops", label: "运营控制台", icon: "settings", keys: "运营 控制台 开通机构 短信 平台设置" }]]] as [string, Item[]][]) : []),
    [
      "其他",
      [
        { id: "general", label: "服务地址", icon: "globe", keys: "服务地址 云端 私有化 服务器" },
        { id: "about", label: "关于与更新", icon: "info", keys: "版本 更新 关于" },
        { id: "help", label: "帮助与反馈", icon: "qa", keys: "帮助 反馈 诊断 客服" },
      ],
    ],
  ];
  const all = groups.flatMap(([, it]) => it);
  const cur = all.find((x) => x.id === tab) ? tab : "account";
  const hit = (it: Item) => !q.trim() || `${it.label} ${it.keys}`.toLowerCase().includes(q.trim().toLowerCase());
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  // 显示当前工作空间中的身份；平台运营身份另行附注
  const roleText = `${ent ? `${me.workspace.name} · ${me.workspace.role_name}` : "个人空间"}${ops ? " · 平台运营" : ""}`;
  return (
    <div className="settings-page" role="dialog" aria-label="设置">
      <nav className="settings-nav">
        <div className="sn-top" />
        <button className="nav sn-back" onClick={onClose}>
          <I.chevronLeft size={16} /> <span className="nav-label">返回</span>
        </button>
        <label className="search-box sn-search">
          <I.search size={14} />
          <input placeholder="搜索设置..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="搜索设置" autoFocus />
        </label>
        <div className="sn-list">
          {groups.map(([g, items]) => {
            const shown = items.filter(hit);
            if (!shown.length) return null;
            return (
              <div key={g || "personal"}>
                {g && <div className="nav-sec">{g}</div>}
                {shown.map((it) => {
                  const C = I[it.icon];
                  return (
                    <button key={it.id} className={`nav${cur === it.id ? " active" : ""}`} onClick={() => onTab(it.id)}>
                      <C size={16} /> <span className="nav-label">{it.label}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
          {!all.some(hit) && <div className="sb-empty">没有匹配的设置</div>}
        </div>
        <div className="sn-who">
          <span className="avatar">{initials(me.account.name)}</span>
          <span className="who">
            <b>{me.account.name}</b>
            <small>{roleText}</small>
          </span>
        </div>
      </nav>
      <main className="settings-body">
        <div className="titlebar" />
        <div className="settings-inner">
          {cur === "account" && (
            <>
              <Account />
              <Devices />
            </>
          )}
          {cur === "workspace" && <WorkspaceTab />}
          {cur === "prefs" && <Prefs />}
          {cur === "appearance" && <Appearance />}
          {cur === "shortcuts" && <Shortcuts />}
          {cur === "usage" && <Usage />}
          {cur === "privacy" && <Privacy />}
          {cur === "plugins" && <PluginAuth />}
          {cur === "members" && admin && <Members />}
          {cur === "policy" && admin && <PolicyTab />}
          {cur === "org-usage" && (admin || compliance) && <OrgUsage />}
          {cur === "audit" && (admin || compliance) && <Audit />}
          {cur === "ops" && ops && <Ops />}
          {cur === "general" && <General />}
          {cur === "about" && <About />}
          {cur === "help" && <Help />}
        </div>
      </main>
    </div>
  );
}

function Account() {
  const app = useApp();
  const toast = useToast();
  const { me } = app;
  const [name, setName] = useState(me.account.name);
  const [pw, setPw] = useState(false);
  const save = async () => {
    try {
      const m = await api<Me>("PATCH", "/v1/auth/profile", { name });
      app.setMe(m);
      void bridge.accounts.update({ aid: m.account.aid, name: m.account.name, phone: m.account.phone, workspace: m.workspace.name });
      toast("已保存");
    } catch (e: any) {
      toast(e.message, true);
    }
  };
  return (
    <>
      <h2>账号与安全</h2>
      <div className="row" style={{ gap: 14, marginBottom: 20 }}>
        <span className="avatar lg">{initials(me.account.name)}</span>
        <div>
          <b style={{ fontSize: "var(--fs-lg)" }}>{me.account.name}</b>
          <div className="muted small">注册于 {fmtTime(me.account.created_at)}</div>
        </div>
      </div>
      <div className="sec">
        <div className="line">
          <span className="grow">
            <b>姓名</b>
            <small>用于成果复核署名与组织成员列表</small>
          </span>
          <input className="input" style={{ width: 200 }} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
          <button className="btn btn-sm" disabled={!name.trim() || name === me.account.name} onClick={save}>
            保存
          </button>
        </div>
        <div className="line">
          <span className="grow">
            <b>手机号</b>
            <small>登录与接收验证码</small>
          </span>
          <span>{me.account.phone ?? "未绑定"}</span>
        </div>
        <div className="line">
          <span className="grow">
            <b>登录密码</b>
            <small>{me.account.has_password ? "已设置，可用手机号 + 密码登录" : "未设置，目前只能用验证码登录"}</small>
          </span>
          <button className="btn btn-sm" onClick={() => setPw(true)}>
            {me.account.has_password ? "修改密码" : "设置密码"}
          </button>
        </div>
      </div>
      {pw && <PasswordDialog hasPassword={me.account.has_password} onClose={() => setPw(false)} onDone={() => { setPw(false); void app.refreshMe(); toast("密码已更新"); }} />}
    </>
  );
}

function PasswordDialog({ hasPassword, onClose, onDone }: { hasPassword: boolean; onClose: () => void; onDone: () => void }) {
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState<unknown>(null);
  const submit = async () => {
    if (pw !== pw2) return setErr(new Error("两次输入的密码不一致"));
    try {
      await api("POST", "/v1/auth/password", { current: cur, password: pw });
      onDone();
    } catch (e) {
      setErr(e);
    }
  };
  return (
    <Modal onClose={onClose}>
      <h3>{hasPassword ? "修改密码" : "设置密码"}</h3>
      <div className="form" style={{ marginTop: 12 }}>
        {hasPassword && (
          <label className="f">
            当前密码
            <input className="input" type="password" value={cur} onChange={(e) => setCur(e.target.value)} />
          </label>
        )}
        <label className="f">
          新密码
          <input className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="至少 10 位，含字母和数字" />
        </label>
        <label className="f">
          再输一次
          <input className="input" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        </label>
        <ErrorText error={err} />
      </div>
      <div className="modal-actions">
        <button className="btn" onClick={onClose}>
          取消
        </button>
        <button className="btn btn-primary" onClick={submit} disabled={!pw}>
          保存
        </button>
      </div>
    </Modal>
  );
}

function Devices() {
  const toast = useToast();
  const [items, setItems] = useState<any[] | null>(null);
  const load = () => api<{ items: any[] }>("GET", "/v1/auth/sessions").then((r) => setItems(r.items));
  useEffect(() => void load(), []);
  const revoke = async (sid: string) => {
    await api("DELETE", `/v1/auth/sessions/${sid}`);
    toast("已退出该设备");
    void load();
  };
  return (
    <>
      <h3 className="h3">登录设备</h3>
      <p className="muted small">同一账号最多同时在 10 台设备登录。发现陌生设备请立即退出并修改密码。</p>
      <div className="sec">
        {items?.map((s) => (
          <div className="line" key={s.sid}>
            <I.lock size={18} />
            <span className="grow">
              <b>
                {s.client?.name ?? (s.kind === "web" ? "浏览器" : "桌面客户端")} {s.current && <span className="tag tag-blue">本机</span>}
              </b>
              <small>
                {[s.client?.platform, s.client?.version && `v${s.client.version}`].filter(Boolean).join(" · ")} · 登录于 {fmtTime(s.created_at)} · 最近活动 {fmtTime(s.last_seen_at)}
              </small>
            </span>
            {!s.current && (
              <button className="btn btn-sm btn-danger" onClick={() => revoke(s.sid)}>
                退出
              </button>
            )}
          </div>
        )) ?? <div className="empty"><span className="spinner" /></div>}
      </div>
    </>
  );
}

function WorkspaceTab() {
  const app = useApp();
  const toast = useToast();
  const { me } = app;
  const [code, setCode] = useState("");
  const [err, setErr] = useState<unknown>(null);
  const join = async () => {
    setErr(null);
    try {
      const m = await api<Me>("POST", "/v1/auth/join", { code });
      app.setMe(m);
      toast(`已加入 ${m.workspace.name}`);
    } catch (e) {
      setErr(e);
    }
  };
  const sw = async (oid: string) => {
    const m = await api<Me>("POST", "/v1/auth/switch", { oid });
    app.setMe(m);
  };
  return (
    <>
      <h2>工作空间</h2>
      <div className="sec">
        {me.workspaces.map((w) => (
          <div className="line" key={w.oid}>
            <I.users size={18} />
            <span className="grow">
              <b>{w.name}</b>
              <small>
                {w.kind === "enterprise" ? "企业组织" : "个人空间"} · {w.role_name}
              </small>
            </span>
            {w.oid === me.workspace.oid ? <span className="tag tag-green">当前</span> : <button className="btn btn-sm" onClick={() => sw(w.oid)}>切换</button>}
          </div>
        ))}
      </div>
      <div className="sec">
        <div className="sec-h">加入机构</div>
        <div className="sec-b">
          <p className="small muted" style={{ marginTop: 0 }}>
            输入所在机构管理员提供的邀请码。任务、文件与用量按工作空间隔离，切换后互不可见。
          </p>
          <div className="row">
            <input className="input" style={{ width: 220 }} placeholder="8 位邀请码" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
            <button className="btn btn-primary" disabled={code.trim().length < 6} onClick={join}>
              加入
            </button>
          </div>
          <ErrorText error={err} />
        </div>
      </div>
    </>
  );
}

function Usage() {
  const app = useApp();
  const [d, setD] = useState<any>(null);
  useEffect(() => {
    api("GET", "/v1/usage/me").then(setD);
    void app.refreshMe();
  }, []);
  const q = app.me.quota;
  const pct = Math.round(Math.min(1, q.used_ratio) * 100);
  return (
    <>
      <h2>套餐与用量</h2>
      <div className="sec">
        <div className="sec-b">
          <div className="row" style={{ alignItems: "baseline", gap: 12 }}>
            <span style={{ fontSize: 36, fontWeight: 600 }}>{100 - pct}%</span>
            <span className="muted">本月剩余 · {app.me.workspace.plan?.name ?? ""} · {fmtMoney(q.remaining)} / {fmtMoney(q.limit)}</span>
          </div>
          <div className={`bar${pct >= 90 ? " danger" : pct >= 70 ? " warn" : ""}`} style={{ margin: "12px 0 8px" }}>
            <i style={{ width: `${pct}%` }} />
          </div>
          <div className="row small muted">
            <span>{app.me.workspace.kind === "enterprise" ? "机构共享额度池" : "个人额度"}，{q.resets_at.slice(0, 10)} 重置（北京时间每月 1 日）</span>
            <span className="spacer" />
            <span>我本月已用 {fmtMoney(q.mine)}{q.member_cap !== null ? ` / 个人上限 ${fmtMoney(q.member_cap)}` : ""}</span>
          </div>
        </div>
      </div>
      <p className="small muted">
        计费口径：模型按官方价目（K3.1 Pro 输入 ¥13 / 缓存命中 ¥1.3 / 输出 ¥68 每百万 tokens）、沙箱按运行时长、金融数据按实际调用次数；额度用尽后进行中的任务可以完成，新任务需等额度重置或管理员调整。
      </p>
      <div className="sec">
        <div className="sec-h">我的使用明细（最近 30 条）</div>
        {d?.recent?.length ? (
          <table className="table">
            <thead>
              <tr>
                <th>时间</th>
                <th>类型</th>
                <th className="num">Tokens</th>
                <th>取数</th>
                <th className="num">金额</th>
              </tr>
            </thead>
            <tbody>
              {d.recent.map((r: any, i: number) => (
                <tr key={i}>
                  <td className="small">{fmtTime(r.at)}</td>
                  <td className="small">{r.kind === "chat" ? "Chat 对话" : r.scenario}</td>
                  <td className="num small">{fmtTokens(r.tokens)}</td>
                  <td className="small">{Object.entries(r.plugin_calls).map(([k, v]) => `${k}×${v}`).join(" ") || "—"}</td>
                  <td className="num small">
                    {fmtMoney(r.amount)}
                    {r.estimated && <span className="muted xs" title="含按次估算的数据调用或中途停止的对话"> 估</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="empty">{d ? "本月还没有用量" : <span className="spinner" />}</div>
        )}
      </div>
    </>
  );
}

function Members() {
  const { me } = useApp();
  const toast = useToast();
  const [d, setD] = useState<any>(null);
  const [codes, setCodes] = useState<any[]>([]);
  const [role, setRole] = useState("analyst");
  const load = () => {
    api("GET", "/v1/org/members").then(setD);
    api<{ items: any[] }>("GET", "/v1/org/join-codes").then((r) => setCodes(r.items));
  };
  useEffect(load, []);
  const patch = async (aid: string, body: any) => {
    try {
      await api("PATCH", `/v1/org/members/${aid}`, body);
      toast("已更新");
      load();
    } catch (e: any) {
      toast(e.message, true);
    }
  };
  const remove = async (aid: string) => {
    if (!confirm("移除后该成员将无法访问本机构的任务与文件，确定移除？")) return;
    try {
      await api("DELETE", `/v1/org/members/${aid}`);
      load();
    } catch (e: any) {
      toast(e.message, true);
    }
  };
  const newCode = async () => {
    const r = await api<any>("POST", "/v1/org/join-codes", { role, max_uses: 50, days: 14 });
    toast(`邀请码 ${r.code} 已生成`);
    load();
  };
  return (
    <>
      <h2>成员与角色</h2>
      {d && (
        <p className="small muted">
          席位 {d.items.filter((m: any) => m.status === "active").length} / {d.seats}
        </p>
      )}
      <div className="sec">
        <table className="table">
          <thead>
            <tr>
              <th>成员</th>
              <th>角色</th>
              <th>部门</th>
              <th className="num">本月已用</th>
              <th className="num">个人上限</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {d?.items.map((m: any) => (
              <tr key={m.aid} style={m.status !== "active" ? { opacity: 0.5 } : undefined}>
                <td>
                  <b style={{ fontWeight: 500 }}>{m.name}</b>
                  <div className="muted xs" style={{ whiteSpace: "nowrap" }}>
                    {m.phone} · 最近登录 {fmtTime(m.last_login_at) || "—"}
                  </div>
                </td>
                <td>
                  {m.role === "owner" || m.aid === me.account.aid ? (
                    <span className="small">{m.role_name}</span>
                  ) : (
                    <select className="select input-sm" value={m.role} onChange={(e) => patch(m.aid, { role: e.target.value })}>
                      {Object.entries(d.roles as Record<string, string>)
                        .filter(([k]) => k !== "owner")
                        .map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                    </select>
                  )}
                </td>
                <td>
                  <input className="input input-sm" style={{ width: 100 }} placeholder="未填写" defaultValue={m.department ?? ""} onBlur={(e) => e.target.value !== (m.department ?? "") && patch(m.aid, { department: e.target.value })} />
                </td>
                <td className="num small">{fmtMoney(m.used)}</td>
                <td className="num">
                  <input className="input input-sm" style={{ width: 80, textAlign: "right" }} placeholder="不限" defaultValue={m.monthly_cap ?? ""} onBlur={(e) => patch(m.aid, { monthly_cap: e.target.value === "" ? null : Number(e.target.value) })} />
                </td>
                <td>
                  {m.status === "active" && m.role !== "owner" && m.aid !== me.account.aid && (
                    <button className="btn btn-sm btn-danger" onClick={() => remove(m.aid)}>
                      移除
                    </button>
                  )}
                  {m.status !== "active" && (
                    <button className="btn btn-sm" onClick={() => patch(m.aid, { status: "active" })}>
                      恢复
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="sec">
        <div className="sec-h">
          邀请码 <span className="spacer" />
          <select className="select input-sm" style={{ width: 120 }} value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="analyst">研究员</option>
            <option value="member">成员</option>
            <option value="compliance">合规审核</option>
            <option value="admin">管理员</option>
          </select>
          <button className="btn btn-sm btn-primary" onClick={newCode}>
            生成邀请码
          </button>
        </div>
        {codes.length ? (
          codes.map((c) => (
            <div className="line" key={c.id}>
              <span className="mono" style={{ fontSize: "var(--fs-md)", letterSpacing: 1 }}>
                {c.code}
              </span>
              <span className="grow">
                <small>
                  {c.role_name} · 已用 {c.uses}/{c.max_uses} · {c.disabled ? "已停用" : `有效期至 ${c.expires_at.slice(0, 10)}`}
                </small>
              </span>
              <button
                className="icon-btn"
                title="复制"
                onClick={() => {
                  void navigator.clipboard.writeText(c.code);
                  toast("已复制");
                }}
              >
                <I.copy size={15} />
              </button>
              {!c.disabled && (
                <button className="btn btn-sm" onClick={() => api("DELETE", `/v1/org/join-codes/${c.id}`).then(load)}>
                  停用
                </button>
              )}
            </div>
          ))
        ) : (
          <div className="empty">还没有邀请码</div>
        )}
      </div>
    </>
  );
}

function PolicyTab() {
  const app = useApp();
  const toast = useToast();
  const [p, setP] = useState<Policy>(app.me.workspace.policy);
  const [rows, setRows] = useState(p.restricted.map((r) => `${r.code},${r.name},${r.reason}`).join("\n"));
  const save = async () => {
    try {
      const restricted = rows
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => {
          const [code = "", name = "", reason = ""] = l.split(/[,，\t]/).map((x) => x.trim());
          return { code, name, reason, until: null };
        });
      await api("PATCH", "/v1/org/policy", { outbound: p.outbound, require_review: p.require_review, allow_auto: p.allow_auto === true, disabled_scenarios: p.disabled_scenarios, data_sources_off: p.data_sources_off, restricted });
      await app.refreshMe();
      invalidatePlugins();
      toast("数据安全策略已保存");
    } catch (e: any) {
      toast(e.message, true);
    }
  };
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  return (
    <>
      <h2>数据安全</h2>
      <div className="sec">
        <div className="sec-h">资料出域策略</div>
        <div className="sec-b radio-cards">
          {[
            ["confirm", "需确认（推荐）", "公开资料直接发送；内部资料由发起人逐次确认；敏感资料不出域"],
            ["public_only", "仅公开资料", "只有标注为公开的资料可以发送给云端智能体"],
            ["open", "不限制", "所有资料都可发送，逐个记入审计"],
          ].map(([v, t, d]) => (
            <button key={v} className={`radio-card${p.outbound === v ? " on" : ""}`} onClick={() => setP({ ...p, outbound: v as any })}>
              <I.shield size={18} style={{ flex: "none", marginTop: 2 }} />
              <span>
                <b>{t}</b>
                <span>{d}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="sec">
        <div className="sec-h">限制名单（Restricted List）</div>
        <div className="sec-b">
          <p className="small muted" style={{ marginTop: 0 }}>
            名单内证券不能发起研究类任务（业绩点评、公司深度、行业研究等），命中记入审计。每行一条：代码,名称,原因
          </p>
          <textarea className="textarea mono" rows={6} value={rows} onChange={(e) => setRows(e.target.value)} placeholder={"688981.SH,中芯国际,投行项目静默期"} />
        </div>
      </div>
      <div className="sec">
        <div className="sec-h">产物复核</div>
        <label className="line" style={{ cursor: "pointer" }}>
          <input type="checkbox" checked={p.require_review} onChange={(e) => setP({ ...p, require_review: e.target.checked })} />
          <span className="grow">
            <b>研究类产物对外使用前须经分析师复核</b>
            <small>产物预览处显示复核要求，复核人与时间写入审计日志</small>
          </span>
        </label>
      </div>
      <div className="sec">
        <div className="sec-h">审批模式</div>
        <label className="line" style={{ cursor: "pointer" }}>
          <input type="checkbox" checked={p.allow_auto === true} onChange={(e) => setP({ ...p, allow_auto: e.target.checked })} />
          <span className="grow">
            <b>允许成员使用“全自动”模式</b>
            <small>开启后成员可选择全自动：内部资料免逐次确认（仍逐个记入审计），敏感资料仍按出域策略拦截。默认关闭。</small>
          </span>
        </label>
      </div>
      <div className="sec">
        <div className="sec-h">开放的技能</div>
        <div className="sec-b" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {app.catalog.scenarios.map((s) => (
            <label key={s.id} className="tag" style={{ height: 28, cursor: "pointer" }}>
              <input type="checkbox" checked={!p.disabled_scenarios.includes(s.id)} onChange={() => setP({ ...p, disabled_scenarios: toggle(p.disabled_scenarios, s.id) })} /> {s.name}
            </label>
          ))}
        </div>
      </div>
      <div className="row">
        <span className="spacer" />
        <button className="btn btn-primary" onClick={save}>
          保存策略
        </button>
      </div>
    </>
  );
}

function OrgUsage() {
  const [d, setD] = useState<any>(null);
  useEffect(() => void api("GET", "/v1/org/usage").then(setD), []);
  if (!d) return <div className="empty"><span className="spinner" /></div>;
  const Tbl = ({ title, rows }: { title: string; rows: any[] }) => (
    <div className="sec">
      <div className="sec-h">{title}</div>
      {rows.length ? (
        <table className="table">
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>{r.key}</td>
                <td className="num small">{r.count} 次</td>
                <td className="num small">{fmtTokens(r.tokens)} tokens</td>
                <td className="num">{fmtMoney(r.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="empty">本月暂无</div>
      )}
    </div>
  );
  return (
    <>
      <h2>机构用量 · {d.month}</h2>
      <div className="stats">
        <div className="stat">
          <small>本月已用</small>
          <b>{fmtMoney(d.quota.used)}</b>
        </div>
        <div className="stat">
          <small>额度</small>
          <b>{fmtMoney(d.quota.limit)}</b>
        </div>
        <div className="stat">
          <small>剩余</small>
          <b>{fmtMoney(d.quota.remaining)}</b>
        </div>
        <div className="stat">
          <small>重置</small>
          <b style={{ fontSize: "var(--fs-lg)" }}>{d.quota.resets_at.slice(0, 10)}</b>
        </div>
      </div>
      <Tbl title="按成员" rows={d.by_member} />
      <Tbl title="按能力" rows={d.by_scenario} />
    </>
  );
}

function Audit() {
  const [d, setD] = useState<any>(null);
  const [action, setAction] = useState("");
  useEffect(() => void api("GET", `/v1/org/audit${action ? `?action=${action}` : ""}`).then(setD), [action]);
  return (
    <>
      <h2>审计日志</h2>
      <div className="filters">
        <select className="select" value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">全部事件</option>
          <option value="data.outbound">资料出域</option>
          <option value="task">任务</option>
          <option value="artifact">产物下载与复核</option>
          <option value="account">登录与账号</option>
          <option value="org">组织与策略</option>
        </select>
        {d && <span className={`tag ${d.chain_ok ? "tag-green" : "tag-red"}`}>{d.chain_ok ? "哈希链完整，未被篡改" : "哈希链校验失败"}</span>}
      </div>
      <div className="sec">
        {d?.items.length ? (
          <table className="table">
            <thead>
              <tr>
                <th>时间</th>
                <th>操作人</th>
                <th>事件</th>
                <th>详情</th>
              </tr>
            </thead>
            <tbody>
              {d.items.slice(0, 200).map((r: any) => (
                <tr key={r.seq}>
                  <td className="small" style={{ whiteSpace: "nowrap" }}>
                    {fmtTime(r.at)}
                  </td>
                  <td className="small">{r.actor_name}</td>
                  <td className="small">
                    <span className={`tag ${r.result === "ok" ? "" : "tag-red"}`} title={r.action}>{AUDIT_ACTIONS[r.action] ?? r.action}</span>
                  </td>
                  <td className="xs" style={{ wordBreak: "break-all" }}>
                    {r.detail ? fmtDetail(r.detail) : r.target}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="empty">{d ? "暂无记录" : <span className="spinner" />}</div>
        )}
      </div>
    </>
  );
}

function Prefs() {
  const app = useApp();
  const toast = useToast();
  const { catalog, me } = app;
  const [o, setO] = useState<TaskOptions>(me.account.prefs);
  const allowAuto = me.workspace.policy.allow_auto === true;
  const save = async (next: TaskOptions) => {
    setO(next);
    try {
      app.setMe(await api<Me>("PATCH", "/v1/auth/profile", { prefs: next }));
      toast("已保存，新任务默认使用此设置");
    } catch (e: any) {
      toast(e.message, true);
    }
  };
  const Radio = ({ list, value, onPick, disabled }: { list: { id: string; name: string; note?: string }[]; value: string; onPick: (v: string) => void; disabled?: (id: string) => string | null }) => (
    <div className="sec-b radio-cards">
      {list.map((x) => {
        const why = disabled?.(x.id) ?? null;
        return (
          <button key={x.id} className={`radio-card${value === x.id ? " on" : ""}`} disabled={!!why} onClick={() => onPick(x.id)} aria-pressed={value === x.id}>
            <span>
              <b>{x.name}</b>
              <span>{why ?? x.note}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
  return (
    <>
      <h2>模型与任务</h2>
      <p className="muted small">新建任务时输入框里的模型、思考强度与审批模式默认取这里的设置；在输入框中改动也会记住。设置随账号保存在云端，换设备登录保持一致。</p>
      <div className="sec">
        <div className="sec-h">默认模型</div>
        <Radio list={catalog.task_models} value={o.model} onPick={(v) => save({ ...o, model: v })} />
        <div className="sec-b small muted">计费按所选模型的官方价目：K3.1 Pro 输入 ¥13 / 缓存命中 ¥1.3 / 输出 ¥68 每百万 tokens；K3.1 Pro 极速为 2 倍；K3 输入 ¥20 / 输出 ¥100。</div>
      </div>
      <div className="sec">
        <div className="sec-h">思考强度</div>
        <Radio list={catalog.efforts} value={o.effort} onPick={(v) => save({ ...o, effort: v as TaskOptions["effort"] })} />
      </div>
      <div className="sec">
        <div className="sec-h">审批模式</div>
        <Radio list={catalog.approvals} value={o.approval === "auto" && !allowAuto ? "default" : o.approval} onPick={(v) => save({ ...o, approval: v as TaskOptions["approval"] })} disabled={(id) => (id === "auto" && !allowAuto ? "本机构未开放（内部资料须逐次确认）" : null)} />
      </div>
    </>
  );
}

function Appearance() {
  const [theme, setTheme] = useState("system");
  useEffect(() => void bridge.config.get().then((c) => setTheme(c.theme)), []);
  const apply = async (t: string) => {
    setTheme(t);
    await bridge.config.set({ theme: t });
    document.documentElement.dataset.theme = t === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : t;
  };
  return (
    <>
      <h2>外观</h2>
      <div className="sec">
        <div className="line">
          <span className="grow">
            <b>主题</b>
            <small>跟随系统时随 macOS / Windows 的深浅色自动切换</small>
          </span>
          <div className="sb-seg" style={{ margin: 0, width: 240, gridTemplateColumns: "1fr 1fr 1fr" }}>
            {[
              ["system", "跟随系统"],
              ["light", "浅色"],
              ["dark", "深色"],
            ].map(([v, t]) => (
              <button key={v} className={theme === v ? "on" : ""} onClick={() => apply(v!)}>
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function Shortcuts() {
  const mac = navigator.platform.toLowerCase().includes("mac");
  const m = mac ? "⌘" : "Ctrl";
  const rows: [string, string][] = [
    [`${m} K`, "新建任务（Work）/ 新建会话（Chat）"],
    [`${m} F`, "全局搜索任务、会话与成果"],
    [`${m} U`, "在输入框添加文件与图片"],
    [`${m} ,`, "打开设置"],
    ["Enter", "发送"],
    ["Shift Enter", "输入框换行"],
    ["Esc", "关闭弹窗 / 退出设置"],
  ];
  return (
    <>
      <h2>快捷键</h2>
      <div className="sec">
        {rows.map(([k, d]) => (
          <div className="line" key={k}>
            <span className="grow">{d}</span>
            <span className="kbd">
              {k.split(" ").map((x) => (
                <kbd key={x}>{x}</kbd>
              ))}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

function Privacy() {
  const app = useApp();
  const toast = useToast();
  const p = app.me.workspace.policy;
  const [st, setSt] = useState<Awaited<ReturnType<NonNullable<typeof bridge.storage>["info"]>> | null>(null);
  const load = () => bridge.storage?.info().then(setSt);
  useEffect(() => void load(), []);
  const clear = async () => {
    const r = await bridge.storage!.clearTemp();
    toast(`已清除 ${r.files} 个本地临时文件（${fmtSize(r.bytes)}）`);
    void load();
  };
  return (
    <>
      <h2>数据与隐私</h2>
      <div className="sec">
        <div className="sec-h">数据流向</div>
        <div className="sec-b">
          <ol className="flow">
            <li>
              <b>本机</b>：只保存登录状态（{st?.encrypted === false ? "系统钥匙串不可用，以本地文件保存" : "令牌经系统钥匙串加密"}）、界面设置与打开产物时生成的临时副本；不保存任务内容与文件原件。
            </li>
            <li>
              <b>{PRODUCT_NAME} 云端服务</b>（{getBase()}）：上传的资料与智能体产物按工作空间隔离、加密存储；每次下载、复核与出域都记入防篡改审计日志。
            </li>
            <li>
              <b>Kimi 云端智能体</b>：只有发起任务时附带、且通过本机构出域策略的文件才会发送；当前策略为「{p.outbound === "confirm" ? "公开资料直接发送，内部资料逐次确认，敏感资料不出域" : p.outbound === "public_only" ? "仅公开资料可发送" : "全部可发送，逐个审计"}」。
            </li>
            <li>
              <b>金融数据库与联网检索</b>：智能体调用插件取数时只发送查询条件（代码、指标、日期），每次调用记入任务的取数台账。
            </li>
          </ol>
        </div>
      </div>
      <div className="sec">
        <div className="sec-h">本机存储</div>
        {bridge.storage ? (
          <>
            <div className="line">
              <span className="grow">
                <b>应用数据目录</b>
                <small className="mono">{st?.user_data}</small>
              </span>
              <span className="small muted">{st ? `${st.accounts} 个已登录账号` : ""}</span>
            </div>
            <div className="line">
              <span className="grow">
                <b>打开产物的临时副本</b>
                <small>用本机 Office / WPS 打开产物时生成，关闭后可清除 · {st ? `${st.temp_stat.files} 个文件，${fmtSize(st.temp_stat.bytes)}` : "统计中…"}</small>
              </span>
              <button className="btn btn-sm" disabled={!st?.temp_stat.files} onClick={clear}>
                清除
              </button>
            </div>
          </>
        ) : (
          <div className="sec-b small muted">网页调试环境没有本机存储。</div>
        )}
      </div>
      <div className="sec">
        <div className="sec-h">保留期限</div>
        <div className="sec-b small">本工作空间的任务与产物保留 {p.retention_days} 天；{p.require_review ? "研究类产物对外使用前须经分析师复核。" : "未要求产物复核。"}如需导出或删除数据，请联系机构管理员。</div>
      </div>
    </>
  );
}

function PluginAuth() {
  const app = useApp();
  const { data, err } = usePlugins(app.me.workspace.oid);
  return (
    <>
      <h2>插件与授权</h2>
      <p className="muted small">“可调用”只依据真实的成功调用记录；“已授权 · 暂无调用记录”表示平台已开通但尚未实测；“未授权”须机构自有许可。机构管理员可在插件页停用某个插件，停用后新任务不再挂载。</p>
      <ErrorText error={err} />
      {(["data", "workflow", "office"] as const).map((k) => {
        const list = (data?.items ?? []).filter((p) => p.kind === k);
        if (!list.length) return null;
        return (
          <div className="sec" key={k}>
            <div className="sec-h">{KIND_TEXT[k]}</div>
            {list.map((p) => (
              <div className="line" key={p.key}>
                <span className="grow">
                  <b>{p.name}</b>
                  <small>{p.evidence ? `最近成功调用 ${fmtTime(p.evidence.last_ok_at)}` : p.note ?? p.desc}</small>
                </span>
                <span className={`tag ${STATE_TAG[p.state]}`}>{STATE_TEXT[p.state]}</span>
              </div>
            ))}
          </div>
        );
      })}
      <button className="btn" onClick={() => app.go({ p: "plugins" })}>
        打开插件页
      </button>
    </>
  );
}

function Ops() {
  const toast = useToast();
  const url = `${getBase()}/console`;
  return (
    <>
      <h2>运营控制台</h2>
      <p className="muted small">平台运营在浏览器中使用运营控制台：开通与管理机构、套餐与额度、短信通道、平台设置（含单任务费用上限）。控制台与客户端使用同一套账号与权限，操作记入平台审计。</p>
      <div className="sec">
        <div className="line">
          <span className="grow">
            <b>控制台地址</b>
            <small className="mono">{url}</small>
          </span>
          <button
            className="btn btn-sm"
            onClick={() => {
              void navigator.clipboard.writeText(url);
              toast("已复制控制台地址");
            }}
          >
            复制
          </button>
          {url.startsWith("https://") && (
            <button className="btn btn-sm btn-primary" onClick={() => bridge.external(url)}>
              在浏览器打开
            </button>
          )}
        </div>
      </div>
    </>
  );
}

function General() {
  const [server, setServer] = useState(false);
  return (
    <>
      <h2>服务地址</h2>
      <div className="sec">
        <div className="line">
          <span className="grow">
            <b>云端服务</b>
            <small className="mono">{getBase()}</small>
          </span>
          <button className="btn btn-sm" onClick={() => setServer(true)}>
            修改
          </button>
        </div>
      </div>
      <p className="small muted">私有化部署的机构请填写本机构的服务地址；修改后需要重新登录。</p>
      {server && <ServerDialog onClose={() => setServer(false)} onSaved={() => location.reload()} />}
    </>
  );
}

function About() {
  const [info, setInfo] = useState<any>(null);
  const [srv, setSrv] = useState<any>(null);
  useEffect(() => {
    bridge.info().then(setInfo);
    fetch(`${getBase()}/v1/meta`).then((r) => r.json()).then(setSrv).catch(() => setSrv(null));
  }, []);
  return (
    <>
      <h2>关于与更新</h2>
      <div className="about-brand">
        <BrandLockup size="lg" />
      </div>
      <div className="sec">
        <div className="sec-b">
          <dl className="kv">
            <dt>客户端版本</dt>
            <dd>{info?.version}</dd>
            <dt>云端服务</dt>
            <dd>{srv?.product ? `${srv.product.name} ${srv.product.version}` : "—"}</dd>
            <dt>系统</dt>
            <dd>
              {info?.os} · {info?.arch}
            </dd>
            <dt>提供方</dt>
            <dd>中国软件国际 × 月之暗面 Kimi</dd>
          </dl>
        </div>
      </div>
      <div className="sec">
        <div className="sec-h">更新</div>
        <div className="sec-b small">
          {versionSkew(info?.version, srv?.product?.version) ? <div className="banner warn" style={{ marginBottom: 8 }}>{versionSkew(info?.version, srv?.product?.version)}</div> : srv?.product && <div style={{ marginBottom: 6 }}>客户端与云端服务版本一致。</div>}
          客户端由机构 IT 统一分发与升级（macOS DMG / Windows 安装程序），本版不在后台自动下载更新。客户端与云端主版本不一致时，登录页与此处会提示。
        </div>
      </div>
    </>
  );
}

function Help() {
  const app = useApp();
  const toast = useToast();
  const [info, setInfo] = useState<any>(null);
  useEffect(() => void bridge.info().then(setInfo), []);
  const diag = useMemo(
    () => [`产品：${PRODUCT_NAME} ${info?.version ?? ""}`, `系统：${info?.os ?? ""} ${info?.arch ?? ""}`, `服务：${getBase()}`, `工作空间：${app.me.workspace.oid}（${app.me.workspace.kind === "enterprise" ? "企业" : "个人"}）`, `账号：${app.me.account.aid}`, `时间：${new Date().toISOString()}`].join("\n"),
    [info, app.me],
  );
  return (
    <>
      <h2>帮助与反馈</h2>
      <div className="sec">
        <div className="sec-h">常见问题</div>
        <div className="sec-b small">
          <p>
            <b>任务停止并提示“费用已达上限”？</b> 单任务每轮有费用上限，已产生的结果与文件保留；缩小范围后在任务页继续追问即可。
          </p>
          <p>
            <b>插件显示“已授权 · 暂无调用记录”？</b> 平台已开通但还没有成功调用证据；首次使用后会变为“可调用”。
          </p>
          <p>
            <b>为什么不能选“全自动”？</b> 机构的数据安全策略要求内部资料逐次确认，需管理员在 设置 → 数据安全 开启。
          </p>
        </div>
      </div>
      <div className="sec">
        <div className="sec-h">反馈问题</div>
        <div className="sec-b">
          <p className="small muted" style={{ marginTop: 0 }}>
            复制下面的诊断信息（不含任务内容与令牌），连同问题描述与截图发给机构管理员或中国软件国际服务团队。
          </p>
          <pre className="diag">{diag}</pre>
          <button
            className="btn btn-sm"
            onClick={() => {
              void navigator.clipboard.writeText(diag);
              toast("已复制诊断信息");
            }}
          >
            <I.copy size={14} /> 复制诊断信息
          </button>
        </div>
      </div>
    </>
  );
}

const AUDIT_ACTIONS: Record<string, string> = {"account.login": "登录", "account.logout": "退出登录", "account.password": "修改密码", "account.register": "注册", "account.revoke_session": "退出设备", "artifact.deliver": "产物交付", "artifact.download": "产物下载", "artifact.review": "产物复核", "artifact.unreview": "撤销复核", "data.outbound": "资料出域", "file.upload": "上传资料", "ops.account_update": "运营·账号变更", "ops.org_create": "运营·开通机构", "ops.org_update": "运营·机构变更", "ops.settings": "运营·平台设置", "ops.sms_settings": "运营·短信设置", "org.join": "加入机构", "org.join_code": "生成邀请码", "org.join_code_disable": "停用邀请码", "org.member_remove": "移除成员", "org.member_update": "成员角色变更", "org.policy": "数据安全策略变更", "task.archive": "归档任务", "task.create": "发起任务", "task.fail": "任务失败", "task.finish": "任务完成", "task.interrupt": "中断任务", "task.message": "追问", "task.restricted": "限制名单拦截", "task.restricted_access": "限制名单检索留痕", "task.tool_confirm": "工具确认", "usage.correct": "计费更正", "workspace.switch": "切换工作空间"};

const DETAIL_KEYS: Record<string, string> = { name: "名称", plan: "套餐", seats: "席位", owner: "负责人", scenario: "场景", files: "文件数", sha256: "SHA-256", size: "大小", version: "版本", task: "任务", artifacts: "产物数", data_calls: "取数次数", cost: "成本", classification: "密级", confirmed: "已确认", outbound: "外发策略", role: "角色", status: "状态", monthly_cap: "月额度", code: "证券", reason: "原因", run_seconds: "运行秒数", cost_before: "更正前", cost_after: "更正后", device: "设备", method: "方式", to: "切换到" };
function fmtDetail(d: Record<string, unknown>): string {
  return Object.entries(d)
    .map(([k, v]) => {
      let t = typeof v === "object" && v !== null ? JSON.stringify(v) : String(v);
      if (k === "sha256") t = t.slice(0, 12) + "…";
      if (typeof v === "boolean") t = v ? "是" : "否";
      return `${DETAIL_KEYS[k] ?? k}：${t}`;
    })
    .join(" · ")
    .slice(0, 260);
}
