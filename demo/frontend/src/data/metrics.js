// Scores derived from the pixel counts in measured.json, which
// demo/export_site_data.py writes and demo/check_consistency.py recounts from
// the shipped masks. Rows are the labelled class, columns the predicted one.
import measured from "./measured.json";

const sum = (a) => a.reduce((s, v) => s + v, 0);

export function score(cm) {
  const rows = cm.map(sum);
  const cols = cm.map((_, j) => sum(cm.map((r) => r[j])));
  const iou = cm.map((r, i) => r[i] / (rows[i] + cols[i] - r[i] || 1));
  return {
    accuracy: sum(cm.map((r, i) => r[i])) / sum(rows),
    iou,
    miou: sum(iou) / 3,
    recall: cm.map((r, i) => r[i] / (rows[i] || 1)),
    precision: cm.map((r, i) => r[i] / (cols[i] || 1)),
    share: rows.map((r) => r / sum(rows)),
  };
}

const unflatten = (c) => [c.slice(0, 3), c.slice(3, 6), c.slice(6, 9)];

export const confusion = unflatten(
  Object.values(measured.tileCounts).reduce((a, c) => a.map((v, i) => v + c[i])),
);
export const tuned = score(confusion);
export const base = score(measured.confusionBase);

// Best field score first; tiles with no labelled field have no score and go last.
export const tiles = Object.entries(measured.tileCounts)
  .map(([id, counts]) => {
    const s = score(unflatten(counts));
    return { id, accuracy: s.accuracy, fieldIou: s.share[1] > 0 ? s.iou[1] : null };
  })
  .sort((a, b) => (b.fieldIou ?? -1) - (a.fieldIou ?? -1));

// Field score with one skip connection zeroed; key 0 is all five zeroed.
export const cutSkip = Object.fromEntries(
  Object.entries(measured.ablation).map(([k, cm]) => [k, score(cm).iou[1]]),
);

export const totalParams = sum(Object.values(measured.params));
export const frozenParams = sum(
  Object.entries(measured.params).filter(([k]) => k.startsWith("enc")).map(([, v]) => v),
);

export const pct = (v, digits = 1) => `${(v * 100).toFixed(digits)}%`;
export const img = (path) => `${import.meta.env.BASE_URL}images/${path}.webp`;
