import { config } from "./config.ts";
import type { Job } from "./store.ts";

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The public page behind a share link, with or without a way to download the video, or the page shown when a link no longer works. */
export function sharePage(token: string | null, job: Job | null, download = false): string {
  const title = job ? `${escape(job.name)}’s ${job.year} in books` : "This link no longer works";
  const body = job
    ? `<h1>${title}</h1>
<video src="/s/${token}/video" controls${download ? "" : ` controlslist="nodownload"`} playsinline preload="metadata"></video>${download ? `
<a class="button" href="/s/${token}/video?download">Download video</a>` : ""}`
    : `<h1>${title}</h1><p>It expired, or its owner turned it off.</p>`;
  // What chat and social apps show when someone pastes the link. They may keep it after the link ends, so it only holds the title.
  const preview = job
    ? `
<meta property="og:type" content="website">
<meta property="og:url" content="${config.publicUrl}/s/${token}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="Watch the video on OrbitWrapped.">
<meta property="og:image" content="${config.publicUrl}/share-card.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">`
    : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${title}</title>${preview}
<link rel="icon" href="/icon.svg">
<link rel="stylesheet" href="/app.css">
</head>
<body class="shared"><main>${body}</main></body>
</html>
`;
}
