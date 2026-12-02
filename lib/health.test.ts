import { describe, expect, it } from "vitest";
import { buildCommit, probeDatabase, readBuildRef, summarise } from "./health";

describe("summarise", () => {
  const base = { commit: null, accounts: true, mail: false, ai: false } as const;

  it("is healthy only when the database answers and accounts work", () => {
    expect(summarise({ ...base, db: "up" }).ok).toBe(true);
    expect(summarise({ ...base, db: "down" }).ok).toBe(false);
    expect(summarise({ ...base, db: "unconfigured" }).ok).toBe(false);
    expect(summarise({ ...base, db: "up", accounts: false }).ok).toBe(false);
  });

  it("does not need mail or a model to be healthy", () => {
    expect(summarise({ ...base, db: "up", mail: false, ai: false }).ok).toBe(true);
  });

  it("carries no secret-shaped field", () => {
    const keys = Object.keys(summarise({ ...base, db: "up" }));
    expect(keys.filter((k) => /key|secret|token|url|password/i.test(k))).toEqual([]);
  });
});

describe("probeDatabase", () => {
  it("says unconfigured, not down, when there is no database", async () => {
    const before = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    await expect(probeDatabase()).resolves.toBe("unconfigured");
    process.env.DATABASE_URL = before;
  });
});

describe("buildCommit", () => {
  it("reports a full sha and nothing else", () => {
    expect(buildCommit("a".repeat(40))).toBe("a".repeat(40));
    expect(buildCommit("main")).toBeNull();
    expect(buildCommit("")).toBeNull();
    expect(buildCommit(undefined)).toBeNull();
  });
});

describe("readBuildRef", () => {
  const sha = "0123456789abcdef0123456789abcdef01234567";
  const other = "fedcba9876543210fedcba9876543210fedcba98";

  it("reads the first place that holds a commit, trimmed", () => {
    const files: Record<string, string> = { a: `${sha}\n`, b: other };
    expect(readBuildRef(["a", "b"], (p) => files[p]!)).toBe(sha);
  });

  it("skips a missing file and a file that is not a commit", () => {
    const files: Record<string, string> = { b: "not a sha", c: other };
    const read = (p: string) => {
      if (!(p in files)) throw new Error("ENOENT");
      return files[p]!;
    };
    expect(readBuildRef(["a", "b", "c"], read)).toBe(other);
  });

  it("is null when nothing is recorded", () => {
    expect(
      readBuildRef(["a"], () => {
        throw new Error("ENOENT");
      }),
    ).toBeNull();
  });
});
