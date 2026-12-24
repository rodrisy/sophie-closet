# Sophie's Closet — working notes

Everything Sophie owns, on one web page. She uploads photos of her clothes (or pastes a shop
link), they get cut out of their background automatically and hang in her closet, and she tries
outfits on a 3D mannequin she can spin, or as a collage of the photos. Seeing the whole closet
comes first; the mannequin stands beside it. Built for one person; not a product.

## Running it

It is one static file, plus the background photos in `places/`. Open `index.html` in a browser — no build, no server, no
dependencies. The passcode is `lucyrules`.

For link import to work the page needs a real origin (`file://` is fine for
everything else):

```
python3 -m http.server 8000     # then open http://localhost:8000
```

## Tests

```
node test/cutout.test.mjs    # background removal, clean edges, auto-sizing
node test/link.test.mjs      # product-image extraction
node test/shape.test.mjs     # photo -> generic 3D garment + colour
node test/keep.mjs           # her closet can't be lost (needs a server on 8070 and Playwright)
node test/welcome.mjs        # the present and the tour, by mouse, finger and keyboard (server on 8070, Playwright)
node test/cloud.mjs          # saving to the cloud and Backup from cloud, on two pretend devices (Playwright)
```

These are plain node scripts, no framework; a FAIL line makes them exit 1. `cutout.test.mjs` stubs a software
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
so still one file. Nobody wears the photo: each item is matched to one of 32
generic garments (`SHAPES`) and dyed the photo's dominant colour. The idea is
"a hoodie like that one", not a replica.
- *Matching* (`matchShape`): words in the file name or product title first, then
  the cut-out's outline (`classifySilhouette`), then a default for the category.
  A guess by design: the review sheet has a shape menu and a colour picker.
  Photos of a garment on a model confuse the outline; the words usually save it.
  Tops are the hard case (a tank's outline is a T-shirt's), so if the look model is already on
  the device `topByLook` asks it. It never starts a download for one garment.
- *The body, hair, trousers, tank and shoes* are solids (`blob()`): simple
  shapes blended in a distance field, then meshed with surface nets. That is
  what makes shoulders and hips seamless. Avoid `Math.hypot` in there; it is
  slow enough to notice.
- *Speed*: `add` skips blocks of space too far from a solid to matter, so the box it is given must really hold the solid
  (`limb` measures its widest point; a box too small shaves it flat and leaves broken points, which happened to Nieve's tail).
  `warmUp` builds the figure a part at a time while she looks at her clothes, so the first tap on a phone is quick.
- *Curves*: `TORSO` is the rings, `bump()` adds bust and glutes, `armR`/`legR`
  the muscle. Cloth uses the same functions, so it follows the body. `upper()`
  makes tops as one solid with their sleeves. Everything is modelled compact and
  `lengthen()` gives it athletic proportions last, so garment heights in `G` are
  pre-stretch numbers. Measure a garment only after it (`boundingBox` is cleared there): measuring before
  cut the tops off the 3D pictures once.
- *Turning her* (`wireSpin`): pointer moves set a target, one loop per frame
  eases to it. The empty collage board lies over the canvas, so it must not take
  pointer events in 3D.
- *Other garments* (`G`): `panel()` is cloth around the torso and `tube()` is
  cloth along a limb, both built from the body's own measurements (`TORSO`,
  `POSE3`) plus `ease`, which is why they fit every pose. To add one: an entry
  in `SHAPES`, a function in `G`, and a line in `PANTS` if it has legs.
- *No poke-through*: skin under trousers and shoes is discarded in the shader
  (`cover`), and trousers are trimmed to fit inside an untucked top (`under`). `cover.hat` does the same
  for hair above a hat, and `cover.over` draws hair from the shoulders down slightly nearer, so it lies
  over a collar (off under a hood).
- *Close skirts* (short skirt, slip, mini dress, fitted dress) are `closeSkirt`: solid round both legs, wherever the pose
  puts them. A `panel()` hangs straight, so a step goes through it; keep it for skirts that flare.
- *Dresses*: `dress` flares, `slimdress` (Fitted dress) follows the body, `slip` has straps, `minidress` is short. Without
  a word to go by, `hemFlare` tells them apart: hem width over waist width, under `SLIM` is close-fitting (real photos: 1.2 and 2.8).
- *Collars* are cut from the neckline by `upper()` (`g.collar`) and lie on the cloth; `g.facing` binds the
  edges of an open front. Check any change in all three poses, moving, front and back, on all the mannequins: most
  faults only show in `walk`, `hip` and the dances.
- With no top or bottom on she wears a plain white base layer, never bare skin. It is trimmed under an untucked top like
  trousers are (`under`, `hemAt`), and hides the skin under it (`cover.legs`).
- *Heels* tip the foot, so the body is built again for them (`inHeels`, key ending `^`) and she stands `RISE` higher.
- *Shoulder bag* (`shoulderbag`) is its own shape; `bag` is the tote.
- One canvas moves between the main stage and the sheet, sized to its host.
  Garments are built once per shape and pose and kept (`garment()`); a colour
  change only repaints.
- One item per category in 3D (`swapOthersOff`); a dress also swaps with bottoms.
- If the CDN or WebGL fails it drops to the collage.
- `face` items have no 3D shape, so they only show in the collage.
- *Mannequins* (`FIGURES`, `HEADS`, `COAT`, `state.figure`): Sophie, Nieve the fox, and Señorita the reindeer. One body, so every
  garment fits all three; only the head, the coat and the tail differ. All are modelled and painted
  in code (`sophieHead`/`sophieFace`, `foxHead`/`foxFace`/`foxTail`): faces are drawn in
  millimetres from the eye line and projected on (`painted`, `faceDecal`). No photo of her is
  loaded for these two, so nothing private is needed in the deploy. Nieve is our own character: an orange
  coat, tall ears dipped in brown (`earAt`), a long snout, two soft white tufts on each cheek, two pale brow spots, blue
  eyes, dark brown gloves and socks, a white tail tip. White runs from her cheeks to her chest (`bibAt`, shared by head
  and body so there's no seam). Her colours are `FOX`. Keep her our own; don't restyle her into a film's fox (no yellow
  apple dress, no amber eyes). Hats sit `lift` higher on her, and her ears stand up behind them.
  A new figure is a line in `FIGURES` and a function in `HEADS`; if it has fur of its own, a line in `COAT` and `skinMaterial`.
- *Señorita* is a real Christmas decoration and an inside joke: a wicker reindeer with tall branched antlers, a shiny red nose
  and a big red satin bow. The twigs are `tangle()`: thin sticks laid along the surface, all one mesh; `only` keeps them off skin that clothes
  cover, or they'd poke through. The photos she was made from show real people, so they are not in the repo.
- *Moving* (`MOVES`, `state.move`, the MOVING section): walking, dancing, the minion dance. The still poses are solids blended for that one
  pose, too slow to rebuild every frame, so a moving figure is built once in `POSE3.move` (arms and legs slightly apart) and
  bent by the graphics card: `rigged()` gives body, head and garments weights by position (`holds`, with a blend per
  kind of garment in `HOLD`: a coat or skirt hangs from the hips, a bag from the shoulder), all on one skeleton (`makeRig`).
  `poseAt()` writes the bones for a moment of the dance; feet are placed and the legs worked out from them (`leg`), so they
  don't slide. A new move is a function in `STEPS`, a line in `MOVES`, and the room it needs in `LOUD`.
  The loop runs only while there's something to see (`onTheMove`): closed mirror, collage and still poses draw nothing.
  Saved outfits keep the pose, not the dance. The still pose that used to be called "Walking" is now "Step".
- *Her own face* (`realHead`, `state.face`, `who`): ten photos of her face, each worn as a paper mask, a new one every half second,
  shuffled (`nextFace`; it holds still if the device asks for less motion). It belongs to "You": the Face setting (`#faceOpts`,
  `state.faceOff`) swaps between Photos of you and Drawn, and the photos stay saved either way. The faces are NOT in the repo or on
  the site, which are public: they come in a closet file (`{state:{face}}`, `v:3`), stay in her browser, and travel in her backups.
  The setting only shows once they are there. Made with `test/face.mjs` (finds the face, Playwright) then `test/face.py` (cuts it
  out); photos and results stay in `assets/`, which git ignores. The photo is never retouched: it is turned level, sized and cut,
  with a white paper edge, and laid on a sheet bent round a plain head, unlit, so the colours are the photo's. An earlier version
  blended the photos into the head (`v:1`, `v:2`, ignored now); it looked mushed, so don't bring it back. Only use photos where
  she's wearing makeup and faces the camera (half turned away, the mask gets a straight side).
- *A new closet is empty*: nothing of ours is put in it. The empty page offers "Open a closet file" first, because that is how
  Sophie's clothes arrive, and the tour points at Backup from cloud. Closets from before may still hold
  four drawn examples (ids `starter-…`); the tests open the same four from `test/fixtures/four-pieces.json`.

**Collage view** lays the photos themselves out like a flat-lay. The Photos / 3D models switch
(`state.pics`) swaps every piece for a render of its 3D garment; one item can also be set to its
3D picture for good (`it.pic='model'`, the button in the sheet). `boardSpot()`
gives each category a spot and a maximum size, adjusting for what else is worn.
Items store an *offset* from their spot, not absolute coordinates, so a nudge
survives outfit changes. Don't replace it with absolute positioning. PNG export
and outfit thumbnails use the same function.

Real virtual try-on (draping a product photo onto a body) needs a diffusion
model on a GPU server: out of scope. An earlier version warped photos onto an
SVG figure; it is gone, so don't look for `wrapToBody`.

**Places** (the end of `BACKDROPS`, `places/`). Photos behind her: Barcelona (two), Pret, Warwick, Coventry, Milan, London, Paris, Rome,
New York. Each is a file next to the page, fetched only when picked, with a tiny copy inline (`mini`) for its button and for while it
loads. They are other people's photos from Wikimedia Commons, free to use if credited: keep `by`, `lic` and `page`, which
the line under the backgrounds shows. A good one has ground in front, a horizon near the middle and few faces, and is
softened slightly so her clothes stand out. `low` is which part stays when the mirror is wide. Add new ones at the end of the list, as saved
outfits remember a background by its number. Opened as a file (no server), "Save picture" uses the tiny copy.

**The look.** Plain on purpose, so her clothes are the picture: white page, black words (Archivo), hairlines.
No cards, shadows, rounded corners, gradients or icons standing in for words; a control is the word for what
it does. The one loud thing is the fur (`--print`): on her name, on the letters of the passcode, on
progress, and behind her if she picks it. Her room is one flat colour (`THEMES.room`). Red is only for
deleting and errors. An earlier version had cream, brass rails and hangers; it looked generic, so don't bring it back.

**Layout.** Three parts in `#app`: the header with the Closet / Outfits tabs, the library (`#panel`), and the *mirror* (`#mirror`: the fitting room and its settings).
State is classes on `#app` (`APP`), set only by `layout()`: `.looks` = the Outfits tab, `.beside` =
the mirror is out, `.docked` = room to keep mannequin, pose, theme and background open under it
(`roomy`; otherwise they're a popover). On phones the mirror is the top half and the closet scrolls
under it; it opens with the first piece she taps, and stays away once she closes it (`putAway`).
`#peek` is the way back. On phones the settings panel (`#scene`) is moved out to `#app` (`dockScene`): inside
`#stageWrap`, which hides its overflow, iPhones cut it off, though desktop browsers (Safari too) don't. There is one mirror, so never build a second viewer. Words over the mirror turn
white on dark backgrounds (`.dim`) and get paper under them over fur (`.busy`). Text is sentence case, and talks to Sophie: "your closet", "try it on", never "her" or "my"
(`onWho` says "you" or "Nieve"). Only the titles carry her name.

**The closet** (`renderCloset`, `RACKS`). Every piece laid out at one scale, rows lined up along the bottom,
one rack per kind. `sizeOf` gives a piece the area its kind should have next to a T-shirt (`MASS`) and lets
the picture's own shape decide the rest, so coats are big and belts long and thin. `--cell` is the size she picked.
- Tiles are kept in `tiles` and touched up; the racks are laid out again only when what is on them
  changes (`rackKey`). Don't go back to rebuilding on every tap: with 70 photos it flickers.
- `state.rack`: arrange by type or colour (`SPECTRUM`, via `colorName`), size, photos or 3D models
  (its own switch, apart from the collage's `state.pics`). Search matches name, type, colour, kind.
- `evenEdges` smooths the outline of pieces cut from worn photos and recolours the rim from the cloth.
  New pieces get it at the end of `findOutfit` (never before the look model sees them); older ones in
  the background, once (`evenAll`, `it.even`). `it.orig` keeps the picture as it came.
- A coat worn open is cut out as two strips. `torn` spots those (the cut-out covers under 61% of its own
  outline) and starts them on their 3D picture (`it.pic`); "Use your photo" in the sheet puts the photo back.
  Of her 62 cut-outs it picks 7, all shredded; the nearest whole one scores .62, so don't raise it.
- In older closets where only the drawn examples are left, a note says so and offers to remove them.

**Outfits** (`renderLooks`, `drawFits`). Every saved outfit as photo, figure and pieces. The last two
are drawn by `figurePicture` and `drawBoard` from what the outfit saved (`lookItems`), never by putting
it on, so browsing changes nothing; they are kept in `wallPics` until a piece changes. Choosing one
(`showFit`) does wear it, in the mirror beside the grid: the figure opens it in 3D, the pieces as a
collage. Its name is editable there; "Change pieces" goes to the closet with it on.

**The first visit** (`gift`, `teach`, the section THE FIRST VISIT). First a present: snow, Nieve and Señorita, the message he
wrote her (`MESSAGE`, his words, don't tidy them), a box she opens, and her clothes on a line. Then a tour of the real page (`STOPS`): one of
the two says what to do, the red nose (`#nose`) hops to it, she does it, and it goes on.
- *Characters* are SVG drawn in code (`CAST`): one drawing each, and a mood is a class (`wave`, `point`, `hold`, `cheer`, `sad`, `dance`…).
- *A stop* has `if`, `go`, `now` (who, words, where), `done`, `well` and `bye`. `watch` looks every 140 ms at what is true on the page, so she can
  do things her own way and nothing is locked. A new part of the site gets a line in `STOPS` and in `test/welcome.mjs`.
- *The practice photo* (`JUMPER`, `#print1`) is dragged into Add clothes and goes through `ingest` like any photo. Its piece is always
  `practice-jumper` and never goes to the cloud (`mineToo`), so trying the tour doesn't add it to her closet elsewhere. Outfits saved on the tour do go up.
  Its background is a strong blue on purpose: on a pale one `quickCut` took the cream reindeer out as well.
- `#gift`, `#coach`, `#nose` and `#print1` are outside `#app`, which goes `inert` under a dialog. `sit` keeps the words off what she needs; on
  phones a dialog gives way to them (`--told`). With less motion everything still runs: timing is timers, never `animationend`.
- Once per device: `sc-been` in localStorage (`opened`, `done`), `state.opened`, `state.welcomed`, `state.tour` (where to carry on). Tests that aren't
  about it set `sc-been` to `done` first. More has both again: Your present, How it works.
- It is the one place that may be playful (pale blue `#cfe0ea`, snow, a photo with a shadow). The rest keeps to The look.

The passcode page is dark with one slot per letter, each filling with fur (dark by request).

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

**Shop search** (`searchShops`, `#shop`). One box in Add clothes takes words or a link (`isLink`). Shops on
Shopify (`SHOPS`) answer `/search/suggest.json`, and `/products/<handle>.js` gives a product's exact name and
all its photos (`shopPiece`), so those are searched in the app; any Shopify link imports that way too. Zara, H&M and
Uniqlo (`WALLED`) refuse, so they are links to the same search on their own site. To add a shop, check that both
addresses answer, then add a line to `SHOPS`. The helper (`r.jina.ai`) allows about 20 questions a minute:
answers are kept (`heard`), and a shop that doesn't answer gets "Try again". Only the words she types are sent.
- Shops label each piece (`type`). `shopShape` uses the label when the title doesn't say what it is ("Wool Cruiser"), and
  `askedFor` drops results that are clearly another kind of thing: Allbirds answers "mini skirt" with shoes.
- `viaProxy` starts the next helper after 2.5 s or on failure, so a dead one no longer costs 20 s.
- Shop photos are usually worn: `wornColour` reads the cloth where it sits on a body, without skin, and the
  piece starts on its 3D picture. `wordColour` lets the shop's own colour word win when the two clearly differ.
  A street photo goes through the clothes finder with `want`, and only the piece she picked is ticked.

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
103 MB of models on first use, then cached; the worker is dropped when idle.
- `segformer_b2_clothes` outlines clothing on a person (18 classes, 128px, scaled
  up as soft masks). `yolos-fashionpedia` names garments. If naming fails it
  carries on with plainer names.
- A third model, the *look model* (MobileCLIP-S0, picture half only, `fp16`: the 8-bit one guesses),
  answers "is this more like X or Y" (`looksLike`): tank, cami, halter or T-shirt; dress or two
  pieces; plain, striped, checked. The text half ran once, offline: its answers are the `WORDS` table.
  To change a description edit `test/words.json` and run `node test/words.mjs`.
- *Colour* is judged by eye distance (`apart`, in Lab), never RGB. `lightOn` uses the skin of her face
  as a grey card to work out the lamp's tint and strength, `trueTone` takes it off, and `agree` lets the look
  model overrule only when the two clearly differ. The photo cut-out gets the same correction, so
  picture and swatch match.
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
  "already in your closet" from a menu, not only when the app suggests it.
- The models are cached by the browser (Cache API, `transformers-cache`). `modelsSaved()` decides
  whether to say "downloading"; the worker lives 15 min on desktop, 2 min on touch devices.
- Items can carry `accent` + `pattern` (see `PATTERNS`: plain, stripes, pinstripes, check, animal print, floral, colour blocks, sequins, trim). Stripes and trim are a shader on the
  cloth material (`stripeable`); on shoes the accent is the sole and laces. Detected by `patternOf`,
  editable in the sheet and in the review. Shapes added: `flats`, `cap`, `belt`.
- *Pictures*: `it.src` is always the photo cut-out. 3D pictures are drawn when needed and kept only in
  memory (`modelPics`, by shape and colours), so they never go stale and are never saved.
  `photoFirst` puts the photo back in closets from when renders were stored. `it.noPhoto` marks a
  layer that was hidden in the photo, which only has a 3D picture.
- *Prints*: `patternOf` calls a piece the look model sees as animal or floral a print (`pattern:'spots'`,
  `accent` dark, `accent2` light): the shader paints noise blobs in those colours. Grey cheetah fur.
- The belt sits at the top of the trousers (a gold buckle at the front). Its `under` is a flag, not a length:
  1 = a jacket is worn (slimmer, so the jacket covers it), 2 = an untucked top (trousers start at .94), 4 = a dress (at her waist).
- The test stubs `findOutfit`. Check real detection by hand with full-body photos.
- The outliner derives from NVIDIA's SegFormer, licensed for non-commercial use.
  Fine here; swap it if this ever becomes a product.

## Themes

`THEMES`: cheetah (default), deer, classic. A theme is its fur and the plain colour of her room. The furs
(`FUR`) are seamless tiles grown hair by hair by `test/fur.py` and inlined; `[data-print]` says one is on.
Backdrop 0 is always "whatever goes with the theme"; the fur backdrops fade out behind her. The places are the same in every theme.

## Tuning knobs

- `CATS.fit`: width after auto-sizing, i.e. how big a category is next to others.
- `MASS`: how big each kind of garment is in the closet, next to a T-shirt.
- `CATS.z`: paint order in the collage.
- `boardSpot()`: where each category sits in the collage, and its size limit.

## State

IndexedDB, key `state` in database `sophie-closet`. Whole state object, including
garment images as WebP data URLs (downscaled to 800px on import). Per-device:
her phone and her laptop are separate closets, joined through the cloud (see The cloud).
- *Not losing it*: nothing is written until the closet has been read (`unread`), or a bad start would save an empty closet over
  hers. `DB.go` tries twice, on a fresh connection. A save that fails says so and offers a backup. A second tab takes over what
  the first one saved (`sc-stamp`, `catchUp`).
- *Safari* clears sites it hasn't seen for a week of use, but not ones on the Home Screen, which have storage of their own. So on
  an iPhone the order is: add to the Home Screen, open it from there, then open the closet file. The empty page says so
  (`mayBeCleared`), and `#keep` reminds her once.

## The cloud

A copy of her closet in a Firebase Realtime Database, so her phone and her laptop can have the same one. `CLOUD` (top
of the script) is its address; empty, nothing shows and nothing is sent. It is the only database in the Firebase project
`pepi-recipe-book` (the account had no room for another project), in us-central1. Rules go up with
`firebase deploy --only database -P pepi-recipe-book`. No accounts, by request: the passcode is all there is, as
for the page itself.
- *Up by itself, down only when asked*, by request. Every change is sent a moment later (`send`). Nothing comes down until she
  presses "Backup from cloud" (`fromCloud`), in More and on the empty page. Don't add listening or polling.
- `/closets/lucyrules/`: `rec` has one small record per piece, outfit and her face, `pic` each picture once, named by its hash.
- A record only takes revision r+1 (`database.rules.json`), so a device that is behind is refused, looks at what changed
  (`look`) and sends both changes together, field by field (`together`). `link.base` (key `link` in IndexedDB) is what this
  device knows of each record.
- *Never delete because something is missing*, only because she deleted it (`state.gone`, set by `noteGone` in `save()`). A phone
  that lost its closet gets it all back. Deleted on one and changed on the other: it stays. Taking things out offers Undo.
- What she has on, places in the collage (`LOCAL`) and settings stay with each device.
- Opened from localhost or a file, the page leaves the real cloud alone (`atHome`), so tests can't write into her closet.
- Changing the passcode means changing it in `database.rules.json` too, and the old copy stays behind under the old name.

## Done since the first commit

- **Saved looks**: (the Outfits tab) snapshots of pose + backdrop + per-item placement, with a
  real thumbnail rendered by the exporter at low res. Applying one tolerates
  items deleted since.
- **PNG export** — `exportStage(k)` redraws the backdrop and the 3D figure or
  collage on a canvas (data URLs and our own WebGL, so it never taints). Share sheet on phones, download elsewhere.
- **Shuffle**, **undo on delete** (toast with an action button), **backup /
  restore** to a JSON file — restore MERGES by item id, so it's idempotent and
  is the cross-device story until a backend exists. A file may carry `replaces: {oldId: newId|null}`:
  those old items and looks are swapped for the corrected ones, looks she made with them are
  carried over, and the toast offers Undo.
- **Keyboard**: Esc closes sheets, then the open outfit; Enter accepts the compact review; arrows
  nudge the edited item (shift = coarse) and step through outfits.
- App icon (inline data URIs), iOS home-screen meta, wordmark, empty-state hint.

Her address is https://rodrisy.com/sophie: a copy of `index.html` in the portfolio repo (`../rodrisy2/sophie/index.html`),
live when that repo's `main` is pushed. `icon.png` (Home Screen icon), `preview.png` (the picture in a sent link) and the `places` folder go next to it. This repo's `main` also publishes itself, at rodrisy.github.io/sophie-closet. So a
release is: push here, copy `index.html`, `icon.png`, `preview.png` and `places/` there, commit and push there too. A closet belongs to its address: what she
saved at one isn't at the other, except through Back up / Open a closet file.

## Not done yet

- Nothing planned.

## Browser drive-through

`test/drive.mjs` runs the whole app in headless Chromium: passcode, an empty closet, both
imports, racks, search, arranging by colour, putting the mirror away, 3D shape change, both mannequins, collage drag,
photos vs 3D pictures, the moves, the places, the Outfits page, a corrected file and its Undo, review → editor, looks, shuffle, export and backup downloads,
restore-merge, keyboard, persistence across reload, plus a phone-viewport pass.
It needs a server (`python3 -m http.server 8070`) and Playwright. It caught a
shipped bug the unit tests couldn't: a stale closure in `ingest()` had broken
file upload entirely. Run it on its own (several browsers at once make it time out), before handing over a build.

## Things not to do

- The passcode is a `const` in the page source. That is intentional and known —
  it's a "don't wander in" sign for one friend, not security. Don't build an
  auth system around it unless the data moves to a backend.
- Don't re-render the DOM inside `pointerdown` — it detaches the node and kills
  `setPointerCapture`, which breaks dragging. (This was a real bug.)
