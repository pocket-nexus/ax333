// Minimal ELF32 little-endian helpers for the PSP build:
//   - setElfFlags(): rewrite e_flags (used to relabel the SDK's EABI32 assembly
//     stubs / libgcc soft-float helpers as O32 so lld links them with Clang
//     objects; every routine we call takes <= 4 register arguments, which pass
//     identically under both conventions)
//   - fixupImports(): the job of the SDK's psp-fixup-imports. Each import stub
//     (.sceStub.text, 8 bytes) holds [address of its .lib.stub entry, NID]; the
//     .lib.stub entries start with func_count = 0 and placeholder table
//     pointers. Fill in, per library, the stub/NID table addresses and count.

const SHT_REL = 9;

interface Section {
  name: string;
  type: number;
  addr: number;
  offset: number;
  size: number;
}

export function readElfFlags(buf: Uint8Array): number {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  return dv.getUint32(0x24, true);
}

export function setElfFlags(buf: Uint8Array, flags: number): void {
  if (buf[0] !== 0x7f || buf[1] !== 0x45 || buf[2] !== 0x4c || buf[3] !== 0x46) throw new Error("not an ELF file");
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  dv.setUint32(0x24, flags >>> 0, true);
}

function sections(buf: Uint8Array): Section[] {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const shoff = dv.getUint32(0x20, true);
  const shentsize = dv.getUint16(0x2e, true);
  const shnum = dv.getUint16(0x30, true);
  const shstrndx = dv.getUint16(0x32, true);
  const raw = [];
  for (let i = 0; i < shnum; i++) {
    const o = shoff + i * shentsize;
    raw.push({
      nameOff: dv.getUint32(o, true),
      type: dv.getUint32(o + 4, true),
      addr: dv.getUint32(o + 12, true),
      offset: dv.getUint32(o + 16, true),
      size: dv.getUint32(o + 20, true),
    });
  }
  const strtab = raw[shstrndx]!;
  const nameAt = (off: number) => {
    let end = strtab.offset + off;
    while (buf[end] !== 0) end++;
    return new TextDecoder().decode(buf.subarray(strtab.offset + off, end));
  };
  return raw.map((r) => ({ name: nameAt(r.nameOff), type: r.type, addr: r.addr, offset: r.offset, size: r.size }));
}

export interface FixupReport {
  libraries: { name: string; count: number }[];
}

export function fixupImports(buf: Uint8Array): FixupReport {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const secs = sections(buf);
  const find = (n: string) => secs.find((s) => s.name === n);
  const libStub = find(".lib.stub");
  const stubText = find(".sceStub.text");
  const nidSec = find(".rodata.sceNid");
  if (!libStub || !stubText || !nidSec) throw new Error("fixupImports: missing .lib.stub/.sceStub.text/.rodata.sceNid");
  if (secs.some((s) => s.type === SHT_REL && s.name === ".rel.lib.stub")) {
    throw new Error("fixupImports: expected a non-relocatable static executable");
  }
  if (stubText.size / 8 !== nidSec.size / 4) {
    throw new Error(`fixupImports: ${stubText.size / 8} stubs but ${nidSec.size / 4} NIDs`);
  }
  const vaddrToOff = (sec: Section, vaddr: number) => sec.offset + (vaddr - sec.addr);
  const stubCount = stubText.size / 8;
  const report: FixupReport = { libraries: [] };
  for (let e = 0; e + 20 <= libStub.size; e += 20) {
    const entryAddr = libStub.addr + e;
    const entryOff = libStub.offset + e;
    let first = -1;
    let count = 0;
    for (let i = 0; i < stubCount; i++) {
      const owner = dv.getUint32(stubText.offset + i * 8, true);
      if (owner !== entryAddr) continue;
      if (first < 0) first = i;
      else if (i !== first + count) throw new Error(`fixupImports: stubs of entry 0x${entryAddr.toString(16)} are not contiguous`);
      count++;
    }
    const nameAddr = dv.getUint32(entryOff, true);
    let name = "?";
    const nameSec = secs.find((s) => s.addr && nameAddr >= s.addr && nameAddr < s.addr + s.size && s.type !== SHT_REL);
    if (nameSec) {
      const o = vaddrToOff(nameSec, nameAddr);
      let end = o;
      while (buf[end] !== 0 && end - o < 64) end++;
      name = new TextDecoder().decode(buf.subarray(o, end));
    }
    if (count === 0) {
      report.libraries.push({ name, count: 0 });
      continue;
    }
    // Every stub's second word is its NID; the NID table runs in stub order.
    for (let i = first; i < first + count; i++) {
      const stubNid = dv.getUint32(stubText.offset + i * 8 + 4, true);
      const tableNid = dv.getUint32(nidSec.offset + i * 4, true);
      if (stubNid !== tableNid) throw new Error(`fixupImports: NID mismatch at stub ${i} (${name})`);
    }
    const word2 = dv.getUint32(entryOff + 8, true);
    dv.setUint32(entryOff + 8, ((count & 0xffff) << 16) | (word2 & 0xffff), true);
    dv.setUint32(entryOff + 12, nidSec.addr + first * 4, true);
    dv.setUint32(entryOff + 16, stubText.addr + first * 8, true);
    for (let i = first; i < first + count; i++) {
      dv.setUint32(stubText.offset + i * 8, 0x03e00008, true); // jr $ra
      dv.setUint32(stubText.offset + i * 8 + 4, 0x00000000, true); // nop
    }
    report.libraries.push({ name, count });
  }
  return report;
}
