# PP

Interactive photography portfolio website featuring split-panel album navigation, flipbook photo spreads, and fullscreen lightbox.

Live site: https://pixel-photos.netlify.app

![Photography Portfolio Hero](Photos/Andaman/hero-andaman.jpg)

## Features

- 🖼️ **Split-panel navigation:** hover to expand album previews and browse collections visually.
- 🔄 **Dynamic hero rotator:** crossfade through featured landscape and travel photography.
- 📖 **Magazine-style flipbook:** turn pages fluidly with custom pagination for every album.
- 🔍 **Fullscreen lightbox:** inspect high-resolution images in detail with captions.
- ✨ **Frosted glassmorphism:** view overlays, badges, and controls with modern blur effects.
- 🎨 **Adaptive album themes:** experience color palettes that shift to match the mood of each collection.
- 📱 **Responsive layout:** browse smoothly across mobile, tablet, and wide desktop displays.

## Tech Stack

- **Markup:** HTML5 with semantic landmarks
- **Styling:** CSS3 custom properties, CSS Grid, Flexbox
- **Scripting:** Vanilla JavaScript (ES6+)
- **Typography:** Space Grotesk via Google Fonts
- **Icons:** Remix Icon v4.3.0
- **Hosting:** Netlify

## Getting Started

### Prerequisites

- Modern web browser (Chrome, Safari, Firefox, or Edge)

### Install

Clone the repository:

```bash
git clone https://github.com/vishal-muralidharan/Photography-Portfolio.git
cd Photography-Portfolio
```

No external package dependencies or build steps are required.

### Environment Variables

No environment variables are required. All image assets and album configurations run directly in the browser.

### Run

Start a local web server from the project root:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000` in your browser.

## Scripts

This project is a static site without a package.json or build scripts. Local development uses Python's built-in server:

- `python3 -m http.server 8000`: start a local development server on port 8000.

## Tests

Manual verification covers:

- Responsive layouts across mobile (375px), tablet (768px), and desktop (1280px) viewports
- Feature checks for rotator transitions, split-panel expansion, flipbook pagination, and lightbox zooming
- Lazy loading attributes on album image tags

## Feature Flags

Albums, the changing photo, full screen photos and the page arrows can be switched on or off without editing code.

- **Change a flag:** open `/admin/` on the live site and sign in with a GitHub token. Make 1 in the [token settings](https://github.com/settings/personal-access-tokens/new), only for this repository, with Contents set to "Read and write". The token is not stored, so a reload signs you out. Each change is a commit on `main`, so pull before you edit the site locally.
- **Add a flag:** add 1 entry to `assets/js/feature-flags.js`. Mark the parts it hides with `data-flag="yourKey"`, or check it with `FeatureFlags.isEnabled('yourKey')`. The admin page lists it by itself.
- **Defaults:** when a flag was never saved, the default in that file counts.
- **Hidden is not secret:** a part that is off stays in the files of the site, and this repository is public.

Run the tests with Node.js 20 or higher:

```bash
node --test tests/*.test.mjs
```

## Project Structure

```text
PP/
├── admin/      # Admin page for the feature flags
├── assets/
│   ├── css/    # Layout, album styles, and theme variables
│   ├── js/     # Rotator, flipbook viewer, and album data
│   └── pages/  # Individual album pages
├── Photos/     # Photo collections categorized by album
├── index.html  # Main landing page with hero rotator
└── README.md   # Project documentation
```

## Deployment

PP deploys to Netlify.

- Continuous deployment triggers automatically on push to `main`.
- Publish directory: repository root `/`.
- Live site: https://pixel-photos.netlify.app

## Author and License

Created by Vishal Muralidharan.
Distributed under the MIT License.
