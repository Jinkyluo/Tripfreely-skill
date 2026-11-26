// 从维基百科词条取头图做封面或每日风景图，并记下作者和授权。
// 用法：node fetch-cover.mjs "<词条名>" <输出目录> [--lang en] [--name cover] [--max-kb 750]
// 成功时写出 <name>.jpg（或 .png/.webp）和 <name>-credit.json，并打印 JSON 结果；
// 头图不适合（没有、竖图、地图或旗帜、太大）时以非零状态退出，提示改用下一档封面方案。
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const USER_AGENT = 'travel-guide-skill/1.0 (travel guide cover fetcher)';
const NOT_A_PHOTO = /\b(map|locator|location|flag|coat[ _]of[ _]arms|seal|emblem|logo|symbol|diagram)\b/i;
const WIDTHS = [1600, 1280, 1024];

export class CoverError extends Error {}

const stripTags = value => String(value || '')
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
  .replace(/\s+/g, ' ').trim();

async function getJson(fetchImpl, url) {
  const response = await fetchImpl(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } });
  if (!response.ok) throw new CoverError(`请求失败 ${response.status}：${url}`);
  return response.json();
}

export async function fetchCover({ title, lang = 'en', maxBytes = 750 * 1024, fetch: fetchImpl = globalThis.fetch }) {
  const wiki = `https://${lang}.wikipedia.org`;
  const summary = await getJson(fetchImpl, `${wiki}/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`);
  const lead = summary.originalimage;
  if (!lead?.source) throw new CoverError(`词条「${title}」没有头图`);
  const fileName = decodeURIComponent(new URL(lead.source).pathname.split('/').pop());
  if (!/\.(jpe?g|png|webp)$/i.test(fileName)) throw new CoverError(`头图不是照片格式：${fileName}`);
  if (NOT_A_PHOTO.test(fileName.replace(/[_-]/g, ' '))) throw new CoverError(`头图像是地图或旗帜：${fileName}`);
  if (!(lead.width >= lead.height * 1.2)) throw new CoverError(`头图不是横图（${lead.width}×${lead.height}）`);

  for (const width of WIDTHS) {
    const info = await getJson(fetchImpl, `${wiki}/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=${width}&titles=${encodeURIComponent('File:' + fileName)}`);
    const page = Object.values(info.query?.pages || {})[0];
    const image = page?.imageinfo?.[0];
    if (!image) throw new CoverError(`查不到图片信息：${fileName}`);
    const meta = image.extmetadata || {};
    const url = image.thumburl || image.url;
    const response = await fetchImpl(url, { headers: { 'User-Agent': USER_AGENT } });
    if (!response.ok) throw new CoverError(`下载失败 ${response.status}：${url}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > maxBytes) continue;
    const artist = stripTags(meta.Artist?.value) || '佚名';
    const license = stripTags(meta.LicenseShortName?.value) || '见来源页';
    const ext = (url.match(/\.(jpe?g|png|webp)(?:$|\?)/i)?.[1] || 'jpg').toLowerCase().replace('jpeg', 'jpg');
    return {
      bytes,
      ext,
      credit: {
        title: summary.title || title,
        page: summary.content_urls?.desktop?.page || `${wiki}/wiki/${encodeURIComponent(title)}`,
        file: fileName,
        source: image.descriptionurl || url,
        artist,
        license,
        licenseUrl: stripTags(meta.LicenseUrl?.value),
        attributionRequired: stripTags(meta.AttributionRequired?.value) !== 'false',
        credit: `照片：${artist} · ${license} · Wikimedia Commons`,
      },
    };
  }
  throw new CoverError(`头图压缩到 ${WIDTHS.at(-1)}px 宽仍超过 ${Math.round(maxBytes / 1024)} KB`);
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { lang: { type: 'string' }, name: { type: 'string' }, 'max-kb': { type: 'string' } },
  });
  if (positionals.length !== 2) throw new CoverError('用法：node fetch-cover.mjs "<词条名>" <输出目录> [--lang en] [--name cover] [--max-kb 750]');
  const [title, outDir] = positionals;
  const name = values.name || 'cover';
  const maxKb = Number(values['max-kb'] || 750);
  const result = await fetchCover({ title, lang: values.lang || 'en', maxBytes: maxKb * 1024 });
  await mkdir(resolve(outDir), { recursive: true });
  const imagePath = resolve(outDir, `${name}.${result.ext}`);
  const creditPath = resolve(outDir, `${name}-credit.json`);
  await writeFile(imagePath, result.bytes);
  await writeFile(creditPath, JSON.stringify(result.credit, null, 2) + '\n');
  console.log(JSON.stringify({ image: imagePath, creditFile: creditPath, ...result.credit }, null, 2));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error.message);
    process.exit(error instanceof CoverError ? 2 : 1);
  });
}
