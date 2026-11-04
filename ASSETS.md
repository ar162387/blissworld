# Asset provenance

The repository includes optimised copies of every photograph used by the website. Original source JPEGs remain in the source workspace’s `Images` folder and were not modified.

## Official branding

`logo.webp` is a resized copy of `WhatsApp Image 2026-10-28 at 15.14.58.jpeg`.
`monogram.webp` is a crop of that same official image. No new logo was designed.

## Original collections

`originals/collection-01.webp` through `collection-16.webp` are optimised copies of the supplied JPEG files in filename sort order. The individual product files are rectangular crops of these copies, with no product changes:

| Source collection | Product crops                                                  |
| ----------------- | -------------------------------------------------------------- |
| 01                | ivory-top-handle, rose-top-handle                              |
| 04                | black-top-handle                                               |
| 08                | burgundy-shoulder, teal-shoulder, ivory-shoulder               |
| 09                | tan-tote, navy-tote                                            |
| 11                | red-tracksuit                                                  |
| 12                | cocoa-tracksuit                                                |
| 13                | grey-tracksuit                                                 |
| 14                | lavender-backpack, pink-backpack                               |
| 15                | dino-backpack (filename retained; the design has a star motif) |
| 16                | teal-handbag                                                   |

Original collection photographs may contain their original supplier markings. Those are preserved for accurate representation.

## Generated editorial visuals

Generated with the image-generation tool, referencing the official Blissworld logo:

- `everyday-pair.webp`: burgundy handbag + ivory bottle concept, gold brand details.
- `ivory-bottle.webp`: crop of the generated everyday-pair image.
- `school-pair.webp`: lavender/ivory backpack + bottle concept, gold branding.
- `dining-set.webp`: blush/ivory plate, bowl and cutlery concept, gold branding.
- `cocoa-editorial.webp`: promotional edit referencing the supplied cocoa tracksuit and official logo, adding a small gold embroidered mark and a styled setting. Used as an editorial, not as an original product photograph.

Generated source PNGs remain in the desktop app’s generated-images folder. The project contains independent WebP copies of all images it uses.

## Full-width campaigns (October 2026)

- `public/images/editorial/everyday-campaign-v2.webp`: generated campaign still life combining a burgundy handbag, ivory bottle, cocoa knitwear and a scarf on travertine plinths.
- `public/images/editorial/school-campaign-v2.webp`: generated campaign still life combining a lavender backpack, sage lunch bag and pastel school accessories.

Both images are styled concepts, labelled as such in the homepage hero, and are not inventory photographs. The featured-product spotlight uses catalogue product photographs and links to the corresponding product details.

## Transparent header identity

`monogram-transparent.png` is a refined transparent cutout generated from the supplied crowned gold monogram. `monogram-transparent.webp` is its web version. Both preserve an alpha channel, including the spaces inside the letterforms. The header uses the WebP without blend effects; the browser icon uses the PNG. The original boxed monogram is retained as source material.

## Individually photographed variants

`public/images/products/` contains square, white-padded crops from the supplied
collection sheets, with no recolouring or generated product changes. The mapping
of styles, categories, colour labels and matching angle photographs lives in
`src/data/extracted-products.json`. `scripts/extract-products.py` reproduces these
crops with Pillow. Collection 10 is the logo and is excluded from product listings.
Materials, dimensions and stock are not inferred from photographs. Existing
concept listings retain their concept labels. New styles without supplied pricing
use “Price on enquiry”. A one-time catalogue migration adds the supplied styles
and options to saved catalogues while retaining existing prices and copy.
