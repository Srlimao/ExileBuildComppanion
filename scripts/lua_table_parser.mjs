/**
 * Parses a PoB `return { ... }` Lua table literal into plain JS objects and 0-indexed Arrays.
 * Dense 1..N integer-keyed tables (and empty `{}`) become Arrays; sparse or string-keyed tables become Objects.
 */
export function parseLuaTableReturn(luaSource) {
  let pos = 0;
  const len = luaSource.length;

  function skipWsAndComments() {
    while (pos < len) {
      const ch = luaSource[pos];
      if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
        pos += 1;
        continue;
      }
      if (ch === "-" && luaSource[pos + 1] === "-") {
        if (luaSource[pos + 2] === "[" && luaSource[pos + 3] === "[") {
          pos += 4;
          const endIdx = luaSource.indexOf("]]", pos);
          pos = endIdx === -1 ? len : endIdx + 2;
        } else {
          pos += 2;
          while (pos < len && luaSource[pos] !== "\n") pos += 1;
        }
        continue;
      }
      break;
    }
  }

  function parseString(quote) {
    pos += 1; // opening quote
    let out = "";
    while (pos < len) {
      const ch = luaSource[pos];
      if (ch === quote) {
        pos += 1;
        return out;
      }
      if (ch === "\\") {
        pos += 1;
        const esc = luaSource[pos];
        pos += 1;
        if (esc === "n") out += "\n";
        else if (esc === "r") out += "\r";
        else if (esc === "t") out += "\t";
        else if (esc === "\\" || esc === '"' || esc === "'") out += esc;
        else if (esc !== undefined) out += esc;
        continue;
      }
      out += ch;
      pos += 1;
    }
    throw new Error(`Unterminated Lua string at offset ${pos}`);
  }

  function parseNumber() {
    const start = pos;
    if (luaSource[pos] === "-") pos += 1;
    if (luaSource[pos] === "0" && (luaSource[pos + 1] === "x" || luaSource[pos + 1] === "X")) {
      pos += 2;
      while (pos < len && /[0-9a-fA-F]/.test(luaSource[pos])) pos += 1;
      return Number.parseInt(luaSource.slice(start, pos), 16);
    }
    while (pos < len && /[0-9.]/.test(luaSource[pos])) pos += 1;
    if (luaSource[pos] === "e" || luaSource[pos] === "E") {
      pos += 1;
      if (luaSource[pos] === "+" || luaSource[pos] === "-") pos += 1;
      while (pos < len && /[0-9]/.test(luaSource[pos])) pos += 1;
    }
    const raw = luaSource.slice(start, pos);
    const num = Number(raw);
    if (Number.isNaN(num)) throw new Error(`Invalid Lua number "${raw}" at offset ${start}`);
    return num;
  }

  function parseIdentifier() {
    const start = pos;
    while (pos < len && /[A-Za-z0-9_]/.test(luaSource[pos])) pos += 1;
    return luaSource.slice(start, pos);
  }

  function finalizeTable(entries) {
    if (entries.length === 0) return [];
    let allPosInt = true;
    let maxKey = 0;
    const seen = new Set();
    for (const [k] of entries) {
      if (typeof k !== "number" || !Number.isInteger(k) || k < 1) {
        allPosInt = false;
        break;
      }
      if (k > maxKey) maxKey = k;
      seen.add(k);
    }
    if (allPosInt && seen.size === maxKey) {
      const arr = new Array(maxKey);
      for (const [k, v] of entries) arr[k - 1] = v;
      return arr;
    }
    const obj = {};
    for (const [k, v] of entries) obj[String(k)] = v;
    return obj;
  }

  function parseTable() {
    pos += 1; // '{'
    const entries = [];
    let nextPosIndex = 1;

    while (true) {
      skipWsAndComments();
      if (pos >= len) throw new Error(`Unexpected EOF inside Lua table at offset ${pos}`);
      if (luaSource[pos] === "}") {
        pos += 1;
        return finalizeTable(entries);
      }

      let key;
      if (luaSource[pos] === "[") {
        pos += 1;
        skipWsAndComments();
        key = parseValue();
        skipWsAndComments();
        if (luaSource[pos] !== "]") {
          throw new Error(`Expected ']' at offset ${pos}, found '${luaSource[pos]}'`);
        }
        pos += 1;
        skipWsAndComments();
        if (luaSource[pos] !== "=") {
          throw new Error(`Expected '=' after bracketed key at offset ${pos}`);
        }
        pos += 1;
        entries.push([key, parseValue()]);
      } else if (/[A-Za-z_]/.test(luaSource[pos])) {
        const savedPos = pos;
        const ident = parseIdentifier();
        skipWsAndComments();
        if (luaSource[pos] === "=") {
          pos += 1;
          entries.push([ident, parseValue()]);
        } else {
          pos = savedPos;
          entries.push([nextPosIndex++, parseValue()]);
        }
      } else {
        entries.push([nextPosIndex++, parseValue()]);
      }

      skipWsAndComments();
      if (luaSource[pos] === "," || luaSource[pos] === ";") pos += 1;
    }
  }

  function parseValue() {
    skipWsAndComments();
    const ch = luaSource[pos];
    if (ch === "{") return parseTable();
    if (ch === '"' || ch === "'") return parseString(ch);
    if (ch === "-" || (ch >= "0" && ch <= "9")) return parseNumber();
    if (/[A-Za-z_]/.test(ch)) {
      const ident = parseIdentifier();
      if (ident === "true") return true;
      if (ident === "false") return false;
      if (ident === "nil") return null;
      throw new Error(`Unexpected Lua identifier "${ident}" at offset ${pos}`);
    }
    throw new Error(`Unexpected character '${ch}' at offset ${pos}`);
  }

  skipWsAndComments();
  if (luaSource.slice(pos, pos + 6) === "return") {
    pos += 6;
  }
  return parseValue();
}
