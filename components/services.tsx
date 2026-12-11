"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { services } from "../data/studio";
import { timing } from "../data/motion";
import { Visual } from "./visual";

export function Services() {
  const [selected, setSelected] = useState(0);
  const [preview, setPreview] = useState<number | null>(null);
  const reduced = useReducedMotion();
  const active = preview ?? selected;
  const service = services[active];

  return <section className="services band" id="services" aria-labelledby="services-title">
    <div className="wrap">
      <h2 id="services-title">Services</h2>
      <div className="services-grid">
        <div className="services-list" onPointerLeave={() => setPreview(null)}>
          {services.map(({ title, description, image, alt }, index) => <div key={title} className="service-row">
            <h3><button type="button" onPointerEnter={(event) => { if (event.pointerType === "mouse") setPreview(index); }} onClick={() => { setSelected(index); setPreview(null); }} aria-expanded={selected === index} aria-controls={`service-${index}`}>
              <span className="eyebrow">{String(index + 1).padStart(2, "0")}</span><span>{title}</span><ArrowUpRight size={19} />
            </button></h3>
            <div id={`service-${index}`} hidden={selected !== index}>
              <p>{description}</p>
              {selected === index && <figure className="service-inline"><Visual image={image} alt={alt} sizes="(max-width: 760px) 90vw, 1px" /><figcaption>Service visualization</figcaption></figure>}
            </div>
          </div>)}
        </div>
        <figure className="service-media">
          <div className="service-stage">
            <AnimatePresence initial={false}>
              <motion.div className="service-image" key={service.image} initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : timing.crossfade, ease: timing.ease }}>
                <Visual image={service.image} alt={service.alt} sizes="(max-width: 760px) 1px, 44vw" />
              </motion.div>
            </AnimatePresence>
          </div>
          <figcaption>Service visualization</figcaption>
        </figure>
      </div>
    </div>
  </section>;
}

