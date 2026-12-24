# Loading-screen pictures

The slideshow plays the list in `slides.json`, in order, about seven seconds each.

- **Swap a picture:** save yours over the file with the same name.
- **Add one:** drop it in this folder and add a line to `slides.json`.

Each slide has a `back` (1920 x 1080, `.jpg`, `.png` or `.webp`) and an optional `front`: a cut-out with a transparent background
(`.png` or `.webp`, about 1400 px high) that drifts the other way for depth. A finished full-screen painting only needs `back`:

```json
{ "back": "my-art.jpg" }
```

`right` moves the cut-out (for example `"right": "10%"`). The title sits on the left. If the free space of a
picture is on the right, add `"title": "right"`: the title moves there, and that picture is not used behind the start menu.

`spare` is the list used when the first picture of `slides` is missing (the pictures made from the game).
