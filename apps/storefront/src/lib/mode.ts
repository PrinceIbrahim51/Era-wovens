// =====================================================================================================
// LEGACY (disabled 2026-12-23) — catalogue-preview mode switch (no backend gateway → ordering closed)
// Kept for reference at the owner's request; it does not run. The live site now uses the Order-now
// flow (browser bag → /order → email + WhatsApp to the owner). To restore: uncomment this block and
// remove the new implementation below it.
// =====================================================================================================
// import 'server-only';
//
// /**
//  * Catalogue preview mode: used when no backend gateway is configured (e.g. a Vercel-only deployment).
//  * The catalogue is served from the bundled seed data and ordering is closed — no carts, orders or
//  * payments are simulated.
//  */
// export const isPreviewMode = () => process.env.STOREFRONT_MODE === 'preview' || !process.env.GATEWAY_URL;
// ===================================================================================================== END LEGACY

import 'server-only';

/** Catalogue-preview mode is retired: the catalogue is always local and ordering is always open. */
export const isPreviewMode = () => false;
