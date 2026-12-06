const MAX_STEPS = 100000;
const MAX_ARRAY_SIZE = 100000;

const VALID_TYPES = new Set(["ENTERO", "REAL", "LOGICO", "CARACTER", "CADENA"]);
const UNSUPPORTED_STATEMENTS = new Set([
  "SEGUN", "FINSEGUN", "CASO", "FUNCION", "FINFUNCION",
  "SUBPROCESO", "FINSUBPROCESO", "ESPERAR", "LIMPIAR", "BORRAR"
]);
const KEYWORDS = new Set([
  "ALGORITMO", "PROCESO", "FINALGORITMO", "FINPROCESO", "DEFINIR", "COMO",
  "DIMENSION", "ESCRIBIR", "LEER", "SI", "ENTONCES", "SINO", "FINSI",
  "PARA", "DESDE", "HASTA", "CON", "PASO", "HACER", "FINPARA",
  "MIENTRAS", "FINMIENTRAS", "REPETIR", "QUE", "FINREPETIR", "Y", "O",
  "NO", "MOD", "VERDADERO", "FALSO", "SIN", "SALTAR",
  ...VALID_TYPES,
  ...UNSUPPORTED_STATEMENTS
]);

function normalizeKeyword(text) {
  return text
    .replace(/[áàäâÁÀÄÂ]/g, "A")
    .replace(/[éèëêÉÈËÊ]/g, "E")
    .replace(/[íìïîÍÌÏÎ]/g, "I")
    .replace(/[óòöôÓÒÖÔ]/g, "O")
    .replace(/[úùüûÚÙÜÛ]/g, "U")
    .toUpperCase();
}

function tokenize(source) {
  const tokens = [];
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const pattern = /\s+|\/\/.*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|(?:\d+(?:\.\d*)?|\.\d+)|[A-Za-zÁÉÍÓÚÜÑáéíóúüñ_][A-Za-zÁÉÍÓÚÜÑáéíóúüñ_0-9]*|<-|←|<=|>=|<>|!=|==|[()[\],:;+\-*/%^=<>]/gy;

  lines.forEach((line, index) => {
    pattern.lastIndex = 0;
    let position = 0;
    while (position < line.length) {
      pattern.lastIndex = position;
      const match = pattern.exec(line);
      if (!match) {
        if (line[position] === '"' || line[position] === "'") {
          throw new Error(`Línea ${index + 1}: cadena de texto sin cerrar.`);
        }
        throw new Error(`Línea ${index + 1}: carácter no válido "${line[position]}".`);
      }
      position = pattern.lastIndex;
      const value = match[0];
      if (/^\s+$/.test(value) || value.startsWith("//")) continue;
      if (value === ";") {
        tokens.push({ type: "newline", value: "\n", line: index + 1 });
      } else {
        const type = /^\d/.test(value) || value.startsWith(".")
          ? "number"
          : value[0] === '"' || value[0] === "'"
            ? "string"
            : /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ_]/.test(value)
              ? "identifier"
              : "operator";
        tokens.push({
          type,
          value,
          line: index + 1
        });
      }
    }
    tokens.push({ type: "newline", value: "\n", line: index + 1 });
  });
  return tokens;
}

class Parser {
  constructor(source) {
    this.tokens = tokenize(source);
    this.position = 0;
  }

  peek(offset = 0) {
    return this.tokens[this.position + offset] || { type: "eof", value: "", line: this.tokens.at(-1)?.line || 1 };
  }

  take() {
    return this.tokens[this.position++];
  }

  is(value) {
    return normalizeKeyword(this.peek().value) === value;
  }

  error(message, token = this.peek()) {
    throw new Error(`Línea ${token.line}: ${message}`);
  }

  skipLines() {
    while (this.peek().type === "newline") this.take();
  }

  expect(value) {
    if (!this.is(value)) this.error(`se esperaba "${value}".`);
    return this.take();
  }

  expectVariableName(message = "se esperaba una variable.") {
    const token = this.peek();
    if (token.type !== "identifier") this.error(message, token);
    if (KEYWORDS.has(normalizeKeyword(token.value))) {
      this.error(`"${token.value}" es una palabra reservada y no puede usarse como nombre de variable.`, token);
    }
    return this.take();
  }

  parse() {
    const body = this.parseBlock(new Set());
    if (this.peek().type !== "eof") this.error("no se pudo interpretar esta instrucción.");
    return body;
  }

  parseBlock(stops) {
    const statements = [];
    this.skipLines();
    while (this.peek().type !== "eof" && !stops.has(normalizeKeyword(this.peek().value))) {
      statements.push(this.parseStatement());
      if (this.peek().type !== "newline" && this.peek().type !== "eof") {
        this.error("se esperaba el final de la instrucción.");
      }
      this.skipLines();
    }
    return statements;
  }

  parseStatement() {
    const token = this.peek();
    const keyword = normalizeKeyword(token.value);
    if (["ALGORITMO", "PROCESO"].includes(keyword)) {
      this.take();
      if (this.peek().type === "identifier") this.take();
      return { type: "noop", line: token.line };
    }
    if (["FINALGORITMO", "FINPROCESO"].includes(keyword)) {
      this.take();
      return { type: "end", line: token.line };
    }
    if (keyword === "DEFINIR") return this.parseDefine();
    if (keyword === "DIMENSION") return this.parseDimension();
    if (keyword === "ESCRIBIR") return this.parseWrite();
    if (keyword === "LEER") return this.parseRead();
    if (keyword === "SI") return this.parseIf();
    if (keyword === "MIENTRAS") return this.parseWhile();
    if (keyword === "PARA") return this.parseFor();
    if (keyword === "REPETIR") return this.parseRepeat();
    if (UNSUPPORTED_STATEMENTS.has(keyword)) this.error(`la instrucción "${token.value}" aún no está soportada.`);
    if (KEYWORDS.has(keyword)) this.error(`palabra clave "${token.value}" inesperada en esta posición.`);
    return this.parseAssignment();
  }

  parseDefine() {
    const token = this.take();
    const names = [];
    do {
      names.push(this.expectVariableName().value);
      if (this.peek().value !== ",") break;
      this.take();
    } while (true);
    this.expect("COMO");
    const typeToken = this.peek();
    const dataType = typeToken.type === "identifier" ? normalizeKeyword(typeToken.value) : "";
    if (!VALID_TYPES.has(dataType)) {
      this.error("se esperaba un tipo válido (Entero, Real, Logico, Caracter o Cadena).");
    }
    this.take();
    return { type: "define", names, dataType, typeLabel: typeToken.value, line: token.line };
  }

  parseDimension() {
    const token = this.take();
    const arrays = [];
    do {
      const name = this.expectVariableName("se esperaba el nombre del arreglo.").value;
      this.expect("[");
      const sizes = [];
      do {
        sizes.push(this.parseExpression());
        if (this.peek().value !== ",") break;
        this.take();
      } while (true);
      this.expect("]");
      arrays.push({ name, sizes });
      if (this.peek().value !== ",") break;
      this.take();
    } while (true);
    return { type: "dimension", arrays, line: token.line };
  }

  parseWrite() {
    const token = this.take();
    const expressions = [];
    let noNewline = false;
    if (this.is("SIN")) {
      noNewline = true;
      this.take();
      this.expect("SALTAR");
    }
    if (this.peek().type !== "newline" && this.peek().type !== "eof") {
      do {
        expressions.push(this.parseExpression());
        if (this.peek().value !== ",") break;
        this.take();
      } while (true);
    }
    if (!noNewline && this.is("SIN")) {
      noNewline = true;
      this.take();
      this.expect("SALTAR");
    }
    return { type: "write", expressions, noNewline, line: token.line };
  }

  parseRead() {
    const token = this.take();
    const targets = [];
    do {
      targets.push(this.parseTarget());
      if (this.peek().value !== ",") break;
      this.take();
    } while (true);
    return { type: "read", targets, line: token.line };
  }

  parseTarget() {
    const name = this.expectVariableName();
    const indices = [];
    if (this.peek().value === "[") {
      this.take();
      do {
        indices.push(this.parseExpression());
        if (this.peek().value !== ",") break;
        this.take();
      } while (true);
      this.expect("]");
    }
    return { name: name.value, indices };
  }

  parseAssignment() {
    const token = this.peek();
    const target = this.parseTarget();
    if (!["<-", "←"].includes(this.peek().value)) this.error('se esperaba el operador de asignación "<-".');
    this.take();
    const value = this.parseExpression();
    return { type: "assign", target, value, line: token.line };
  }

  parseIf() {
    const token = this.take();
    const condition = this.parseExpression();
    this.expect("ENTONCES");
    this.finishHeader();
    const yes = this.parseBlock(new Set(["SINO", "FINSI"]));
    let no = [];
    if (this.is("SINO")) {
      this.take();
      this.finishHeader();
      no = this.parseBlock(new Set(["FINSI"]));
    }
    this.expect("FINSI");
    return { type: "if", condition, yes, no, line: token.line };
  }

  parseWhile() {
    const token = this.take();
    const condition = this.parseExpression();
    this.expect("HACER");
    this.finishHeader();
    const body = this.parseBlock(new Set(["FINMIENTRAS"]));
    this.expect("FINMIENTRAS");
    return { type: "while", condition, body, line: token.line };
  }

  parseFor() {
    const token = this.take();
    const variable = this.expectVariableName("se esperaba la variable de control.");
    if (this.is("DESDE")) {
      this.take();
    } else if (["<-", "←"].includes(this.peek().value)) {
      this.take();
    } else {
      this.error('se esperaba "<-" o "Desde" después de la variable.');
    }
    const start = this.parseExpression();
    let step = { type: "literal", value: 1 };
    let hasStep = false;
    if (this.is("CON")) {
      this.take();
      this.expect("PASO");
      step = this.parseExpression();
      hasStep = true;
    }
    this.expect("HASTA");
    const end = this.parseExpression();
    if (this.is("CON")) {
      if (hasStep) this.error('se especificó "Con Paso" más de una vez.');
      this.take();
      this.expect("PASO");
      step = this.parseExpression();
    }
    this.expect("HACER");
    this.finishHeader();
    const body = this.parseBlock(new Set(["FINPARA"]));
    this.expect("FINPARA");
    return { type: "for", variable: variable.value, start, end, step, body, line: token.line };
  }

  parseRepeat() {
    const token = this.take();
    this.finishHeader();
    const body = this.parseBlock(new Set(["HASTA", "FINREPETIR"]));
    let condition = null;
    let conditionLine = token.line;
    if (this.is("HASTA")) {
      conditionLine = this.take().line;
      this.expect("QUE");
      condition = this.parseExpression();
    } else if (this.is("FINREPETIR")) {
      this.take();
    }
    if (!condition) this.error('se esperaba "Hasta Que condición".', token);
    return { type: "repeat", body, condition, conditionLine, line: token.line };
  }

  finishHeader() {
    if (this.peek().type !== "newline" && this.peek().type !== "eof") {
      this.error("texto inesperado después de la cabecera.");
    }
    this.skipLines();
  }

  parseExpression(minPrecedence = 0) {
    let left = this.parsePrefix();
    while (true) {
      const op = normalizeKeyword(this.peek().value);
      const precedence = precedenceOf(op);
      if (precedence < minPrecedence) break;
      this.take();
      const right = this.parseExpression(precedence + (op === "^" ? 0 : 1));
      left = { type: "binary", op, left, right };
    }
    return left;
  }

  parsePrefix() {
    const token = this.peek();
    const upper = normalizeKeyword(token.value);
    if (upper === "NO") {
      this.take();
      return { type: "unary", op: "NO", value: this.parseExpression(3) };
    }
    if (token.value === "-" || token.value === "+") {
      this.take();
      return { type: "unary", op: token.value, value: this.parseExpression(7) };
    }
    return this.parsePrimary();
  }

  parsePrimary() {
    const token = this.peek();
    const upper = normalizeKeyword(token.value);
    if (token.type === "number") {
      this.take();
      return { type: "literal", value: Number(token.value) };
    }
    if (token.type === "string") {
      this.take();
      return { type: "literal", value: decodeString(token.value) };
    }
    if (upper === "VERDADERO" || upper === "FALSO") {
      this.take();
      return { type: "literal", value: upper === "VERDADERO" };
    }
    if (token.value === "(") {
      this.take();
      const expression = this.parseExpression();
      if (this.peek().value !== ")") this.error('se esperaba ")".');
      this.take();
      return expression;
    }
    if (token.type === "identifier") {
      this.take();
      if (this.peek().value === "(") {
        if (KEYWORDS.has(upper)) {
          this.error(`palabra clave "${token.value}" inesperada en una expresión.`, token);
        }
        this.take();
        const args = [];
        if (this.peek().value !== ")") {
          do {
            args.push(this.parseExpression());
            if (this.peek().value !== ",") break;
            this.take();
          } while (true);
        }
        if (this.peek().value !== ")") this.error('se esperaba ")".');
        this.take();
        return { type: "call", name: token.value, args };
      }
      if (KEYWORDS.has(upper)) {
        this.error(`palabra clave "${token.value}" inesperada en una expresión.`, token);
      }
      const indices = [];
      if (this.peek().value === "[") {
        this.take();
        do {
          indices.push(this.parseExpression());
          if (this.peek().value !== ",") break;
          this.take();
        } while (true);
        if (this.peek().value !== "]") this.error('se esperaba "]".');
        this.take();
      }
      return { type: "variable", name: token.value, indices };
    }
    this.error("se esperaba una expresión.");
  }
}

function precedenceOf(operator) {
  if (operator === "O") return 1;
  if (operator === "Y") return 2;
  if (["=", "==", "!=", "<>", "<", ">", "<=", ">="].includes(operator)) return 4;
  if (["+", "-"].includes(operator)) return 5;
  if (["*", "/", "MOD", "%"].includes(operator)) return 6;
  if (operator === "^") return 8;
  return -1;
}

function decodeString(value) {
  return value.slice(1, -1).replace(/\\([\\'"nrt])/g, (_, escaped) => ({
    "\\": "\\", "'": "'", '"': '"', n: "\n", r: "\r", t: "\t"
  })[escaped]);
}

function key(name) {
  return name.toLocaleUpperCase("es");
}

function display(value) {
  if (value === true) return "Verdadero";
  if (value === false) return "Falso";
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map(display).join(", ");
  return String(value);
}

function number(value, line) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Línea ${line}: se esperaba un valor numérico.`);
  }
  return value;
}

function assertComparable(left, right, line) {
  const valid = (typeof left === "number" && typeof right === "number")
    || (typeof left === "string" && typeof right === "string");
  if (!valid) {
    throw new Error(`Línea ${line}: no se pueden comparar valores de tipos incompatibles.`);
  }
}

function evalExpression(node, context) {
  const { variables, line } = context;
  if (node.type === "literal") return node.value;
  if (node.type === "variable") {
    const name = key(node.name);
    if (!variables.has(name)) throw new Error(`Línea ${line}: la variable "${node.name}" no está definida.`);
    let value = variables.get(name);
    for (const indexExpression of node.indices) {
      const index = number(evalExpression(indexExpression, context), line) - 1;
      if (!Array.isArray(value) || !Number.isInteger(index) || index < 0 || index >= value.length) {
        throw new Error(`Línea ${line}: índice fuera de los límites del arreglo "${node.name}".`);
      }
      value = value[index];
    }
    return value;
  }
  if (node.type === "unary") {
    const value = evalExpression(node.value, context);
    if (node.op === "NO") return !value;
    return node.op === "-" ? -number(value, line) : number(value, line);
  }
  if (node.type === "call") {
    const args = node.args.map((arg) => evalExpression(arg, context));
    const arg = args[0];
    const functions = {
      ABS: () => Math.abs(number(arg, line)),
      RAIZ: () => {
        const value = number(arg, line);
        if (value < 0) throw new Error(`Línea ${line}: no se puede calcular la raíz cuadrada de un número negativo.`);
        return Math.sqrt(value);
      },
      RC: () => {
        const value = number(arg, line);
        if (value < 0) throw new Error(`Línea ${line}: no se puede calcular la raíz cuadrada de un número negativo.`);
        return Math.sqrt(value);
      },
      TRUNC: () => Math.trunc(number(arg, line)),
      REDON: () => Math.round(number(arg, line)),
      LONGITUD: () => String(arg ?? "").length,
      AZAR: () => {
        const limit = number(arg, line);
        if (!Number.isInteger(limit) || limit < 1) {
          throw new Error(`Línea ${line}: Azar requiere un entero positivo.`);
        }
        return Math.floor(Math.random() * limit);
      },
      MAYUSCULAS: () => String(arg ?? "").toLocaleUpperCase("es"),
      MINUSCULAS: () => String(arg ?? "").toLocaleLowerCase("es")
    };
    const fn = functions[normalizeKeyword(node.name)];
    if (!fn) throw new Error(`Línea ${line}: la función "${node.name}" no está soportada.`);
    return fn();
  }
  if (node.type === "binary") {
    const left = evalExpression(node.left, context);
    if (node.op === "Y" && !left) return false;
    if (node.op === "O" && left) return true;
    const right = evalExpression(node.right, context);
    switch (node.op) {
      case "O": return Boolean(left || right);
      case "Y": return Boolean(left && right);
      case "=":
      case "==": return left === right;
      case "!=":
      case "<>": return left !== right;
      case "<": assertComparable(left, right, line); return left < right;
      case ">": assertComparable(left, right, line); return left > right;
      case "<=": assertComparable(left, right, line); return left <= right;
      case ">=": assertComparable(left, right, line); return left >= right;
      case "+": return typeof left === "string" || typeof right === "string" ? String(left ?? "") + String(right ?? "") : number(left, line) + number(right, line);
      case "-": return number(left, line) - number(right, line);
      case "*": return number(left, line) * number(right, line);
      case "/": {
        const dividend = number(left, line);
        const divisor = number(right, line);
        if (divisor === 0) throw new Error(`Línea ${line}: división por cero.`);
        return dividend / divisor;
      }
      case "MOD":
      case "%": {
        const dividend = number(left, line);
        const divisor = number(right, line);
        if (divisor === 0) throw new Error(`Línea ${line}: división por cero.`);
        return dividend % divisor;
      }
      case "^": {
        const result = number(left, line) ** number(right, line);
        if (!Number.isFinite(result)) throw new Error(`Línea ${line}: resultado numérico no válido.`);
        return result;
      }
      default: throw new Error(`Línea ${line}: operador "${node.op}" no soportado.`);
    }
  }
  throw new Error(`Línea ${line}: expresión no válida.`);
}

function validateDeclaredType(name, rawName, value, context) {
  const declared = context.types?.get(name);
  if (!declared) return;
  let valid = true;
  switch (declared.type) {
    case "ENTERO":
      valid = typeof value === "number" && Number.isInteger(value);
      break;
    case "REAL":
      valid = typeof value === "number" && Number.isFinite(value);
      break;
    case "LOGICO":
      valid = typeof value === "boolean";
      break;
    case "CARACTER":
    case "CADENA":
      valid = typeof value === "string";
      break;
  }
  if (!valid) {
    throw new Error(`Línea ${context.line}: no coinciden los tipos; "${rawName}" fue definida como ${declared.label}.`);
  }
}

function parseInputValue(input, targetName, context) {
  const declared = context.types?.get(key(targetName));
  if (declared && (declared.type === "CARACTER" || declared.type === "CADENA")) {
    return input;
  }
  const normalizedInput = input.trim();
  const booleanInput = normalizedInput.toLocaleUpperCase("es");
  if (booleanInput === "VERDADERO") return true;
  if (booleanInput === "FALSO") return false;
  if (normalizedInput !== "" && Number.isFinite(Number(normalizedInput))) {
    return Number(normalizedInput);
  }
  return input;
}

function assignTarget(target, value, context) {
  const name = key(target.name);
  if (!Array.isArray(value)) {
    validateDeclaredType(name, target.name, value, context);
  }
  if (!target.indices.length) {
    context.variables.set(name, value);
    return;
  }
  if (!context.variables.has(name)) throw new Error(`Línea ${context.line}: el arreglo "${target.name}" no está dimensionado.`);
  let array = context.variables.get(name);
  for (let i = 0; i < target.indices.length - 1; i++) {
    const index = number(evalExpression(target.indices[i], context), context.line) - 1;
    if (!Array.isArray(array) || !Number.isInteger(index) || index < 0 || index >= array.length) {
      throw new Error(`Línea ${context.line}: índice fuera de los límites del arreglo "${target.name}".`);
    }
    array = array[index];
  }
  const index = number(evalExpression(target.indices.at(-1), context), context.line) - 1;
  if (!Array.isArray(array) || !Number.isInteger(index) || index < 0 || index >= array.length) {
    throw new Error(`Línea ${context.line}: índice fuera de los límites del arreglo "${target.name}".`);
  }
  array[index] = value;
}

function makeArray(dimensions, line) {
  if (!dimensions.length) throw new Error(`Línea ${line}: el arreglo debe tener al menos una dimensión.`);
  let total = 1;
  for (const size of dimensions) {
    if (!Number.isInteger(size) || size < 1 || size > MAX_ARRAY_SIZE) {
      throw new Error(`Línea ${line}: cada dimensión debe ser un entero entre 1 y ${MAX_ARRAY_SIZE}.`);
    }
    total *= size;
    if (total > MAX_ARRAY_SIZE) {
      throw new Error(`Línea ${line}: el arreglo excede el límite de ${MAX_ARRAY_SIZE} elementos.`);
    }
  }
  function build(index) {
    return Array.from(
      { length: dimensions[index] },
      () => index === dimensions.length - 1 ? null : build(index + 1)
    );
  }
  return build(0);
}

function executeBlock(statements, context) {
  for (const statement of statements) {
    context.steps += 1;
    if (context.steps > MAX_STEPS) {
      throw new Error(`Ejecución detenida: se superó el límite de ${MAX_STEPS} instrucciones.`);
    }
    context.line = statement.line;
    switch (statement.type) {
      case "noop": break;
      case "end": return true;
      case "define":
        statement.names.forEach((name) => {
          const varKey = key(name);
          context.types.set(varKey, { type: statement.dataType, label: statement.typeLabel });
          if (!context.variables.has(varKey)) context.variables.set(varKey, null);
        });
        break;
      case "dimension":
        for (const array of statement.arrays) {
          const dimensions = array.sizes.map((size) => number(evalExpression(size, context), context.line));
          context.variables.set(key(array.name), makeArray(dimensions, context.line));
        }
        break;
      case "assign":
        assignTarget(statement.target, evalExpression(statement.value, context), context);
        break;
      case "write":
        context.output += statement.expressions.map((expr) => display(evalExpression(expr, context))).join(" ");
        if (!statement.noNewline) context.output += "\n";
        break;
      case "read":
        for (const target of statement.targets) {
          if (context.inputPosition >= context.inputs.length) {
            throw new Error(`Línea ${context.line}: faltan datos en la entrada para Leer ${target.name}.`);
          }
          const input = context.inputs[context.inputPosition++];
          assignTarget(target, parseInputValue(input, target.name, context), context);
        }
        break;
      case "if":
        if (executeBlock(evalExpression(statement.condition, context) ? statement.yes : statement.no, context)) {
          return true;
        }
        break;
      case "while":
        while (evalExpression(statement.condition, context)) {
          tick(context);
          if (executeBlock(statement.body, context)) return true;
          context.line = statement.line;
        }
        break;
      case "repeat":
        do {
          tick(context);
          if (executeBlock(statement.body, context)) return true;
          context.line = statement.conditionLine;
        } while (!evalExpression(statement.condition, context));
        break;
      case "for": {
        const start = number(evalExpression(statement.start, context), context.line);
        const end = number(evalExpression(statement.end, context), context.line);
        const step = number(evalExpression(statement.step, context), context.line);
        if (step === 0) throw new Error(`Línea ${context.line}: el paso de Para no puede ser cero.`);
        const target = { name: statement.variable, indices: [] };
        assignTarget(target, start, context);
        for (let value = start; step > 0 ? value <= end : value >= end; value += step) {
          tick(context);
          assignTarget(target, value, context);
          if (executeBlock(statement.body, context)) return true;
          context.line = statement.line;
        }
        break;
      }
      default:
        throw new Error(`Línea ${context.line}: instrucción no implementada.`);
    }
  }
  return false;
}

function tick(context) {
  context.steps += 1;
  if (context.steps > MAX_STEPS) {
    throw new Error(`Ejecución detenida: se superó el límite de ${MAX_STEPS} instrucciones.`);
  }
}

function* executeStepBlock(statements, context) {
  for (const statement of statements) {
    tick(context);
    context.line = statement.line;
    if (statement.type === "read") {
      for (const target of statement.targets) {
        const input = yield { type: "read", line: statement.line, target: target.name };
        assignTarget(target, parseInputValue(input, target.name, context), context);
      }
      continue;
    }

    yield { type: "step", line: statement.line, action: statement.type };
    switch (statement.type) {
      case "noop":
        break;
      case "end":
        return true;
      case "define":
        statement.names.forEach((name) => {
          const varKey = key(name);
          context.types.set(varKey, { type: statement.dataType, label: statement.typeLabel });
          if (!context.variables.has(varKey)) context.variables.set(varKey, null);
        });
        break;
      case "dimension":
        for (const array of statement.arrays) {
          const dimensions = array.sizes.map((size) => number(evalExpression(size, context), context.line));
          context.variables.set(key(array.name), makeArray(dimensions, context.line));
        }
        break;
      case "assign":
        assignTarget(statement.target, evalExpression(statement.value, context), context);
        break;
      case "write":
        context.output += statement.expressions.map((expression) => display(evalExpression(expression, context))).join(" ");
        if (!statement.noNewline) context.output += "\n";
        break;
      case "if":
        if (yield* executeStepBlock(
          evalExpression(statement.condition, context) ? statement.yes : statement.no,
          context
        )) {
          return true;
        }
        break;
      case "while":
        while (evalExpression(statement.condition, context)) {
          tick(context);
          if (yield* executeStepBlock(statement.body, context)) return true;
          context.line = statement.line;
          yield { type: "step", line: statement.line, action: "while" };
        }
        break;
      case "repeat": {
        let firstIteration = true;
        do {
          if (!firstIteration) {
            context.line = statement.line;
            yield { type: "step", line: statement.line, action: "repeat" };
          }
          firstIteration = false;
          tick(context);
          if (yield* executeStepBlock(statement.body, context)) return true;
          context.line = statement.conditionLine;
          yield { type: "step", line: statement.conditionLine, action: "repeat-condition" };
        } while (!evalExpression(statement.condition, context));
        break;
      }
      case "for": {
        const start = number(evalExpression(statement.start, context), context.line);
        const end = number(evalExpression(statement.end, context), context.line);
        const step = number(evalExpression(statement.step, context), context.line);
        if (step === 0) throw new Error(`Línea ${context.line}: el paso de Para no puede ser cero.`);
        const target = { name: statement.variable, indices: [] };
        assignTarget(target, start, context);
        let firstIteration = true;
        for (let value = start; step > 0 ? value <= end : value >= end; value += step) {
          if (!firstIteration) {
            context.line = statement.line;
            yield { type: "step", line: statement.line, action: "for" };
          }
          firstIteration = false;
          tick(context);
          assignTarget(target, value, context);
          if (yield* executeStepBlock(statement.body, context)) return true;
          context.line = statement.line;
        }
        break;
      }
      default:
        throw new Error(`Línea ${context.line}: instrucción no implementada.`);
    }
  }
  return false;
}

export function createProgramStepper(source) {
  const program = new Parser(source).parse();
  const state = {
    variables: new Map(),
    types: new Map(),
    output: "",
    line: 1,
    steps: 0
  };
  return { iterator: executeStepBlock(program, state), state };
}

export function runProgram(source, inputText = "") {
  const program = new Parser(source).parse();
  const context = {
    variables: new Map(),
    types: new Map(),
    inputs: inputText.replace(/\r\n?/g, "\n").split("\n").filter((line, index, all) => line !== "" || index < all.length - 1),
    inputPosition: 0,
    output: "",
    line: 1,
    steps: 0
  };
  executeBlock(program, context);
  return { output: context.output, variables: Object.fromEntries(context.variables) };
}

export function parseProgram(source) {
  return new Parser(source).parse();
}

export function checkSyntax(source) {
  try {
    new Parser(source).parse();
    return null;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const line = Number(message.match(/Línea\s+(\d+)/i)?.[1] || 1);
    return { line, message };
  }
}
