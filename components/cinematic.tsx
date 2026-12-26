"use client";

import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { cinematicMotion, timing } from "../data/motion";

export function Cinematic() {
  useEffect(() => {
    if (!cinematicMotion) return;
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.timeline({ defaults: { ease: timing.gsapEase } })
        .from(".hero-image", { scale: 1.028, duration: timing.hero })
        .from(".hero-line > span", { yPercent: 23, opacity: 0.75, duration: timing.text, stagger: timing.stagger }, 0.08)
        .from(".hero-enter", { y: 8, opacity: 0.7, duration: 0.46, stagger: timing.stagger }, 0.18);
    });
    media.add("(min-width: 761px) and (prefers-reduced-motion: no-preference)", () => {
      if (!document.querySelector(".signature-frame img")) return;
      gsap.fromTo(".signature-frame img", { scale: 1.1 }, {
        scale: 1,
        ease: "none",
        scrollTrigger: {
          trigger: ".signature-frame",
          start: timing.showcase.roomStart,
          end: timing.showcase.roomEnd,
          scrub: timing.showcase.scrub,
        },
      });

      if (!document.querySelector(".signature-detail")) return;
      gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: ".signature-detail",
          start: timing.showcase.detailStart,
          end: timing.showcase.detailEnd,
          scrub: timing.showcase.scrub,
        },
      })
        .fromTo(".signature-detail .visual", { clipPath: "inset(0% 0% 22% 0%)", y: 24 }, { clipPath: "inset(0% 0% 0% 0%)", y: 0, duration: 1 }, 0)
        .from(".signature-detail figcaption", { y: 8, opacity: 0.7, duration: 0.55 }, 0.45);
    });
    return () => media.revert();
  }, []);

  return null;
}

