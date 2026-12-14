import { createHash, randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, writeFile, rename, rm } from 'node:fs/promises';
import { join, basename } from 'node:path';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';

const call = promisify(execFile);
const formats = new Set(['jpeg','png','heic','heif','webp','tiff','avif']);
const originalNames = {jpeg:'jpg',png:'png',tiff:'tiff',webp:'webp',heic:'heic',heif:'heif',avif:'avif'};
export const uploadLimit = 20 * 1024 * 1024;

export class PhotoError extends Error {}

function readInfo(output) {
  const properties = Object.fromEntries([...output.matchAll(/^\s*(\w+):[ \t]*([^\n]+)$/gm)].map(([, name, value]) => [name,value.trim()]));
  return {format:properties.format,width:+properties.pixelWidth,height:+properties.pixelHeight,orientation:+properties.orientation||1};
}

async function imageInfo(path) {
  const {stdout} = await call('/usr/bin/sips',['-g','format','-g','pixelWidth','-g','pixelHeight','-g','orientation',path],{timeout:12000});
  return readInfo(stdout);
}

// The decoder writes a new JPEG. Drop application and comment segments that can
// carry EXIF, IPTC, XMP or comments before the image scans.
export function stripJpegMetadata(jpeg) {
  if (jpeg.readUInt16BE(0) !== 0xffd8) throw new PhotoError('Could not prepare a clean JPEG.');
  const chunks = [jpeg.subarray(0,2)];
  let offset = 2;
  while(offset + 4 < jpeg.length) {
    const start = offset;
    if(jpeg[offset++] !== 0xff) break;
    while(jpeg[offset] === 0xff) offset++;
    const marker = jpeg[offset++];
    if(marker === 0xda) return Buffer.concat([...chunks,jpeg.subarray(start)]);
    const size = jpeg.readUInt16BE(offset);
    if (size < 2 || offset + size > jpeg.length) break;
    offset += size;
    // JFIF, ICC and Adobe colour markers are safe. Everything else in APP/COM is removed.
    if (marker < 0xe0 || marker > 0xef && marker !== 0xfe || [0xe0,0xe2,0xee].includes(marker)) {
      chunks.push(jpeg.subarray(start,offset));
    }
  }
  throw new PhotoError('Could not prepare a clean JPEG.');
}

const operations = {
  2:[['--flip','horizontal']],3:[['--rotate','180']],4:[['--flip','vertical']],
  5:[['--rotate','90'],['--flip','horizontal']],6:[['--rotate','90']],
  7:[['--rotate','90'],['--flip','vertical']],8:[['--rotate','270']]
};
async function normalizeImage(input, output, info) {
  await call('/usr/bin/sips',['-s','format','jpeg','-s','formatOptions','best','-Z','2560',input,'--out',output],{timeout:20000});
  // When sips carries the orientation tag to its JPEG, apply that transform once
  // before removing it. Images already normalized by the decoder have orientation 1.
  const decoded = await imageInfo(output);
  if (decoded.orientation > 1 && decoded.orientation === info.orientation) {
    for (const operation of operations[decoded.orientation] || []) {
      await call('/usr/bin/sips',[...operation,output],{timeout:12000});
    }
  }
}
export async function processPhoto(bytes, name, dataDirectory) {
  if (!bytes.length || bytes.length > uploadLimit) throw new PhotoError('Choose a photo under 20 MB.');
  const digest = createHash('sha256').update(bytes).digest('hex');
  const id = 'photo-' + digest.slice(0,24);
  const originals = join(dataDirectory,'originals');
  const derivatives = join(dataDirectory,'derivatives');
  await mkdir(originals,{recursive:true,mode:0o700});
  await mkdir(derivatives,{recursive:true,mode:0o700});
  const temp = await mkdtemp(join(dataDirectory,'image-'));
  try {
    const input = join(temp,'input');
    await writeFile(input,bytes,{mode:0o600});
    const info = await imageInfo(input);
    if (!formats.has(info.format) || !info.width || !info.height || info.width * info.height > 64e6) {
      throw new PhotoError('Use a JPEG, PNG, HEIC, WebP, TIFF or AVIF photo under 64 megapixels.');
    }
    const master = join(temp,'normal.jpg');
    await normalizeImage(input,master,info);
    const normalized = await imageInfo(master);
    const widths = [...new Set([540,860,1280,1920,2560].map(w => Math.min(w,normalized.width)))];
    const variants = [];
    for (const target of widths) {
      const file = id + '-' + target + '.jpg';
      const derived = join(temp,file);
      const quality = target > 1400 ? '62' : '76';
      await call('/usr/bin/sips',['-s','format','jpeg','-s','formatOptions',quality,'--resampleWidth',String(target),master,'--out',derived],{timeout:20000});
      const resized = await imageInfo(derived);
      const clean = stripJpegMetadata(await readFile(derived));
      await writeFile(derived,clean,{mode:0o600});
      await rename(derived,join(derivatives,file));
      variants.push({file:'assets/published/'+file,width:resized.width,height:resized.height});
    }
    const storedOriginal = digest + '.' + originalNames[info.format];
    await rename(input,join(originals,storedOriginal));
    return {id, digest, original:storedOriginal, filename:basename(name).slice(0,140)||'Photo',
      originalWidth:normalized.width,originalHeight:normalized.height,variants,alt:'',caption:'',
      credit:'',state:'private',source:'Uploaded from device',desktop:[50,50],mobile:[50,50]};
  } catch (error) {
    if(error instanceof PhotoError) throw error;
    if (error.code === 'ENOENT' && error.path === '/usr/bin/sips') throw new PhotoError('The preview image converter is unavailable on this computer.');
    const detail = randomUUID().slice(0,8);
    if (!['EACCES','ENOENT','ENOSPC'].includes(error.code)) {
      throw new PhotoError('This file could not be read as a photo. Choose another file and retry.');
    }
    console.error('Preview photo storage failure',detail,error.code);
    throw new PhotoError('The upload could not be saved. Retry after checking available storage.');
  } finally {
    await rm(temp,{recursive:true,force:true});
  }
}
