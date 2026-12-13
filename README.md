# FORMA Studio

A single-page Next.js App Router portfolio for a fictional interior and spatial design studio.

## Run locally

Requires Node.js 20.9 or newer.

```sh
npm ci
npm run dev
```

Open [the local homepage](http://localhost:3000). Use `npm run build` for the production build and `npm start` to preview it.

## Edit the homepage

| Change | Location |
| --- | --- |
| Section layout, editorial copy and image placement | `app/page.tsx` |
| Studio email, navigation, projects, services, process and journal entries | `data/studio.ts` |
| Palette, spacing, type scale, breakpoints and focus styles | `app/globals.css` |
| Cormorant Garamond and Manrope | `app/layout.tsx`, loaded with `next/font` |
| Project and studio concept imagery | `public/images/` and the image names in `data/studio.ts` or `app/page.tsx` |
| Cinematic duration, easing, stagger and showcase scroll range | `data/motion.ts` and `components/cinematic.tsx` |
| Inquiry fields and validation | `components/inquiry.tsx` |

The homepage renders most editorial sections on the server. Tailwind CSS v4 supplies the base layer, and authored CSS defines the editorial layouts and semantic color variables. Next Image serves responsive sizes from local WebP files. GSAP and ScrollTrigger animate the hero and the transition from Stillwood’s room view to its window detail. Motion for React crossfades the desktop service imagery. Lucide supplies directional and menu icons.

Set `cinematicMotion` to `false` in `data/motion.ts` to turn off the GSAP entrance and scroll effects. System reduced motion also removes service animation, CSS transitions and smooth anchor scrolling. The portfolio leads with The Ivory Residence and moves into a compact project index. The project index uses two columns at tablet widths and one on narrow phones. Mobile uses a native dialog menu, places the selected service image inside its expanded row and presents Stillwood as a static image sequence.

## Inquiry integration

The demo validates input in the browser without sending or saving entries. To connect a service, replace the demo validation handler with an asynchronous submit handler and use the existing field names. Validate again on the server. Show a delivery confirmation only after a successful response and preserve input on errors. Adjust the budget choices and currency for the studio’s market.

## Concept imagery

The built-in ImageGen tool created the concept visualizations. The originals were converted to WebP, with three contact sheets cropped into individual frames. Replace these assets and the example email when studio material becomes available. The studio image is a workspace visualization. The Before & After section uses `public/images/ivory-before.webp` and `public/images/ivory.webp` as a labeled concept pair. Replace both with matched project photographs when available.

### ImageGen prompts

1. Use case photorealistic-natural. Hero photograph for FORMA interior architecture website. Wide landscape 3:2. Editorial architectural photography, sprawling refined Mediterranean contemporary living room, large arched openings and garden on right, olive branches, buttery warm lime plaster, dark walnut ceiling beams, cream low linen sofa, oval dark oak coffee table, hand thrown ceramic vessels, golden late afternoon light coming in strongly from right. Camera eye level wide architectural lens, straight quiet lines. Left half is largely calm darker plaster and subdued foreground allowing white website headline. Strong sculptural perspective. Warm earth tones and true realism, no people, no text, no graphics.
2. Use case photorealistic-natural. A 2 by 2 contact sheet, exact edge to edge rectangular quadrants, zero gap, no white lines, no framing, no text. Four separate editorial architectural photographs for a luxury interiors portfolio. Top left: Ivory Residence, sun-filled sculptural cream living room with low curved textured sofa and limestone columns, wide window. Top right: Walnut House, walnut cabinetry and broad travertine kitchen island, low pendants and morning light. Bottom left: Stillwood Retreat, minimalist moody living space with deep oak window reveals, forest view, handmade furniture and fireside seating. Bottom right: The Atelier, a modern residential-feeling boutique hotel lounge with terracotta walls, olive seating and amber light. Natural texture, subdued premium color, straight perspectives. Each exact quadrant is an independent usable photo with no text.
3. Use case photorealistic-natural. Wide landscape editorial photograph of Stillwood Retreat, quiet minimalist retreat living room in a forest with floor-to-ceiling oak-framed vista, forest at the back and right, low linen sofa, coffee table carved from thick dark walnut, cool shaded forest greens counterbalanced by pale stone and dark oak. Calm architectural photography and soft overcast daylight, no text or people. Broad panoramic composition.
4. Use case photorealistic-natural. 2 by 2 contact sheet with exact edge-to-edge rectangular quadrants, no gutters, no border, no text. Four independent usable architectural editorial photographs. Top left: cropped detail of a hand thrown dark ceramic vase with flowering branches on a stone ledge, light and shadows on warm plaster. Top right: warm oak studio desk with layout drawings and square stone material samples, no people. Bottom left: close photograph of warm natural linen draped over honed travertine and brushed wood. Bottom right: sunlit walnut atelier workspace with table, pinboard and fabric samples, no people. Very warm nuanced natural daylight. No writing, no logos.
5. Use case photorealistic-natural. 2 by 2 contact sheet with exact edge-to-edge rectangular quadrants, no gutters or borders. Four independent professional architectural editorial pictures. Top left: a beautifully composed cream residential bedroom in natural daylight with walnut headboard and linen. Top right: high end commercial boutique lobby with a veined stone desk and dark olive seating. Bottom left: contemporary renovated apartment looking through a graceful plaster arch into a bright living room. Bottom right: bespoke solid timber lounge chair and stone side table with cream upholstery, bathed in soft sunlight. Quiet luxury, tonal natural texture, no text or people.
6. Use case photorealistic-natural. FORMA architectural editorial detail photograph, landscape composition. View from just inside a contemporary minimalist oak forest retreat. Close architectural composition of a large deep oak window ledge, charcoal hand-thrown bowl and wool throw, weathered pale stone floor and soft evergreen forest beyond. Quiet sculptural framing, diffuse morning light and true textures. No people, no text.

7. Use case photorealistic-natural. Landscape architectural editorial photograph of an interior design consultation table with two chairs, light linen curtain, unmarked small fabric swatches, layered oak stain samples and a lamp on walnut tabletop, shallow natural shadows and warm daylight. Residential studio mood, no people, no letters, no graphics.

8. Use case: precise-object-edit. Edit target: the supplied Ivory Residence concept image. Create the matching before-renovation view. Lock the camera, exact framing, aspect ratio, perspective, daylight direction, window mullions, exterior trees, round columns and the arched doorway in exactly the same pixel positions for comparison. Change only the interiors: remove furniture, artwork and styling, use plain off-white walls, unfinished concrete flooring and unfinished plaster columns. Clean vacant pre-renovation condition, photoreal architectural photography. No people, text or watermark.
