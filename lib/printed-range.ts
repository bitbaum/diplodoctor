/** Read a printed range such as "12.0–15.5", "< 3.0" or "> 1.2". */
export function parsePrintedRange(range: string | undefined): { low?: number; high?: number } {
  if (!range) return {};
  const cleaned = range.replace(",", ".").replace(/\s/g, "");
  const between = cleaned.match(/^(-?\d+(?:\.\d+)?)[-–—](-?\d+(?:\.\d+)?)$/);
  if (between) return { low: Number(between[1]), high: Number(between[2]) };
  const lt = cleaned.match(/^[<≤](-?\d+(?:\.\d+)?)$/);
  if (lt) return { high: Number(lt[1]) };
  const gt = cleaned.match(/^[>≥](-?\d+(?:\.\d+)?)$/);
  if (gt) return { low: Number(gt[1]) };
  return {};
}
