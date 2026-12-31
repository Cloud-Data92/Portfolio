import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Published assets exclude query files, source links and code displays", () => {
  for (const file of fs.readdirSync("docs", { recursive: true })) {
    const ext = path.extname(file).toLowerCase();
    assert.notEqual(ext, ".sql", file);
    if (![".js", ".html", ".json", ".svg"].includes(ext)) continue;
    const text = fs.readFileSync(path.join("docs", file), "utf8");
    assert.doesNotMatch(
      text,
      /\.sql\b|<(?:code|pre)\b|copy sql|download query|sql evidence/i,
      file,
    );
    assert.doesNotMatch(
      text,
      /\b(?:SELECT\s+(?:\*|count\s*\(|[\w., ]+\s+FROM\b)|CREATE\s+(?:TABLE|VIEW)\b|MERGE\s+INTO\b|UNION\s+ALL\b)/i,
      file,
    );
  }
});
