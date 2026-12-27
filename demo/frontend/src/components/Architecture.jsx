import { useRef, useState } from "react";
import { BLOCKS } from "../data/blocks";
import { cutSkip, frozenParams, img, pct, totalParams, tuned } from "../data/metrics";
import measured from "../data/measured.json";
import NetworkDiagram from "./NetworkDiagram";
import { Bar } from "./Charts";

const n = (v) => v.toLocaleString("en-US");
const millions = (v) => `${(v / 1e6).toFixed(1)} million`;
const STATUS = {
  frozen: "Kept as it was in fine-tuning",
  neck: "Retrained on Zambia",
  trained: "Retrained on Zambia",
};

function Pictures({ items, caption }) {
  return (
    <figure className="mt-5">
      <div className={`grid gap-2 ${items.length === 2 ? "grid-cols-2" : "grid-cols-4"}`}>
        {items.map(({ src, label }) => (
          <div key={src}>
            <img src={src} alt={label ?? ""} className="pixelated aspect-square w-full" />
            {label && <p className="small mt-1">{label}</p>}
          </div>
        ))}
      </div>
      {caption && <figcaption className="small mt-2">{caption}</figcaption>}
    </figure>
  );
}

function blockPictures(b) {
  if (b.id === "input") {
    return { items: ["Red", "Green", "Blue", "Infrared"].map((label, i) => ({ src: img(`bands/${i}`), label })) };
  }
  if (b.id === "output") {
    return {
      items: [
        { src: img(`predictions/${measured.tile}`), label: "Network" },
        { src: img(`labels/${measured.tile}`), label: "Label, boundaries in blue" },
      ],
    };
  }
  if (b.skip) {
    return {
      items: [
        { src: img(`predictions/${measured.tile}`), label: "All skips on" },
        { src: img(`ablation/skip${b.skip}`), label: `Skip ${b.skip} cut` },
      ],
    };
  }
  return {
    items: [0, 1, 2, 3].map((i) => ({ src: img(`activations/${b.id}_${i}`) })),
    caption: `What it sees: 4 of its ${n(b.channels)} channels, the ones that vary most on this tile. Lighter is stronger.`,
  };
}

function Details({ b }) {
  const facts = b.skip
    ? [
        ["Carries", b.shape],
        ["Field score, all skips on", tuned.iou[1].toFixed(2)],
        [`Field score, skip ${b.skip} cut`, cutSkip[b.skip].toFixed(2)],
      ]
    : [
        b.input && ["Input", b.input],
        ["Output", b.shape],
        b.params && ["Weights", `${n(b.params)} (${b.params / totalParams < 0.001 ? "under 0.1%" : pct(b.params / totalParams)})`],
      ].filter(Boolean);

  return (
    <div aria-live="polite">
      <h3>{b.name}</h3>
      {STATUS[b.role] && !b.skip && (
        <p className="mt-2 flex items-center gap-2 text-base">
          <span className="h-3 w-3 shrink-0" style={{ background: `rgb(var(--${b.role}))` }} />
          {STATUS[b.role]}
        </p>
      )}
      <p className="mt-3">{b.text}</p>
      <Pictures {...blockPictures(b)} />
      {b.ops && (
        <ul className="mt-5 list-disc space-y-1 pl-5 text-base leading-snug">
          {b.ops.map((o) => <li key={o}>{o}</li>)}
        </ul>
      )}
      <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1 text-base leading-snug">
        {facts.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function Architecture() {
  const [selected, setSelected] = useState("bottleneck");
  const panel = useRef(null);
  const index = BLOCKS.findIndex((b) => b.id === selected);
  const step = (by) => setSelected(BLOCKS[(index + by + BLOCKS.length) % BLOCKS.length].id);
  // On a phone the details sit below the drawing, so bring them into view.
  const selectAndShow = (id) => {
    setSelected(id);
    panel.current?.scrollIntoView({ block: "start" });
  };

  return (
    <section id="architecture" className="section">
      <div className="wrap">
        <h2>Down to a summary, back up to a map</h2>
        <p className="prose-col mt-6">
          A U-Net shrinks the image step by step to work out what is there, then enlarges it again to
          say where. Skip connections carry the fine detail straight across. The pictures on the blocks
          are the network's own, for one test tile. Select any block or skip to see what it does.
        </p>
      </div>

      <div className="wrap mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
        <div>
          <NetworkDiagram selected={selected} onSelect={setSelected} className="hidden w-full sm:block" />
          <NetworkDiagram selected={selected} onSelect={selectAndShow} compact className="w-full sm:hidden" />
          <ul className="small mt-4 flex flex-wrap gap-x-6 gap-y-1">
            {[["frozen", "Encoder, kept"], ["neck", "Bottleneck, retrained"], ["trained", "Decoder, retrained"]].map(([c, t]) => (
              <li key={c} className="flex items-center gap-2">
                <span className="h-3 w-3" style={{ background: `rgb(var(--${c}))` }} />{t}
              </li>
            ))}
            <li>A thicker skip matters more to the result</li>
          </ul>
        </div>

        <div ref={panel} className="scroll-mt-16 border-t-2 border-ink pt-5">
          <div className="mb-5 flex items-center justify-between gap-3">
            <button type="button" className="btn btn-line !px-3 !py-1.5 !text-base" onClick={() => step(-1)}>Back</button>
            <span className="small num">{index + 1} of {BLOCKS.length}</span>
            <button type="button" className="btn btn-solid !px-3 !py-1.5 !text-base" onClick={() => step(1)}>Next step</button>
          </div>
          <Details b={BLOCKS[index]} />
        </div>
      </div>

      <div className="wrap mt-20 grid gap-14 md:grid-cols-2">
        <div>
          <h3>What fine-tuning changed</h3>
          <div
            className="mt-5 flex h-6 gap-0.5"
            role="img"
            aria-label={`Share of weights: encoder ${pct(frozenParams / totalParams, 0)}, bottleneck ${pct(measured.params.bottleneck / totalParams, 0)}, decoder and output ${pct(1 - (frozenParams + measured.params.bottleneck) / totalParams, 0)}`}
          >
            <span className="bg-frozen" style={{ flexGrow: frozenParams }} />
            <span className="bg-neck" style={{ flexGrow: measured.params.bottleneck }} />
            <span className="bg-trained" style={{ flexGrow: totalParams - frozenParams - measured.params.bottleneck }} />
          </div>
          <p className="mt-5">
            The network has {millions(totalParams)} weights. The encoder's {millions(frozenParams)} stayed
            fixed; the other {millions(totalParams - frozenParams)} were retrained on 500 Zambian tiles,
            for 10 passes, with the Adam optimiser, a learning rate of 0.0001 and cross-entropy loss.
          </p>
          <p className="mt-4">
            The encoder was not perfectly still. Its batch-norm layers keep running averages, and those
            shifted to Zambian imagery during training.
          </p>
        </div>
        <div>
          <h3>What it leans on</h3>
          <p className="small mt-2">Field score (IoU) on the test tiles with a skip set to zero, no retraining</p>
          <div className="mt-4 space-y-2">
            <Bar label="All on" value={tuned.iou[1]} color="trained" />
            {[1, 2, 3, 4, 5].map((k) => <Bar key={k} label={`Skip ${k} cut`} value={cutSkip[k]} color="frozen" />)}
            <Bar label="All cut" value={cutSkip[0]} color="frozen" />
          </div>
          <p className="mt-5">
            With every skip cut, it labels all 50 tiles as non-field. The deep path alone finds nothing.
          </p>
        </div>
      </div>
    </section>
  );
}
