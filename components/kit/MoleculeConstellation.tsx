import { layoutSmiles, moleculeViewBox } from "@/lib/smiles";

/**
 * A faint line drawing of a molecule, generated from SMILES. Decorative only:
 * never labelled, never explained.
 */
export function MoleculeConstellation({
  smiles,
  className,
  width = 300,
  height = 240,
}: {
  smiles: string;
  className?: string;
  width?: number;
  height?: number;
}) {
  const mol = layoutSmiles(smiles);
  if (mol.atoms.length === 0) return null;
  return (
    <svg
      className={className}
      viewBox={moleculeViewBox(mol)}
      width={width}
      height={height}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      opacity="0.2"
      aria-hidden="true"
    >
      {mol.bonds.map((b, i) => {
        const a = mol.atoms[b.a]!;
        const c = mol.atoms[b.b]!;
        return (
          <g key={i}>
            <line x1={a.x} y1={a.y} x2={c.x} y2={c.y} />
            {b.order === 2 && (
              <line x1={a.x + 2} y1={a.y + 2} x2={c.x + 2} y2={c.y + 2} opacity="0.6" />
            )}
          </g>
        );
      })}
      {mol.atoms.map((atom, i) =>
        atom.el === "C" ? (
          <circle key={i} cx={atom.x} cy={atom.y} r="2.2" fill="currentColor" stroke="none" />
        ) : (
          <g key={i}>
            <circle cx={atom.x} cy={atom.y} r="4.2" fill="hsl(var(--surface-page))" />
            <circle cx={atom.x} cy={atom.y} r="2.2" fill="currentColor" stroke="none" />
          </g>
        ),
      )}
    </svg>
  );
}
