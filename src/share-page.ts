import type { Job } from "./store.ts";

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The public page behind a share link, or the page shown when a link no longer works. */
export function sharePage(token: string | null, job: Job | null): string {
  const title = job ? `${escape(job.name)}’s ${job.year} in books` : "This link no longer works";
  const body = job
    ? `<h1>${title}</h1>
<video src="/s/${token}/video" controls playsinline preload="metadata"></video>
<a class="button" href="/s/${token}/video?download">Download video</a>`
    : `<h1>${title}</h1><p>It expired, or its owner turned it off.</p>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${title}</title>
<link rel="icon" href="/icon.svg">
<link rel="stylesheet" href="/app.css">
</head>
<body class="shared"><main>${body}</main></body>
</html>
`;
}
