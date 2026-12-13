// Tiny XLSX reader for Cloudflare Workers (and Node 18+).
// No dependencies: zip central directory + DecompressionStream("deflate-raw") + regex XML.
//
// readXlsx(bytes, opts?) -> { sheets: [{ name, state, rows: string[][] }], date1904 }
//   bytes: ArrayBuffer | Uint8Array
//   opts.sheets: optional (name, index, state) => boolean, to parse only some sheets (saves CPU);
//     state is "visible" | "hidden" | "veryHidden", e.g. (n, i, st) => st === "visible".
// Cell values are strings: shared/inline strings as text, numbers as the stored
// value (e.g. "1359.3900000000001"), booleans "TRUE"/"FALSE", errors like "#N/A".
// Empty cells are "" so columns stay aligned by their A1 reference.

const td = new TextDecoder("utf-8");

// ---------- zip ----------

function u16(b, o) {
  return b[o] | (b[o + 1] << 8);
}
function u32(b, o) {
  return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
}

function listZip(b) {
  // End of central directory: scan back over a possible comment (max 65535 bytes).
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65535); i--) {
    if (
      b[i] === 0x50 &&
      b[i + 1] === 0x4b &&
      b[i + 2] === 0x05 &&
      b[i + 3] === 0x06
    ) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0)
    throw new Error("xlsx: not a zip file (no end of central directory)");
  const count = u16(b, eocd + 10);
  let p = u32(b, eocd + 16);
  if (p === 0xffffffff)
    throw new Error("xlsx: zip64 archives are not supported");
  const entries = new Map();
  for (let n = 0; n < count; n++) {
    if (u32(b, p) !== 0x02014b50)
      throw new Error("xlsx: bad central directory entry");
    const flags = u16(b, p + 8);
    const method = u16(b, p + 10);
    const compSize = u32(b, p + 20);
    const size = u32(b, p + 24);
    const nameLen = u16(b, p + 28),
      extraLen = u16(b, p + 30),
      commentLen = u16(b, p + 32);
    const local = u32(b, p + 42);
    const name = td.decode(b.subarray(p + 46, p + 46 + nameLen));
    entries.set(name, { name, flags, method, compSize, size, local });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function inflateRaw(data) {
  const stream = new Blob([data])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function readEntry(b, e) {
  if (u32(b, e.local) !== 0x04034b50)
    throw new Error("xlsx: bad local header for " + e.name);
  if (e.flags & 1) throw new Error("xlsx: encrypted entry " + e.name);
  const start = e.local + 30 + u16(b, e.local + 26) + u16(b, e.local + 28);
  const data = b.subarray(start, start + e.compSize);
  if (e.method === 0) return data;
  if (e.method === 8) return inflateRaw(data);
  throw new Error(
    "xlsx: unsupported compression method " + e.method + " in " + e.name,
  );
}

// ---------- xml helpers ----------

export function unescapeXml(s) {
  if (s.indexOf("&") < 0 && s.indexOf("_x") < 0) return s;
  return (
    s
      .replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (m, e) => {
        switch (e) {
          case "lt":
            return "<";
          case "gt":
            return ">";
          case "amp":
            return "&";
          case "quot":
            return '"';
          case "apos":
            return "'";
        }
        return String.fromCodePoint(
          e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10),
        );
      })
      // OOXML escapes control characters as _xHHHH_
      .replace(/_x([0-9A-Fa-f]{4})_/g, (m, h) =>
        String.fromCharCode(parseInt(h, 16)),
      )
  );
}

function attr(attrs, name) {
  const m =
    new RegExp("(?:^|\\s)" + name + '\\s*=\\s*"([^"]*)"').exec(attrs) ||
    new RegExp("(?:^|\\s)" + name + "\\s*=\\s*'([^']*)'").exec(attrs);
  return m ? unescapeXml(m[1]) : null;
}

// Concatenate the <t> runs of a string item (plain or rich text), skipping phonetic runs.
function textOf(xml) {
  xml = xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "");
  let out = "";
  const re = /<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g;
  let m;
  while ((m = re.exec(xml))) out += m[1] ? unescapeXml(m[1]) : "";
  return out;
}

export function colIndex(letters) {
  let n = 0;
  for (let i = 0; i < letters.length; i++)
    n = n * 26 + (letters.charCodeAt(i) - 64);
  return n - 1;
}

// ---------- workbook parts ----------

function parseSharedStrings(xml) {
  const out = [];
  const re = /<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g;
  let m;
  while ((m = re.exec(xml))) out.push(m[1] ? textOf(m[1]) : "");
  return out;
}

function parseSheetXml(xml, shared) {
  const rows = [];
  const rowRe = /<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g;
  const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
  let rm,
    nextRow = 0;
  while ((rm = rowRe.exec(xml))) {
    const rAttr = attr(rm[1], "r");
    const ri = rAttr ? parseInt(rAttr, 10) - 1 : nextRow;
    nextRow = ri + 1;
    if (!rm[2]) continue;
    const row = [];
    let cm,
      nextCol = 0;
    cellRe.lastIndex = 0;
    while ((cm = cellRe.exec(rm[2]))) {
      const a = cm[1];
      const ref = attr(a, "r");
      const ci = ref ? colIndex(/^[A-Z]+/.exec(ref)[0]) : nextCol;
      nextCol = ci + 1;
      const body = cm[2] || "";
      const t = attr(a, "t") || "n";
      let val = "";
      if (t === "inlineStr") {
        const is = /<is\b[^>]*>([\s\S]*?)<\/is>/.exec(body);
        val = is ? textOf(is[1]) : "";
      } else {
        const v = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body);
        if (v) {
          const raw = unescapeXml(v[1]);
          if (t === "s") val = shared[parseInt(raw, 10)] ?? "";
          else if (t === "b") val = raw === "1" ? "TRUE" : "FALSE";
          else val = raw; // n, str, e, d
        }
      }
      if (val === "") continue;
      while (row.length < ci) row.push("");
      row[ci] = val;
    }
    while (rows.length < ri) rows.push([]);
    rows[ri] = row;
  }
  // make the grid rectangular-ish: fill holes inside each row
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i] || [];
    for (let j = 0; j < r.length; j++) if (r[j] === undefined) r[j] = "";
    rows[i] = r;
  }
  return rows;
}

function resolveTarget(target) {
  if (target.startsWith("/")) return target.slice(1);
  const parts = ("xl/" + target).split("/");
  const out = [];
  for (const p of parts) {
    if (p === "..") out.pop();
    else if (p !== "." && p !== "") out.push(p);
  }
  return out.join("/");
}

export async function readXlsx(bytes, opts = {}) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const entries = listZip(b);
  const text = async (name) => {
    const e = entries.get(name);
    return e ? td.decode(await readEntry(b, e)) : null;
  };
  const wb = await text("xl/workbook.xml");
  if (!wb) throw new Error("xlsx: xl/workbook.xml missing");
  const relsXml = (await text("xl/_rels/workbook.xml.rels")) || "";
  const rels = new Map();
  for (const m of relsXml.matchAll(/<Relationship\b([^>]*?)\/?>/g)) {
    rels.set(attr(m[1], "Id"), resolveTarget(attr(m[1], "Target") || ""));
  }
  const ssXml = await text("xl/sharedStrings.xml");
  const shared = ssXml ? parseSharedStrings(ssXml) : [];
  const date1904 = /<workbookPr\b[^>]*\bdate1904\s*=\s*"(1|true)"/.test(wb);

  const sheets = [];
  let idx = 0;
  for (const m of wb.matchAll(/<sheet\b([^>]*?)\/?>/g)) {
    const a = m[1];
    const name = attr(a, "name");
    const rid = (/\b[\w]+:id\s*=\s*"([^"]*)"/.exec(a) || [])[1];
    const i = idx++;
    const state = attr(a, "state") || "visible";
    if (opts.sheets && !opts.sheets(name, i, state)) continue;
    const path = rels.get(rid);
    const xml = path ? await text(path) : null;
    sheets.push({ name, state, rows: xml ? parseSheetXml(xml, shared) : [] });
  }
  return { sheets, date1904 };
}

// Excel serial date -> "YYYY-MM-DD" (1900 system by default; pass true for 1904 workbooks).
export function excelDate(serial, date1904 = false) {
  const n = Math.floor(Number(serial));
  if (!Number.isFinite(n))
    throw new Error("excelDate: not a number: " + serial);
  // 1900 system: day 1 = 1900-01-01, with Lotus's fake 1900-02-29 (serial 60).
  const base = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  const days = date1904 ? n : n < 61 ? n + 1 : n;
  return new Date(base + days * 86400000).toISOString().slice(0, 10);
}
