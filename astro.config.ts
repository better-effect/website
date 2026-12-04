import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';

/** The address the site is published under. */
export const SITE_URL = 'https://better-effect.website';

export default defineConfig({
  site: SITE_URL,
  integrations: [starlight({ title: 'better-effect' })],
});
