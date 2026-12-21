# Sophie's Closet — working notes

A browser dress-up toy. Sophie uploads photos of her clothes (or pastes a shop
link), they get cut out of their background automatically, and she tries outfits
as a 3D figure she can spin, or as a collage of the photos. Built for one person; not a product.

## Running it

It is one static file. Open `index.html` in a browser — no build, no server, no
dependencies. The passcode is `waterlady`.

For link import to work the page needs a real origin (`file://` is fine for
everything else):

```
python3 -m http.server 8000     # then open http://localhost:8000
```

## Tests

```
node test/cutout.test.mjs    # background removal + auto-sizing
node test/link.test.mjs      # product-image extraction
node test/shape.test.mjs     # photo -> generic 3D garment + colour
```

These are plain node scripts, no framework. `cutout.test.mjs` stubs a software
canvas so the page's real `quickCut` / `measure` / `autoFit` can run headless; it pulls
the functions straight out of `index.html` by regex, so **renaming those
functions breaks the tests** — update the `grab()` calls if you do.

They have caught four real bugs so far. Run them after touching the cutout or
the extractor.

## Why one file

It is deliberately a single self-contained HTML file so it can be dropped on
GitHub Pages with zero build step. If it grows past comfortable, split
`cutout`, `model` and `closet` into modules and use `<script type="module">` —
still no bundler needed.

## How it works

**3D view (the default).** three.js, pinned and pulled from a CDN on first use,
so still one file. Nobody wears the photo: each item is matched to one of 19
generic garments (`SHAPES`) and dyed the photo's dominant colour. The idea is
"a hoodie like that one", not a replica.
- *Matching* (`matchShape`): words in the file name or product title first, then
  the cut-out's outline (`classifySilhouette`), then a default for the category.
  A guess by design: the review sheet has a shape menu and a colour picker.
  Photos of a garment on a model confuse the outline; the words usually save it.
- *The body, hair, trousers, tank and shoes* are solids (`blob()`): simple
  shapes blended in a distance field, then meshed with surface nets. That is
  what makes shoulders and hips seamless. Avoid `Math.hypot` in there; it is
  slow enough to notice.
- *Curves*: `TORSO` is the rings, `bump()` adds bust and glutes, `armR`/`legR`
  the muscle. Cloth uses the same functions, so it follows the body. `upper()`
  makes tops as one solid with their sleeves. Everything is modelled compact and
  `lengthen()` gives it athletic proportions last, so garment heights in `G` are
  pre-stretch numbers.
- *Turning her* (`wireSpin`): pointer moves set a target, one loop per frame
  eases to it. The empty collage board lies over the canvas, so it must not take
  pointer events in 3D.
- *Other garments* (`G`): `panel()` is cloth around the torso and `tube()` is
  cloth along a limb, both built from the body's own measurements (`TORSO`,
  `POSE3`) plus `ease`, which is why they fit every pose. To add one: an entry
  in `SHAPES`, a function in `G`, and a line in `PANTS` if it has legs.
- *No poke-through*: skin under trousers and shoes is discarded in the shader
  (`cover`), and trousers are trimmed to fit inside an untucked top (`under`).
- With no top or bottom on she wears a plain white base layer, never bare skin.
- One canvas moves between the main stage and the sheet, sized to its host.
  Garments are built once per shape and pose and kept (`garment()`); a colour
  change only repaints.
- One item per category in 3D (`swapOthersOff`); a dress also swaps with bottoms.
- If the CDN or WebGL fails it drops to the collage.
- `face` items have no 3D shape, so they only show in the collage.
- *Her face in 3D*: if `assets/sophie/sophie-face-front.png` is served, it is
  balanced for colour and projected onto the head (`faceDecal`); if not, a drawn
  face (`drawnFace`) goes on the same way. The photos are deliberately NOT in
  git (public repo): add them to the deploy only if she says yes.
- *Starter pieces* (`starterGarments`) are seeded once per closet
  (`state.starterSeeded`), so deleting one sticks.

**Collage view** lays the photos themselves out like a flat-lay. `boardSpot()`
gives each category a spot and a maximum size, adjusting for what else is worn.
Items store an *offset* from their spot, not absolute coordinates, so a nudge
survives outfit changes. Don't replace it with absolute positioning. PNG export
and outfit thumbnails use the same function.

Real virtual try-on (draping a product photo onto a body) needs a diffusion
model on a GPU server: out of scope. An earlier version warped photos onto an
SVG figure; it is gone, so don't look for `wrapToBody`.

**Layout.** Header, fitting room, library (Closet and Outfits tabs). On phones
the library scrolls below a fixed fitting room, so she stays in view. Tokens are
in `:root`: white ground, near-black ink, one cherry accent for the mark and
destructive actions. Text is sentence case.

**Two cutout paths.**
- `quickCut()` — flood-fill from the image edges, then a second sweep for
  *enclosed* background (neck holes, armpit gaps, between trouser legs), capped
  at 18% of the image each so a white shirt isn't hollowed out. Instant, no
  download, ideal for retail product shots. Runs automatically on import, but
  only kept if it removed 4–93% of the image — outside that it either did
  nothing or ate the garment.
- `aiCut()` — `@imgly/background-removal`, a ~40MB ONNX segmentation model
  pulled from a CDN on first use. For photos of clothes on the floor. Optional;
  the app works fine without it ever loading.

**Auto-sizing** uses the *median* row width of the cut-out, not the bounding
box — one outstretched sleeve shouldn't set the scale.

**Link import** goes through public CORS proxies because a static page can't
fetch a shop directly. Pages and images use different chains (`PAGE_PROXIES` /
`IMAGE_PROXIES`): pages try `allorigins` → `codetabs` → `r.jina.ai` (which
renders in a real browser and gets past bot walls that block the plain
proxies — it's what makes Uniqlo work); images try `images.weserv.nl` first,
which is images-only but the most reliable of the lot. The chosen image is
fetched *through* a proxy too — linking it directly would taint the canvas and
break every cutout. H&M, Zara and other Akamai-walled sites fail through every
proxy including jina — and so do the second-hand marketplaces (eBay, Vinted,
Poshmark, Depop…), all probed and all blocked. The reliable workaround is that
their *image CDNs* are open even where the pages are walled: right-click (or
long-press) the product photo → copy image address → paste that into the link
box. `grabLink` detects a direct image URL and skips scraping entirely, and
weserv fetches `image.hm.com` / `static.zara.net` fine. The failure toast
tells her this.
(`corsproxy.io` was in this list once — it went key-only in 2025, don't re-add
it.)

A wall can also answer 200 with a robot-check page (Zara: `bm-verify`).
`viaProxy` treats that as a failure. Don't try to get past those checks. When a
shop is walled, `linkBlocked()` explains it in the dialog and the photo comes in
by hand: copy image + paste (Cmd/Ctrl+V or the button), or dragged straight from
the shop's tab. The name is kept from the link.

## Outfit photos

A photo of someone wearing things becomes separate pieces plus a saved outfit
(`findOutfit`, `#fit` dialog). It all runs in the browser, in a module worker
(`FIT_WORKER`, transformers.js from a CDN); the photo is never uploaded. Roughly
80 MB of models on first use, then cached; the worker is dropped when idle.
- `segformer_b2_clothes` outlines clothing on a person (18 classes, 128px, scaled
  up as soft masks). `yolos-fashionpedia` names garments. If naming fails it
  carries on with plainer names.
- It runs the outliner twice: whole photo to find the main person, then a crop.
- The outliner sees a jacket and the top under it as one area. `splitLayers`
  parts them by colour and position. If the middle matches the skin of her face
  there is no top: never save skin as a garment.
- A dress is often split across dress/top/skirt classes; belts go with what
  they're worn on; trousers under a skirt that are named tights become a
  collage-only accessory.
- Two ways in: the "Photos of an outfit" box, or any normal import whose edges
  aren't one plain colour (`plainEdges`). No person found: it imports as a
  garment like before.
- A piece close in shape and colour to one she owns offers "already in the
  closet", unticked: two black tops aren't the same top.
- The outliner leaves loose cloth (linen trousers, a bag) hollow: when the namer sees trousers/skirt
  in a box the outline mostly leaves empty, `fillBox` learns the cloth's colours from what was found
  and fills the box. A "skirt" with no leg skin showing is turned into trousers. A shirt under a
  sweater is found from a different-coloured hem band and saved as a flat shirt in the sweater's
  shape. A coat the namer missed (fur) is split from the top by `splitLayers` run on the top area.
- Each saved outfit keeps the photo (`look.photo`, plus `thumb`); an item's "photos of her wearing it"
  are looked up from the looks that contain it (`looksOf`). Every piece in the review can be marked
  "already in my closet" from a menu, not only when the app suggests it.
- The models are cached by the browser (Cache API, `transformers-cache`). `modelsSaved()` decides
  whether to say "downloading"; the worker lives 15 min on desktop, 2 min on touch devices.
- Items can carry `accent` + `pattern` (plain / stripes / trim). Stripes and trim are a shader on the
  cloth material (`stripeable`); on shoes the accent is the sole and laces. Detected by `accentOf3`,
  editable in the sheet and in the review. Shapes added: `flats`, `cap`, `belt`.
- *Clean pictures*: pieces found in a photo are stored as a 3D render of their generic garment
  (`cleanPicture` / `setClean`: the garment alone, no body, shadow or floor), because cutting a worn
  photo leaves holes and half sleeves. `it.cutSrc` keeps the photo cut-out; the sheet's "Use clean
  picture" button swaps back and forth, and colour/pattern/shape edits re-render it (`refreshClean`).
- *Prints*: `accentOf3` calls a low-colour piece with a wide lightness spread a print (`pattern:'spots'`,
  `accent` dark, `accent2` light): the shader paints noise blobs in those colours. Grey cheetah fur.
- The belt sits at the top of the trousers (a gold buckle at the front). Its `under` is a flag, not a length:
  1 = a jacket is worn (slimmer, so the jacket covers it), 2 = an untucked top (trousers start at .94).
- The test stubs `findOutfit`. Check real detection by hand with full-body photos.
- The outliner derives from NVIDIA's SegFormer, licensed for non-commercial use.
  Fine here; swap it if this ever becomes a product.

## Themes

`THEMES`: cheetah (default), deer, classic. A theme is colour tokens
(`[data-theme=…]` in the CSS) plus a print. Prints are drawn in `printURL()` from
a fixed seed as seamless SVG tiles. `[data-print]` turns on the print header,
passcode page and worn-item borders. Backdrop 0 is always "whatever goes with
the theme"; a glow fades the print out behind her.

## Tuning knobs

- `CATS.fit`: width after auto-sizing, i.e. how big a category is next to others.
- `CATS.z`: paint order in the collage.
- `boardSpot()`: where each category sits in the collage, and its size limit.

## State

IndexedDB, key `state` in database `sophie-closet`. Whole state object, including
garment images as WebP data URLs (downscaled to 800px on import). Per-device —
her phone and her laptop are separate closets until a backend exists.

## Done since the first commit

- **Saved looks** — (the Outfits tab) snapshots of pose + backdrop + per-item placement, with a
  real thumbnail rendered by the exporter at low res. Applying one tolerates
  items deleted since.
- **PNG export** — `exportStage(k)` redraws the backdrop and the 3D figure or
  collage on a canvas (data URLs and our own WebGL, so it never taints). Share sheet on phones, download elsewhere.
- **Shuffle**, **undo on delete** (toast with an action button), **backup /
  restore** to a JSON file — restore MERGES by item id, so it's idempotent and
  is the cross-device story until a backend exists.
- **Keyboard**: Esc closes sheets, Enter accepts the compact review, arrows
  nudge the edited item (shift = coarse).
- App icon (inline data URIs), iOS home-screen meta, wordmark, empty-state hint.

Deployed on GitHub Pages from `main`: pushing is deploying.

## Not done yet

- **Firebase sync** — one closet across her devices. Needs the Firebase console;
  Firestore + anonymous auth so the passcode box stays as-is but the data isn't
  world-readable. Backup/restore covers the gap meanwhile.

## Browser drive-through

`test/drive.mjs` runs the whole app in headless Chromium: passcode, both
imports, 3D shape change, collage drag, review → editor, looks, shuffle, export and backup downloads,
restore-merge, keyboard, persistence across reload, plus a phone-viewport pass.
It needs a server (`python3 -m http.server 8070`) and Playwright. It caught a
shipped bug the unit tests couldn't: a stale closure in `ingest()` had broken
file upload entirely. Run it before handing over a build.

## Things not to do

- The passcode is a `const` in the page source. That is intentional and known —
  it's a "don't wander in" sign for one friend, not security. Don't build an
  auth system around it unless the data moves to a backend.
- Don't re-render the DOM inside `pointerdown` — it detaches the node and kills
  `setPointerCapture`, which breaks dragging. (This was a real bug.)
