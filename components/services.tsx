"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { PublicServiceCard } from "../features/content/model";
import { timing } from "../data/motion";
import { Visual } from "./visual";

export function Services({ services, detailLinks }: { services: PublicServiceCard[]; detailLinks: boolean }) {
  const [selection, setSelected] = useState<string>();
  const [preview, setPreview] = useState<string>();
  const reduced = useReducedMotion();
  const selected = services.find((item) => item.slug === selection) ?? services[0];
  if (!selected) return null;
  const service = services.find((item) => item.slug === preview) ?? selected;

  return <section className="services band" id="services" aria-labelledby="services-title">
    <div className="wrap">
      <h2 id="services-title">Services</h2>
      <div className="services-grid">
        <div className="services-list" onPointerLeave={() => setPreview(undefined)}>
          {services.map(({ slug, title, description, image, isDemo }, index) => <div key={slug} className="service-row">
            <h3><button type="button" onPointerEnter={(event) => { if (event.pointerType === "mouse") setPreview(slug); }} onClick={() => { setSelected(slug); setPreview(undefined); }} aria-expanded={selected.slug === slug} aria-controls={`service-${index}`}>
              <span className="eyebrow">{String(index + 1).padStart(2, "0")}</span><span>{title}</span><ArrowUpRight size={19} />
            </button></h3>
            <div id={`service-${index}`} hidden={selected.slug !== slug}>
              <p>{description}</p>
              {detailLinks && <Link className="service-detail-link" href={`/services/${slug}`}>Service details</Link>}
              {selected.slug === slug && image && <figure className="service-inline"><Visual image={image.src} alt={image.alt} sizes="(max-width: 760px) 90vw, 1px" />{isDemo && <figcaption>Service visualization</figcaption>}</figure>}
            </div>
          </div>)}
        </div>
        {service.image && <figure className="service-media">
          <div className="service-stage">
            <AnimatePresence initial={false}>
              <motion.div className="service-image" key={service.slug} initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : timing.crossfade, ease: timing.ease }}>
                <Visual image={service.image.src} alt={service.image.alt} sizes="(max-width: 760px) 1px, 44vw" />
              </motion.div>
            </AnimatePresence>
          </div>
          {service.isDemo && <figcaption>Service visualization</figcaption>}
        </figure>}
      </div>
    </div>
  </section>;
}

