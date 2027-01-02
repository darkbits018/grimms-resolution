import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { siteConfig } from '../../site.config';

export async function getStaticPaths() {
  const posts = (await getCollection('blog', ({ data }) => !data.draft)).sort(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf()
  );

  return [
    {
      params: { slug: 'home' },
      props: {
        title: siteConfig.title,
        subtitle: siteConfig.description,
        tags: ['Python Systems', 'Rogue Hardware', 'AI Engineering'],
        eyebrow: `${siteConfig.author.name} · ${siteConfig.author.role}`,
      },
    },
    ...posts.map((post) => ({
      params: { slug: post.id },
      props: {
        title: post.data.title,
        subtitle: post.data.description,
        tags: post.data.tags.slice(0, 4),
        eyebrow: post.data.readingTime ? `DISPATCH · ${post.data.readingTime}` : 'DISPATCH',
      },
    })),
  ];
}

function escapeXml(str: string) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length === maxLines - 1) break;
    } else {
      cur = next;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, Math.max(0, maxChars - 1))}…`;
  }
  return lines;
}

export const GET: APIRoute = ({ props }) => {
  const { title, subtitle, tags, eyebrow } = props as {
    title: string;
    subtitle: string;
    tags: string[];
    eyebrow: string;
  };

  const titleLines = wrapLines(title, 34, 3);
  const subLines = wrapLines(subtitle, 68, 2);

  const titleSvg = titleLines
    .map(
      (line, i) =>
        `<text x="72" y="${210 + i * 66}" fill="#f4f2ec" font-family="system-ui, -apple-system, sans-serif" font-size="54" font-weight="700" letter-spacing="-1.2">${escapeXml(line)}</text>`
    )
    .join('');

  const subStartY = 210 + titleLines.length * 66 + 18;
  const subSvg = subLines
    .map(
      (line, i) =>
        `<text x="72" y="${subStartY + i * 34}" fill="#9ca1ae" font-family="system-ui, -apple-system, sans-serif" font-size="24" font-weight="400">${escapeXml(line)}</text>`
    )
    .join('');

  let chipX = 72;
  const tagsSvg = tags
    .map((t) => {
      const label = escapeXml(t);
      const w = Math.max(88, t.length * 13 + 32);
      const el = `<g transform="translate(${chipX}, 530)"><rect width="${w}" height="38" rx="8" fill="#1a1d26" stroke="rgba(244,242,236,0.16)"/><text x="${w / 2}" y="24" text-anchor="middle" fill="#e5e7eb" font-family="ui-monospace, monospace" font-size="16" font-weight="600">${label}</text></g>`;
      chipX += w + 12;
      return el;
    })
    .join('');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="glow" cx="85%" cy="18%" r="55%">
      <stop offset="0%" stop-color="#ff4d2e" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#0b0c10" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="#0b0c10"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect x="28" y="28" width="1144" height="574" rx="20" fill="none" stroke="rgba(244,242,236,0.12)" stroke-width="1.5"/>
  <circle cx="84" cy="84" r="9" fill="#ff4d2e"/>
  <text x="108" y="92" fill="#f4f2ec" font-family="ui-monospace, monospace" font-size="22" font-weight="700">GRIMM'S RESOLUTION</text>
  <text x="72" y="146" fill="#ff6b52" font-family="ui-monospace, monospace" font-size="18" font-weight="700" letter-spacing="1.4">${escapeXml(eyebrow.toUpperCase())}</text>
  ${titleSvg}
  ${subSvg}
  ${tagsSvg}
  <text x="1128" y="556" text-anchor="end" fill="#626775" font-family="ui-monospace, monospace" font-size="18">grimms-resolution.abhaygp18.workers.dev</text>
</svg>`;

  return new Response(svg, {
    headers: { 'content-type': 'image/svg+xml; charset=utf-8' },
  });
};
