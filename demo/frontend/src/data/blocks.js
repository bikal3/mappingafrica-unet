// Every selectable part of the network diagram, in walking order.
import measured from "./measured.json";
import { cutSkip, tuned } from "./metrics";

const n = (v) => v.toLocaleString("en-US");
const CHANNELS = [64, 128, 256, 512, 1024];
const SIZES = [256, 128, 64, 32, 16];
const shape = (c, s) => `${n(c)} × ${s} × ${s}`;
const doubleConv = (from, to) => [
  `3×3 convolution, ${n(from)} → ${n(to)} channels`,
  `3×3 convolution, ${n(to)} → ${n(to)}`,
  "Batch norm and ReLU after each",
];

const ENCODER_TEXT = [
  "Works at full detail. On this tile its strongest maps still look like the photograph, with bare fields already lit up against the bush.",
  "Half the resolution, twice the channels. Some maps now pick out stripes and furrows inside a field instead of its brightness.",
  "Edges, tree rows and tracks separate out. The maps start to disagree with each other, which is the point: each one watches for something different.",
  "Mostly outlines and patches now. The curved tree line at the edge of the farmland stands out clearly.",
  "Each cell covers about 35 m of ground. Shapes are gone; what is left is roughly where the farmland is.",
];
const DECODER_TEXT = [
  "The first step back up. The dot and stripe patterns are a known side effect of learned upsampling, and later blocks smooth them away.",
  "Soft blobs of likely farmland, still without usable edges.",
  "Field shapes return, because encoder 3 hands its sharper maps straight across.",
  "Individual fields separate from each other and from the trees.",
  "Full resolution again. These 64 maps are all the final layer gets to see.",
];

const encoders = CHANNELS.map((c, i) => ({
  id: `enc${i + 1}`,
  name: `Encoder ${i + 1}`,
  role: "frozen",
  level: i,
  shape: shape(c, SIZES[i]),
  text: ENCODER_TEXT[i],
  ops: [...(i ? ["2×2 max pooling halves the image"] : []), ...doubleConv(i ? CHANNELS[i - 1] : 4, c)],
  input: i ? shape(CHANNELS[i - 1], SIZES[i - 1]) : shape(4, 256),
  channels: c,
}));

const decoders = [4, 3, 2, 1, 0].map((i, step) => ({
  id: `dec${i + 1}`,
  name: `Decoder ${i + 1}`,
  role: "trained",
  level: i,
  shape: shape(CHANNELS[i], SIZES[i]),
  text: DECODER_TEXT[step],
  ops: [
    `Upsample ×2, ${n(CHANNELS[i] * 2)} → ${n(CHANNELS[i])} channels`,
    `Join encoder ${i + 1}: ${n(CHANNELS[i])} + ${n(CHANNELS[i])} channels`,
    ...doubleConv(CHANNELS[i] * 2, CHANNELS[i]),
  ],
  input: `${shape(CHANNELS[i] * 2, SIZES[i] / 2)}, plus skip ${i + 1}`,
  channels: CHANNELS[i],
}));

const SKIP_TEXT = [
  "The one the network leans on most. It carries full-resolution detail that nothing below can rebuild.",
  "Nearly as important as the first. Together the top two carry most of the outline.",
  "Helps, but the network copes without it. The ragged edges show what it was smoothing.",
  "A small loss: fields shrink a little.",
  "Cutting this one changes almost nothing. The score even rises slightly.",
];

const skips = CHANNELS.map((c, i) => ({
  id: `skip${i + 1}`,
  name: `Skip connection ${i + 1}`,
  role: "frozen",
  level: i,
  skip: i + 1,
  shape: shape(c, SIZES[i]),
  text: SKIP_TEXT[i],
  drop: tuned.iou[1] - cutSkip[i + 1],
}));

export const BLOCKS = [
  {
    id: "input", name: "Satellite tile", role: "plain", level: 0, shape: shape(4, 256),
    text: "One tile of Zambia, about 550 m across, in four bands: red, green, blue and near infrared. Each band is stretched to run from 0 to 1.",
  },
  ...encoders,
  {
    id: "bottleneck", name: "Bottleneck", role: "neck", level: 5, shape: shape(2048, 8), channels: 2048,
    text: "The whole tile squeezed into an 8 × 8 grid, each cell about 70 m wide. It is the smallest image and the largest block: nearly half of all the network's weights sit here.",
    ops: ["2×2 max pooling halves the image", ...doubleConv(1024, 2048)],
    input: shape(1024, 16),
  },
  ...decoders,
  {
    id: "output", name: "Field map", role: "plain", level: 0, shape: shape(3, 256),
    text: "Three scores for every pixel: non-field, field interior, field boundary. The highest wins. In practice boundary never does.",
    ops: ["1×1 convolution, 64 → 3 channels", "Pick the highest score per pixel"],
    input: shape(64, 256),
  },
  ...skips,
].map((b) => ({ ...b, params: measured.params[b.id === "output" ? "final" : b.id] }));
