import { useState } from "react";
import { img, pct, tiles } from "../data/metrics";
import { CLASS_LEGEND } from "../data/project";

const OVERLAYS = [["predictions", "Network"], ["labels", "Label"]];
const scored = tiles.filter((t) => t.fieldIou !== null).length;

export default function Compare() {
  const [tile, setTile] = useState(tiles[0]);
  const [overlay, setOverlay] = useState("predictions");
  const [cut, setCut] = useState(50);

  return (
    <section id="compare" className="section bg-band">
      <div className="wrap grid items-start gap-12 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <h2>Compare them yourself</h2>
          <p className="mt-6">
            All 50 test tiles, from the best field score to the worst. The last {tiles.length - scored} have no labelled
            fields, so anything green there is a false alarm.
          </p>
          <div className="mt-7 grid grid-cols-10 gap-1">
            {tiles.map((t, i) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTile(t)}
                aria-pressed={t.id === tile.id}
                aria-label={`Tile ${i + 1}, ${t.fieldIou === null ? "no labelled fields" : `field score ${t.fieldIou.toFixed(2)}`}`}
                className={`aspect-square ${t.id === tile.id ? "outline outline-[3px] outline-offset-1 outline-ink" : "hover:opacity-75"}`}
              >
                <img src={img(`satellite/${t.id}`)} alt="" loading="lazy" className="h-full w-full" />
              </button>
            ))}
          </div>
          <dl className="mt-8 border-t-2 border-ink pt-4">
            <div className="flex justify-between gap-4"><dt className="text-muted">Tile</dt><dd>{tile.id.replace("_", ", ")}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">Pixels correct</dt><dd>{pct(tile.accuracy)}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">Field score (IoU)</dt><dd>{tile.fieldIou === null ? "no fields here" : tile.fieldIou.toFixed(2)}</dd></div>
          </dl>
        </div>

        <div>
          <div className="mb-3 flex items-end justify-between gap-4">
            <span className="font-bold">Satellite</span>
            <fieldset className="flex border border-ink">
              <legend className="sr-only">Compare the satellite image with</legend>
              {OVERLAYS.map(([key, label]) => (
                <label key={key} className={`cursor-pointer px-4 py-1 text-base has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ${overlay === key ? "bg-ink text-paper" : ""}`}>
                  <input type="radio" name="overlay" className="sr-only" checked={overlay === key} onChange={() => setOverlay(key)} />
                  {label}
                </label>
              ))}
            </fieldset>
          </div>
          <div className="relative aspect-square overflow-hidden">
            <img src={img(`satellite/${tile.id}`)} alt={`Satellite tile ${tile.id}`} className="absolute inset-0 h-full w-full" />
            <img src={img(`${overlay}/${tile.id}`)} alt={`${overlay === "labels" ? "Label" : "Network prediction"} for ${tile.id}`} className="pixelated absolute inset-0 h-full w-full" style={{ clipPath: `inset(0 0 0 ${cut}%)` }} />
            <span className="absolute inset-y-0 w-[3px] -translate-x-1/2 bg-white shadow" style={{ left: `${cut}%` }} />
            {/* The range input covers the image, so dragging anywhere moves the divider. */}
            <input type="range" min="0" max="100" value={cut} onChange={(e) => setCut(+e.target.value)} aria-label="Divider between satellite image and map" className="peer absolute inset-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0" />
            <span className="pointer-events-none absolute top-1/2 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-[#1b2a20] shadow peer-focus-visible:outline peer-focus-visible:outline-4 peer-focus-visible:outline-[#1b2a20]" style={{ left: `${cut}%` }} aria-hidden="true">↔</span>
          </div>
          <ul className="small mt-3 flex flex-wrap gap-x-6 gap-y-1">
            {CLASS_LEGEND.map((c) => (
              <li key={c.id} className="flex items-center gap-2"><span className="h-3 w-3" style={{ background: c.color }} />{c.name}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
