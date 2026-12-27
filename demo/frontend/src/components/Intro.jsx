import { useState } from "react";
import { img, pct, tuned } from "../data/metrics";
import measured from "../data/measured.json";
import { CLASS_LEGEND } from "../data/project";

const n = (v) => v.toLocaleString("en-US");

export function Hero() {
  const [lens, setLens] = useState({ x: 60, y: 62 });
  const move = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    setLens({ x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100 });
  };
  return (
    <header id="top" className="bg-band">
      <div className="wrap grid items-center gap-12 pb-16 pt-28 md:grid-cols-2 md:pb-20">
        <div>
          <h1>Drawing Zambia’s fields from orbit</h1>
          <p className="mt-7 max-w-[32rem]">
            A neural network learned what crop fields look like across Africa, then practised on 500 satellite
            tiles of Zambia. Give it a new tile and it marks, pixel by pixel, what is farmland.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a className="plain btn btn-solid" href="#architecture">See how it works</a>
            <a className="plain btn btn-line" href="https://github.com/bikal3/mappingafrica-unet">Code on GitHub</a>
          </div>
          <p className="small mt-6">By Bikal Shrestha</p>
        </div>
        <figure className="mx-auto w-full max-w-[33rem]">
          <div className="relative aspect-square cursor-crosshair touch-pan-y overflow-hidden" onPointerMove={move} onPointerDown={move}>
            <img src={img(`satellite/${measured.tile}`)} alt="Satellite tile of pale ploughed fields beside dark bush" className="absolute inset-0 h-full w-full" />
            <img src={img(`predictions/${measured.tile}`)} alt="The network's map of the same tile, fields in green" className="absolute inset-0 h-full w-full" style={{ clipPath: `circle(25% at ${lens.x}% ${lens.y}%)` }} />
            <span className="pointer-events-none absolute aspect-square w-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-lg" style={{ left: `${lens.x}%`, top: `${lens.y}%` }} />
          </div>
          <figcaption className="small mt-3">
            August 2021, about 550 m across. Move the lens: outside is the satellite, inside is the network, with fields in green.
          </figcaption>
        </figure>
      </div>
    </header>
  );
}

// The tile locations draw the continent on their own, so no base map is needed.
const dots = (pts) => pts.map(([x, y]) => `M${x} ${-y}h0`).join("");

export function Problem() {
  return (
    <section id="problem" className="section">
      <div className="wrap grid items-center gap-12 md:grid-cols-2">
        <div>
          <h2>A model for a continent, tuned for one country</h2>
          <p className="mt-6">
            Half the whole fields labelled in the test tiles are under {measured.medianFieldHa.toFixed(1)} hectares,
            smaller than a football pitch. Seen from space they blur into each other, and into bare soil and bush.
          </p>
          <p className="mt-4">
            The base network learned from {n(measured.baseTrainTiles)} labelled tiles in {measured.baseCountries} countries.
            This project takes that network, keeps the part that reads the image, and retrains the part that draws the
            map on Zambia alone.
          </p>
        </div>
        <figure>
          <svg viewBox="-18.5 -18.5 68 54" className="w-full" role="img" aria-label="Map of tile locations across sub-Saharan Africa, with the fine-tuning tiles clustered in Zambia" strokeLinecap="round" fill="none">
            <path d={dots(measured.basePoints)} stroke="rgb(var(--muted))" strokeOpacity=".6" strokeWidth=".45" />
            <path d={dots(measured.tunePoints)} stroke="rgb(var(--trained))" strokeWidth=".55" />
          </svg>
          <figcaption className="small mt-3 flex flex-wrap gap-x-6 gap-y-1">
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-muted/60" />Base training tiles</span>
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-trained" />Fine-tuning tiles, Zambia</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

const LAYERS = [
  ["bands/0", "Red", "Bare soil is bright"],
  ["bands/1", "Green", "Close to red in the dry season"],
  ["bands/2", "Blue", "The darkest band"],
  ["bands/3", "Near infrared", "Living plants reflect strongly"],
];
const STEPS = [
  ["Scale each band", "Every band of every tile is stretched to run from 0 to 1, so a dark tile and a bright one become comparable."],
  ["Turn and flip", "Training tiles are randomly flipped and rotated by up to 10°. Test tiles are left alone."],
  ["Split by tile", "500 tiles to train, 100 to validate, 50 to test. No test location was used in training."],
];

export function Data() {
  return (
    <section id="data" className="section bg-band">
      <div className="wrap">
        <h2>Four bands in, three classes out</h2>
        <p className="prose-col mt-6">
          The network receives four views of the same ground and is trained to match a label that sorts every pixel
          into one of three classes.
        </p>
        <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
          {LAYERS.map(([src, name, note]) => (
            <div key={src}>
              <img src={img(src)} alt={`${name} band of the example tile`} loading="lazy" className="aspect-square w-full" />
              <p className="mt-3 font-bold leading-tight">{name}</p>
              <p className="small mt-1">{note}</p>
            </div>
          ))}
          <div>
            <img src={img(`labels/${measured.tile}`)} alt="Label for the example tile: green fields with thin blue boundaries" loading="lazy" className="pixelated aspect-square w-full" />
            <p className="mt-3 font-bold leading-tight">Label</p>
            <p className="small mt-1">What the network should draw</p>
          </div>
        </div>

        <h3 className="mt-16">What the test pixels are</h3>
        <div className="mt-4 flex h-7 gap-0.5" aria-hidden="true">
          {CLASS_LEGEND.map((c) => <span key={c.id} style={{ background: c.color, flexGrow: tuned.share[c.id] }} />)}
        </div>
        <dl className="mt-4 grid gap-5 sm:grid-cols-3">
          {CLASS_LEGEND.map((c) => (
            <div key={c.id}>
              <dt className="flex items-center gap-2 font-bold">
                <span className="h-3.5 w-3.5" style={{ background: c.color }} />{c.name}, {pct(tuned.share[c.id])}
              </dt>
              <dd className="small mt-1">{c.desc}</dd>
            </div>
          ))}
        </dl>

        <ol className="mt-16 grid gap-8 md:grid-cols-3">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="border-t-2 border-ink pt-4">
              <h3 className="text-xl">{i + 1}. {t}</h3>
              <p className="mt-2 text-base leading-normal">{d}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
