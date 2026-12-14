export function validMp4(data: Buffer) {
  let movie = false, payload = false;
  for (let offset = 0; offset < data.length;) {
    if (offset + 8 > data.length) return false;
    const size = data.readUInt32BE(offset);
    const type = data.toString("latin1", offset + 4, offset + 8);
    if (size < 8 || offset + size > data.length) return false;
    if (!offset && (type !== "ftyp" || size < 16 ||
        !/^(isom|iso[2-9]|mp4[12]|avc1|M4V )$/.test(data.toString("latin1",8,12)))) return false;
    if (type === "moov" && data.subarray(offset+8, offset+size).includes("vide")) movie = true;
    if (type === "mdat" && size > 8) payload = true;
    offset += size;
  }
  return movie && payload;
}

export function byteRange(header: string, length: number) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0,length-Number(match[2]));
  const end = match[1] && match[2] ? Math.min(length-1,Number(match[2])) : length-1;
  return start <= end ? { start, end } : null;
}
