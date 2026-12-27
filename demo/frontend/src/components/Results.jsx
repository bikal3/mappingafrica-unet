import { base, confusion, pct, tuned } from "../data/metrics";
import measured from "../data/measured.json";
import { CLASS_LEGEND, EPOCHS, TRAINING_METRICS as T } from "../data/project";
import { Bar, LossChart } from "./Charts";

function Table({ head, rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-base">
        <thead><tr className="border-b-2 border-ink">{head.map((h) => <th key={h} className="py-2 pr-4 font-bold">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r[0]} className="border-b border-line">{r.map((c, i) => <td key={i} className="py-2 pr-4">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

const FIXES = [
  "It gave the average score, 43.3%, without saying that one of the three classes scores zero. The boundary class is never predicted.",
  "It had no comparison. Accuracy now sits next to the base network and to the simplest possible guess.",
  "It listed 4,005 training images. That was every image file; the base network trained on 3,203 of them.",
  "It said “5+” countries. The base training tiles cover 35.",
  "The network drawing left the bottleneck unconnected, ran a line through the decoder and drew every block the same size.",
];

export default function Results() {
  const best = T.valMiou.indexOf(Math.max(...T.valMiou));
  return (
    <section id="results" className="section">
      <div className="wrap">
        <h2>It finds the farmland, not the edges</h2>
        <p className="prose-col mt-6">
          On 50 test tiles it labels {pct(tuned.accuracy)} of pixels correctly. That sounds better than it is:
          calling everything non-field would already score {pct(tuned.share[0])}. Scoring each class separately
          says more.
        </p>

        <div className="mt-12 grid gap-14 md:grid-cols-2">
          <div>
            <h3>Score by class</h3>
            <p className="small mt-2">Overlap with the label (IoU), from 0 to 1, higher is better</p>
            {CLASS_LEGEND.map((c) => (
              <div key={c.id} className="mt-5">
                <p className="mb-1.5 font-bold">{c.name}</p>
                <div className="space-y-1">
                  <Bar label="Base" value={base.iou[c.id]} color="before" />
                  <Bar label="Fine-tuned" value={tuned.iou[c.id]} color="trained" />
                </div>
              </div>
            ))}
            <p className="small mt-5">
              Averaged over the three classes: {pct(base.miou)} before fine-tuning, {pct(tuned.miou)} after.
            </p>
          </div>

          <div>
            <h3>Where it falls short</h3>
            <div className="mt-5 space-y-5">
              {[
                ["It never draws a boundary.", `Across 3.3 million test pixels it never gave “boundary” more than a ${pct(measured.maxBoundaryProb, 0)} chance. Boundaries are ${pct(tuned.share[2])} of pixels, and the loss gave them no extra weight, so ignoring them cost little.`],
                ["It became more cautious.", `The base network found ${pct(base.recall[1], 0)} of field pixels; after fine-tuning it finds ${pct(tuned.recall[1], 0)}. In exchange, when it says “field” it is right ${pct(tuned.precision[1], 0)} of the time instead of ${pct(base.precision[1], 0)}.`],
                ["The field score barely moved.", `It went from ${base.iou[1].toFixed(3)} to ${tuned.iou[1].toFixed(3)}. Most of the gain is in recognising land that is not farmed.`],
              ].map(([t, d]) => (
                <p key={t} className="border-l-2 border-neck pl-4"><strong>{t}</strong> {d}</p>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-20 grid gap-14 md:grid-cols-2">
          <div>
            <h3>Where each pixel went</h3>
            <p className="small mb-4 mt-2">Each row is a class in the label; the columns are what the network called it</p>
            <Table
              head={["Label", "Non-field", "Interior", "Boundary"]}
              rows={confusion.map((r, i) => [CLASS_LEGEND[i].name, ...r.map((v) => pct(v / r.reduce((a, b) => a + b), 0))])}
            />
          </div>
          <div>
            <h3>Training</h3>
            <p className="small mb-4 mt-2">Cross-entropy loss by pass over the 500 tiles, lower is better</p>
            <LossChart
              epochs={EPOCHS}
              ticks={[0.4, 0.45, 0.5, 0.55, 0.6]}
              series={[
                { name: "Training", values: T.trainLoss, color: "trained" },
                { name: "Validation", values: T.valLoss, color: "before" },
              ]}
            />
          </div>
        </div>

        <div className="mt-16 divide-y divide-line border-y border-line">
          <details className="py-4">
            <summary className="cursor-pointer font-serif text-xl">Every epoch in numbers</summary>
            <p className="my-4 max-w-[38rem]">
              The validation class average hardly changed: {pct(T.valMiou[0])} after the first pass, {pct(T.valMiou[best])} at
              its best in epoch {EPOCHS[best]}, {pct(T.valMiou.at(-1))} at the end.
            </p>
            <Table
              head={["Epoch", "Training loss", "Validation loss", "Pixel accuracy", "Class average"]}
              rows={EPOCHS.map((e, i) => [e, T.trainLoss[i].toFixed(4), T.valLoss[i].toFixed(4), pct(T.valAcc[i], 2), pct(T.valMiou[i], 2)])}
            />
          </details>
          <details className="py-4">
            <summary className="cursor-pointer font-serif text-xl">What changed from the first version of this page</summary>
            <ul className="mt-4 max-w-[44rem] list-disc space-y-2 pl-5">{FIXES.map((f) => <li key={f}>{f}</li>)}</ul>
          </details>
        </div>
      </div>
    </section>
  );
}
