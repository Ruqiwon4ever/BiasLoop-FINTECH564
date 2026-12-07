const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const groups = require('../public/archive-data.json');

const production = 'https://biasloop-fintech564.vercel.app/';
function previewSources(catalog) {
  const assets = new Map();
  for (const group of catalog) for (const member of group.members) {
    if (member.portrait) assets.set(group.slug + '-' + member.slug, member.portrait);
    for (const card of member.cards) assets.set(card.id, card.image);
  }
  return assets;
}
async function lastPublishedSources() {
  if (!process.env.VERCEL) return new Map();
  try {
    const response=await fetch(production+'archive-data.json',{signal:AbortSignal.timeout(4000)});
    if(response.ok)return previewSources(await response.json());
  } catch {}
  return new Map();
}
async function main() {
  const dir = path.resolve(__dirname, '../dist/reference');
  const assets=previewSources(groups), previous=await lastPublishedSources();
  await fs.mkdir(dir, {recursive:true});
  const queue = Array.from(assets);
  let stored = 0, index = 0;
  async function readNext() {
    while (index < queue.length) {
      const [name, url] = queue[index++];
      try {
        // Copy an already-optimized front only when the previous release used the exact same source image.
        if (previous.get(name)===url) {
          try {
            const cached=await fetch(production+'reference/'+encodeURIComponent(name)+'.webp',{signal:AbortSignal.timeout(4000)});
            if(cached.ok && cached.headers.get('content-type')?.startsWith('image/webp')){
              const bytes=Buffer.from(await cached.arrayBuffer());
              if((await sharp(bytes).metadata()).format==='webp'){
                await fs.writeFile(path.join(dir,name+'.webp'),bytes);stored++;continue;
              }
            }
          } catch {}
        }
        const response = await fetch(url, {signal:AbortSignal.timeout(15000)});
        if (!response.ok) throw Error('HTTP ' + response.status);
        const bytes = Buffer.from(await response.arrayBuffer());
        await sharp(bytes).rotate().resize({width:560,height:840,fit:'inside',withoutEnlargement:true}).webp({quality:84}).toFile(path.join(dir, name + '.webp'));
        stored++;
      } catch (err) {
        console.warn('Original image fallback:', name, err.message);
      }
    }
  }
  await Promise.all(Array.from({length:6},readNext));
  console.log('Archive image previews stored:',stored,'of',queue.length);
}
main().catch(err=>{console.error(err);process.exitCode=1;});
