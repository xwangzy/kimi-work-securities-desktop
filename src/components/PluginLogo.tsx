/**
 * 插件 logo：对接方在 Kimi 插件目录（KHA /v1/plugins/{id}.icon_url）登记的官方图标，
 * 构建时打包进客户端（src/brand/partners/<key>.png，等比缩至 96px，未改动图形）——客户端 CSP 不加载外部图片。
 * 目录未登记图标的（PPT）用自研 SVG；其余未知插件回退为按类别着色的字母标。
 */
import { pluginGlyph, type PluginItem } from "../plugins";

const FILES = import.meta.glob("../brand/partners/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const LOGOS: Record<string, string> = Object.fromEntries(Object.entries(FILES).map(([p, url]) => [p.split("/").pop()!.replace(/\.png$/, ""), url]));

/** PPT 插件：目录未登记图标，自研 SVG，与 Word / Excel / PDF 官方图标同一套“浅底文档 + 折角”语言。 */
function SlidesMark() {
  return (
    <svg viewBox="0 0 96 96" width="100%" height="100%" aria-hidden="true">
      <path d="M26 14h30l20 20v44a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6V20a6 6 0 0 1 6-6Z" fill="#FDE6DA" />
      <path d="M56 14l20 20H62a6 6 0 0 1-6-6Z" fill="#F08A54" />
      <rect x="31" y="46" width="34" height="22" rx="3" fill="none" stroke="#F08A54" strokeWidth="5" />
      <path d="M48 68v6" stroke="#F08A54" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export function PluginLogo({ p, size = "md" }: { p: Pick<PluginItem, "key" | "name" | "kind">; size?: "sm" | "md" | "lg" }) {
  if (p.key === "slides")
    return (
      <span className={`pl-logo ${size}`} aria-hidden="true">
        <SlidesMark />
      </span>
    );
  const src = LOGOS[p.key];
  if (src)
    return (
      <span className={`pl-logo ${size}`} aria-hidden="true">
        <img src={src} alt="" draggable={false} />
      </span>
    );
  return <span className={`pl-glyph ${size === "sm" ? "sm" : ""} k-${p.kind}`}>{pluginGlyph(p.name)}</span>;
}
