# Sophie's Closet

A browser dress-up toy. Upload photos of your clothes — or paste a shop link —
and they get cut out of their background automatically so you can try outfits on
a 3D figure you can spin, or lay them out as a collage.

Open `index.html`. That's it. No build, no install, no server.

## What it does

- **Automatic cutout.** Product shots get their background removed on import,
  including enclosed bits like neck holes. Messier photos can use an optional
  AI cutout that runs entirely in the browser.
- **3D try-on.** Each piece is matched to one of 19 garment shapes and dyed to
  match the photo.
- **Collage.** Your actual photos, laid out together. Drag to arrange.
- **Link import.** Paste a product page URL, pick which photo to use.
- **Outfit photos.** Drop in a photo of her wearing an outfit: each piece is cut out, added to the closet, and the whole look is saved. Runs on the device.
- **Themes.** Cheetah print, deer print, or plain.
- **Three poses, eleven backdrops**, saved between visits.
- **Saved outfits** with thumbnails, a shuffle button, and PNG export straight to
  the share sheet.
- **Backup & restore** — carry the whole closet to another device as one file.

## Running locally

Opening the file directly works for everything except link import, which needs a
real origin:

```
python3 -m http.server 8000
```

## Tests

```
node test/cutout.test.mjs
node test/link.test.mjs
node test/shape.test.mjs
```

See `CLAUDE.md` for architecture notes and the tuning knobs.
