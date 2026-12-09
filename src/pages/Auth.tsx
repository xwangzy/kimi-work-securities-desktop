/** 登录 / 注册（复用 Legal 账号体系：手机号 + 短信验证码、密码登录、组织邀请码；多账号时用于“添加账号”）。 */
import { useEffect, useState } from "react";
import { api, bridge, getBase, setBase, setToken, type Me } from "../api";
import { ErrorText, Modal } from "../components/ui";
import { BrandLockup, versionSkew } from "../components/Brand";

interface Meta {
  product: { name: string; version: string };
  registration: { mode: string; sms_available: boolean; phone_login: boolean; password_login: boolean; sms: { code_length: number; resend_seconds: number }; dry_run: boolean };
}

export function Auth({ onDone, adding, onCancel }: { onDone: (m: Me) => void; adding?: boolean; onCancel?: () => void }) {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [metaErr, setMetaErr] = useState<unknown>(null);
  const [view, setView] = useState<"sms" | "password" | "register">("sms");
  const [server, setServer] = useState(false);
  const [clientVer, setClientVer] = useState<string>();
  useEffect(() => void bridge.info().then((i) => setClientVer(i.version)), []);
  const skew = versionSkew(clientVer, meta?.product.version);

  const loadMeta = () => {
    setMetaErr(null);
    api<Meta>("GET", "/v1/meta")
      .then((m) => {
        setMeta(m);
        if (!m.registration.phone_login) setView((v) => (v === "sms" ? "password" : v));
      })
      .catch(setMetaErr);
  };
  useEffect(loadMeta, []);

  const finish = async (r: Me & { token: string }) => {
    setToken(r.token);
    await bridge.accounts.save(r.token, { aid: r.account.aid, name: r.account.name, phone: r.account.phone, workspace: r.workspace.name });
    onDone(r);
  };

  return (
    <div className="auth">
      <div className="titlebar" />
      <div className="auth-body">
        <div className="auth-card">
          <div className="auth-logo">
            <BrandLockup size="lg" />
          </div>
          <h1>{view === "register" ? "注册账号" : adding ? "添加账号" : "登录"}</h1>
          <p className="sub">面向证券公司的 AI 工作台 · 研究、投行、合规与通用办公</p>
          {metaErr ? (
            <div className="col">
              <ErrorText error={metaErr} />
              <div className="row">
                <button className="btn btn-sm" onClick={loadMeta}>
                  重试
                </button>
                <button className="btn btn-sm" onClick={() => setServer(true)}>
                  设置服务地址
                </button>
              </div>
            </div>
          ) : !meta ? (
            <div className="center-msg">
              <span className="spinner" />
            </div>
          ) : view === "register" ? (
            <Register meta={meta} onDone={finish} onBack={() => setView(meta.registration.phone_login ? "sms" : "password")} />
          ) : (
            <>
              <div className="auth-tabs" role="tablist">
                <button role="tab" aria-selected={view === "sms"} className={view === "sms" ? "on" : ""} onClick={() => setView("sms")} disabled={!meta.registration.phone_login} title={meta.registration.phone_login ? "" : "管理员尚未开通短信通道"}>
                  验证码登录
                </button>
                <button role="tab" aria-selected={view === "password"} className={view === "password" ? "on" : ""} onClick={() => setView("password")}>
                  密码登录
                </button>
              </div>
              {view === "sms" ? <SmsLogin meta={meta} onDone={finish} /> : <PasswordLogin onDone={finish} />}
              {meta.registration.mode !== "closed" && (
                <div className="auth-foot">
                  还没有账号？{" "}
                  <button className="link" onClick={() => setView("register")}>
                    注册
                  </button>
                </div>
              )}
            </>
          )}
          {onCancel && (
            <div className="auth-foot">
              <button className="link" onClick={onCancel}>
                返回当前账号
              </button>
            </div>
          )}
          {skew && <div className="banner warn" role="alert">{skew}</div>}
          <div className="legal-line">
            AI 生成内容仅供参考，不构成投资建议。
            <br />
            <button className="link" style={{ fontSize: "inherit", color: "var(--text-secondary)" }} onClick={() => setServer(true)}>
              服务地址：{getBase().replace(/^https?:\/\//, "")}
            </button>
          </div>
        </div>
      </div>
      {server && (
        <ServerDialog
          onClose={() => setServer(false)}
          onSaved={() => {
            setServer(false);
            loadMeta();
          }}
        />
      )}
    </div>
  );
}

function useCountdown() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);
  return [left, setLeft] as const;
}

function CodeField({ phone, purpose, meta, code, setCode, onDev }: { phone: string; purpose: string; meta: Meta; code: string; setCode: (v: string) => void; onDev: (c: string | null) => void }) {
  const [left, setLeft] = useCountdown();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const send = async () => {
    setErr(null);
    setBusy(true);
    try {
      const r = await api<{ resend_after_s: number; debug_code?: string }>("POST", "/v1/auth/sms/send", { phone, purpose });
      setLeft(r.resend_after_s);
      onDev(r.debug_code ?? null);
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <label className="f">
      验证码
      <div className="code-row">
        <input className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={meta.registration.sms.code_length} placeholder={`${meta.registration.sms.code_length} 位验证码`} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
        <button type="button" className="btn" onClick={send} disabled={busy || left > 0 || !/^1\d{10}$/.test(phone)}>
          {left > 0 ? `${left} 秒后重发` : busy ? "发送中…" : "获取验证码"}
        </button>
      </div>
      <ErrorText error={err} />
    </label>
  );
}

function SmsLogin({ meta, onDone }: { meta: Meta; onDone: (r: any) => Promise<void> }) {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [dev, setDev] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const info = await bridge.info();
      await onDone(await api("POST", "/v1/auth/login", { phone, sms_code: code, client: { platform: info.platform, version: info.version, name: info.device } }));
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="form" onSubmit={submit}>
      <label className="f">
        手机号
        <input className="input" inputMode="tel" autoComplete="tel" placeholder="11 位手机号" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 11))} />
      </label>
      <CodeField phone={phone} purpose="login" meta={meta} code={code} setCode={setCode} onDev={setDev} />
      {dev && <div className="dev-note">测试环境（短信通道未接入）：验证码 {dev}</div>}
      <ErrorText error={err} />
      <button className="btn btn-primary btn-lg btn-block" disabled={busy || phone.length !== 11 || code.length < 4}>
        {busy ? "登录中…" : "登录"}
      </button>
    </form>
  );
}

function PasswordLogin({ onDone }: { onDone: (r: any) => Promise<void> }) {
  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const info = await bridge.info();
      await onDone(await api("POST", "/v1/auth/login", { account, password, client: { platform: info.platform, version: info.version, name: info.device } }));
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="form" onSubmit={submit}>
      <label className="f">
        手机号
        <input className="input" autoComplete="username" placeholder="11 位手机号" value={account} onChange={(e) => setAccount(e.target.value.trim())} />
      </label>
      <label className="f">
        密码
        <input className="input" type="password" autoComplete="current-password" placeholder="密码" value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      <ErrorText error={err} />
      <button className="btn btn-primary btn-lg btn-block" disabled={busy || !account || !password}>
        {busy ? "登录中…" : "登录"}
      </button>
    </form>
  );
}

function Register({ meta, onDone, onBack }: { meta: Meta; onDone: (r: any) => Promise<void>; onBack: () => void }) {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [join, setJoin] = useState("");
  const [dev, setDev] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const needInvite = meta.registration.mode === "invite";
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const info = await bridge.info();
      await onDone(await api("POST", "/v1/auth/register", { phone, sms_code: code, name: name.trim(), ...(password ? { password } : {}), ...(join.trim() ? { join_code: join.trim() } : {}), client: { platform: info.platform, version: info.version, name: info.device } }));
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="form" onSubmit={submit}>
      <label className="f">
        手机号
        <input className="input" inputMode="tel" placeholder="11 位手机号" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 11))} />
      </label>
      <CodeField phone={phone} purpose="register" meta={meta} code={code} setCode={setCode} onDev={setDev} />
      {dev && <div className="dev-note">测试环境（短信通道未接入）：验证码 {dev}</div>}
      <label className="f">
        姓名
        <input className="input" placeholder="真实姓名，用于成果复核署名" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
      </label>
      <label className="f">
        登录密码（可选）
        <input className="input" type="password" autoComplete="new-password" placeholder="至少 10 位，含字母和数字" value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      <label className="f">
        组织邀请码{needInvite ? "" : "（可选）"}
        <input className="input" placeholder="由所在机构管理员提供" value={join} onChange={(e) => setJoin(e.target.value.toUpperCase())} />
        <span className="hint">填写后直接加入所在机构的工作空间；不填则先使用个人空间。</span>
      </label>
      <ErrorText error={err} />
      <button className="btn btn-primary btn-lg btn-block" disabled={busy || phone.length !== 11 || code.length < 4 || !name.trim() || (needInvite && !join.trim())}>
        {busy ? "注册中…" : "注册并登录"}
      </button>
      <div className="auth-foot" style={{ marginTop: 0 }}>
        已有账号？{" "}
        <button type="button" className="link" onClick={onBack}>
          去登录
        </button>
      </div>
    </form>
  );
}

export function ServerDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [url, setUrl] = useState(getBase());
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    setErr(null);
    const u = url.trim().replace(/\/+$/, "");
    try {
      const r = await fetch(u + "/healthz");
      const j = await r.json();
      if (!j?.ok) throw new Error("这个地址不是 Kimi Work 证券版的云端服务");
      await bridge.config.set({ cloud: u });
      setBase(u);
      onSaved();
    } catch (e: any) {
      setErr(e instanceof TypeError ? new Error("连不上这个地址") : e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal onClose={onClose}>
      <h3>服务地址</h3>
      <p className="desc">由所在机构 IT 或平台运营提供。私有化部署时填写机构内网地址。</p>
      <input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://kws.example.com" />
      <ErrorText error={err} />
      <div className="modal-actions">
        <button className="btn" onClick={onClose}>
          取消
        </button>
        <button className="btn btn-primary" onClick={save} disabled={busy}>
          {busy ? "检测中…" : "检测并保存"}
        </button>
      </div>
    </Modal>
  );
}
