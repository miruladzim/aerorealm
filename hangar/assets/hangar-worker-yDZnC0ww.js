// Builds aircraft for the military hangar away from the page, so that it stays smooth meanwhile. It shapes the parts, paints
// the sheets and lays the marks, and sends them over as plain arrays. See `createWorkshop` in workshop.js. On the web all of that
// was done before (scripts/stock-hangar.mjs), and the worker only fetches it.
import { MEASURED } from '../aerorealm/src/models/military/index.js';
import { crewPictures } from '../aerorealm/src/models/military/crew-paint.js';
import { loadEmblems } from '../aerorealm/src/models/military/emblems.js';
import { shapeJet, skins, workshop } from '../aerorealm/src/models/military/jet.js';
import { createMarks } from '../aerorealm/src/models/military/marks.js';
import { pack, unzip } from './parcel.js';

workshop.take = (spec) => spec;
const emblems = loadEmblems().catch(() => {});
let last = null; // the aircraft built most recently, which may be asked for in another livery

/** The points of a picture from its bottom row up, as the graphics card wants them. */
function picture(canvas) {
  const { width, height } = canvas, from = canvas.getContext('2d').getImageData(0, 0, width, height).data, data = new Uint8Array(from.length), row = width * 4;
  for (let y = 0; y < height; y++) data.set(from.subarray(y * row, (y + 1) * row), (height - 1 - y) * row);
  return { width, height, data };
}

function look(livery) {
  const { spec: { sheets }, badges } = last;
  badges.during(() => sheets.setLivery(livery));
  const { pictures, overs } = badges.state();
  return { paint: picture(sheets.paint.image), shine: picture(sheets.shine.image), marks: { pictures: pictures.map(picture), overs } };
}

async function build({ id, livery, maxTexture }) {
  if (!id) return { crew: crewPictures().map((t) => picture(t.image)) };
  await emblems;
  if (last?.id !== id) {
    last = null;
    const spec = MEASURED[id]({ maxTexture }), shapes = shapeJet(spec);
    last = { id, spec, shapes, badges: createMarks(spec.sheets.paint, skins(shapes)) };
  }
  const { levels, sheets, ...spec } = last.spec;
  return { spec: livery ? null : { ...spec, shapes: last.shapes }, look: look(livery ?? spec.livery) };
}

/** The same as `build`, from the files at `stock`. */
async function fetched({ id, livery, maxTexture, stock }) {
  const open = async (name) => { const answer = await fetch(stock + name); if (!answer.ok) throw new Error(name + ': ' + answer.status); return answer; };
  // The files hold the pictures upside down already.
  const points = async (name, smaller = false) => {
    const art = await createImageBitmap(await (await open(name + '.webp')).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), list = [];
    let from = art, k = Math.min(1, maxTexture / art.width), w = Math.round(art.width * k), h = Math.round(art.height * k);
    for (;;) {
      const sheet = new OffscreenCanvas(w, h), pen = sheet.getContext('2d', { willReadFrequently: true });
      pen.imageSmoothingQuality = 'high'; pen.drawImage(from, 0, 0, w, h);
      list.push({ width: w, height: h, data: new Uint8Array(pen.getImageData(0, 0, w, h).data.buffer) });
      if (!smaller || w < 2) break;
      from = sheet; w /= 2; h /= 2;
    }
    art.close();
    return list;
  };
  if (!id) return { crew: (await Promise.all([points('crew-colour'), points('crew-shine')])).flat() };
  const name = id + '-' + (livery ?? 'first');
  const [spec, overs, [paint], [shine], pictures] = await Promise.all([livery ? null : open(id + '.bin').then((a) => unzip(a.body)), open(name + '.bin').then((a) => unzip(a.body)), points(name + '-paint'), points(name + '-shine'), points(name + '-marks', true)]);
  return { spec, look: { paint, shine, marks: { pictures, overs } } };
}

// One at a time, as the sheets of the last one are painted again for another livery.
let turn = Promise.resolve();
onmessage = ({ data }) => {
  turn = turn.then(() => (data.stock ? fetched(data).catch(() => build(data)) : build(data))).then((made) => {
    const { look: sheets } = made, pictures = made.crew ?? [sheets.paint, sheets.shine, ...sheets.marks.pictures];
    postMessage({ made: pack(made) }, pictures.map((p) => p.data.buffer));
  }).catch((error) => postMessage({ error: String(error?.stack ?? error) }));
};
