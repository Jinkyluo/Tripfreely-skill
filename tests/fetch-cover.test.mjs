// 维基百科封面脚本测试：用假的网络请求，不联网。运行：node tests/fetch-cover.test.mjs
import { fetchCover, CoverError } from '../scripts/fetch-cover.mjs';

let ok = 0;
const check = (condition, message) => { if (!condition) throw new Error('FAIL ' + message); ok++; console.log('ok', message); };

// 按 URL 返回预设内容的假 fetch；图片大小按请求宽度决定。
function fakeFetch({ lead, sizeFor = () => 400 * 1024, meta }) {
  const calls = [];
  const fn = async url => {
    calls.push(url);
    const json = body => ({ ok: true, status: 200, json: async () => body });
    if (url.includes('/api/rest_v1/page/summary/')) return json({ title: 'Bangkok', originalimage: lead, content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Bangkok' } } });
    if (url.includes('/w/api.php')) {
      const width = Number(new URL(url).searchParams.get('iiurlwidth'));
      return json({ query: { pages: { 1: { imageinfo: [{ thumburl: `https://upload.example/thumb/${width}px-x.jpg`, descriptionurl: 'https://commons.wikimedia.org/wiki/File:x.jpg', extmetadata: meta } ] } } } });
    }
    const width = Number(url.match(/(\d+)px-/)?.[1]);
    return { ok: true, status: 200, arrayBuffer: async () => new Uint8Array(sizeFor(width)).buffer };
  };
  return { fn, calls };
}
const meta = {
  Artist: { value: '<a href="//x">Ninara</a> from Helsinki' },
  LicenseShortName: { value: 'CC BY 2.0' },
  LicenseUrl: { value: 'https://creativecommons.org/licenses/by/2.0' },
  AttributionRequired: { value: 'true' },
};
const landscape = { source: 'https://upload.wikimedia.org/wikipedia/commons/7/7d/Bangkok_skyline.jpg', width: 3000, height: 2000 };
const rejects = async (options, pattern, message) => {
  try { await fetchCover(options); } catch (error) { return check(error instanceof CoverError && pattern.test(error.message), message); }
  throw new Error('FAIL ' + message + '（没有报错）');
};

const good = fakeFetch({ lead: landscape, meta });
const result = await fetchCover({ title: 'Bangkok', fetch: good.fn });
check(result.ext === 'jpg' && result.bytes.length === 400 * 1024, '取到横向头图');
check(result.credit.artist === 'Ninara from Helsinki' && result.credit.license === 'CC BY 2.0', '作者去掉 HTML，授权正确');
check(result.credit.credit === '照片：Ninara from Helsinki · CC BY 2.0 · Wikimedia Commons' && result.credit.attributionRequired, '生成署名文字');
check(good.calls.every(url => !url.includes('key=')), '不需要 API 密钥');

const shrink = fakeFetch({ lead: landscape, meta, sizeFor: width => (width > 1024 ? 900 : 500) * 1024 });
const smaller = await fetchCover({ title: 'Bangkok', fetch: shrink.fn });
check(smaller.bytes.length === 500 * 1024 && shrink.calls.some(url => url.includes('1024px-')), '太大时自动取更小的尺寸');

await rejects({ title: 'X', fetch: fakeFetch({ lead: undefined, meta }).fn }, /没有头图/, '没有头图时报错');
await rejects({ title: 'X', fetch: fakeFetch({ lead: { ...landscape, width: 1000, height: 1500 }, meta }).fn }, /不是横图/, '竖图时报错');
await rejects({ title: 'X', fetch: fakeFetch({ lead: { ...landscape, source: 'https://upload.wikimedia.org/x/Thailand_location_map.jpg' }, meta }).fn }, /地图或旗帜/, '地图头图时报错');
await rejects({ title: 'X', fetch: fakeFetch({ lead: { ...landscape, source: 'https://upload.wikimedia.org/x/Flag_of_Thailand.svg' }, meta }).fn }, /不是照片格式/, 'SVG 头图时报错');
await rejects({ title: 'X', fetch: fakeFetch({ lead: landscape, meta, sizeFor: () => 900 * 1024 }).fn }, /仍超过/, '怎么缩都太大时报错');

console.log(ok + ' checks passed');
