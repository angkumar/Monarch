import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';

/**
 * IBM Plex Sans (variable weight) and IBM Plex Mono (500) from the MONARCH
 * codebase, bundled locally so the film renders offline and matches the product.
 */
loadFont({
  family: 'IBM Plex Film',
  url: staticFile('fonts/ibm-plex-sans-latin-wght-normal.woff2'),
  weight: '100 700',
  style: 'normal',
  format: 'woff2',
  display: 'block',
});

loadFont({
  family: 'IBM Plex Mono Film',
  url: staticFile('fonts/ibm-plex-mono-latin-500-normal.woff2'),
  weight: '500',
  style: 'normal',
  format: 'woff2',
  display: 'block',
});
