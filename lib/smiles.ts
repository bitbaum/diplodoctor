/**
 * Draw a molecule from SMILES as a faint line constellation.
 *
 * The layout is a small 2D depiction: rings as regular polygons, chains grown
 * outward. It is accurate enough to recognise LSD, psilocybin and 2C-B, and
 * it never labels the drawing.
 */

export type Atom = { el: string; aromatic: boolean; x: number; y: number };
export type Bond = { a: number; b: number; order: number };
export type Molecule = { atoms: Atom[]; bonds: Bond[] };

const TWO = new Set(["Cl", "Br"]);

export function parseSmiles(smiles: string): {
  atoms: { el: string; aromatic: boolean }[];
  bonds: Bond[];
} {
  const atoms: { el: string; aromatic: boolean }[] = [];
  const bonds: Bond[] = [];
  const rings = new Map<string, { atom: number; order: number }>();
  const stack: number[] = [];
  let i = 0;
  let prev = -1;
  let pending = 1;

  const addAtom = (el: string, aromatic: boolean) => {
    const idx = atoms.length;
    atoms.push({ el, aromatic });
    if (prev >= 0) bonds.push({ a: prev, b: idx, order: pending });
    prev = idx;
    pending = 1;
    return idx;
  };

  while (i < smiles.length) {
    const c = smiles[i]!;
    if (c === "(") {
      stack.push(prev);
      i++;
      continue;
    }
    if (c === ")") {
      prev = stack.pop() ?? prev;
      i++;
      continue;
    }
    if (c === "=") {
      pending = 2;
      i++;
      continue;
    }
    if (c === "#") {
      pending = 3;
      i++;
      continue;
    }
    if (c === "-" || c === "/" || c === "\\" || c === ":") {
      pending = c === ":" ? 1 : pending;
      i++;
      continue;
    }
    if (c === ".") {
      prev = -1;
      i++;
      continue;
    }
    if (c === "[") {
      const end = smiles.indexOf("]", i);
      const inner = smiles.slice(i + 1, end);
      const m = inner.match(/^(\d+)?([A-Z][a-z]?|[a-z]{1,2})/);
      const raw = m?.[2] ?? "C";
      const aromatic = raw === raw.toLowerCase();
      addAtom(aromatic ? raw.toUpperCase() : raw, aromatic);
      i = end + 1;
      continue;
    }
    if (/[0-9]/.test(c) || (c === "%" && /[0-9]/.test(smiles[i + 1] ?? ""))) {
      let key = c;
      if (c === "%") {
        key = smiles.slice(i + 1, i + 3);
        i += 3;
      } else i++;
      const open = rings.get(key);
      if (!open) rings.set(key, { atom: prev, order: pending });
      else {
        bonds.push({ a: open.atom, b: prev, order: Math.max(open.order, pending) });
        rings.delete(key);
      }
      pending = 1;
      continue;
    }
    const two = smiles.slice(i, i + 2);
    if (TWO.has(two)) {
      addAtom(two, false);
      i += 2;
      continue;
    }
    if (/[A-Za-z]/.test(c)) {
      const aromatic = c === c.toLowerCase();
      addAtom(c.toUpperCase(), aromatic);
      i++;
      continue;
    }
    i++;
  }
  return { atoms, bonds };
}

export function layoutSmiles(smiles: string): Molecule {
  const parsed = parseSmiles(smiles);
  const n = parsed.atoms.length;
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const b of parsed.bonds) {
    adj[b.a]!.push(b.b);
    adj[b.b]!.push(b.a);
  }
  const atoms: Atom[] = parsed.atoms.map((a) => ({ ...a, x: 0, y: 0 }));
  const placed = new Set<number>();
  const rings = findRings(adj);

  const BOND = 36;
  if (rings[0]) {
    placeRing(atoms, rings[0], 0, 0, BOND, placed);
    for (const ring of rings.slice(1)) {
      const shared = ring.filter((i) => placed.has(i));
      if (shared.length >= 2) fuseRing(atoms, ring, shared, BOND, placed);
      else if (shared.length === 1) attachRing(atoms, ring, shared[0]!, adj, BOND, placed);
    }
  } else if (n > 0) {
    atoms[0]!.x = 0;
    atoms[0]!.y = 0;
    placed.add(0);
  }

  // Grow remaining atoms from placed neighbours.
  let guard = 0;
  while (placed.size < n && guard++ < n * 4) {
    for (let i = 0; i < n; i++) {
      if (placed.has(i)) continue;
      const known = adj[i]!.filter((j) => placed.has(j));
      if (known.length === 0) continue;
      const origin = atoms[known[0]!]!;
      const others = adj[known[0]!]!.filter((j) => placed.has(j));
      let angle = (placed.size * 2.2) % (Math.PI * 2);
      if (others.length > 0) {
        const o = atoms[others[0]!]!;
        angle = Math.atan2(origin.y - o.y, origin.x - o.x) + Math.PI / 3;
      }
      atoms[i]!.x = origin.x + Math.cos(angle) * BOND;
      atoms[i]!.y = origin.y + Math.sin(angle) * BOND;
      placed.add(i);
    }
  }

  relax(atoms, parsed.bonds, BOND);
  return { atoms, bonds: parsed.bonds };
}

/** Pull bonded atoms toward one bond length and push overlapping atoms apart. */
function relax(atoms: Atom[], bonds: Bond[], bond: number) {
  for (let step = 0; step < 80; step++) {
    const dx = atoms.map(() => 0);
    const dy = atoms.map(() => 0);
    for (const b of bonds) {
      const a = atoms[b.a]!;
      const c = atoms[b.b]!;
      const vx = c.x - a.x;
      const vy = c.y - a.y;
      const d = Math.hypot(vx, vy) || 0.01;
      const f = (d - bond) * 0.15;
      dx[b.a]! += (vx / d) * f;
      dy[b.a]! += (vy / d) * f;
      dx[b.b]! -= (vx / d) * f;
      dy[b.b]! -= (vy / d) * f;
    }
    for (let i = 0; i < atoms.length; i++) {
      for (let j = i + 1; j < atoms.length; j++) {
        const vx = atoms[j]!.x - atoms[i]!.x;
        const vy = atoms[j]!.y - atoms[i]!.y;
        const d = Math.hypot(vx, vy) || 0.01;
        if (d < bond * 0.85) {
          const f = ((bond * 0.85 - d) / d) * 0.2;
          dx[i]! -= vx * f;
          dy[i]! -= vy * f;
          dx[j]! += vx * f;
          dy[j]! += vy * f;
        }
      }
    }
    for (let i = 0; i < atoms.length; i++) {
      atoms[i]!.x += dx[i]!;
      atoms[i]!.y += dy[i]!;
    }
  }
}

function findRings(adj: number[][]): number[][] {
  const rings: number[][] = [];
  const seen = new Set<string>();
  const n = adj.length;
  const path: number[] = [];
  const walk = (u: number, start: number, depth: number) => {
    if (depth > 8) return;
    for (const v of adj[u]!) {
      if (v === start && path.length >= 5) {
        const key = [...path].sort((a, b) => a - b).join("-");
        if (!seen.has(key)) {
          seen.add(key);
          rings.push([...path]);
        }
      } else if (!path.includes(v) && v >= start) {
        path.push(v);
        walk(v, start, depth + 1);
        path.pop();
      }
    }
  };
  for (let s = 0; s < n; s++) {
    path.length = 0;
    path.push(s);
    walk(s, s, 1);
  }
  return rings.sort((a, b) => a.length - b.length);
}

function placeRing(
  atoms: Atom[],
  ring: number[],
  cx: number,
  cy: number,
  bond: number,
  placed: Set<number>,
) {
  const r = bond / (2 * Math.sin(Math.PI / ring.length));
  ring.forEach((idx, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / ring.length;
    atoms[idx]!.x = cx + Math.cos(a) * r;
    atoms[idx]!.y = cy + Math.sin(a) * r;
    placed.add(idx);
  });
}

function fuseRing(
  atoms: Atom[],
  ring: number[],
  shared: number[],
  bond: number,
  placed: Set<number>,
) {
  const a = atoms[shared[0]!]!;
  const b = atoms[shared[1]!]!;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const r = bond / (2 * Math.sin(Math.PI / ring.length));
  // Choose the side away from already placed atoms.
  let side = 1;
  const probeX = mx + nx * r;
  const probeY = my + ny * r;
  for (const i of placed) {
    if (Math.hypot(atoms[i]!.x - probeX, atoms[i]!.y - probeY) < bond * 0.6) side = -1;
  }
  const cx = mx + nx * side * Math.sqrt(Math.max(r * r - (len / 2) ** 2, 0));
  const cy = my + ny * side * Math.sqrt(Math.max(r * r - (len / 2) ** 2, 0));
  const start = Math.atan2(a.y - cy, a.x - cx);
  const ordered = rotateTo(ring, shared[0]!);
  ordered.forEach((idx, i) => {
    if (placed.has(idx)) return;
    const ang = start + ((i * 2 * Math.PI) / ring.length) * (ringOrderSign(ordered, shared) || 1);
    atoms[idx]!.x = cx + Math.cos(ang) * r;
    atoms[idx]!.y = cy + Math.sin(ang) * r;
    placed.add(idx);
  });
}

function attachRing(
  atoms: Atom[],
  ring: number[],
  anchor: number,
  adj: number[][],
  bond: number,
  placed: Set<number>,
) {
  const origin = atoms[anchor]!;
  const known = adj[anchor]!.find((j) => placed.has(j));
  const base =
    known !== undefined ? Math.atan2(origin.y - atoms[known]!.y, origin.x - atoms[known]!.x) : 0;
  const r = bond / (2 * Math.sin(Math.PI / ring.length));
  const cx = origin.x + Math.cos(base) * r;
  const cy = origin.y + Math.sin(base) * r;
  placeRing(atoms, rotateTo(ring, anchor), cx, cy, bond, placed);
}

function rotateTo(ring: number[], start: number): number[] {
  const i = ring.indexOf(start);
  return i < 0 ? ring : [...ring.slice(i), ...ring.slice(0, i)];
}

function ringOrderSign(ordered: number[], shared: number[]): number {
  return ordered[1] === shared[1] ? 1 : -1;
}

export function moleculeViewBox(mol: Molecule, pad = 28): string {
  const xs = mol.atoms.map((a) => a.x);
  const ys = mol.atoms.map((a) => a.y);
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad;
  const w = Math.max(...xs) - minX + pad;
  const h = Math.max(...ys) - minY + pad;
  return `${minX} ${minY} ${w} ${h}`;
}
