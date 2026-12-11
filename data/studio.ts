export const studio = {
  name: "FORMA Studio",
  email: "hello@formastudio.example",
  intro: "Residential and commercial interiors, from the first floor plan to the finishes.",
};

export const navigation = [
  ["Work", "#work"], ["Studio", "#studio"], ["Services", "#services"], ["Contact", "#contact"],
] as const;

export const projects = [
  { slug: "ivory", name: "The Ivory Residence", category: "Residential concept", image: "ivory", alt: "Curved linen sofa in a sunlit limestone living room", description: "Soft geometry and pale limestone give this family living room an easy rhythm. Low seating keeps the view open across the room." },
  { slug: "walnut", name: "The Walnut House", category: "Contemporary living concept", image: "walnut", alt: "Walnut kitchen with a pale stone island", description: "A solid stone island anchors a walnut kitchen designed around cooking, gathering and lingering over breakfast." },
  { slug: "stillwood", name: "Stillwood Retreat", category: "Residential retreat concept", image: "stillwood", alt: "Quiet oak interior overlooking a forest", description: "Deep oak reveals frame the trees and draw daylight across a pared-back living space." },
  { slug: "atelier", name: "The Atelier", category: "Commercial interior concept", image: "atelier", alt: "Boutique lounge with warm plaster and olive seating", description: "Textured plaster, amber lighting and generous seating give this hospitality concept the scale and ease of a living room." },
];

export const services = [
  { title: "Residential Interior Design", description: "Full-room and whole-home interiors built around your daily routines, with considered layouts, lighting, finishes and furnishings.", image: "residential", alt: "Soft linen bedroom with a walnut headboard" },
  { title: "Commercial Interior Design", description: "Hospitality, retail and workplace interiors that support how people move, meet and spend time in your space.", image: "commercial", alt: "Boutique lobby with an olive sofa and stone desk" },
  { title: "Space Planning and Renovation", description: "Rework circulation, room relationships and storage to make better use of the space you already have.", image: "renovation", alt: "Renovated apartment viewed through a plaster arch" },
  { title: "Furniture and Material Selection", description: "A considered palette of furniture, finishes, textiles and fixtures, selected for how they feel and wear over time.", image: "furniture", alt: "Timber lounge chair with cream upholstery and stone side table" },
  { title: "Design Consultation", description: "A focused session to work through a layout, compare finishes or establish a direction for your project.", image: "consultation", alt: "Fabric swatches and timber samples on a consultation table" },
];

export const process = [
  ["Discover", "We get to know your space, routines and priorities, and agree on a brief."],
  ["Concept", "We explore spatial layouts and develop a direction for light, materials and atmosphere."],
  ["Refine", "We resolve the details, from furniture and finishes to the drawings that guide execution."],
  ["Realize", "We coordinate the design through installation and review the space as it comes together."],
];

export const journal = [
  ["Designing with natural materials", "Start with the surfaces you touch most. A honed stone worktop or an oiled timber handle gives a room texture where you experience it every day."],
  ["A room that changes with the light", "Plan ambient, task and accent lighting separately. A low lamp beside a chair makes the same room feel very different after sunset."],
  ["Making space for what matters", "Leave one wall or corner unfilled. The objects you keep will have more presence, and the room can change as your routines do."],
];

