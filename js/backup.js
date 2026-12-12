import * as db from './db.js';
import {SCHEMA_VERSION} from './schema.js';
import {validate} from './validate.js';
export {validate};
export const snapshot = async () => ({app: 'tilo', schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data: await db.dump()});

export async function download(payload, prefix = 'tilo') {
  const file = new File([JSON.stringify(payload, null, 2)], `${prefix}-${payload.exportedAt.slice(0, 10)}.json`, {type: 'application/json'});
  if (/iPhone|iPad/.test(navigator.userAgent) && navigator.canShare?.({files: [file]})) return navigator.share({files: [file]});
  const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(file), download: file.name});
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export async function restore(j, replace) {
  const {data} = validate(j); // до будь-якого запису
  const meta = {app: 'tilo', schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString()};
  await db.importData(data, replace, meta);
}
