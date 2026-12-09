/** 产物预览：docx（docx-preview）、xlsx/csv（SheetJS）、pptx（pptx-preview）、pdf（内置阅读器）、html（隔离框架）、md、图片、文本。 */
import { useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { renderAsync } from "docx-preview";
import { init as initPptx } from "pptx-preview";
import { api, bridge, bytes, type Artifact } from "../api";
import { FileIcon, I } from "./Icons";
import { ErrorText, fmtSize, fmtTime, Markdown, useToast } from "./ui";

const extOf = (n: string) => (n.split(".").pop() ?? "").toLowerCase();

export function ArtifactPreview({ artifact, onClose, onReviewed, onRevise, requireReview }: { artifact: Artifact; onClose?: () => void; onReviewed?: (a: Artifact) => void; onRevise?: (a: Artifact) => void; requireReview?: boolean }) {
  const [data, setData] = useState<Uint8Array | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const toast = useToast();
  const ext = extOf(artifact.name);

  useEffect(() => {
    let off = false;
    setData(null);
    setErr(null);
    bytes(`/v1/artifacts/${artifact.id}/content`)
      .then((r) => !off && setData(r.data))
      .catch((e) => !off && setErr(e));
    return () => {
      off = true;
    };
  }, [artifact.id, artifact.version]);

  const save = async () => {
    if (!data) return;
    const p = await bridge.file.save(artifact.name, data);
    if (p) toast(`已保存到 ${p}`);
  };
  const openLocal = async () => {
    if (!data) return;
    const r = await bridge.file.open(artifact.name, data);
    if (r.error) toast(`打不开：${r.error}`, true);
  };
  const review = async (undo = false) => {
    try {
      const a = await api<Artifact>("POST", `/v1/artifacts/${artifact.id}/review`, { undo });
      onReviewed?.(a);
      toast(undo ? "已撤销复核" : "已标记为已复核");
    } catch (e: any) {
      toast(e.message, true);
    }
  };

  return (
    <div className="preview">
      <div className="preview-bar">
        <FileIcon name={artifact.name} size={22} />
        <div className="nm">
          <b title={artifact.name}>{artifact.name}</b>
          <small>
            {fmtSize(artifact.size)} · 版本 {artifact.version} · {fmtTime(artifact.delivered_at)}
            {artifact.sha256 ? ` · SHA-256 ${artifact.sha256.slice(0, 10)}…` : ""}
          </small>
        </div>
        {onRevise && (
          <button className="btn btn-sm" onClick={() => onRevise(artifact)} title="在下方输入框让 Kimi 修改这个文件">
            <I.edit size={14} /> 修改
          </button>
        )}
        <button className="btn btn-sm" onClick={openLocal} disabled={!data} title="用本机应用打开（Word / Excel / PowerPoint 等）">
          <I.external size={14} /> 打开
        </button>
        <button className="btn btn-sm btn-primary" onClick={save} disabled={!data}>
          <I.download size={14} /> 下载
        </button>
        {onClose && (
          <button className="icon-btn" onClick={onClose} aria-label="关闭预览">
            <I.close size={16} />
          </button>
        )}
      </div>
      <div className="preview-body">{err ? <div className="center-msg"><ErrorText error={err} /></div> : !data ? <div className="center-msg"><span className="spinner" /> 正在载入…</div> : <Body ext={ext} data={data} name={artifact.name} id={artifact.id} />}</div>
      <div className="preview-review">
        <span className="ai-label">
          <I.sparkle size={12} /> AI 生成
        </span>
        {artifact.review ? (
          <>
            <span className="tag tag-green">
              <I.check size={12} /> {artifact.review.name} 已复核 · {fmtTime(artifact.review.at)}
            </span>
            <span className="spacer" />
            <button className="link" onClick={() => review(true)}>
              撤销复核
            </button>
          </>
        ) : (
          <>
            <span className="muted">{requireReview ? "本机构要求：对外使用前须经分析师复核" : "对外使用前建议人工复核"}</span>
            <span className="spacer" />
            <button className="btn btn-sm" onClick={() => review(false)}>
              <I.check size={14} /> 标记已复核
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function Body({ ext, data, name, id }: { ext: string; data: Uint8Array; name: string; id: string }) {
  if (ext === "docx") return <Docx data={data} />;
  if (ext === "xlsx" || ext === "xls" || ext === "csv") return <Sheet data={data} csv={ext === "csv"} />;
  if (ext === "pptx") return <PptxPreview data={data} id={id} />;
  if (ext === "pdf") return <Blob_ data={data} mime="application/pdf" />;
  if (["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(ext)) return <Img data={data} mime={ext === "svg" ? "image/svg+xml" : `image/${ext === "jpg" ? "jpeg" : ext}`} />;
  const text = new TextDecoder().decode(data);
  if (ext === "html" || ext === "htm") return <HtmlPreview html={text} name={name} />;
  if (ext === "md" || ext === "markdown")
    return (
      <div className="md-doc">
        <Markdown text={text} />
      </div>
    );
  if (["txt", "json", "log", "py", "js", "ts", "sql"].includes(ext))
    return (
      <div className="md-doc">
        <pre className="mono" style={{ whiteSpace: "pre-wrap" }}>{text}</pre>
      </div>
    );
  return <div className="center-msg">这个格式不能在应用内预览，请点“打开”用本机应用查看。</div>;
}

function Docx({ data }: { data: Uint8Array }) {
  const ref = useRef<HTMLDivElement>(null);
  const [err, setErr] = useState<unknown>(null);
  useEffect(() => {
    if (!ref.current) return;
    ref.current.innerHTML = "";
    const host = ref.current;
    // 页面按 A4 原尺寸渲染；面板较窄时整体等比缩放到面板宽度，避免左右被裁切
    const fit = () => {
      const wrap = host.querySelector<HTMLElement>(".docx-wrapper");
      const page = host.querySelector<HTMLElement>("section.docx");
      if (!wrap || !page) return;
      wrap.style.zoom = "1";
      const need = page.offsetWidth + 32;
      const avail = host.clientWidth;
      wrap.style.zoom = need > avail ? String(Math.max(0.4, avail / need)) : "1";
    };
    const ro = new ResizeObserver(fit);
    ro.observe(host);
    renderAsync(data.slice().buffer, host, undefined, { inWrapper: true, ignoreLastRenderedPageBreak: true, experimental: true, renderHeaders: true, renderFooters: true }).then(fit).catch(setErr);
    return () => ro.disconnect();
  }, [data]);
  return err ? <div className="center-msg"><ErrorText error={err} /></div> : <div ref={ref} />;
}

function Sheet({ data, csv }: { data: Uint8Array; csv: boolean }) {
  const [wb] = useState(() => (csv ? XLSX.read(new TextDecoder().decode(data), { type: "string" }) : XLSX.read(data, { type: "array", cellFormula: true, cellNF: true })));
  const [sheet, setSheet] = useState(wb.SheetNames[0]!);
  const ws = wb.Sheets[sheet]!;
  const range = XLSX.utils.decode_range(ws["!ref"] ?? "A1:A1");
  const maxR = Math.min(range.e.r, range.s.r + 500);
  const maxC = Math.min(range.e.c, range.s.c + 40);
  const rows: { v: string; n: boolean; f?: string }[][] = [];
  for (let r = range.s.r; r <= maxR; r++) {
    const row: { v: string; n: boolean; f?: string }[] = [];
    for (let c = range.s.c; c <= maxC; c++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      row.push({ v: cell ? String(cell.w ?? cell.v ?? "") : "", n: cell?.t === "n", f: cell?.f });
    }
    rows.push(row);
  }
  const formulas = Object.keys(ws).filter((k) => !k.startsWith("!") && ws[k].f).length;
  return (
    <div>
      <div className="sheet-tabs">
        {wb.SheetNames.map((n) => (
          <button key={n} className={n === sheet ? "on" : ""} onClick={() => setSheet(n)}>
            {n}
          </button>
        ))}
        <span className="spacer" />
        <span className="muted xs" style={{ alignSelf: "center" }}>
          {range.e.r - range.s.r + 1} 行 × {range.e.c - range.s.c + 1} 列{formulas ? ` · ${formulas} 个公式单元格` : ""}
          {range.e.r > maxR || range.e.c > maxC ? " · 仅预览前 500 行 40 列" : ""}
        </span>
      </div>
      <table className="xl">
        <thead>
          <tr>
            <th />
            {rows[0]?.map((_, i) => (
              <th key={i}>{XLSX.utils.encode_col(range.s.c + i)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <th>{range.s.r + i + 1}</th>
              {r.map((c, j) => (
                <td key={j} className={c.n ? "n" : ""} title={c.f ? `=${c.f}` : c.v}>
                  {c.v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Pptx({ data }: { data: Uint8Array }) {
  const ref = useRef<HTMLDivElement>(null);
  const [err, setErr] = useState<unknown>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = "";
    const w = Math.max(480, Math.min(960, (el.parentElement?.clientWidth ?? 800) - 40));
    try {
      const p = initPptx(el, { width: w, height: Math.round((w * 9) / 16), mode: "list" } as any);
      Promise.resolve(p.preview(data.slice().buffer)).catch(setErr);
    } catch (e) {
      setErr(e);
    }
  }, [data]);
  return err ? <div className="center-msg"><ErrorText error={err} />可点“打开”用 PowerPoint / Keynote 查看。</div> : <div className="pptx-host" ref={ref} />;
}

/** 优先用云端转换的 PDF（原生图表、版式完整）；服务端未提供时回退到内置 pptx 渲染。 */
function PptxPreview({ data, id }: { data: Uint8Array; id: string }) {
  const [pdf, setPdf] = useState<Uint8Array | null | "fallback">(null);
  useEffect(() => {
    let off = false;
    setPdf(null);
    bytes(`/v1/artifacts/${id}/preview`)
      .then((r) => !off && setPdf(r.data))
      .catch(() => !off && setPdf("fallback"));
    return () => {
      off = true;
    };
  }, [id]);
  if (pdf === null) return <div className="center-msg"><span className="spinner" /> 正在生成高保真预览…</div>;
  if (pdf === "fallback") return <Pptx data={data} />;
  return <Blob_ data={pdf} mime="application/pdf" />;
}

/** 桌面端走 kws-preview 隔离协议（脚本可运行、网络全禁）；没有该能力时退回不执行脚本的静态预览。 */
function HtmlPreview({ html, name }: { html: string; name: string }) {
  const [src, setSrc] = useState<string | null | "static">(null);
  useEffect(() => {
    let off = false;
    if (!bridge.previewHtml) setSrc("static");
    else bridge.previewHtml(html).then((u) => !off && setSrc(u ?? "static")).catch(() => !off && setSrc("static"));
    return () => {
      off = true;
    };
  }, [html]);
  if (src === null) return null;
  if (src === "static") return <iframe title={name} sandbox="" srcDoc={html} />;
  return <iframe title={name} sandbox="allow-scripts" src={src} />;
}

function useBlobUrl(data: Uint8Array, mime: string) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const u = URL.createObjectURL(new Blob([data as BlobPart], { type: mime }));
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [data, mime]);
  return url;
}
function Blob_({ data, mime }: { data: Uint8Array; mime: string }) {
  const url = useBlobUrl(data, mime);
  return url ? <iframe title="PDF" src={`${url}#navpanes=0&view=FitH`} /> : null;
}
function Img({ data, mime }: { data: Uint8Array; mime: string }) {
  const url = useBlobUrl(data, mime);
  return url ? (
    <div className="img-view">
      <img src={url} alt="" />
    </div>
  ) : null;
}
