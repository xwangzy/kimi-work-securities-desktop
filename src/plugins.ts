/** 插件授权与可调用状态（GET /v1/plugins）。状态只来自服务端证据：目录可见 ≠ 已授权 ≠ 可调用。 */
import { useEffect, useState } from "react";
import { api } from "./api";

export type PluginState = "verified" | "unverified" | "disabled" | "needs_license";
export interface PluginItem {
  key: string;
  name: string;
  kind: "data" | "workflow" | "office";
  desc: string;
  price: string | null;
  note: string | null;
  state: PluginState;
  evidence: { ok_calls: number; tasks: number; last_ok_at: string } | null;
  used_by: { id: string; name: string }[];
}

export const STATE_TEXT: Record<PluginState, string> = {
  verified: "可调用",
  unverified: "已授权 · 暂无调用记录",
  disabled: "机构已停用",
  needs_license: "未授权",
};
/** 菜单等窄处用的短标签（完整含义见 STATE_TEXT，作为提示文字） */
export const STATE_SHORT: Record<PluginState, string> = { verified: "可调用", unverified: "未实测", disabled: "已停用", needs_license: "未授权" };
export const STATE_TAG: Record<PluginState, string> = {
  verified: "tag-green",
  unverified: "tag-amber",
  disabled: "",
  needs_license: "",
};
export const KIND_TEXT: Record<PluginItem["kind"], string> = { data: "金融数据库", workflow: "金融工作流", office: "通用办公" };

let cache: { at: number; key: string; data: { items: PluginItem[]; can_manage: boolean } } | null = null;
const listeners = new Set<() => void>();

/** 读取插件状态（按工作空间缓存 60 秒；策略变更后调用 invalidatePlugins 刷新）。 */
export function usePlugins(workspace: string) {
  const [data, setData] = useState(cache?.key === workspace ? cache.data : null);
  const [err, setErr] = useState<unknown>(null);
  useEffect(() => {
    let live = true;
    const load = () => {
      if (cache && cache.key === workspace && Date.now() - cache.at < 60_000) return setData(cache.data);
      api<{ items: PluginItem[]; can_manage: boolean }>("GET", "/v1/plugins")
        .then((d) => {
          cache = { at: Date.now(), key: workspace, data: d };
          if (live) setData(d);
        })
        .catch((e) => live && setErr(e));
    };
    load();
    listeners.add(load);
    return () => {
      live = false;
      listeners.delete(load);
    };
  }, [workspace]);
  return { data, err };
}
export function invalidatePlugins() {
  cache = null;
  for (const l of listeners) l();
}

/** 回退图标：按类别着色的字母标（仅用于未打包官方 logo 的插件，见 components/PluginLogo）。 */
export function pluginGlyph(name: string) {
  const ascii = /^[A-Za-z]/.test(name) ? name.replace(/[^A-Za-z]/g, "").slice(0, 2) : "";
  return ascii ? ascii.charAt(0).toUpperCase() + (ascii.charAt(1) ?? "").toLowerCase() : [...name][0] ?? "?";
}
