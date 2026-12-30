import { defineConfig } from 'astro/config';
import siteIndex from './src/family/site-index.mjs';
// SITE_ORIGIN and BASE_PATH come from the GitHub Pages step at deploy time, so no address is written into the pages by hand.
export default defineConfig({ integrations: [siteIndex()],
  // GitHub can report the address as http; the site is always served and cited as https.
  site: (process.env.SITE_ORIGIN || 'https://sahiljangra12.github.io').replace(/^http:/, 'https:'),
  base: process.env.BASE_PATH || '/vital-parallax',
  trailingSlash: 'ignore',
  build: { format: 'directory', inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
});
