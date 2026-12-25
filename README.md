# World Tour

A full-window animated slider: 5 cities, 3 famous places each. The city breaks into tiles, the next one builds itself, and the places fly around it.

**Live demo:** https://lohithadamisetti123.github.io/City-Miniatures/

![World Tour preview](preview.jpg)

## Run it

Download the repo and double-click `index.html`. There is nothing to install.

## How it was made

1. **Images:** made in Google Flow. One miniature of each city and one of each famous place, as PNGs with a transparent background.
2. **Website:** gave the images to Claude with a prompt describing the slider.
3. **Polish:** kept giving short, clear feedback until it looked right.

## Make your own

**Step 1. Create the images in Google Flow.** Example prompts:

> 3D architectural miniature of Paris on an old paper map, famous landmarks, the name PARIS in 3D letters at the front, realistic detail, soft light, plain background

> 3D miniature model of the Eiffel Tower, single object, realistic detail, soft light, plain background

Use the same style words every time so the images match. Remove the background, and name each file after its place.

**Step 2. Put all the images in one folder and give your AI coding tool a prompt.** Example:

> Build a full-window slider with Three.js and GSAP using the images in this folder. Each slide is one city: big in the center, its 3 famous places small around it, in the same positions on every slide. Put the city name in huge letters behind it, on a light gradient that changes per city. When the slide changes, break the city into small tiles that stream away and form the next city, fly the 3 places around the stage, and roll the banner letters. Add arrows, drag, keyboard and autoplay.

**Step 3. Refine one thing at a time.** What helped here:

- Keep the background light, so the city stands out.
- Keep the same layout and banner font on every slide.
- Put the wow in the movement and keep the resting slide clean.
- Use nothing heavy around the small images, just a soft glow and a faint reflection.

## Edit the code

- `src/main.js`: cities, colours, text and animation
- `src/page.html`: layout and styles
- `assets/images.js`: the pictures, stored as text so the page works offline

After a change, run `npm install` once, then `npm run build`.

## Built with

[Three.js](https://threejs.org), [GSAP](https://gsap.com), and the fonts Gloock and Jost.
