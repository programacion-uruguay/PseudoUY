export const EXPORT_LANGUAGES = Object.freeze([
  { id: "python", ext: "py", label: "Python (.py)", mime: "text/x-python;charset=utf-8" },
  { id: "javascript", ext: "js", label: "JavaScript (.js)", mime: "text/javascript;charset=utf-8" },
  { id: "c", ext: "c", label: "C (.c)", mime: "text/x-csrc;charset=utf-8" },
  { id: "cpp", ext: "cpp", label: "C++ (.cpp)", mime: "text/x-c++src;charset=utf-8" },
  { id: "java", ext: "java", label: "Java (.java)", mime: "text/x-java-source;charset=utf-8" },
  { id: "csharp", ext: "cs", label: "C# (.cs)", mime: "text/plain;charset=utf-8" }
]);

const RESERVED_WORDS = Object.freeze({
  python: new Set(["and", "as", "assert", "break", "class", "continue", "def", "del", "elif", "else", "except", "False", "finally", "for", "from", "global", "if", "import", "in", "is", "lambda", "None", "nonlocal", "not", "or", "pass", "raise", "return", "True", "try", "while", "with", "yield", "print", "input", "len", "int", "float", "str"]),
  javascript: new Set(["break", "case", "catch", "class", "const", "continue", "debugger", "default", "delete", "do", "else", "export", "extends", "false", "finally", "for", "function", "if", "import", "in", "instanceof", "let", "new", "null", "return", "super", "switch", "this", "throw", "true", "try", "typeof", "var", "void", "while", "with", "yield", "Math", "String", "Number", "Array"]),
  c: new Set(["auto", "break", "case", "char", "const", "continue", "default", "do", "double", "else", "enum", "extern", "float", "for", "goto", "if", "int", "long", "register", "return", "short", "signed", "sizeof", "static", "struct", "switch", "typedef", "union", "unsigned", "void", "volatile", "while", "bool", "true", "false", "main", "printf", "scanf"]),
  cpp: new Set(["auto", "bool", "break", "case", "catch", "char", "class", "const", "continue", "default", "delete", "do", "double", "else", "enum", "false", "float", "for", "friend", "goto", "if", "inline", "int", "long", "namespace", "new", "operator", "private", "protected", "public", "return", "short", "signed", "sizeof", "static", "std", "string", "struct", "switch", "template", "this", "throw", "true", "try", "typedef", "using", "virtual", "void", "while", "main", "cin", "cout"]),
  java: new Set(["abstract", "assert", "boolean", "break", "byte", "case", "catch", "char", "class", "const", "continue", "default", "do", "double", "else", "enum", "extends", "false", "final", "finally", "float", "for", "if", "implements", "import", "instanceof", "int", "interface", "long", "native", "new", "null", "package", "private", "protected", "public", "return", "short", "static", "strictfp", "String", "super", "switch", "synchronized", "this", "throw", "throws", "transient", "true", "try", "void", "volatile", "while", "main", "System", "Scanner"]),
  csharp: new Set(["abstract", "as", "base", "bool", "break", "byte", "case", "catch", "char", "checked", "class", "const", "continue", "decimal", "default", "delegate", "do", "double", "else", "enum", "event", "explicit", "extern", "false", "finally", "fixed", "float", "for", "foreach", "goto", "if", "implicit", "in", "int", "interface", "internal", "is", "lock", "long", "namespace", "new", "null", "object", "operator", "out", "override", "params", "private", "protected", "public", "readonly", "ref", "return", "sbyte", "sealed", "short", "sizeof", "stackalloc", "static", "string", "struct", "switch", "this", "throw", "true", "try", "typeof", "uint", "ulong", "unchecked", "unsafe", "ushort", "using", "var", "virtual", "void", "volatile", "while", "Main", "Console", "Convert", "Math"])
});

function normalizeKeyword(text) {
  return String(text || "")
    .replace(/[áàäâÁÀÄÂ]/g, "A")
    .replace(/[éèëêÉÈËÊ]/g, "E")
    .replace(/[íìïîÍÌÏÎ]/g, "I")
    .replace(/[óòöôÓÒÖÔ]/g, "O")
    .replace(/[úùüûÚÙÜÛ]/g, "U")
    .toUpperCase();
}

function sanitizeId(name, lang) {
  let clean = String(name || "var")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[ñÑ]/g, "n")
    .replace(/[^A-Za-z0-9_]/g, "_");
  if (!clean || /^[0-9]/.test(clean)) clean = `_${clean}`;
  if (RESERVED_WORDS[lang]?.has(clean)) clean = `${clean}_var`;
  return clean;
}

function sanitizeClassName(title) {
  const parts = String(title || "Programa")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9_]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  let joined = parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join("");
  if (!joined || /^[0-9]/.test(joined)) joined = `Programa${joined}`;
  return joined;
}

function escapeStringLiteral(value, lang) {
  const raw = String(value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t");
  if (lang === "python" || lang === "javascript" || lang === "c" || lang === "cpp" || lang === "java" || lang === "csharp") {
    return `"${raw}"`;
  }
  return `"${raw}"`;
}

function inferExprType(expr, scopeTypes) {
  if (!expr) return "REAL";
  if (expr.type === "literal") {
    if (typeof expr.value === "boolean") return "LOGICO";
    if (typeof expr.value === "string") return "CADENA";
    return Number.isInteger(expr.value) ? "ENTERO" : "REAL";
  }
  if (expr.type === "variable") {
    return scopeTypes.get(normalizeKeyword(expr.name)) || "REAL";
  }
  if (expr.type === "unary") {
    return expr.op === "NO" ? "LOGICO" : inferExprType(expr.value, scopeTypes);
  }
  if (expr.type === "binary") {
    if (["=", "<>", "<", "<=", ">", ">=", "Y", "O"].includes(expr.op)) return "LOGICO";
    const lt = inferExprType(expr.left, scopeTypes);
    const rt = inferExprType(expr.right, scopeTypes);
    if (expr.op === "+" && (lt === "CADENA" || rt === "CADENA")) return "CADENA";
    if (expr.op === "/") return "REAL";
    if (lt === "REAL" || rt === "REAL") return "REAL";
    return "ENTERO";
  }
  if (expr.type === "call") {
    const fn = normalizeKeyword(expr.name);
    if (["MAYUSCULAS", "MINUSCULAS", "SUBCADENA", "CONCATENAR", "CONVERTIRATEXTO"].includes(fn)) return "CADENA";
    if (["TRUNC", "REDON", "AZAR", "LONGITUD"].includes(fn)) return "ENTERO";
    return "REAL";
  }
  return "REAL";
}

function collectScopeMetadata(statements, initialTypes = new Map(), initialArrays = new Map()) {
  const types = new Map(initialTypes);
  const arrays = new Map(initialArrays);
  const declared = new Set();

  function walk(stmts) {
    for (const stmt of stmts || []) {
      if (!stmt || stmt.type === "function") continue;
      if (stmt.type === "define") {
        for (const n of stmt.names) {
          const k = normalizeKeyword(n);
          types.set(k, stmt.dataType);
          declared.add(k);
        }
      } else if (stmt.type === "dimension" || stmt.type === "redimension") {
        for (const arr of stmt.arrays) {
          const k = normalizeKeyword(arr.name);
          arrays.set(k, { name: arr.name, dims: arr.sizes.length, sizes: arr.sizes });
          if (!types.has(k)) types.set(k, "REAL");
        }
      } else if (stmt.type === "assign") {
        const k = normalizeKeyword(stmt.target.name);
        if (!types.has(k) && stmt.target.indices.length === 0) {
          types.set(k, inferExprType(stmt.value, types));
        }
      } else if (stmt.type === "for") {
        const k = normalizeKeyword(stmt.variable);
        if (!types.has(k)) types.set(k, "ENTERO");
        walk(stmt.body);
      } else if (stmt.type === "foreach") {
        const k = normalizeKeyword(stmt.variable);
        if (!types.has(k)) types.set(k, "REAL");
        walk(stmt.body);
      } else if (stmt.type === "read") {
        for (const t of stmt.targets) {
          const k = normalizeKeyword(t.name);
          if (!types.has(k)) types.set(k, "REAL");
        }
      } else if (stmt.type === "if") {
        walk(stmt.yes);
        walk(stmt.no);
      } else if (stmt.type === "switch") {
        for (const c of stmt.cases) walk(c.body);
        walk(stmt.defaultBody);
      } else if (stmt.type === "while" || stmt.type === "repeat") {
        walk(stmt.body);
      }
    }
  }
  walk(statements);

  const implicitVars = [];
  for (const [k, t] of types.entries()) {
    if (!declared.has(k) && !arrays.has(k)) {
      implicitVars.push({ key: k, type: t });
    }
  }
  return { types, arrays, implicitVars };
}

function mapStaticType(dataType, lang) {
  switch (dataType) {
    case "ENTERO":
      return "int";
    case "LOGICO":
      return lang === "java" ? "boolean" : "bool";
    case "CADENA":
    case "CARACTER":
      if (lang === "cpp") return "std::string";
      if (lang === "java") return "String";
      if (lang === "csharp") return "string";
      return "char*";
    case "REAL":
    default:
      return "double";
  }
}

function defaultLiteralForType(dataType, lang) {
  if (dataType === "ENTERO") return "0";
  if (dataType === "REAL") return lang === "python" ? "0.0" : "0.0";
  if (dataType === "LOGICO") {
    if (lang === "python") return "False";
    return "false";
  }
  return '""';
}

function cPrintfSpec(dataType) {
  if (dataType === "ENTERO") return "%d";
  if (dataType === "CADENA" || dataType === "CARACTER") return "%s";
  if (dataType === "LOGICO") return "%d";
  return "%g";
}

export function transpileProgram(ast, targetLang, { title = "Programa", options = {} } = {}) {
  const lang = String(targetLang || "python").toLowerCase();
  const validIds = new Set(EXPORT_LANGUAGES.map((l) => l.id));
  if (!validIds.has(lang)) {
    throw new Error(`Lenguaje de exportación no soportado: ${targetLang}`);
  }

  const zeroBased = Boolean(options?.zeroBasedIndex);
  const functions = (ast || []).filter((s) => s.type === "function");
  const mainStatements = (ast || []).filter((s) => s.type !== "function");
  const userFnNames = new Map(functions.map((f) => [normalizeKeyword(f.name), f]));
  const usedFeatures = { math: false, random: false, stringHelpers: false, cStrings: false };

  function emitIndex(expr) {
    if (zeroBased) return emitExpr(expr, stateRef);
    if (expr.type === "literal" && typeof expr.value === "number") {
      return String(Math.trunc(expr.value) - 1);
    }
    return `(${emitExpr(expr, stateRef)}) - 1`;
  }

  let stateRef = { types: new Map(), arrays: new Map() };

  function emitTarget(target) {
    const id = sanitizeId(target.name, lang);
    if (!target.indices?.length) return id;
    return `${id}${target.indices.map((idx) => `[${emitIndex(idx)}]`).join("")}`;
  }

  function wrapStr(expr, scope) {
    const t = inferExprType(expr, scope.types);
    const code = emitExpr(expr, scope);
    if (t === "CADENA" || t === "CARACTER") return code;
    if (lang === "python") return `str(${code})`;
    if (lang === "javascript") return `String(${code})`;
    if (lang === "java") return `String.valueOf(${code})`;
    if (lang === "csharp") return `Convert.ToString(${code})`;
    if (lang === "cpp") {
      usedFeatures.stringHelpers = true;
      return `std::to_string(${code})`;
    }
    usedFeatures.cStrings = true;
    return `pseudo_num_to_str((double)(${code}))`;
  }

  function emitBuiltinCall(upperName, args, scope) {
    const a0 = args[0] ? emitExpr(args[0], scope) : "0";
    const a1 = args[1] ? emitExpr(args[1], scope) : "0";
    const a2 = args[2] ? emitExpr(args[2], scope) : "0";
    switch (upperName) {
      case "ABS":
        usedFeatures.math = true;
        if (lang === "python") return `abs(${a0})`;
        if (lang === "javascript" || lang === "java") return `Math.abs(${a0})`;
        if (lang === "csharp") return `Math.Abs(${a0})`;
        if (lang === "cpp") return `std::abs(${a0})`;
        return `fabs((double)(${a0}))`;
      case "RAIZ":
      case "RC":
        usedFeatures.math = true;
        if (lang === "python") return `math.sqrt(${a0})`;
        if (lang === "javascript" || lang === "java") return `Math.sqrt(${a0})`;
        if (lang === "csharp") return `Math.Sqrt(${a0})`;
        if (lang === "cpp") return `std::sqrt(${a0})`;
        return `sqrt((double)(${a0}))`;
      case "TRUNC":
        usedFeatures.math = true;
        if (lang === "python") return `int(${a0})`;
        if (lang === "javascript") return `Math.trunc(${a0})`;
        if (lang === "cpp") return `static_cast<int>(${a0})`;
        return `(int)(${a0})`;
      case "REDON":
        usedFeatures.math = true;
        if (lang === "python") return `round(${a0})`;
        if (lang === "javascript" || lang === "java") return `Math.round(${a0})`;
        if (lang === "csharp") return `(int)Math.Round((double)(${a0}))`;
        if (lang === "cpp") return `static_cast<int>(std::llround(${a0}))`;
        return `(int)llround((double)(${a0}))`;
      case "AZAR":
        usedFeatures.random = true;
        if (lang === "python") return `random.randrange(int(${a0}))`;
        if (lang === "javascript") return `Math.floor(Math.random() * (${a0}))`;
        if (lang === "java") return `(int)(Math.random() * (${a0}))`;
        if (lang === "csharp") return `rng.Next((int)(${a0}))`;
        if (lang === "cpp") return `(std::rand() % static_cast<int>(${a0}))`;
        return `(rand() % (int)(${a0}))`;
      case "LONGITUD":
        usedFeatures.stringHelpers = true;
        if (lang === "python") return `len(str(${a0}))`;
        if (lang === "javascript") return `String(${a0}).length`;
        if (lang === "java") return `String.valueOf(${a0}).length()`;
        if (lang === "csharp") return `Convert.ToString(${a0}).Length`;
        if (lang === "cpp") return `static_cast<int>(std::string(${a0}).size())`;
        return `(int)strlen(${a0})`;
      case "MAYUSCULAS":
        usedFeatures.stringHelpers = true;
        if (lang === "python") return `str(${a0}).upper()`;
        if (lang === "javascript") return `String(${a0}).toUpperCase()`;
        if (lang === "java") return `String.valueOf(${a0}).toUpperCase()`;
        if (lang === "csharp") return `Convert.ToString(${a0}).ToUpper()`;
        return `pseudo_upper(${a0})`;
      case "MINUSCULAS":
        usedFeatures.stringHelpers = true;
        if (lang === "python") return `str(${a0}).lower()`;
        if (lang === "javascript") return `String(${a0}).toLowerCase()`;
        if (lang === "java") return `String.valueOf(${a0}).toLowerCase()`;
        if (lang === "csharp") return `Convert.ToString(${a0}).ToLower()`;
        return `pseudo_lower(${a0})`;
      case "SUBCADENA": {
        usedFeatures.stringHelpers = true;
        const offset = zeroBased ? "0" : "- 1";
        const endOffset = zeroBased ? "+ 1" : "";
        if (lang === "python") return `str(${a0})[int(${a1}) ${offset}:int(${a2}) ${endOffset}]`.replace(/\s+/g, " ");
        if (lang === "javascript") return `String(${a0}).slice((${a1}) ${offset}, (${a2}) ${endOffset})`;
        if (lang === "java") return `String.valueOf(${a0}).substring((int)(${a1}) ${offset}, (int)(${a2}) ${endOffset})`;
        if (lang === "csharp") {
          return `Convert.ToString(${a0}).Substring((int)(${a1}) ${offset}, (int)(${a2}) - (int)(${a1}) + 1)`;
        }
        if (lang === "cpp") {
          return `std::string(${a0}).substr(static_cast<size_t>((${a1}) ${offset}), static_cast<size_t>((${a2}) - (${a1}) + 1))`;
        }
        return `pseudo_substr(${a0}, (int)(${a1}) ${offset}, (int)(${a2}) - (int)(${a1}) + 1)`;
      }
      case "CONCATENAR": {
        const parts = args.map((arg) => wrapStr(arg, scope));
        if (lang === "c") {
          usedFeatures.cStrings = true;
          return `pseudo_concat(${parts[0] || '""'}, ${parts[1] || '""'})`;
        }
        return `(${parts.join(" + ")})`;
      }
      case "CONVERTIRANUMERO":
        if (lang === "python") return `float(${a0})`;
        if (lang === "javascript") return `Number(${a0})`;
        if (lang === "java") return `Double.parseDouble(String.valueOf(${a0}))`;
        if (lang === "csharp") return `Convert.ToDouble(${a0})`;
        if (lang === "cpp") return `std::stod(${a0})`;
        return `strtod(${a0}, NULL)`;
      case "CONVERTIRATEXTO":
        return wrapStr(args[0] || { type: "literal", value: "" }, scope);
      default:
        return `${sanitizeId(upperName, lang)}(${args.map((arg) => emitExpr(arg, scope)).join(", ")})`;
    }
  }

  function emitExpr(expr, scope) {
    stateRef = scope;
    if (!expr) return "0";
    switch (expr.type) {
      case "literal":
        if (typeof expr.value === "boolean") {
          if (lang === "python") return expr.value ? "True" : "False";
          return expr.value ? "true" : "false";
        }
        if (typeof expr.value === "string") return escapeStringLiteral(expr.value, lang);
        return String(expr.value);
      case "variable":
        return emitTarget(expr);
      case "unary": {
        const inner = emitExpr(expr.value, scope);
        if (expr.op === "NO") {
          if (lang === "python") return `(not ${inner})`;
          return `(!(${inner}))`;
        }
        return `(${expr.op}${inner})`;
      }
      case "call": {
        const upper = normalizeKeyword(expr.name);
        if (userFnNames.has(upper)) {
          return `${sanitizeId(expr.name, lang)}(${expr.args.map((a) => emitExpr(a, scope)).join(", ")})`;
        }
        return emitBuiltinCall(upper, expr.args, scope);
      }
      case "binary": {
        const left = emitExpr(expr.left, scope);
        const right = emitExpr(expr.right, scope);
        switch (expr.op) {
          case "^":
            usedFeatures.math = true;
            if (lang === "python") return `(${left} ** ${right})`;
            if (lang === "javascript") return `(${left} ** ${right})`;
            if (lang === "java") return `Math.pow(${left}, ${right})`;
            if (lang === "csharp") return `Math.Pow(${left}, ${right})`;
            if (lang === "cpp") return `std::pow(${left}, ${right})`;
            return `pow((double)(${left}), (double)(${right}))`;
          case "MOD":
            return `(${left} % ${right})`;
          case "Y":
            if (lang === "python") return `(${left} and ${right})`;
            return `(${left} && ${right})`;
          case "O":
            if (lang === "python") return `(${left} or ${right})`;
            return `(${left} || ${right})`;
          case "=":
            if (lang === "java" && (inferExprType(expr.left, scope.types) === "CADENA" || inferExprType(expr.right, scope.types) === "CADENA")) {
              return `String.valueOf(${left}).equals(String.valueOf(${right}))`;
            }
            if (lang === "c" && (inferExprType(expr.left, scope.types) === "CADENA" || inferExprType(expr.right, scope.types) === "CADENA")) {
              return `(strcmp(${left}, ${right}) == 0)`;
            }
            if (lang === "javascript") return `(${left} === ${right})`;
            return `(${left} == ${right})`;
          case "<>":
            if (lang === "java" && (inferExprType(expr.left, scope.types) === "CADENA" || inferExprType(expr.right, scope.types) === "CADENA")) {
              return `!String.valueOf(${left}).equals(String.valueOf(${right}))`;
            }
            if (lang === "c" && (inferExprType(expr.left, scope.types) === "CADENA" || inferExprType(expr.right, scope.types) === "CADENA")) {
              return `(strcmp(${left}, ${right}) != 0)`;
            }
            if (lang === "javascript") return `(${left} !== ${right})`;
            return `(${left} != ${right})`;
          case "+":
            if (lang === "python" && (inferExprType(expr.left, scope.types) === "CADENA" || inferExprType(expr.right, scope.types) === "CADENA")) {
              return `(${wrapStr(expr.left, scope)} + ${wrapStr(expr.right, scope)})`;
            }
            return `(${left} + ${right})`;
          default:
            return `(${left} ${expr.op} ${right})`;
        }
      }
      default:
        return "0";
    }
  }

  function emitIndent(level) {
    return (lang === "python" || lang === "javascript") ? "  ".repeat(level) : "    ".repeat(level);
  }

  function emitStatements(stmts, indent, scope, { returnId = null, inMain = true } = {}) {
    stateRef = scope;
    const out = [];
    const pad = emitIndent(indent);

    for (const stmt of stmts || []) {
      if (!stmt || stmt.type === "noop") continue;
      if (stmt.type === "end") {
        if (returnId) {
          out.push(`${pad}return ${returnId}${lang === "python" ? "" : ";"}`);
        } else if (inMain && (lang === "c" || lang === "cpp")) {
          out.push(`${pad}return 0;`);
        } else if (lang !== "python") {
          out.push(`${pad}return;`);
        } else {
          out.push(`${pad}return`);
        }
        break;
      }

      switch (stmt.type) {
        case "define":
          if (lang === "python") {
            for (const n of stmt.names) {
              out.push(`${pad}${sanitizeId(n, lang)} = ${defaultLiteralForType(stmt.dataType, lang)}`);
            }
          } else if (lang === "javascript") {
            out.push(`${pad}let ${stmt.names.map((n) => `${sanitizeId(n, lang)} = ${defaultLiteralForType(stmt.dataType, lang)}`).join(", ")};`);
          } else if (lang === "c" && (stmt.dataType === "CADENA" || stmt.dataType === "CARACTER")) {
            for (const n of stmt.names) {
              out.push(`${pad}char ${sanitizeId(n, lang)}[256] = "";`);
            }
          } else {
            const typeStr = mapStaticType(stmt.dataType, lang);
            const initVal = defaultLiteralForType(stmt.dataType, lang);
            out.push(`${pad}${typeStr} ${stmt.names.map((n) => `${sanitizeId(n, lang)} = ${initVal}`).join(", ")};`);
          }
          break;

        case "dimension":
        case "redimension":
          for (const arr of stmt.arrays) {
            const id = sanitizeId(arr.name, lang);
            const sizes = arr.sizes.map((s) => emitExpr(s, scope));
            const elemType = scope.types.get(normalizeKeyword(arr.name)) || "REAL";
            const staticType = mapStaticType(elemType, lang);
            const defVal = defaultLiteralForType(elemType, lang);
            if (lang === "python") {
              if (sizes.length === 1) out.push(`${pad}${id} = [${defVal}] * int(${sizes[0]})`);
              else out.push(`${pad}${id} = [[${defVal}] * int(${sizes[1]}) for _ in range(int(${sizes[0]}))]`);
            } else if (lang === "javascript") {
              if (sizes.length === 1) out.push(`${pad}${stmt.type === "dimension" ? "let " : ""}${id} = new Array(${sizes[0]}).fill(${defVal});`);
              else out.push(`${pad}${stmt.type === "dimension" ? "let " : ""}${id} = Array.from({ length: ${sizes[0]} }, () => new Array(${sizes[1]}).fill(${defVal}));`);
            } else if (lang === "java") {
              const prefix = stmt.type === "dimension" ? `${staticType}${"[]".repeat(sizes.length)} ` : "";
              out.push(`${pad}${prefix}${id} = new ${staticType}${sizes.map((s) => `[(int)(${s})]`).join("")};`);
            } else if (lang === "csharp") {
              const rank = sizes.length > 1 ? `[${",".repeat(sizes.length - 1)}]` : "[]";
              const prefix = stmt.type === "dimension" ? `${staticType}${rank} ` : "";
              out.push(`${pad}${prefix}${id} = new ${staticType}[${sizes.map((s) => `(int)(${s})`).join(", ")}];`);
            } else if (lang === "cpp") {
              if (sizes.length === 1) {
                if (stmt.type === "dimension") out.push(`${pad}std::vector<${staticType}> ${id}(static_cast<size_t>(${sizes[0]}), ${defVal});`);
                else out.push(`${pad}${id}.resize(static_cast<size_t>(${sizes[0]}), ${defVal});`);
              } else {
                out.push(`${pad}std::vector<std::vector<${staticType}>> ${id}(static_cast<size_t>(${sizes[0]}), std::vector<${staticType}>(static_cast<size_t>(${sizes[1]}), ${defVal}));`);
              }
            } else if (lang === "c") {
              const cType = (elemType === "CADENA" || elemType === "CARACTER") ? "char*" : staticType;
              out.push(`${pad}${cType} ${id}${sizes.map((s) => `[100]`).join("")};`);
            }
          }
          break;

        case "assign": {
          const lhs = emitTarget(stmt.target);
          const rhs = emitExpr(stmt.value, scope);
          if (lang === "python") {
            out.push(`${pad}${lhs} = ${rhs}`);
          } else if (lang === "c" && scope.types.get(normalizeKeyword(stmt.target.name)) === "CADENA") {
            out.push(`${pad}snprintf(${lhs}, sizeof(${lhs}), "%s", ${rhs});`);
          } else {
            out.push(`${pad}${lhs} = ${rhs};`);
          }
          break;
        }

        case "read":
          for (const target of stmt.targets) {
            const k = normalizeKeyword(target.name);
            const t = scope.types.get(k) || "REAL";
            const lhs = emitTarget(target);
            if (lang === "python") {
              if (t === "ENTERO") out.push(`${pad}${lhs} = int(input())`);
              else if (t === "REAL") out.push(`${pad}${lhs} = float(input())`);
              else if (t === "LOGICO") out.push(`${pad}${lhs} = input().strip().upper() in ("VERDADERO", "TRUE", "1", "SI")`);
              else out.push(`${pad}${lhs} = input()`);
            } else if (lang === "javascript") {
              if (t === "ENTERO" || t === "REAL") out.push(`${pad}${lhs} = Number(prompt("Ingresa ${target.name}:") || 0);`);
              else if (t === "LOGICO") out.push(`${pad}${lhs} = /^(VERDADERO|TRUE|1|SI)$/i.test(prompt("Ingresa ${target.name}:") || "");`);
              else out.push(`${pad}${lhs} = prompt("Ingresa ${target.name}:") ?? "";`);
            } else if (lang === "c") {
              if (t === "ENTERO") out.push(`${pad}scanf("%d", &${lhs});`);
              else if (t === "CADENA" || t === "CARACTER") out.push(`${pad}scanf(" %255[^\\n]", ${lhs});`);
              else out.push(`${pad}scanf("%lf", &${lhs});`);
            } else if (lang === "cpp") {
              if (t === "CADENA") out.push(`${pad}std::getline(std::cin >> std::ws, ${lhs});`);
              else out.push(`${pad}std::cin >> ${lhs};`);
            } else if (lang === "java") {
              if (t === "ENTERO") out.push(`${pad}${lhs} = scanner.nextInt();`);
              else if (t === "REAL") out.push(`${pad}${lhs} = scanner.nextDouble();`);
              else if (t === "LOGICO") out.push(`${pad}${lhs} = scanner.nextBoolean();`);
              else out.push(`${pad}${lhs} = scanner.nextLine();`);
            } else if (lang === "csharp") {
              if (t === "ENTERO") out.push(`${pad}${lhs} = Convert.ToInt32(Console.ReadLine());`);
              else if (t === "REAL") out.push(`${pad}${lhs} = Convert.ToDouble(Console.ReadLine());`);
              else if (t === "LOGICO") out.push(`${pad}${lhs} = Convert.ToBoolean(Console.ReadLine());`);
              else out.push(`${pad}${lhs} = Console.ReadLine() ?? "";`);
            }
          }
          break;

        case "write": {
          const exprCodes = stmt.expressions.map((e) => emitExpr(e, scope));
          if (lang === "python") {
            const argsStr = exprCodes.join(", ");
            out.push(`${pad}print(${argsStr}${stmt.noNewline ? ', end=""' : ""})`);
          } else if (lang === "javascript") {
            if (exprCodes.length === 0) out.push(`${pad}console.log("");`);
            else if (exprCodes.length === 1) out.push(`${pad}console.log(${exprCodes[0]});`);
            else out.push(`${pad}console.log([${exprCodes.join(", ")}].join(" "));`);
          } else if (lang === "c") {
            if (exprCodes.length === 0) {
              out.push(`${pad}printf("${stmt.noNewline ? "" : "\\n"}");`);
            } else {
              const specs = stmt.expressions.map((e) => cPrintfSpec(inferExprType(e, scope.types))).join(" ");
              out.push(`${pad}printf("${specs}${stmt.noNewline ? "" : "\\n"}", ${exprCodes.join(", ")});`);
            }
          } else if (lang === "cpp") {
            if (exprCodes.length === 0) {
              out.push(`${pad}std::cout${stmt.noNewline ? "" : " << std::endl"};`);
            } else {
              const joined = exprCodes.join(' << " " << ');
              out.push(`${pad}std::cout << ${joined}${stmt.noNewline ? "" : " << std::endl"};`);
            }
          } else if (lang === "java") {
            const method = stmt.noNewline ? "print" : "println";
            if (exprCodes.length === 0) out.push(`${pad}System.out.${method}();`);
            else out.push(`${pad}System.out.${method}(${exprCodes.map((c) => `String.valueOf(${c})`).join(' + " " + ')});`);
          } else if (lang === "csharp") {
            const method = stmt.noNewline ? "Write" : "WriteLine";
            if (exprCodes.length === 0) out.push(`${pad}Console.${method}();`);
            else out.push(`${pad}Console.${method}(${exprCodes.join(' + " " + ')});`);
          }
          break;
        }

        case "callStatement":
          if (lang === "python") out.push(`${pad}${sanitizeId(stmt.name, lang)}(${stmt.args.map((a) => emitExpr(a, scope)).join(", ")})`);
          else out.push(`${pad}${sanitizeId(stmt.name, lang)}(${stmt.args.map((a) => emitExpr(a, scope)).join(", ")});`);
          break;

        case "if": {
          const cond = emitExpr(stmt.condition, scope);
          if (lang === "python") {
            out.push(`${pad}if ${cond}:`);
            const yesLines = emitStatements(stmt.yes, indent + 1, scope, { returnId, inMain });
            out.push(...(yesLines.length ? yesLines : [`${emitIndent(indent + 1)}pass`]));
            if (stmt.no.length) {
              out.push(`${pad}else:`);
              const noLines = emitStatements(stmt.no, indent + 1, scope, { returnId, inMain });
              out.push(...(noLines.length ? noLines : [`${emitIndent(indent + 1)}pass`]));
            }
          } else {
            out.push(`${pad}if (${cond}) {`);
            out.push(...emitStatements(stmt.yes, indent + 1, scope, { returnId, inMain }));
            if (stmt.no.length) {
              out.push(`${pad}} else {`);
              out.push(...emitStatements(stmt.no, indent + 1, scope, { returnId, inMain }));
            }
            out.push(`${pad}}`);
          }
          break;
        }

        case "switch": {
          const ctrl = emitExpr(stmt.expression, scope);
          if (lang === "python") {
            stmt.cases.forEach((branch, idx) => {
              const cond = branch.values.map((v) => `${ctrl} == ${emitExpr(v, scope)}`).join(" or ");
              out.push(`${pad}${idx === 0 ? "if" : "elif"} ${cond}:`);
              const body = emitStatements(branch.body, indent + 1, scope, { returnId, inMain });
              out.push(...(body.length ? body : [`${emitIndent(indent + 1)}pass`]));
            });
            if (stmt.defaultBody.length) {
              out.push(`${pad}${stmt.cases.length ? "else:" : "if True:"}`);
              const body = emitStatements(stmt.defaultBody, indent + 1, scope, { returnId, inMain });
              out.push(...(body.length ? body : [`${emitIndent(indent + 1)}pass`]));
            }
          } else {
            out.push(`${pad}switch (${ctrl}) {`);
            for (const branch of stmt.cases) {
              for (const v of branch.values) {
                out.push(`${emitIndent(indent + 1)}case ${emitExpr(v, scope)}:`);
              }
              out.push(...emitStatements(branch.body, indent + 2, scope, { returnId, inMain }));
              out.push(`${emitIndent(indent + 2)}break;`);
            }
            if (stmt.defaultBody.length) {
              out.push(`${emitIndent(indent + 1)}default:`);
              out.push(...emitStatements(stmt.defaultBody, indent + 2, scope, { returnId, inMain }));
              out.push(`${emitIndent(indent + 2)}break;`);
            }
            out.push(`${pad}}`);
          }
          break;
        }

        case "while": {
          const cond = emitExpr(stmt.condition, scope);
          if (lang === "python") {
            out.push(`${pad}while ${cond}:`);
            const body = emitStatements(stmt.body, indent + 1, scope, { returnId, inMain });
            out.push(...(body.length ? body : [`${emitIndent(indent + 1)}pass`]));
          } else {
            out.push(`${pad}while (${cond}) {`);
            out.push(...emitStatements(stmt.body, indent + 1, scope, { returnId, inMain }));
            out.push(`${pad}}`);
          }
          break;
        }

        case "repeat": {
          const rawCond = emitExpr(stmt.condition, scope);
          const loopCond = stmt.repeatWhile
            ? rawCond
            : (lang === "python" ? `not (${rawCond})` : `!(${rawCond})`);
          if (lang === "python") {
            out.push(`${pad}while True:`);
            out.push(...emitStatements(stmt.body, indent + 1, scope, { returnId, inMain }));
            out.push(`${emitIndent(indent + 1)}if ${stmt.repeatWhile ? `not (${rawCond})` : rawCond}:`);
            out.push(`${emitIndent(indent + 2)}break`);
          } else {
            out.push(`${pad}do {`);
            out.push(...emitStatements(stmt.body, indent + 1, scope, { returnId, inMain }));
            out.push(`${pad}} while (${loopCond});`);
          }
          break;
        }

        case "for": {
          const v = sanitizeId(stmt.variable, lang);
          const startCode = emitExpr(stmt.start, scope);
          const endCode = emitExpr(stmt.end, scope);
          const stepLit = stmt.step?.type === "literal" && typeof stmt.step.value === "number" ? stmt.step.value : null;
          const stepCode = emitExpr(stmt.step, scope);
          if (lang === "python") {
            if (stepLit !== null) {
              const inc = stepLit > 0 ? "+ 1" : "- 1";
              const stepArg = stepLit === 1 ? "" : `, ${stepLit}`;
              out.push(`${pad}for ${v} in range(int(${startCode}), int(${endCode}) ${inc}${stepArg}):`);
            } else {
              out.push(`${pad}_step_${v} = int(${stepCode})`);
              out.push(`${pad}for ${v} in range(int(${startCode}), int(${endCode}) + (1 if _step_${v} > 0 else -1), _step_${v}):`);
            }
            const body = emitStatements(stmt.body, indent + 1, scope, { returnId, inMain });
            out.push(...(body.length ? body : [`${emitIndent(indent + 1)}pass`]));
          } else {
            const cmp = stepLit !== null
              ? (stepLit >= 0 ? `${v} <= ${endCode}` : `${v} >= ${endCode}`)
              : `((${stepCode}) >= 0 ? ${v} <= (${endCode}) : ${v} >= (${endCode}))`;
            const update = stepLit === 1 ? `${v}++` : stepLit === -1 ? `${v}--` : `${v} += ${stepCode}`;
            out.push(`${pad}for (${v} = ${startCode}; ${cmp}; ${update}) {`);
            out.push(...emitStatements(stmt.body, indent + 1, scope, { returnId, inMain }));
            out.push(`${pad}}`);
          }
          break;
        }

        case "foreach": {
          const v = sanitizeId(stmt.variable, lang);
          const col = emitExpr(stmt.collection, scope);
          if (lang === "python") {
            out.push(`${pad}for ${v} in ${col}:`);
            const body = emitStatements(stmt.body, indent + 1, scope, { returnId, inMain });
            out.push(...(body.length ? body : [`${emitIndent(indent + 1)}pass`]));
          } else if (lang === "javascript") {
            out.push(`${pad}for (const ${v} of ${col}) {`);
            out.push(...emitStatements(stmt.body, indent + 1, scope, { returnId, inMain }));
            out.push(`${pad}}`);
          } else if (lang === "java") {
            out.push(`${pad}for (double ${v} : ${col}) {`);
            out.push(...emitStatements(stmt.body, indent + 1, scope, { returnId, inMain }));
            out.push(`${pad}}`);
          } else if (lang === "csharp") {
            out.push(`${pad}foreach (var ${v} in ${col}) {`);
            out.push(...emitStatements(stmt.body, indent + 1, scope, { returnId, inMain }));
            out.push(`${pad}}`);
          } else if (lang === "cpp") {
            out.push(`${pad}for (auto ${v} : ${col}) {`);
            out.push(...emitStatements(stmt.body, indent + 1, scope, { returnId, inMain }));
            out.push(`${pad}}`);
          } else {
            out.push(`${pad}// Para Cada ${v} en ${col}`);
            out.push(...emitStatements(stmt.body, indent, scope, { returnId, inMain }));
          }
          break;
        }
      }
    }
    return out;
  }

  function emitImplicitDeclarations(implicitVars, indent) {
    if (lang === "python") return [];
    const pad = emitIndent(indent);
    return implicitVars.map(({ key, type }) => {
      const id = sanitizeId(key.toLowerCase(), lang);
      if (lang === "javascript") return `${pad}let ${id} = ${defaultLiteralForType(type, lang)};`;
      if (lang === "c" && (type === "CADENA" || type === "CARACTER")) return `${pad}char ${id}[256] = "";`;
      return `${pad}${mapStaticType(type, lang)} ${id} = ${defaultLiteralForType(type, lang)};`;
    });
  }

  function emitFunction(fn, indent) {
    const fnScope = collectScopeMetadata(fn.body);
    const fnId = sanitizeId(fn.name, lang);
    const retId = fn.returnVar ? sanitizeId(fn.returnVar, lang) : null;
    const params = fn.params.map((p) => sanitizeId(p, lang));
    const implicitForFn = fnScope.implicitVars.filter((v) => {
      const vk = normalizeKeyword(v.key);
      return !fn.params.some((p) => normalizeKeyword(p) === vk) && vk !== normalizeKeyword(fn.returnVar || "");
    });
    const pad = emitIndent(indent);
    const lines = [];

    if (lang === "python") {
      lines.push(`${pad}def ${fnId}(${params.join(", ")}):`);
      if (retId) lines.push(`${emitIndent(indent + 1)}${retId} = 0`);
      lines.push(...emitStatements(fn.body, indent + 1, fnScope, { returnId: retId, inMain: false }));
      if (retId) lines.push(`${emitIndent(indent + 1)}return ${retId}`);
    } else if (lang === "javascript") {
      lines.push(`${pad}function ${fnId}(${params.join(", ")}) {`);
      if (retId) lines.push(`${emitIndent(indent + 1)}let ${retId} = 0;`);
      lines.push(...emitImplicitDeclarations(implicitForFn, indent + 1));
      lines.push(...emitStatements(fn.body, indent + 1, fnScope, { returnId: retId, inMain: false }));
      if (retId) lines.push(`${emitIndent(indent + 1)}return ${retId};`);
      lines.push(`${pad}}`);
    } else {
      const retType = retId ? mapStaticType(fnScope.types.get(normalizeKeyword(fn.returnVar)) || "REAL", lang) : "void";
      const staticPrefix = (lang === "java" || lang === "csharp") ? "static " : "";
      const paramStr = params.map((p) => `double ${p}`).join(", ");
      lines.push(`${pad}${staticPrefix}${retType} ${fnId}(${paramStr}) {`);
      if (retId) lines.push(`${emitIndent(indent + 1)}${retType} ${retId} = ${defaultLiteralForType(fnScope.types.get(normalizeKeyword(fn.returnVar)) || "REAL", lang)};`);
      lines.push(...emitImplicitDeclarations(implicitForFn, indent + 1));
      lines.push(...emitStatements(fn.body, indent + 1, fnScope, { returnId: retId, inMain: false }));
      if (retId) lines.push(`${emitIndent(indent + 1)}return ${retId};`);
      lines.push(`${pad}}`);
    }
    return lines;
  }

  const mainScope = collectScopeMetadata(mainStatements);

  if (lang === "python") {
    const bodyLines = [];
    for (const fn of functions) {
      bodyLines.push(...emitFunction(fn, 0), "");
    }
    bodyLines.push(...emitStatements(mainStatements, 0, mainScope, { inMain: true }));
    const imports = [];
    if (usedFeatures.math) imports.push("import math");
    if (usedFeatures.random) imports.push("import random");
    const header = [`# Generado por PseudoUY (${title})`];
    if (imports.length) header.push(...imports);
    header.push("");
    return `${[...header, ...bodyLines].join("\n").trimEnd()}\n`;
  }

  if (lang === "javascript") {
    const bodyLines = [];
    for (const fn of functions) {
      bodyLines.push(...emitFunction(fn, 0), "");
    }
    bodyLines.push(...emitImplicitDeclarations(mainScope.implicitVars, 0));
    bodyLines.push(...emitStatements(mainStatements, 0, mainScope, { inMain: true }));
    return `// Generado por PseudoUY (${title})\n${bodyLines.join("\n").trimEnd()}\n`;
  }

  if (lang === "c") {
    const fnLines = functions.flatMap((fn) => [...emitFunction(fn, 0), ""]);
    const mainBody = [
      ...emitImplicitDeclarations(mainScope.implicitVars, 1),
      ...emitStatements(mainStatements, 1, mainScope, { inMain: true })
    ];
    if (!mainBody.some((l) => l.trim() === "return 0;")) mainBody.push(`${emitIndent(1)}return 0;`);
    const headers = ["#include <stdio.h>", "#include <stdbool.h>"];
    if (usedFeatures.math) headers.push("#include <math.h>");
    if (usedFeatures.random) headers.push("#include <stdlib.h>", "#include <time.h>");
    if (usedFeatures.stringHelpers || usedFeatures.cStrings) headers.push("#include <string.h>");
    return `${[
      `// Generado por PseudoUY (${title})`,
      ...headers,
      "",
      ...fnLines,
      "int main(void) {",
      ...(usedFeatures.random ? [`${emitIndent(1)}srand((unsigned)time(NULL));`] : []),
      ...mainBody,
      "}"
    ].join("\n").trimEnd()}\n`;
  }

  if (lang === "cpp") {
    const fnLines = functions.flatMap((fn) => [...emitFunction(fn, 0), ""]);
    const mainBody = [
      ...emitImplicitDeclarations(mainScope.implicitVars, 1),
      ...emitStatements(mainStatements, 1, mainScope, { inMain: true })
    ];
    if (!mainBody.some((l) => l.trim() === "return 0;")) mainBody.push(`${emitIndent(1)}return 0;`);
    const headers = ["#include <iostream>", "#include <string>", "#include <vector>"];
    if (usedFeatures.math) headers.push("#include <cmath>");
    if (usedFeatures.random) headers.push("#include <cstdlib>", "#include <ctime>");
    return `${[
      `// Generado por PseudoUY (${title})`,
      ...headers,
      "",
      ...fnLines,
      "int main() {",
      ...(usedFeatures.random ? [`${emitIndent(1)}std::srand(static_cast<unsigned>(std::time(nullptr)));`] : []),
      ...mainBody,
      "}"
    ].join("\n").trimEnd()}\n`;
  }

  if (lang === "java") {
    const className = sanitizeClassName(title);
    const fnLines = functions.flatMap((fn) => [...emitFunction(fn, 1), ""]);
    const hasReads = /scanner\.next/.test(emitStatements(mainStatements, 2, mainScope, { inMain: true }).join("\n"));
    const mainBody = [
      ...(hasReads ? [`${emitIndent(2)}Scanner scanner = new Scanner(System.in);`] : []),
      ...emitImplicitDeclarations(mainScope.implicitVars, 2),
      ...emitStatements(mainStatements, 2, mainScope, { inMain: true })
    ];
    return `${[
      `// Generado por PseudoUY (${title})`,
      ...(hasReads ? ["import java.util.Scanner;", ""] : []),
      `public class ${className} {`,
      ...fnLines,
      `${emitIndent(1)}public static void main(String[] args) {`,
      ...mainBody,
      `${emitIndent(1)}}`,
      "}"
    ].join("\n").trimEnd()}\n`;
  }

  // csharp
  const fnLines = functions.flatMap((fn) => [...emitFunction(fn, 1), ""]);
  const mainBody = [
    ...(usedFeatures.random ? [`${emitIndent(2)}Random rng = new Random();`] : []),
    ...emitImplicitDeclarations(mainScope.implicitVars, 2),
    ...emitStatements(mainStatements, 2, mainScope, { inMain: true })
  ];
  return `${[
    `// Generado por PseudoUY (${title})`,
    "using System;",
    "",
    "class Program {",
    ...fnLines,
    `${emitIndent(1)}static void Main() {`,
    ...mainBody,
    `${emitIndent(1)}}`,
    "}"
  ].join("\n").trimEnd()}\n`;
}
