const fs = require('node:fs/promises');
const path = require('node:path');
const art = require('../public/art.js');

async function main() {
  const dir = path.resolve(__dirname, '../dist/photos');
  await fs.mkdir(dir, {recursive:true});
  for (const photo of [art.hero, ...art.cards]) {
    const target = path.join(dir, photo.slug + '.jpg');
    try {
      const response = await fetch(photo.url, {
        headers:{'User-Agent':'BiasLoop-Classroom/1.0 (https://github.com/Ruqiwon4ever/BiasLoop-FINTECH564)'},
        signal:AbortSignal.timeout(12000)
      });
      if (!response.ok) throw Error('HTTP ' + response.status);
      const bytes=Buffer.from(await response.arrayBuffer());
      if(bytes.length<1000 || bytes[0]!==0xff || bytes[1]!==0xd8) throw Error('Invalid JPEG');
      await fs.writeFile(target,bytes);
      console.log('Stored photo:',photo.slug,bytes.length);
    } catch (error) {
      // The gallery also supports the original Commons URL when a mirror is unavailable.
      console.warn('Original photo will be used for',photo.slug,error.message);
    }
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
