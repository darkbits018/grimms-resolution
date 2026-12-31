import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = (process.env.SITE_URL || 'https://grimms-resolution.pages.dev').replace(/\/+$/, '');
const DEVTO_API_KEY = process.env.DEVTO_API_KEY?.trim();
const HASHNODE_PAT = process.env.HASHNODE_PAT?.trim();
const rawPubId = process.env.HASHNODE_PUB_ID?.trim();
const HASHNODE_PUB_ID = rawPubId?.match(/[a-f0-9]{24}/i)?.[0] || rawPubId;

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    throw new Error('Missing YAML frontmatter');
  }

  const [, fmText, body] = match;
  const data = {};
  const lines = fmText.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) continue;

    const kv = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!kv) continue;

    const key = kv[1];
    let val = kv[2].trim();

    if (/^[>|][-+]?$/.test(val)) {
      const isFolded = val.startsWith('>');
      const blockLines = [];
      while (i + 1 < lines.length && (/^\s+/.test(lines[i + 1]) || lines[i + 1].trim() === '')) {
        i++;
        blockLines.push(lines[i].trim());
      }
      data[key] = blockLines
        .filter((l, idx, arr) => l !== '' || (idx > 0 && idx < arr.length - 1))
        .join(isFolded ? ' ' : '\n')
        .trim();
      continue;
    }

    if (val === '' && lines[i + 1]?.trim().startsWith('- ')) {
      const items = [];
      while (i + 1 < lines.length && lines[i + 1].trim().startsWith('- ')) {
        i++;
        items.push(lines[i].trim().slice(2).trim().replace(/^["']|["']$/g, ''));
      }
      data[key] = items;
      continue;
    }

    if (val.startsWith('[') && val.endsWith(']')) {
      data[key] = val
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean);
      continue;
    }

    if (val === 'true') {
      data[key] = true;
      continue;
    }
    if (val === 'false') {
      data[key] = false;
      continue;
    }

    data[key] = val.replace(/^["']|["']$/g, '');
  }

  return { data, body: body.trim() };
}

function absolutizeImages(markdown) {
  return markdown.replace(/!\[([^\]]*)\]\((\/[^)]+)\)/g, (_, alt, relPath) => {
    return `![${alt}](${SITE_URL}${relPath})`;
  });
}

function toSlug(filePath) {
  return path.basename(filePath).replace(/\.(md|mdx)$/i, '');
}

async function postToDevTo({ title, body, tags, canonicalUrl }) {
  if (!DEVTO_API_KEY) {
    console.log('Skipping Dev.to: DEVTO_API_KEY not set.');
    return;
  }

  // Dev.to allows max 4 lowercase alphanumeric tags
  const cleanTags = (tags || [])
    .map((t) => t.toLowerCase().replace(/[^a-z0-9]/g, ''))
    .filter(Boolean)
    .slice(0, 4);

  const res = await fetch('https://dev.to/api/articles', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': DEVTO_API_KEY,
    },
    body: JSON.stringify({
      article: {
        title,
        body_markdown: body,
        published: true,
        tags: cleanTags,
        canonical_url: canonicalUrl,
      },
    }),
  });

  const text = await res.text();
  if (!res.ok) {
    if (res.status === 422 && text.includes('Canonical url has already been taken')) {
      const meRes = await fetch('https://dev.to/api/articles/me/all?per_page=100', {
        headers: { 'api-key': DEVTO_API_KEY },
      });
      if (meRes.ok) {
        const mine = await meRes.json();
        const existing = mine.find((a) => a.canonical_url === canonicalUrl);
        if (existing) {
          const putRes = await fetch(`https://dev.to/api/articles/${existing.id}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              'api-key': DEVTO_API_KEY,
            },
            body: JSON.stringify({
              article: {
                title,
                body_markdown: body,
                published: true,
                tags: cleanTags,
                canonical_url: canonicalUrl,
              },
            }),
          });
          if (putRes.ok) {
            const updated = await putRes.json();
            console.log(`Updated existing Dev.to article: ${updated.url}`);
            return;
          }
        }
      }
      console.warn(
        `Skipping Dev.to: canonical_url already taken (Dev.to locks canonical URLs even after deleting a post).`
      );
      return;
    }
    throw new Error(`Dev.to error (${res.status}): ${text}`);
  }
  const json = JSON.parse(text);
  console.log(`Published to Dev.to: ${json.url}`);
}

async function postToHashnode({ title, body, tags, canonicalUrl }) {
  if (!HASHNODE_PAT || !HASHNODE_PUB_ID) {
    console.log('Skipping Hashnode: HASHNODE_PAT or HASHNODE_PUB_ID not set.');
    return;
  }

  const query = `
    mutation PublishPost($input: PublishPostInput!) {
      publishPost(input: $input) {
        post {
          id
          title
          url
        }
      }
    }
  `;

  const hashnodeTags = (tags || []).slice(0, 5).map((t) => {
    const slug = t.toLowerCase().replace(/[^a-z0-9-]/g, '');
    return { slug, name: t };
  });

  const res = await fetch('https://gql-beta.hashnode.com', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: HASHNODE_PAT,
    },
    body: JSON.stringify({
      query,
      variables: {
        input: {
          title,
          contentMarkdown: body,
          publicationId: HASHNODE_PUB_ID,
          tags: hashnodeTags,
          originalArticleURL: canonicalUrl,
        },
      },
    }),
  });

  const rawText = await res.text();
  let json;
  try {
    json = JSON.parse(rawText);
  } catch {
    throw new Error(`Hashnode returned non-JSON (${res.status}): ${rawText.slice(0, 300)}`);
  }
  if (!res.ok || json.errors) {
    const errText = JSON.stringify(json.errors || json);
    if (errText.includes('Pro plan') || errText.includes('FORBIDDEN')) {
      console.warn(
        'Skipping Hashnode: API publishing requires Hashnode Pro. Use Hashnode Write + Canonical URL manually if on the free plan.'
      );
      return;
    }
    throw new Error(`Hashnode error: ${errText}`);
  }
  console.log(`Published to Hashnode: ${json.data?.publishPost?.post?.url}`);
}

async function main() {
  const files = process.argv.slice(2).filter((f) => /\.(md|mdx)$/i.test(f));
  if (files.length === 0) {
    console.log('No markdown blog files to cross-post.');
    return;
  }

  for (const file of files) {
    if (!fs.existsSync(file)) {
      console.log(`Skipping missing file: ${file}`);
      continue;
    }

    const raw = fs.readFileSync(file, 'utf8');
    const { data, body } = parseFrontmatter(raw);

    if (data.draft === true) {
      console.log(`Skipping draft: ${file}`);
      continue;
    }

    const slug = toSlug(file);
    const canonicalUrl = data.canonicalUrl || `${SITE_URL}/blog/${slug}/`;
    const preparedBody = absolutizeImages(body);

    console.log(`Cross-posting "${data.title}" (${canonicalUrl})...`);

    let hadError = false;
    try {
      await postToDevTo({
        title: data.title,
        body: preparedBody,
        tags: data.tags,
        canonicalUrl,
      });
    } catch (err) {
      hadError = true;
      console.error(err);
    }

    try {
      await postToHashnode({
        title: data.title,
        body: preparedBody,
        tags: data.tags,
        canonicalUrl,
      });
    } catch (err) {
      hadError = true;
      console.error(err);
    }

    if (hadError) {
      process.exitCode = 1;
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
