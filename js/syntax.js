(() => {
  "use strict";

  const NS = (window.FlickSnapCode = window.FlickSnapCode || {});

  const KEYWORDS = {
    javascript: "const let var function return if else for while do switch case break continue import export from default new async await class extends super this typeof instanceof void delete in of try catch finally throw true false null undefined yield",
    typescript: "const let var function return if else for while do switch case break continue import export from default new async await class extends implements interface type enum namespace declare public private protected readonly abstract static override this super typeof instanceof keyof infer never unknown any string number boolean void null undefined try catch finally throw true false",
    python: "def return for in if elif else import from as class with try except finally raise pass break continue yield lambda async await global nonlocal assert del True False None and or not is",
    java: "public private protected class interface enum extends implements static final abstract void int long double float boolean char byte short String new return if else for while do switch case break continue try catch finally throw throws import package this super instanceof true false null",
    kotlin: "fun val var class data sealed enum object interface abstract open override return if else when for while do in is as by import package null true false suspend companion private protected internal public inline reified tailrec lateinit this super throw try catch finally",
    dart: "void var final const late dynamic class abstract extends implements with mixin override return if else for while do switch case break continue import export package library part async await Future Stream yield required this super try catch finally throw true false null",
    c: "int char float double void long short signed unsigned struct union enum typedef const static extern volatile register auto return if else for while do switch case break continue goto sizeof NULL",
    cpp: "int char float double void bool long short unsigned auto const constexpr consteval class struct union enum namespace using template typename public private protected virtual override final static friend operator return if else for while do switch case break continue new delete try catch throw noexcept this nullptr true false std",
    csharp: "using namespace class struct record interface enum public private protected internal static readonly const sealed abstract override virtual async await void int long double float decimal bool char string var dynamic object new return if else for foreach while do switch case break continue try catch finally throw this base true false null",
    go: "package import func var const type struct interface map chan go defer return if else for range switch case default select break continue fallthrough goto nil true false iota",
    rust: "fn let mut const static struct enum impl trait pub use mod crate super self Self match if else for in while loop break continue return async await move ref where as dyn unsafe extern type true false Some None Ok Err",
    swift: "func let var struct class actor enum protocol extension import return if else guard switch case default for in while repeat break continue async await throws throw try catch defer inout static mutating override private public internal fileprivate open nil true false self Self",
    php: "function class interface trait extends implements public private protected static final abstract const return if else elseif for foreach while do switch case break continue echo print new namespace use array match try catch finally throw true false null",
    ruby: "def end class module if elsif else unless case when for while until do begin rescue ensure raise return yield require include extend attr_reader attr_writer attr_accessor self super nil true false and or not",
    scala: "def val var class case object trait sealed abstract extends with override match if else for while yield do import package return new try catch finally throw given using enum true false null this super",
    r: "function if else for in while repeat next break return library require TRUE FALSE NULL NA NaN Inf",
    lua: "local function end then if elseif else for in while repeat until do break return and or not nil true false",
    perl: "sub my our local use require package if elsif else unless foreach for while until do last next return print say chomp",
    sql: "SELECT FROM WHERE INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE DROP ALTER INDEX VIEW JOIN LEFT RIGHT INNER OUTER FULL CROSS ON GROUP BY HAVING ORDER ASC DESC LIMIT OFFSET AS AND OR NOT IN IS NULL LIKE BETWEEN UNION DISTINCT COUNT SUM AVG MIN MAX PRIMARY KEY FOREIGN REFERENCES DEFAULT CASE WHEN THEN ELSE END",
    css: "display flex grid block inline none position absolute relative fixed sticky top right bottom left z-index width height min-width max-width min-height max-height margin padding border border-radius background background-color background-image color font font-family font-size font-weight line-height letter-spacing text-align gap align-items justify-content box-shadow opacity transform transition animation overflow cursor filter backdrop-filter",
    bash: "git npm npx node python python3 pip docker curl wget echo cd ls pwd mkdir rm cp mv cat grep sed awk chmod chown export source alias if then elif else fi for in do done while case esac function return exit",
  };

  const KW_SETS = {};
  Object.keys(KEYWORDS).forEach((k) => {
    KW_SETS[k] = new Set(KEYWORDS[k].split(/\s+/));
  });

  const BUILTIN_TYPES = new Set([
    "Promise", "Array", "Map", "Set", "Date", "Error", "RegExp", "Math", "JSON", "Object",
    "Console", "String", "Number", "Boolean", "Symbol", "BigInt", "Uint8Array", "HTMLElement",
    "Widget", "BuildContext", "StatelessWidget", "StatefulWidget", "State", "List", "Dict",
    "Optional", "Result", "Option", "Vec", "Task", "User", "Project", "Integer", "Double",
  ]);

  const readString = (code, start, quote, allowBackslash = true, multiline = false) => {
    let i = start + 1;
    while (i < code.length) {
      const ch = code[i];
      if (allowBackslash && ch === "\\") {
        i += 2;
        continue;
      }
      if (!multiline && ch === "\n") break;
      if (ch === quote) return i + 1;
      i++;
    }
    return i;
  };

  const tokenizeMarkup = (code, lang) => {
    const tokens = [];
    let i = 0;
    const len = code.length;
    while (i < len) {
      if (code.startsWith("<!--", i)) {
        const end = code.indexOf("-->", i + 4);
        const stop = end === -1 ? len : end + 3;
        tokens.push({ type: "com", text: code.slice(i, stop) });
        i = stop;
        continue;
      }
      if (code[i] === "<") {
        const close = code.indexOf(">", i + 1);
        if (close === -1) {
          tokens.push({ type: "plain", text: code.slice(i) });
          break;
        }
        const inner = code.slice(i, close + 1);
        // Split tag name, attributes, and string values cleanly
        let j = 0;
        if (inner.startsWith("</")) {
          tokens.push({ type: "punct", text: "</" });
          j = 2;
        } else if (inner.startsWith("<!")) {
          tokens.push({ type: "kw", text: inner });
          i = close + 1;
          continue;
        } else {
          tokens.push({ type: "punct", text: "<" });
          j = 1;
        }
        let nameEnd = j;
        while (nameEnd < inner.length && /[a-zA-Z0-9_:-]/.test(inner[nameEnd])) nameEnd++;
        if (nameEnd > j) {
          tokens.push({ type: "tag", text: inner.slice(j, nameEnd) });
          j = nameEnd;
        }
        while (j < inner.length) {
          const ch = inner[j];
          if (ch === ">" || inner.startsWith("/>", j)) {
            const p = inner.startsWith("/>", j) ? "/>" : ">";
            tokens.push({ type: "punct", text: p });
            j += p.length;
          } else if (ch === '"' || ch === "'") {
            const end = readString(inner, j, ch, true, false);
            tokens.push({ type: "str", text: inner.slice(j, end) });
            j = end;
          } else if (/[a-zA-Z_:-]/.test(ch)) {
            let e = j;
            while (e < inner.length && /[a-zA-Z0-9_:-]/.test(inner[e])) e++;
            tokens.push({ type: "attr", text: inner.slice(j, e) });
            j = e;
          } else if (ch === "=") {
            tokens.push({ type: "op", text: "=" });
            j++;
          } else {
            tokens.push({ type: "plain", text: ch });
            j++;
          }
        }
        i = close + 1;
        continue;
      }
      let next = code.indexOf("<", i);
      if (next === -1) next = len;
      tokens.push({ type: "plain", text: code.slice(i, next) });
      i = next;
    }
    return tokens;
  };

  const tokenizeMarkdown = (code) => {
    const tokens = [];
    const lines = code.split("\n");
    lines.forEach((line, idx) => {
      if (/^\s*#{1,6}\s/.test(line)) {
        tokens.push({ type: "kw", text: line });
      } else if (/^\s*```/.test(line)) {
        tokens.push({ type: "com", text: line });
      } else if (/^\s*>\s/.test(line)) {
        tokens.push({ type: "str", text: line });
      } else {
        const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*]+\*)|(^\s*[-*]\s)/g;
        let last = 0;
        let m;
        while ((m = re.exec(line)) !== null) {
          if (m.index > last) tokens.push({ type: "plain", text: line.slice(last, m.index) });
          if (m[1]) tokens.push({ type: "str", text: m[0] });
          else if (m[2]) tokens.push({ type: "type", text: m[0] });
          else if (m[3]) tokens.push({ type: "fn", text: m[0] });
          else if (m[4]) tokens.push({ type: "op", text: m[0] });
          last = m.index + m[0].length;
        }
        if (last < line.length) tokens.push({ type: "plain", text: line.slice(last) });
      }
      if (idx < lines.length - 1) tokens.push({ type: "plain", text: "\n" });
    });
    return tokens;
  };

  const tokenizeJson = (code) => {
    const tokens = [];
    let i = 0;
    const len = code.length;
    while (i < len) {
      const ch = code[i];
      if (ch === '"') {
        const end = readString(code, i, '"', true, false);
        let k = end;
        while (k < len && (code[k] === " " || code[k] === "\t")) k++;
        const isKey = code[k] === ":";
        tokens.push({ type: isKey ? "attr" : "str", text: code.slice(i, end) });
        i = end;
      } else if (/[0-9]/.test(ch) || (ch === "-" && /[0-9]/.test(code[i + 1] || ""))) {
        let e = i + 1;
        while (e < len && /[0-9.eE+-]/.test(code[e])) e++;
        tokens.push({ type: "num", text: code.slice(i, e) });
        i = e;
      } else if (/[a-zA-Z]/.test(ch)) {
        let e = i + 1;
        while (e < len && /[a-zA-Z]/.test(code[e])) e++;
        const w = code.slice(i, e);
        tokens.push({ type: w === "true" || w === "false" || w === "null" ? "kw" : "plain", text: w });
        i = e;
      } else if ("{}[]:,".includes(ch)) {
        tokens.push({ type: "punct", text: ch });
        i++;
      } else {
        tokens.push({ type: "plain", text: ch });
        i++;
      }
    }
    return tokens;
  };

  const tokenize = (code, lang = "javascript") => {
    if (!code) return [];
    if (lang === "html") return tokenizeMarkup(code, lang);
    if (lang === "markdown") return tokenizeMarkdown(code);
    if (lang === "json") return tokenizeJson(code);

    const kwSet = KW_SETS[lang] || KW_SETS.javascript;
    const hasSlashCom = !["python", "ruby", "r", "perl", "yaml", "bash", "sql", "lua"].includes(lang);
    const hasHashCom = ["python", "ruby", "r", "perl", "yaml", "bash", "php"].includes(lang);
    const hasDashCom = ["sql", "lua"].includes(lang);
    const hasBlockCom = ["javascript", "typescript", "java", "kotlin", "dart", "c", "cpp", "csharp", "go", "rust", "swift", "php", "scala", "css", "sql"].includes(lang);
    const hasBacktick = ["javascript", "typescript", "go", "bash", "sql"].includes(lang);
    const isSql = lang === "sql";

    const tokens = [];
    let i = 0;
    const len = code.length;

    while (i < len) {
      const ch = code[i];
      const next = code[i + 1] || "";

      // Comments
      if (hasSlashCom && ch === "/" && next === "/") {
        let e = code.indexOf("\n", i);
        if (e === -1) e = len;
        tokens.push({ type: "com", text: code.slice(i, e) });
        i = e;
        continue;
      }
      if (hasBlockCom && ch === "/" && next === "*") {
        const end = code.indexOf("*/", i + 2);
        const stop = end === -1 ? len : end + 2;
        tokens.push({ type: "com", text: code.slice(i, stop) });
        i = stop;
        continue;
      }
      if (hasDashCom && ch === "-" && next === "-") {
        let e = code.indexOf("\n", i);
        if (e === -1) e = len;
        tokens.push({ type: "com", text: code.slice(i, e) });
        i = e;
        continue;
      }
      if (hasHashCom && ch === "#" && !((lang === "c" || lang === "cpp") && next !== " ")) {
        let e = code.indexOf("\n", i);
        if (e === -1) e = len;
        tokens.push({ type: "com", text: code.slice(i, e) });
        i = e;
        continue;
      }

      // Preprocessor for C/C++
      if ((lang === "c" || lang === "cpp") && ch === "#") {
        let e = i + 1;
        while (e < len && /[a-zA-Z_]/.test(code[e])) e++;
        tokens.push({ type: "kw", text: code.slice(i, e) });
        i = e;
        continue;
      }

      // Strings
      if (ch === '"' || ch === "'" || (hasBacktick && ch === "`")) {
        // Triple quotes for Python/Kotlin
        if ((lang === "python" || lang === "kotlin") && code.startsWith(ch.repeat(3), i)) {
          const end = code.indexOf(ch.repeat(3), i + 3);
          const stop = end === -1 ? len : end + 3;
          tokens.push({ type: "str", text: code.slice(i, stop) });
          i = stop;
          continue;
        }
        const end = readString(code, i, ch, true, ch === "`");
        tokens.push({ type: "str", text: code.slice(i, end) });
        i = end;
        continue;
      }

      // Numbers
      if (/[0-9]/.test(ch)) {
        let e = i + 1;
        if (ch === "0" && (next === "x" || next === "X" || next === "b" || next === "B")) {
          e++;
          while (e < len && /[0-9a-fA-F_]/.test(code[e])) e++;
        } else {
          while (e < len && /[0-9._]/.test(code[e])) e++;
          if (lang === "css") {
            const unit = code.slice(e).match(/^(px|rem|em|%|vh|vw|s|ms|deg)\b/);
            if (unit) e += unit[0].length;
          }
        }
        tokens.push({ type: "num", text: code.slice(i, e) });
        i = e;
        continue;
      }

      // Identifiers & Keywords
      if (/[a-zA-Z_$]/.test(ch)) {
        let e = i + 1;
        while (e < len && /[a-zA-Z0-9_$-]/.test(code[e]) && (lang === "css" || lang === "yaml" || code[e] !== "-")) {
          e++;
        }
        const word = code.slice(i, e);
        let k = e;
        while (k < len && (code[k] === " " || code[k] === "\t")) k++;

        if (lang === "yaml" && code[k] === ":") {
          tokens.push({ type: "attr", text: word });
        } else if (lang === "css" && code[k] === ":") {
          tokens.push({ type: "attr", text: word });
        } else if (kwSet.has(isSql ? word.toUpperCase() : word)) {
          tokens.push({ type: "kw", text: word });
        } else if (BUILTIN_TYPES.has(word)) {
          tokens.push({ type: "type", text: word });
        } else if (code[k] === "(" && !isSql) {
          tokens.push({ type: "fn", text: word });
        } else if (/^[A-Z][a-zA-Z0-9_]+$/.test(word) && !isSql) {
          tokens.push({ type: "type", text: word });
        } else {
          tokens.push({ type: "plain", text: word });
        }
        i = e;
        continue;
      }

      // CSS hex colors
      if (lang === "css" && ch === "#" && /[0-9a-fA-F]{3,8}/.test(code.slice(i + 1, i + 9))) {
        let e = i + 1;
        while (e < len && /[0-9a-fA-F]/.test(code[e])) e++;
        tokens.push({ type: "num", text: code.slice(i, e) });
        i = e;
        continue;
      }

      // Operators & punctuation
      if ("+-*/%=<>!&|^~?:".includes(ch)) {
        tokens.push({ type: "op", text: ch });
        i++;
        continue;
      }
      if ("()[]{}.,;".includes(ch)) {
        tokens.push({ type: "punct", text: ch });
        i++;
        continue;
      }

      // Whitespace / unicode text runs (batch for speed)
      let e = i + 1;
      while (
        e < len &&
        !/[a-zA-Z0-9_$"'`/#\-()[\]{}.,;+\-*=<>!&|^~?:]/.test(code[e])
      ) {
        e++;
      }
      tokens.push({ type: "plain", text: code.slice(i, e) });
      i = e;
    }

    // Merge consecutive plain tokens for minimal DOM nodes & faster Canvas draw
    const merged = [];
    for (const tok of tokens) {
      if (!tok.text) continue;
      const prev = merged[merged.length - 1];
      if (prev && prev.type === tok.type) {
        prev.text += tok.text;
      } else {
        merged.push(tok);
      }
    }
    return merged;
  };

  // Safe DOM highlighting (zero innerHTML, immune to XSS)
  const renderHighlightedToElement = (el, code, lang, theme) => {
    const tokens = tokenize(code, lang);
    const frag = document.createDocumentFragment();
    for (const tok of tokens) {
      if (tok.type === "plain") {
        frag.appendChild(document.createTextNode(tok.text));
      } else {
        const span = document.createElement("span");
        span.textContent = tok.text;
        span.className = `tok tok-${tok.type}`;
        if (theme && theme[tok.type]) {
          span.style.color = theme[tok.type];
        }
        frag.appendChild(span);
      }
    }
    // Ensure trailing newline takes visible vertical space in pre
    if (code.endsWith("\n") || code === "") {
      frag.appendChild(document.createTextNode(" "));
    }
    el.replaceChildren(frag);
  };

  const tokenizeLines = (code, lang) => {
    const flat = tokenize(code, lang);
    const lines = [[]];
    for (const tok of flat) {
      const parts = tok.text.split("\n");
      parts.forEach((part, idx) => {
        if (idx > 0) lines.push([]);
        if (part.length > 0) {
          lines[lines.length - 1].push({ type: tok.type, text: part });
        }
      });
    }
    return lines;
  };

  const cleanOcrCode = (raw) => {
    let lines = raw
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((l) => l.trimEnd());

    while (lines.length && !lines[0].trim()) lines.shift();
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();

    const nonEmpty = lines.filter((l) => l.trim().length > 0);
    const numbered = nonEmpty.filter((l) => /^\s*\d{1,4}\s+\S/.test(l));
    if (nonEmpty.length >= 2 && numbered.length / nonEmpty.length >= 0.7) {
      lines = lines.map((l) => l.replace(/^\s*\d{1,4}\s+/, ""));
    }

    const blankCount = lines.filter((l) => !l.trim()).length;
    if (nonEmpty.length >= 3 && blankCount >= nonEmpty.length * 0.5) {
      lines = lines.filter((l) => l.trim().length > 0);
    } else {
      lines = lines.filter((l, i) => l.trim() || (i > 0 && lines[i - 1].trim()));
    }

    return lines.join("\n").trim();
  };

  const detectLanguage = (code, fallback = "javascript") => {
    if (/<!DOCTYPE|<html|<head|<body|<div|<main|<section|<button/i.test(code)) return { lang: "html", ext: "html" };
    if (/^\s*\{[\s\S]*\}\s*$/.test(code) && /"\w+"\s*:/.test(code)) return { lang: "json", ext: "json" };
    if (/^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE\s+TABLE)\b/im.test(code)) return { lang: "sql", ext: "sql" };
    if (/\b(public\s+static\s+void\s+main|System\.out\.print)/.test(code)) return { lang: "java", ext: "java" };
    if (/\b(fun\s+\w+|data\s+class|val\s+\w+\s*=|println\()/.test(code) && !/System\.out/.test(code)) return { lang: "kotlin", ext: "kt" };
    if (/\b(StatelessWidget|StatefulWidget|BuildContext|Widget\s+build)/.test(code)) return { lang: "dart", ext: "dart" };
    if (/\b(fn\s+main|println!|impl\s+|match\s+\w+\s*\{)/.test(code)) return { lang: "rust", ext: "rs" };
    if (/\b(package\s+main|func\s+main|fmt\.Print)/.test(code)) return { lang: "go", ext: "go" };
    if (/\b(using\s+System|Console\.WriteLine|namespace\s+\w+)/.test(code)) return { lang: "csharp", ext: "cs" };
    if (/#include\s*<|std::cout|std::cin/.test(code)) return { lang: code.includes("std::") || code.includes("cout") ? "cpp" : "c", ext: code.includes("std::") ? "cpp" : "c" };
    if (/^\s*(def |class |import |from .+ import )/m.test(code)) return { lang: "python", ext: "py" };
    if (/^\s*<\?php/m.test(code)) return { lang: "php", ext: "php" };
    if (/^\s*(#!\/|git |npm |docker |curl |cd |echo )/m.test(code)) return { lang: "bash", ext: "sh" };
    if (/\b(interface\s+\w+|type\s+\w+\s*=|:\s*(string|number|boolean|Promise<))/.test(code)) return { lang: "typescript", ext: "ts" };
    if (/\b(display\s*:|justify-content\s*:|border-radius\s*:)/.test(code)) return { lang: "css", ext: "css" };
    if (/\b(const|let|var|function|console\.log|=>)\b/.test(code)) return { lang: "javascript", ext: "js" };
    if (/^#{1,3}\s+/m.test(code)) return { lang: "markdown", ext: "md" };
    return { lang: fallback, ext: (NS.getLangMeta ? NS.getLangMeta(fallback).ext : "txt") };
  };

  NS.Syntax = {
    tokenize,
    tokenizeLines,
    renderHighlightedToElement,
    cleanOcrCode,
    detectLanguage,
  };
})();
