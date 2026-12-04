// Finds the GDScript class members that Godot 4.6+ shows in the member colour: the script's own
// variables, constants, signals, methods and named enums, wherever they're used. Same rules as
// Godot's gdscript_highlighter.cpp, so not when called, after a "." or used as a type.

const declaration = /^(?:@\w+(?:\([^)]*\))?\s+)*(?:static\s+)?(?:var|const|signal|func|enum|class)\s+([A-Za-z_]\w*)/;
const word = /[A-Za-z_]\w*/y;

// The parts of each line that are code (not strings or comments) as [start, end] pairs.
function codeRanges(lines) {
  let openString = null;
  return lines.map((line) => {
    const ranges = [];
    let i = 0;
    let start = 0;
    if (openString) {
      const end = line.indexOf(openString);
      if (end === -1) return ranges;
      i = start = end + 3;
      openString = null;
    }
    while (i < line.length && line[i] !== "#") {
      const quote = line[i];
      if (quote !== '"' && quote !== "'") { i++; continue; }
      if (i > start) ranges.push([start, i]);
      if (line.startsWith(quote.repeat(3), i)) {
        const end = line.indexOf(quote.repeat(3), i + 3);
        if (end === -1) { openString = quote.repeat(3); return ranges; }
        i = start = end + 3;
        continue;
      }
      let j = i + 1;
      while (j < line.length && line[j] !== quote) j += line[j] === "\\" ? 2 : 1;
      i = start = j + 1;
    }
    if (Math.min(i, line.length) > start) ranges.push([start, Math.min(i, line.length)]);
    return ranges;
  });
}

function memberNames(lines, code) {
  const names = new Set();
  let inEnum = false;
  lines.forEach((line, n) => {
    const text = code[n].map(([a, b]) => line.slice(a, b)).join(" ");
    // Values of an unnamed enum are constants too.
    if (inEnum || /^enum\s*\{/.test(line)) {
      const body = inEnum ? text : text.slice(text.indexOf("{") + 1);
      for (const m of body.matchAll(/([A-Za-z_]\w*)\s*(?:=[^,}]*)?(?=[,}\s]|$)/g)) names.add(m[1]);
      inEnum = !text.includes("}");
      return;
    }
    const m = declaration.exec(line);
    if (m) names.add(m[1]);
  });
  return names;
}

const isType = (before) =>
  /(?:->|\b(?:is|as|extends))\s*$/.test(before) ||
  /(?:\b(?:var|const)\s+\w+|[(,]\s*\w+)\s*:\s*$/.test(before) ||
  /\b(?:Array|Dictionary)\[(?:[^\]]*,)?\s*$/.test(before);

// Returns [line, start, length] for every use of a member.
function findMembers(lines) {
  const code = codeRanges(lines);
  const members = memberNames(lines, code);
  const found = [];
  if (!members.size) return found;
  lines.forEach((line, n) => {
    for (const [a, b] of code[n]) {
      for (let i = a; i < b; ) {
        word.lastIndex = i;
        const m = word.exec(line);
        // Skip partial words and $node, %Unique, @annotation, &"name", ^"path".
        if (!m || /[\w$%@&^]/.test(line[i - 1] ?? "")) { i++; continue; }
        const end = i + m[0].length;
        const before = line.slice(0, i);
        const called = /^\s*\(/.test(line.slice(end));
        const afterDot = /[^.]\.\s*$|^\.\s*$/.test(before);
        if (members.has(m[0]) && !called && !afterDot && !/\bfunc\s+$/.test(before) && !isType(before)) found.push([n, i, m[0].length]);
        i = end;
      }
    }
  });
  return found;
}

module.exports = { findMembers };
