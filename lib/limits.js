/* Set at build time in next.config.mjs. Vercel rejects requests over 4.5 MB, so the limit there is 4 MB. */
export const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB) || 20;
export const TOO_BIG = `Files must be ${MAX_UPLOAD_MB} MB or smaller.`;
