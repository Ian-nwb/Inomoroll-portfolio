# Ian Portfolio

One page, no build step: `index.html` plus the files in `assets`. Vercel publishes whatever is on `main`.

## Change the résumé

Replace `Ian_Sianghio_Resume.pdf`, keeping the name. Old links to `assets/resume.pdf` are sent there.

## Add a project

1. Save the screenshot in `assets/work` as .webp. Large projects use 1600 x 1000 and a half-size copy ending in `-800`. Small ones use 960 x 600.
2. In `index.html`, copy an `<article>` and change its text, links and pictures.
3. Add a line for it to the list of twenty near the top.

Give a changed picture a new file name. `vercel.json` tells browsers to keep everything in `assets` for a year.

In a project, `--glow` is the light behind its pictures, and `class="lit"` softens a bright screenshot in dark mode. In the list of twenty, `--at` is the part that shows while a picture is only a slice, in percent from the left.
