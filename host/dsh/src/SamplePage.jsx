import { React } from "./host.js";

/**
 * A lightweight representative page for one design direction.
 *
 * Every direction shows the same sample content in its own palette and type,
 * so the user compares title hierarchy, text density and the image-to-text
 * share instead of names and swatches. It is built from what the
 * recommendation already carries (palette, typography, image strategy) and
 * nothing is generated for it; it is labelled as a sketch.
 */
const W = 1280;
const H = 720;
const M = 72;

function pick(...values) {
  return values.find((value) => typeof value === "string" && value.trim()) || values.at(-1);
}

export function SamplePage({ candidate, t, imageUsage }) {
  const palette = candidate?.palette || {};
  const bg = pick(palette.background, "#ffffff");
  const primary = pick(palette.primary, "#111111");
  const accent = pick(palette.accent, primary);
  const text = pick(palette.body_text, primary);
  const soft = pick(palette.secondary_bg, "#f2f3f5");
  const alt = pick(palette.secondary_accent, accent);
  const typography = candidate?.typography || {};
  const heading = typography.heading_css || "sans-serif";
  const body = typography.body_css || heading;
  // Density follows the direction's own body size, scaled into the sketch.
  const scale = Math.min(1.6, Math.max(0.7, (Number(typography.body_size) || 24) / 24));
  const deckUsesImages = Array.isArray(imageUsage) && imageUsage.length > 0 && !imageUsage.includes("none");
  const usesImages = deckUsesImages && candidate?.image_strategy?.rendering !== "none";

  const inner = W - 2 * M;
  const imageW = usesImages ? Math.round(inner * 0.42) : 0;
  const titleSize = Math.round(46 * scale);
  const subSize = Math.round(22 * scale);
  const pointSize = Math.round(20 * scale);
  const lineGap = Math.round(52 * scale);
  const titleY = M + titleSize;
  const subY = titleY + Math.round(40 * scale);
  const pointsTop = subY + Math.round(48 * scale);
  const points = (t.samplePoints || []).slice(0, usesImages ? 3 : 4);
  const imageX = W - M - imageW;

  return (
    <svg
      className="ppt-master-dsh-sample-page"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={t.layoutSample}
      data-ppt-master-dsh-sample
    >
      <rect width={W} height={H} fill={bg} />
      <rect x={M} y={M} width={Math.round(64 * scale)} height={Math.max(4, Math.round(6 * scale))} fill={accent} />
      <text x={M} y={titleY} fontFamily={heading} fontSize={titleSize} fontWeight={700} fill={primary}>
        {t.sampleTitle}
      </text>
      <text x={M} y={subY} fontFamily={body} fontSize={subSize} fill={text} opacity={0.8}>
        {t.sampleSubtitle}
      </text>
      {points.map((point, index) => {
        const y = pointsTop + index * lineGap;
        return (
          <g key={index}>
            <rect x={M} y={y - Math.round(12 * scale)} width={Math.round(12 * scale)} height={Math.round(12 * scale)} fill={index === 0 ? accent : alt} />
            <text x={M + Math.round(28 * scale)} y={y} fontFamily={body} fontSize={pointSize} fill={text}>{point}</text>
          </g>
        );
      })}
      {usesImages ? (
        <g>
          <rect x={imageX} y={M} width={imageW} height={H - 2 * M} rx={Math.round(12 * scale)} fill={soft} />
          {/* a chart standing in for the visual: the share is the point, not the picture */}
          {[0.38, 0.62, 0.5, 0.86].map((share, index) => {
            const barW = Math.round((imageW - 72) / 4);
            const barH = Math.round((H - 2 * M - 120) * share);
            const x = imageX + 36 + index * barW;
            return (
              <rect key={index} x={x + 6} y={H - M - 56 - barH} width={barW - 16} height={barH} rx={6}
                fill={index === 3 ? accent : alt} opacity={index === 3 ? 1 : 0.75} />
            );
          })}
          <line x1={imageX + 36} y1={H - M - 56} x2={imageX + imageW - 36} y2={H - M - 56} stroke={text} strokeOpacity={0.35} strokeWidth={2} />
        </g>
      ) : null}
    </svg>
  );
}
