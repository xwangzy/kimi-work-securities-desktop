/**
 * 品牌标识（与 Kimi Work 法律版同一写法）：
 * - KimiMark：Kimi 官方素材包 Logomark（路径取自 KIMI-logos/Logomark/SVG/Logomark_Light.svg，未改形），
 *   颜色由令牌 --brand-mark-bg / --brand-mark-fg / --brand-mark-dot 给出（浅色 = 官方 Light 版，深色 = 官方 Dark 版）；
 * - EditionTag：黑底小标「证券版」，画成图形（宽度按 textLength 定死），各系统字体下大小一致；
 * - BrandLockup：一行组合「[K] Kimi Work〔证券版〕」，用在侧栏、登录页；
 * - HomeWordmark：首页中央粗体字标「Kimi Work」+ 右上角黑色小标「证券版」（Kimi 原厂为「KIMI」+ 小标「WORK」）。
 */
/** 客户端与云端主次版本号不一致时返回提示文字（补丁号不同视为兼容） */
export function versionSkew(client?: string, cloud?: string): string | null {
  if (!client || !cloud) return null;
  const mm = (v: string) => v.split(".").slice(0, 2).join(".");
  return mm(client) === mm(cloud) ? null : `客户端 ${client} 与云端服务 ${cloud} 版本不一致，部分功能可能不可用，请联系机构 IT 升级。`;
}
export const EDITION = "证券版";
export const PRODUCT_NAME = `Kimi Work ${EDITION}`;

export function KimiMark({ className = "" }: { className?: string }) {
  return (
    <svg className={`logo-mark ${className}`.trim()} viewBox="0 0 180 180" aria-hidden="true" focusable="false">
      <rect className="logo-mark-bg" width="180" height="180" rx="45" />
      <path
        className="logo-mark-dot"
        d="M139.13 36.5137C144.237 36.5137 148.377 40.6535 148.377 45.7602C148.377 50.867 144.237 55.0068 139.13 55.0068L130.972 55.0068C130.371 55.0068 129.884 54.5198 129.884 53.919L129.884 45.7602C129.884 40.6535 134.024 36.5137 139.13 36.5137Z"
      />
      <path
        className="logo-mark-k"
        d="M87.2905 90.3594L122.186 55.739C122.842 55.0865 122.473 53.7744 121.625 53.7744H102.848C102.644 53.7744 102.447 53.8577 102.288 54.0174L64.6898 91.3104C64.1035 91.8866 63.2366 91.3729 63.2366 90.4496V54.8782C63.2366 54.2673 62.8351 53.7744 62.3443 53.7744H49.406C48.9152 53.7744 48.5137 54.2673 48.5137 54.8782V131.575C48.5137 132.186 48.9152 132.679 49.406 132.679H62.3443C62.8351 132.679 63.2366 132.186 63.2366 131.575V115.948C63.2366 115.615 63.3577 115.295 63.5681 115.087L75.2254 103.522C75.5058 103.244 75.8946 103.202 76.2069 103.411L107.386 126.354C112.492 129.791 118.196 131.901 123.99 132.526C124.506 132.581 124.952 132.068 124.952 131.422V116.705C124.952 116.142 124.614 115.684 124.162 115.615C120.752 115.08 117.425 113.761 114.417 111.734L87.4244 92.1921C86.8635 91.8172 86.7934 90.8523 87.2905 90.3594Z"
      />
    </svg>
  );
}

export function EditionTag({ text = EDITION, className = "" }: { text?: string; className?: string }) {
  const chars = [...text].length;
  const w = Math.round(chars * 11.5 + 9);
  return (
    <svg className={`brand-tag ${className}`.trim()} viewBox={`0 0 ${w} 17`} width={w} height={17} aria-hidden="true" focusable="false">
      <rect className="brand-tag-bg" width={w} height={17} rx={4.5} />
      <text className="brand-tag-text" x={w / 2} y={12.4} textAnchor="middle" fontSize="10.5" fontWeight="600" textLength={w - 10} lengthAdjust="spacing" fontFamily="inherit">
        {text}
      </text>
    </svg>
  );
}

export function BrandLockup({ compact = false, size = "sm" }: { compact?: boolean; size?: "sm" | "lg" }) {
  return (
    <span className={`brand-lockup${compact ? " compact" : ""}${size === "lg" ? " brand-lg" : ""}`} aria-label={PRODUCT_NAME}>
      <KimiMark className="brand-logo" />
      {!compact && (
        <span className="brand-words" aria-hidden="true">
          <svg className="brand-word" viewBox="0 0 75 20" role="presentation">
            <text x="0" y="15.4" fill="currentColor" fontSize="15.6" fontWeight="800" textLength="74" lengthAdjust="spacing" fontFamily="inherit">
              Kimi Work
            </text>
          </svg>
          <EditionTag />
        </span>
      )}
    </span>
  );
}

/** 首页中央字标：粗体「Kimi Work」+ 右上角黑色小标「证券版」。 */
export function HomeWordmark() {
  return (
    <h1 className="home-wordmark" aria-label={PRODUCT_NAME}>
      <svg className="home-wordmark-svg" viewBox="0 0 236 52" role="presentation" aria-hidden="true">
        <text x="0" y="44" fill="currentColor" fontSize="50" fontWeight="800" textLength="234" lengthAdjust="spacing" fontFamily="inherit">
          Kimi Work
        </text>
      </svg>
      <span className="home-wordmark-tag">{EDITION}</span>
    </h1>
  );
}
