import { BLOCKS } from "../data/blocks";
import { img } from "../data/metrics";
import measured from "../data/measured.json";

// Front-face size falls with image resolution, depth grows with channel count.
const WIDE = {
  view: [860, 690],
  face: [92, 76, 62, 50, 38, 28],
  depth: [9, 14, 20, 28, 38, 54],
  top: [64, 196, 312, 414, 510, 600],
  enc: [208, 232, 256, 280, 304],
  dec: [634, 608, 582, 556, 530],
  neck: 418,
  ends: [66, 788],
  endsTop: 64,
  font: 19,
};
const COMPACT = {
  view: [400, 640],
  face: [70, 58, 48, 38, 30, 24],
  depth: [6, 9, 13, 18, 24, 34],
  top: [138, 244, 338, 422, 498, 566],
  enc: [124, 124, 124, 124, 124],
  dec: [264, 264, 264, 264, 264],
  neck: 194,
  ends: [124, 264],
  endsTop: 32,
  font: 13,
};

const SKIPS = BLOCKS.filter((b) => b.skip);
const SOLIDS = BLOCKS.filter((b) => !b.skip);

function place(b, L) {
  const end = b.id === "input" ? 0 : b.id === "output" ? 1 : -1;
  const f = L.face[b.level];
  if (end >= 0) return { cx: L.ends[end], y: L.endsTop, f, d: 4 };
  const xs = b.id === "bottleneck" ? null : b.id.startsWith("enc") ? L.enc : L.dec;
  return { cx: xs ? xs[b.level] : L.neck, y: L.top[b.level], f, d: L.depth[b.level] };
}

function faceImage(b) {
  if (b.id === "input") return img(`satellite/${measured.tile}`);
  if (b.id === "output") return img(`predictions/${measured.tile}`);
  return img(`activations/${b.id}_0`);
}

// Spreads into the props of anything selectable in the drawing.
function button(b, selected, onSelect) {
  return {
    role: "button",
    tabIndex: 0,
    className: "node",
    "aria-pressed": selected === b.id,
    "aria-label": `${b.name}, ${b.shape}`,
    onClick: () => onSelect(b.id),
    onKeyDown: (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onSelect(b.id);
      }
    },
  };
}

function Solid({ b, L, compact, ...props }) {
  const { cx, y, f, d } = place(b, L);
  const x = cx - f / 2;
  const h = d / 2;
  const isEnd = b.role === "plain";
  const fill = isEnd ? "rgb(var(--line))" : `rgb(var(--${b.role}))`;
  const left = b.id.startsWith("enc");

  // Labels sit above the ends and the top row, outside the U elsewhere.
  let label = { x: cx, y: y - 30 - h, anchor: "middle" };
  if (b.id === "bottleneck") label = { x: cx + d / 2, y: y + f + L.font + 4, anchor: "middle" };
  else if (!isEnd && (compact || b.level > 0)) {
    label = left
      ? { x: x - 10, y: y + f / 2 - 2, anchor: "end" }
      : { x: x + f + d + 10, y: y + f / 2 - 2, anchor: "start" };
  }
  if (compact && isEnd) label.y = y - 22;

  // Clickable area: the block, its label and the gap between them.
  const reach = L.font * 6.5;
  const hit = {
    x1: Math.min(x, label.anchor === "end" ? label.x - reach : x),
    x2: Math.max(x + f + d, label.anchor === "start" ? label.x + reach : 0),
    y1: Math.min(y - h, label.y - L.font),
    y2: Math.max(y + f, label.y + L.font + 5),
  };

  return (
    <g {...props}>
      <rect x={hit.x1} y={hit.y1} width={hit.x2 - hit.x1} height={hit.y2 - hit.y1} fill="transparent" />
      <path className="edge" d={`M${x} ${y}l${d} ${-h}h${f}l${-d} ${h}z`} fill={fill} />
      <path d={`M${x} ${y}l${d} ${-h}h${f}l${-d} ${h}z`} fill="#fff" opacity=".45" pointerEvents="none" />
      <path className="edge" d={`M${x + f} ${y}l${d} ${-h}v${f}l${-d} ${h}z`} fill={fill} />
      <image href={faceImage(b)} x={x} y={y} width={f} height={f} className="pixelated" />
      <rect className="edge" x={x} y={y} width={f} height={f} fill="none" />
      <text x={label.x} y={label.y} textAnchor={label.anchor} fill="rgb(var(--ink))" fontSize={L.font} fontWeight="700">
        {b.name}
      </text>
      <text x={label.x} y={label.y + L.font + 1} textAnchor={label.anchor} fill="rgb(var(--muted))" fontSize={L.font - 2} className="num">
        {compact ? b.shape.replaceAll(" ", "") : b.shape}
      </text>
    </g>
  );
}

function Skip({ b, L, compact, ...props }) {
  const from = place({ id: "enc", level: b.level }, L);
  const to = place({ id: "dec", level: b.level }, L);
  const y = from.y + from.f / 2;
  const x1 = from.cx + from.f / 2 + from.d + 5;
  const x2 = to.cx - to.f / 2 - 5;
  // Thickness is how far the field score falls when this one is cut.
  const w = 1.5 + Math.max(0, b.drop) * (compact ? 22 : 34);
  const size = 6 + w * 0.7;
  return (
    <g {...props}>
      <rect x={x1} y={y - 16} width={x2 - x1} height={32} fill="transparent" />
      <line className="skip" x1={x1} x2={x2 - size} y1={y} y2={y} strokeWidth={w} />
      <path className="skip tip" d={`M${x2 - size} ${y - size}L${x2} ${y}L${x2 - size} ${y + size}z`} />
      {!compact && (
        <text x={(x1 + x2) / 2} y={y - w / 2 - 7} textAnchor="middle" fill="rgb(var(--ink))" fontSize="17">
          Skip {b.skip}
        </text>
      )}
    </g>
  );
}

function flows(L, compact) {
  const at = Object.fromEntries(SOLIDS.map((b) => [b.id, place(b, L)]));
  const down = (a, b) => `M${a.cx} ${a.y + a.f + 5}L${b.cx + b.d / 2} ${b.y - b.d / 2 - 7}`;
  const up = (a, b) => `M${a.cx + a.d / 2} ${a.y - a.d / 2 - 5}L${b.cx} ${b.y + b.f + 7}`;
  const { input, enc1, enc5, bottleneck: neck, dec5, dec1, output } = at;
  const across = (a, b) => `M${a.cx + a.f / 2 + a.d + 5} ${a.y + a.f / 2}H${b.cx - b.f / 2 - 7}`;
  const midNeck = neck.y + neck.f / 2;
  const right = neck.cx + neck.f / 2 + neck.d + 5;
  return [
    compact ? down(input, enc1) : across(input, enc1),
    ...[1, 2, 3, 4].map((k) => down(at[`enc${k}`], at[`enc${k + 1}`])),
    `M${enc5.cx} ${enc5.y + enc5.f + 5}Q${enc5.cx} ${midNeck} ${neck.cx - neck.f / 2 - 7} ${midNeck}`,
    `M${right} ${midNeck}Q${dec5.cx} ${midNeck} ${dec5.cx} ${dec5.y + dec5.f + 7}`,
    ...[5, 4, 3, 2].map((k) => up(at[`dec${k}`], at[`dec${k - 1}`])),
    compact ? up(dec1, output) : across(dec1, output),
  ];
}

export default function NetworkDiagram({ selected, onSelect, compact = false, className }) {
  const L = compact ? COMPACT : WIDE;
  const tip = compact ? "tip-compact" : "tip-wide";
  return (
    <svg viewBox={`0 0 ${L.view.join(" ")}`} className={className} role="group" aria-label="U-Net diagram. Select a block to see what it does.">
      <defs>
        <marker id={tip} viewBox="0 0 8 8" refX="6" refY="4" markerWidth="7" markerHeight="7" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M0 0L8 4L0 8z" fill="rgb(var(--ink))" />
        </marker>
      </defs>
      {SKIPS.map((b) => <Skip key={b.id} b={b} L={L} compact={compact} {...button(b, selected, onSelect)} />)}
      {flows(L, compact).map((d) => <path key={d} d={d} className="flow" markerEnd={`url(#${tip})`} />)}
      {SOLIDS.map((b) => <Solid key={b.id} b={b} L={L} compact={compact} {...button(b, selected, onSelect)} />)}
    </svg>
  );
}
