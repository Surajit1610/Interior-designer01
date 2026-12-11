export const timing = {
  hero: 0.9,
  text: 0.64,
  crossfade: 0.45,
  stagger: 0.09,
  ease: [0.22, 1, 0.36, 1] as const,
  gsapEase: "power3.out",
  showcase: {
    roomStart: "top bottom",
    roomEnd: "center 56%",
    detailStart: "top 96%",
    detailEnd: "top 56%",
    scrub: 0.25,
  },
};

// Disable the GSAP entrance and scroll effects independently of system preferences.
export const cinematicMotion = true;

