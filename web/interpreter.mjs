const MAX_STEPS = 100000;
const MAX_ARRAY_SIZE = 100000;

const KEYWORDS = new Set([
  "ALGORITMO", "PROCESO", "FINALGORITMO", "FINPROCESO", "DEFINIR", "COMO",
  "DIMENSION", "ESCRIBIR", "LEER", "SI", "ENTONCES", "SINO", "FINSI",
  "PARA", "HASTA", "CON", "PASO", "HACER", "FINPARA",
  "MIENTRAS", "FINMIENTRAS", "REPETIR", "QUE", "FINREPETIR", "Y", "O",
  "NO", "MOD", "VERDADERO", "FALSO", "SIN", "SALTAR"
]);

function tokenize(source) {
  const tokens = [];
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const pattern = /\s+|\/\/.*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|(?:\d+(?:\.\d*)?|\.\d+)|[A-Za-zÁÉÍÓÚÜÑáéíóúüñ_][A-Za-zÁÉÍÓÚÜÑáéíóúüñ_0-9]*|<-|←|<=|>=|<>|!=|==|[()[\],;+\-*/%^=<>]/gy;

  lines.forEach((line, index) => {
    pattern.lastIndex = 0;
    let position = 0;
    while (position < line.length) {
      pattern.lastIndex = position;
      const match = pattern.exec(line);
      if (!match) {
        throw new Error(`Carácter no válido en la línea ${index + 1}: "${line[position]}".`);
      }
      position = pattern.lastIndex;
      const value = match[0];
      if (/^\s+$/.test(value) || value.startsWith("//")) continue;
      if (value === ";") {
        tokens.push({ type: "newline", value: "\n", line: index + 1 });
      } else {
        tokens.push({
          type: /^\d/.test(value) || value.startsWith(".") ? "number" : value[0] === '"' || value[0] === "'" ? "string" : "symbol",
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
    return this.peek().value.toUpperCase() === value;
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

  parse() {
    const body = this.parseBlock(new Set());
    if (this.peek().type !== "eof") this.error("no se pudo interpretar esta instrucción.");
    return body;
  }

  parseBlock(stops) {
    const statements = [];
    this.skipLines();
    while (this.peek().type !== "eof" && !stops.has(this.peek().value.toUpperCase())) {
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
    const keyword = token.value.toUpperCase();
    if (["ALGORITMO", "PROCESO"].includes(keyword)) {
      this.take();
      if (this.peek().type === "symbol") this.take();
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
    if (KEYWORDS.has(keyword)) this.error(`la instrucción "${token.value}" aún no está soportada.`);
    return this.parseAssignment();
  }

  parseDefine() {
    const token = this.take();
    const names = [];
    while (this.peek().type === "symbol" && !this.is("COMO")) {
      names.push(this.take().value);
      if (this.peek().value === ",") this.take();
      else if (!this.is("COMO")) this.error('se esperaba "," o "Como".');
    }
    if (this.is("COMO")) {
      this.take();
      if (this.peek().type === "symbol") this.take();
    }
    return { type: "define", names, line: token.line };
  }

  parseDimension() {
    const token = this.take();
    const arrays = [];
    while (this.peek().type === "symbol") {
      const name = this.take().value;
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
    }
    if (!arrays.length) this.error("se esperaba el nombre del arreglo.", token);
    return { type: "dimension", arrays, line: token.line };
  }

  parseWrite() {
    const token = this.take();
    const expressions = [];
    const noNewline = this.is("SIN");
    if (noNewline) {
      this.take();
      this.expect("SALTAR");
    }
    while (this.peek().type !== "newline" && this.peek().type !== "eof") {
      expressions.push(this.parseExpression());
      if (this.peek().value !== ",") break;
      this.take();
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
    const name = this.peek();
    if (name.type !== "symbol") this.error("se esperaba una variable.");
    this.take();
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
    const variable = this.peek();
    if (variable.type !== "symbol") this.error("se esperaba la variable de control.");
    this.take();
    if (this.is("DESDE")) {
      this.take();
    } else if (["<-", "←"].includes(this.peek().value)) {
      this.take();
    } else {
      this.error('se esperaba "<-" o "Desde" después de la variable.');
    }
    const start = this.parseExpression();
    let step = { type: "literal", value: 1 };
    if (this.is("CON")) {
      this.take();
      this.expect("PASO");
      step = this.parseExpression();
    }
    this.expect("HASTA");
    const end = this.parseExpression();
    if (this.is("CON")) {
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
    let left = this.parseUnary();
    while (true) {
      const op = this.peek().value.toUpperCase();
      const precedence = precedenceOf(op);
      if (precedence < minPrecedence) break;
      this.take();
      const right = this.parseExpression(precedence + (op === "^" ? 0 : 1));
      left = { type: "binary", op, left, right };
    }
    return left;
  }

  parseUnary() {
    const token = this.peek();
    const upper = token.value.toUpperCase();
    if (["-", "+", "NO"].includes(upper)) {
      this.take();
      return { type: "unary", op: upper, value: this.parseUnary() };
    }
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
    if (token.type === "symbol") {
      this.take();
      if (this.peek().value === "(") {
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
  if (["=", "==", "!=", "<>", "<", ">", "<=", ">="].includes(operator)) return 3;
  if (["+", "-"].includes(operator)) return 4;
  if (["*", "/", "MOD", "%"].includes(operator)) return 5;
  if (operator === "^") return 6;
  return -1;
}

function decodeString(value) {
  const quote = value[0];
  return value.slice(1, -1).replace(/\\([\\'"nrt])/g, (_, escaped) => ({
    "\\": "\\", "'": "'", '"': '"', n: "\n", r: "\r", t: "\t"
  })[escaped]).replace(new RegExp(`\\\\${quote}`, "g"), quote);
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
  const result = Number(value);
  if (!Number.isFinite(result)) throw new Error(`Línea ${line}: se esperaba un valor numérico.`);
  return result;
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
      RAIZ: () => Math.sqrt(number(arg, line)),
      RC: () => Math.sqrt(number(arg, line)),
      TRUNC: () => Math.trunc(number(arg, line)),
      REDON: () => Math.round(number(arg, line)),
      LONGITUD: () => String(arg ?? "").length,
      AZAR: () => Math.floor(Math.random() * number(arg, line)),
      MAYUSCULAS: () => String(arg).toLocaleUpperCase("es"),
      MINUSCULAS: () => String(arg).toLocaleLowerCase("es")
    };
    const fn = functions[key(node.name)];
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
      case "<": return left < right;
      case ">": return left > right;
      case "<=": return left <= right;
      case ">=": return left >= right;
      case "+": return typeof left === "string" || typeof right === "string" ? String(left ?? "") + String(right ?? "") : number(left, line) + number(right, line);
      case "-": return number(left, line) - number(right, line);
      case "*": return number(left, line) * number(right, line);
      case "/":
        if (number(right, line) === 0) throw new Error(`Línea ${line}: división por cero.`);
        return number(left, line) / number(right, line);
      case "MOD":
      case "%": return number(left, line) % number(right, line);
      case "^": return number(left, line) ** number(right, line);
      default: throw new Error(`Línea ${line}: operador "${node.op}" no soportado.`);
    }
  }
  throw new Error(`Línea ${line}: expresión no válida.`);
}

function assignTarget(target, value, context) {
  const name = key(target.name);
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
  const size = dimensions[0];
  if (!Number.isInteger(size) || size < 1 || size > MAX_ARRAY_SIZE) {
    throw new Error(`Línea ${line}: cada dimensión debe ser un entero entre 1 y ${MAX_ARRAY_SIZE}.`);
  }
  if (dimensions.length > 1 && size * dimensions.slice(1).reduce((a, b) => a * b, 1) > MAX_ARRAY_SIZE) {
    throw new Error(`Línea ${line}: el arreglo excede el límite de ${MAX_ARRAY_SIZE} elementos.`);
  }
  return Array.from({ length: size }, () => dimensions.length === 1 ? null : makeArray(dimensions.slice(1), line));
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
          if (!context.variables.has(key(name))) context.variables.set(key(name), null);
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
          const booleanInput = input.trim().toLocaleUpperCase("es");
          const value = booleanInput === "VERDADERO" ? true : booleanInput === "FALSO" ? false : input.trim() !== "" && Number.isFinite(Number(input)) ? Number(input) : input;
          assignTarget(target, value, context);
        }
        break;
      case "if":
        executeBlock(evalExpression(statement.condition, context) ? statement.yes : statement.no, context);
        break;
      case "while":
        while (evalExpression(statement.condition, context)) {
          tick(context);
          executeBlock(statement.body, context);
        }
        break;
      case "repeat":
        do {
          tick(context);
          executeBlock(statement.body, context);
        } while (!evalExpression(statement.condition, context));
        break;
      case "for": {
        const start = number(evalExpression(statement.start, context), context.line);
        const end = number(evalExpression(statement.end, context), context.line);
        const step = number(evalExpression(statement.step, context), context.line);
        if (step === 0) throw new Error(`Línea ${context.line}: el paso de Para no puede ser cero.`);
        context.variables.set(key(statement.variable), start);
        for (let value = start; step > 0 ? value <= end : value >= end; value += step) {
          tick(context);
          context.variables.set(key(statement.variable), value);
          executeBlock(statement.body, context);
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
        const normalizedInput = input.trim();
        const booleanInput = normalizedInput.toLocaleUpperCase("es");
        const value = booleanInput === "VERDADERO" ? true : booleanInput === "FALSO" ? false : normalizedInput !== "" && Number.isFinite(Number(normalizedInput)) ? Number(normalizedInput) : input;
        assignTarget(target, value, context);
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
          if (!context.variables.has(key(name))) context.variables.set(key(name), null);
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
        yield* executeStepBlock(
          evalExpression(statement.condition, context) ? statement.yes : statement.no,
          context
        );
        break;
      case "while":
        while (evalExpression(statement.condition, context)) {
          tick(context);
          yield* executeStepBlock(statement.body, context);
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
          yield* executeStepBlock(statement.body, context);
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
        let firstIteration = true;
        for (let value = start; step > 0 ? value <= end : value >= end; value += step) {
          if (!firstIteration) {
            context.line = statement.line;
            yield { type: "step", line: statement.line, action: "for" };
          }
          firstIteration = false;
          tick(context);
          context.variables.set(key(statement.variable), value);
          yield* executeStepBlock(statement.body, context);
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
    inputs: inputText.replace(/\r\n?/g, "\n").split("\n").filter((line, index, all) => line !== "" || index < all.length - 1),
    inputPosition: 0,
    output: "",
    line: 1,
    steps: 0
  };
  executeBlock(program, context);
  return { output: context.output, variables: Object.fromEntries(context.variables) };
}
