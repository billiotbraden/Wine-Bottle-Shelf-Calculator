# Shelf rack calculator

A small static website that lays out a half-hole shelf rack (a front board with small half holes and a back board with larger half holes, centers lined up) for any shelf width. It draws the top view and both boards with dimensions, and lists hole centers, board placement and leftover wood.

## Files
- `index.html` – the page
- `css/style.css` – styles, including the print layout
- `js/app.js` – calculator, drawing, print, PDF download and share links

No build step. Open `index.html` in a browser to use it.

## Features
- Any shelf width; fractions like `26 1/4`, `26-1/4` or `26.25`
- Boards default to 2" from each side and 1-1/2" from front and back (editable)
- "Tightest, centered" or "Spread evenly" hole patterns
- Print (landscape letter), Download PDF (uses jsPDF from cdnjs, needs internet)
- Copy share link: puts the current settings in the URL so others open the same setup
- Remembers your last settings in your browser

## Putting it online (free options)
- **Netlify Drop:** go to app.netlify.com/drop and drag this folder onto the page. You get a public link right away.
- **GitHub Pages:** push this folder to a GitHub repo, then Settings → Pages → deploy from the main branch.
- **Cloudflare Pages:** create a project and upload this folder.

## Working on it in Claude Code
Open this folder in Claude Code (`cd shelf-rack-site && claude`) and ask for changes, e.g. "add a metric mode" or "add a third board".
