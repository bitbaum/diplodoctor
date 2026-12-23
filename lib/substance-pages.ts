/** The substance pages stay off unless the host says exactly "on". */
export function substancePagesOn(): boolean {
  return process.env.SUBSTANCE_PAGES === "on";
}
