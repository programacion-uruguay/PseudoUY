import {
  DEFAULT_LANGUAGE_OPTIONS,
  STRICT_LANGUAGE_OPTIONS,
  normalizeLanguageOptions
} from "./language-options.mjs";

export {
  DEFAULT_LANGUAGE_OPTIONS,
  STRICT_LANGUAGE_OPTIONS,
  normalizeLanguageOptions
};

const MAX_STEPS = 100000;
const MAX_ARRAY_SIZE = 100000;
const MAX_CALL_DEPTH = 200;

const VALID_TYPES = new Set(["ENTERO", "REAL", "LOGICO", "CARACTER", "CADENA"]);
const UNSUPPORTED_STATEMENTS = new Set(["ESPERAR", "LIMPIAR", "BORRAR"]);
const SPLIT_CLOSES = new Set([
  "ALGORITMO", "PROCESO", "SI", "PARA", "MIENTRAS", "SEGUN", "FUNCION", "SUBPROCESO", "REPETIR"
]);
const BUILTIN_FUNCTION_NAMES = new Set([
  "ABS", "RAIZ", "RC", "TRUNC", "REDON", "AZAR",
  "LONGITUD", "MAYUSCULAS", "MINUSCULAS", "SUBCADENA",
  "CONCATENAR", "CONVERTIRANUMERO", "CONVERTIRATEXTO"
]);
const STRING_FUNCTION_NAMES = new Set([
  "LONGITUD", "MAYUSCULAS", "MINUSCULAS", "SUBCADENA",
  "CONCATENAR", "CONVERTIRANUMERO", "CONVERTIRATEXTO"
]);

const KEYWORDS = new Set([
  "ALGORITMO", "PROCESO", "FINALGORITMO", "FINPROCESO", "DEFINIR", "COMO",
  "DIMENSION", "REDIMENSIONAR", "ESCRIBIR", "IMPRIMIR", "MOSTRAR", "LEER",
  "SI", "ENTONCES", "SINO", "FINSI",
  "SEGUN", "CASO", "FINSEGUN",
  "PARA", "DESDE", "HASTA", "CON", "PASO", "HACER", "FINPARA",
  "MIENTRAS", "FINMIENTRAS", "REPETIR", "QUE", "FINREPETIR",
  "FUNCION", "FINFUNCION", "SUBPROCESO", "FINSUBPROCESO",
  "Y", "O", "NO", "MOD", "VERDADERO", "FALSO", "SIN", "SALTAR",
  ...VALID_TYPES,
  ...UNSUPPORTED_STATEMENTS
]);

const SEQUENTIAL_TYPES = new Set([
  "define", "dimension", "redimension", "write", "read", "assign", "callStatement", "repeat"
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
  const pattern = /\s+|\/\/.*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|(?:\d+(?:\.\d*)?|\.\d+)|[A-Za-zÁÉÍÓÚÜÑáéíóúüñ_][A-Za-zÁÉÍÓÚÜÑáéíóúüñ_0-9]*|<-|←|<=|>=|<>|!=|==|&&|\|\||[()[\],:;+\-*/%^=<>&|~]/gy;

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
        tokens.push({ type: "semicolon", value: ";", line: index + 1 });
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

function containsVariable(node) {
  if (!node) return false;
  if (node.type === "variable") return true;
  if (node.type === "unary") return containsVariable(node.value);
  if (node.type === "binary") return containsVariable(node.left) || containsVariable(node.right);
  if (node.type === "call") return node.args.some(containsVariable);
  return false;
}

class Parser {
  constructor(source, options = {}) {
    this.tokens = tokenize(source);
    this.position = 0;
    this.options = normalizeLanguageOptions(options);
  }

  peek(offset = 0) {
    return this.tokens[this.position + offset] || { type: "eof", value: "", line: this.tokens.at(-1)?.line || 1 };
  }

  take() {
    return this.tokens[this.position++];
  }

  isEndOfLine(offset = 0) {
    const type = this.peek(offset).type;
    return type === "newline" || type === "eof" || type === "semicolon";
  }

  peekKeyword(offset = 0) {
    const first = this.peek(offset);
    if (first.type !== "identifier") {
      return { keyword: normalizeKeyword(first.value), count: 1, token: first };
    }
    const upper = normalizeKeyword(first.value);
    if (this.options.flexibleSyntax) {
      const second = this.peek(offset + 1);
      if (second.type === "identifier") {
        const secondUpper = normalizeKeyword(second.value);
        if (upper === "FIN" && SPLIT_CLOSES.has(secondUpper)) {
          return { keyword: `FIN${secondUpper}`, count: 2, token: first };
        }
        if (upper === "SI" && secondUpper === "NO" && this.isEndOfLine(offset + 2)) {
          return { keyword: "SINO", count: 2, token: first };
        }
      }
    }
    return { keyword: upper, count: 1, token: first };
  }

  takeKeyword() {
    const info = this.peekKeyword();
    for (let i = 0; i < info.count; i++) this.take();
    return info.token;
  }

  is(value) {
    return this.peekKeyword().keyword === value;
  }

  error(message, token = this.peek()) {
    throw new Error(`Línea ${token.line}: ${message}`);
  }

  skipLines() {
    while (this.peek().type === "newline") this.take();
  }

  skipBlockBreaks() {
    while (
      this.peek().type === "newline" ||
      (!this.options.requireSemicolon && this.peek().type === "semicolon")
    ) {
      this.take();
    }
  }

  expect(value) {
    if (!this.is(value)) this.error(`se esperaba "${value}".`);
    return this.takeKeyword();
  }

  checkIdentifierAccents(token) {
    if (!this.options.allowAccentsInIdentifiers && /[áéíóúüñÁÉÍÓÚÜÑ]/.test(token.value)) {
      this.error(`no está permitido utilizar acentos en nombres de variables ("${token.value}").`, token);
    }
  }

  expectVariableName(message = "se esperaba una variable.") {
    const token = this.peek();
    if (token.type !== "identifier") this.error(message, token);
    if (KEYWORDS.has(normalizeKeyword(token.value))) {
      this.error(`"${token.value}" es una palabra reservada y no puede usarse como nombre de variable.`, token);
    }
    this.checkIdentifierAccents(token);
    return this.take();
  }

  parse() {
    if (this.options.flexibleSyntax) {
      const body = this.parseBlock(new Set());
      if (this.peek().type !== "eof") this.error("no se pudo interpretar esta instrucción.");
      return body;
    }

    const program = [];
    let hasMain = false;
    this.skipLines();
    while (this.peek().type !== "eof") {
      const { keyword } = this.peekKeyword();
      if (keyword === "FUNCION" || keyword === "SUBPROCESO") {
        program.push(this.parseFunction());
      } else if (keyword === "ALGORITMO" || keyword === "PROCESO") {
        if (hasMain) this.error("solo puede existir un bloque Algoritmo o Proceso principal.");
        hasMain = true;
        program.push(...this.parseStrictMainBlock());
      } else {
        this.error('en sintaxis estricta todas las instrucciones deben ir dentro de "Algoritmo ... FinAlgoritmo" o "Proceso ... FinProceso".');
      }
      this.skipLines();
    }
    if (!hasMain) {
      this.error('en sintaxis estricta se requiere un bloque "Algoritmo ... FinAlgoritmo" o "Proceso ... FinProceso".');
    }
    return program;
  }

  parseStrictMainBlock() {
    const startInfo = this.peekKeyword();
    const startToken = this.takeKeyword();
    const expectedClose = startInfo.keyword === "ALGORITMO" ? "FINALGORITMO" : "FINPROCESO";
    if (this.peek().type === "identifier") {
      const nameToken = this.take();
      this.checkIdentifierAccents(nameToken);
    } else {
      this.error("se esperaba el nombre del algoritmo.");
    }
    this.finishHeader();
    const body = this.parseBlock(new Set(["FINALGORITMO", "FINPROCESO"]));
    if (this.peekKeyword().keyword !== expectedClose) {
      this.error(`se esperaba "${expectedClose === "FINALGORITMO" ? "FinAlgoritmo" : "FinProceso"}".`);
    }
    const endToken = this.takeKeyword();
    this.finishHeader();
    return [
      { type: "noop", line: startToken.line },
      ...body,
      { type: "end", line: endToken.line }
    ];
  }

  parseBlock(stops, customStopCheck = null) {
    const statements = [];
    this.skipBlockBreaks();
    while (
      this.peek().type !== "eof" &&
      !stops.has(this.peekKeyword().keyword) &&
      !(customStopCheck && customStopCheck())
    ) {
      const statement = this.parseStatement();
      statements.push(statement);
      if (SEQUENTIAL_TYPES.has(statement.type)) {
        if (this.options.requireSemicolon) {
          if (this.peek().type !== "semicolon") {
            this.error('falta ";" al final de la instrucción.');
          }
          this.take();
        } else if (this.peek().type === "semicolon") {
          this.take();
        } else if (this.peek().type !== "newline" && this.peek().type !== "eof") {
          this.error("se esperaba el final de la instrucción.");
        }
      } else if (this.peek().type === "semicolon") {
        if (!this.options.requireSemicolon) {
          this.take();
        } else {
          this.error('";" inesperado en esta instrucción.');
        }
      } else if (this.peek().type !== "newline" && this.peek().type !== "eof") {
        this.error("se esperaba el final de la instrucción.");
      }
      this.skipBlockBreaks();
    }
    return statements;
  }

  parseStatement() {
    const { keyword, token } = this.peekKeyword();
    if (["ALGORITMO", "PROCESO"].includes(keyword)) {
      this.takeKeyword();
      if (this.peek().type === "identifier") {
        this.checkIdentifierAccents(this.peek());
        this.take();
      }
      return { type: "noop", line: token.line };
    }
    if (["FINALGORITMO", "FINPROCESO"].includes(keyword)) {
      this.takeKeyword();
      return { type: "end", line: token.line };
    }
    if (keyword === "DEFINIR") return this.parseDefine();
    if (keyword === "DIMENSION") return this.parseDimension();
    if (keyword === "REDIMENSIONAR") return this.parseRedimension();
    if (keyword === "ESCRIBIR") return this.parseWrite();
    if (keyword === "IMPRIMIR" || keyword === "MOSTRAR") {
      if (!this.options.flexibleSyntax) {
        this.error(`el alias "${token.value}" requiere sintaxis flexible; usa "Escribir".`);
      }
      return this.parseWrite();
    }
    if (keyword === "LEER") return this.parseRead();
    if (keyword === "SI") return this.parseIf();
    if (keyword === "SEGUN") return this.parseSwitch();
    if (keyword === "MIENTRAS") return this.parseWhile();
    if (keyword === "PARA") return this.parseFor();
    if (keyword === "REPETIR") return this.parseRepeat();
    if (keyword === "FUNCION" || keyword === "SUBPROCESO") return this.parseFunction();
    if (!this.options.flexibleSyntax && keyword === "FIN" && this.peek(1).type === "identifier" && SPLIT_CLOSES.has(normalizeKeyword(this.peek(1).value))) {
      this.error(`"${token.value} ${this.peek(1).value}" requiere sintaxis flexible.`);
    }
    if (UNSUPPORTED_STATEMENTS.has(keyword)) this.error(`la instrucción "${token.value}" aún no está soportada.`);
    if (KEYWORDS.has(keyword)) this.error(`palabra clave "${token.value}" inesperada en esta posición.`);
    return this.parseAssignmentOrCall();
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

  parseDimensionList() {
    const arrays = [];
    do {
      const name = this.expectVariableName("se esperaba el nombre del arreglo.").value;
      this.expect("[");
      const sizes = [];
      do {
        const sizeExpr = this.parseExpression();
        if (!this.options.allowVarDimensions && containsVariable(sizeExpr)) {
          this.error("no está permitido usar variables para dimensionar arreglos.");
        }
        sizes.push(sizeExpr);
        if (this.peek().value !== ",") break;
        this.take();
      } while (true);
      this.expect("]");
      arrays.push({ name, sizes });
      if (this.peek().value !== ",") break;
      this.take();
    } while (true);
    return arrays;
  }

  parseDimension() {
    const token = this.take();
    return { type: "dimension", arrays: this.parseDimensionList(), line: token.line };
  }

  parseRedimension() {
    const token = this.take();
    if (!this.options.allowRedimension) {
      this.error("no está permitido redimensionar arreglos en la configuración actual.", token);
    }
    return { type: "redimension", arrays: this.parseDimensionList(), line: token.line };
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
    if (!this.isEndOfLine()) {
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

  parseAssignmentOrCall() {
    const token = this.peek();
    const target = this.parseTarget();
    if (target.indices.length === 0 && this.peek().value === "(") {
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
      return { type: "callStatement", name: target.name, args, line: token.line };
    }

    const op = this.peek().value;
    if (["<-", "←"].includes(op)) {
      this.take();
    } else if (op === "=") {
      if (!this.options.allowEqualsAssignment) {
        this.error('no está permitido asignar con "="; usa "<-".');
      }
      this.take();
    } else {
      this.error('se esperaba el operador de asignación "<-".');
    }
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
      this.takeKeyword();
      this.finishHeader();
      no = this.parseBlock(new Set(["FINSI"]));
    }
    this.expect("FINSI");
    return { type: "if", condition, yes, no, line: token.line };
  }

  isDefaultMode(offset = 0) {
    return (
      this.peek(offset).type === "identifier" &&
      normalizeKeyword(this.peek(offset).value) === "DE" &&
      this.peek(offset + 1).type === "identifier" &&
      normalizeKeyword(this.peek(offset + 1).value) === "OTRO" &&
      this.peek(offset + 2).type === "identifier" &&
      normalizeKeyword(this.peek(offset + 2).value) === "MODO"
    );
  }

  isSwitchCaseStart() {
    if (this.is("CASO") || this.isDefaultMode()) return true;
    let i = 0;
    while (true) {
      const t = this.peek(i);
      if (t.type === "eof" || t.type === "newline" || t.type === "semicolon") return false;
      if (t.value === ":") return true;
      i += 1;
    }
  }

  parseSwitch() {
    const token = this.take();
    const expression = this.parseExpression();
    this.expect("HACER");
    this.finishHeader();
    this.skipLines();

    const cases = [];
    let defaultBody = [];

    while (this.peek().type !== "eof" && !this.is("FINSEGUN")) {
      if (this.isDefaultMode()) {
        this.take();
        this.take();
        this.take();
        this.expect(":");
        this.skipLines();
        defaultBody = this.parseBlock(new Set(["FINSEGUN"]));
        break;
      }

      if (this.is("CASO")) this.take();
      const values = [];
      do {
        values.push(this.parseExpression());
        if (this.peek().value !== ",") break;
        this.take();
      } while (true);
      this.expect(":");
      this.skipLines();
      const body = this.parseBlock(new Set(["FINSEGUN"]), () => this.isSwitchCaseStart());
      cases.push({ values, body });
      this.skipLines();
    }

    this.expect("FINSEGUN");
    return { type: "switch", expression, cases, defaultBody, line: token.line };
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
    if (this.peek().type === "identifier" && normalizeKeyword(this.peek().value) === "CADA") {
      if (!this.options.enableForEach) {
        this.error('la estructura "Para Cada" está deshabilitada en la configuración actual.');
      }
      this.take();
      const variable = this.expectVariableName("se esperaba la variable de iteración.");
      if (this.peek().type !== "identifier" || normalizeKeyword(this.peek().value) !== "DE") {
        this.error('se esperaba "De" después de la variable.');
      }
      this.take();
      const collection = this.parseExpression();
      this.expect("HACER");
      this.finishHeader();
      const body = this.parseBlock(new Set(["FINPARA"]));
      this.expect("FINPARA");
      return { type: "foreach", variable: variable.value, collection, body, line: token.line };
    }

    const variable = this.expectVariableName("se esperaba la variable de control.");
    const nextOp = this.peek().value;
    if (this.is("DESDE")) {
      if (!this.options.flexibleSyntax) {
        this.error('la sintaxis "Para ... Desde" requiere sintaxis flexible.');
      }
      this.take();
    } else if (["<-", "←"].includes(nextOp)) {
      this.take();
    } else if (nextOp === "=") {
      if (!this.options.allowEqualsAssignment) {
        this.error('no está permitido asignar con "="; usa "<-".');
      }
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
      hasStep = true;
    }
    this.expect("HACER");
    this.finishHeader();
    const body = this.parseBlock(new Set(["FINPARA"]));
    this.expect("FINPARA");
    return {
      type: "for",
      variable: variable.value,
      start,
      end,
      step,
      explicitStep: hasStep,
      body,
      line: token.line
    };
  }

  parseRepeat() {
    const token = this.take();
    this.finishHeader();
    const body = this.parseBlock(
      new Set(["HASTA", "FINREPETIR"]),
      () => this.is("MIENTRAS") && this.peek(1).type === "identifier" && normalizeKeyword(this.peek(1).value) === "QUE"
    );
    let condition = null;
    let conditionLine = token.line;
    let repeatWhile = false;
    if (this.is("HASTA")) {
      conditionLine = this.take().line;
      this.expect("QUE");
      condition = this.parseExpression();
    } else if (this.is("MIENTRAS")) {
      if (!this.options.allowRepeatWhile) {
        this.error('la variación "Repetir ... Mientras Que" está deshabilitada en la configuración actual.');
      }
      repeatWhile = true;
      conditionLine = this.take().line;
      this.expect("QUE");
      condition = this.parseExpression();
    } else if (this.is("FINREPETIR")) {
      this.takeKeyword();
    }
    if (!condition) this.error('se esperaba "Hasta Que condición".', token);
    return { type: "repeat", body, condition, conditionLine, repeatWhile, line: token.line };
  }

  parseFunction() {
    const startInfo = this.peekKeyword();
    const token = this.takeKeyword();
    if (!this.options.allowFunctions) {
      this.error("no está permitido definir funciones o subprocesos en la configuración actual.", token);
    }

    const first = this.expectVariableName("se esperaba el nombre de la función o variable de retorno.");
    let returnVar = null;
    let name = first.value;
    const op = this.peek().value;
    if (["<-", "←"].includes(op) || (op === "=" && this.options.allowEqualsAssignment)) {
      returnVar = first.value;
      this.take();
      name = this.expectVariableName("se esperaba el nombre de la función.").value;
    } else if (op === "=" && !this.options.allowEqualsAssignment) {
      this.error('no está permitido usar "=" en la definición; usa "<-".');
    }

    const params = [];
    if (this.peek().value === "(") {
      this.take();
      if (this.peek().value !== ")") {
        do {
          params.push(this.expectVariableName("se esperaba el nombre del parámetro.").value);
          if (this.peek().value !== ",") break;
          this.take();
        } while (true);
      }
      if (this.peek().value !== ")") this.error('se esperaba ")".');
      this.take();
    }

    this.finishHeader();
    const expectedClose = startInfo.keyword === "FUNCION" ? "FINFUNCION" : "FINSUBPROCESO";
    const body = this.parseBlock(new Set(["FINFUNCION", "FINSUBPROCESO"]));
    if (this.options.flexibleSyntax) {
      if (!["FINFUNCION", "FINSUBPROCESO"].includes(this.peekKeyword().keyword)) {
        this.error('se esperaba "FinFuncion" o "FinSubProceso".');
      }
      this.takeKeyword();
    } else {
      this.expect(expectedClose);
    }

    return { type: "function", name, returnVar, params, body, line: token.line };
  }

  finishHeader() {
    if (this.peek().type !== "newline" && this.peek().type !== "eof") {
      this.error("texto inesperado después de la cabecera.");
    }
    this.skipLines();
  }

  isColloquialStart() {
    const first = this.peek();
    if (first.type !== "identifier") return false;
    const upper = normalizeKeyword(first.value);
    if (upper === "ES") return true;
    if (upper === "NO") {
      const second = this.peek(1);
      return second.type === "identifier" && normalizeKeyword(second.value) === "ES";
    }
    return false;
  }

  parseColloquialComparison(left) {
    if (!this.options.allowColloquialConditions) {
      this.error("las condiciones en lenguaje coloquial están deshabilitadas.");
    }
    let negated = false;
    if (normalizeKeyword(this.peek().value) === "NO") {
      negated = true;
      this.take();
    }
    this.take(); // consume ES

    const wordToken = this.peek();
    const w = wordToken.type === "identifier" ? normalizeKeyword(wordToken.value) : "";
    let expr;

    if (w === "PAR" || w === "IMPAR") {
      this.take();
      expr = {
        type: "binary",
        op: w === "PAR" ? "=" : "<>",
        left: { type: "binary", op: "MOD", left, right: { type: "literal", value: 2 } },
        right: { type: "literal", value: 0 }
      };
    } else if (w === "POSITIVO") {
      this.take();
      expr = { type: "binary", op: ">", left, right: { type: "literal", value: 0 } };
    } else if (w === "NEGATIVO") {
      this.take();
      expr = { type: "binary", op: "<", left, right: { type: "literal", value: 0 } };
    } else if (w === "CERO") {
      this.take();
      expr = { type: "binary", op: "=", left, right: { type: "literal", value: 0 } };
    } else if (w === "MULTIPLO") {
      this.take();
      if (this.peek().type === "identifier" && normalizeKeyword(this.peek().value) === "DE") this.take();
      const divisor = this.parseExpression(5);
      expr = {
        type: "binary",
        op: "=",
        left: { type: "binary", op: "MOD", left, right: divisor },
        right: { type: "literal", value: 0 }
      };
    } else if (w === "DIVISIBLE") {
      this.take();
      if (this.peek().type === "identifier" && ["POR", "ENTRE"].includes(normalizeKeyword(this.peek().value))) {
        this.take();
      }
      const divisor = this.parseExpression(5);
      expr = {
        type: "binary",
        op: "=",
        left: { type: "binary", op: "MOD", left, right: divisor },
        right: { type: "literal", value: 0 }
      };
    } else if (w === "MAYOR" || w === "MENOR") {
      this.take();
      let op = w === "MAYOR" ? ">" : "<";
      if (
        this.peek().type === "identifier" &&
        normalizeKeyword(this.peek().value) === "O" &&
        this.peek(1).type === "identifier" &&
        normalizeKeyword(this.peek(1).value) === "IGUAL"
      ) {
        this.take();
        this.take();
        op = w === "MAYOR" ? ">=" : "<=";
      }
      if (this.peek().type === "identifier" && ["QUE", "A"].includes(normalizeKeyword(this.peek().value))) {
        this.take();
      }
      const right = this.parseExpression(5);
      expr = { type: "binary", op, left, right };
    } else if (w === "IGUAL") {
      this.take();
      if (this.peek().type === "identifier" && ["A", "QUE"].includes(normalizeKeyword(this.peek().value))) {
        this.take();
      }
      const right = this.parseExpression(5);
      expr = { type: "binary", op: "=", left, right };
    } else if (w === "DISTINTO" || w === "DIFERENTE") {
      this.take();
      if (this.peek().type === "identifier" && ["DE", "A", "QUE"].includes(normalizeKeyword(this.peek().value))) {
        this.take();
      }
      const right = this.parseExpression(5);
      expr = { type: "binary", op: "<>", left, right };
    } else {
      const right = this.parseExpression(5);
      expr = { type: "binary", op: "=", left, right };
    }

    return negated ? { type: "unary", op: "NO", value: expr } : expr;
  }

  readBinaryOperator() {
    const token = this.peek();
    const upper = normalizeKeyword(token.value);
    if (token.value === "&" || token.value === "&&") return { op: "Y", isWord: false, token };
    if (token.value === "|" || token.value === "||") return { op: "O", isWord: false, token };
    if (token.value === "%") return { op: "MOD", isWord: false, token };
    if (token.type === "identifier" && ["Y", "O", "MOD"].includes(upper)) {
      return { op: upper, isWord: true, token };
    }
    return { op: upper, isWord: false, token };
  }

  parseExpression(minPrecedence = 0) {
    let left = this.parsePrefix();
    while (true) {
      if (4 >= minPrecedence && this.isColloquialStart()) {
        left = this.parseColloquialComparison(left);
        continue;
      }
      const { op, isWord, token } = this.readBinaryOperator();
      const precedence = precedenceOf(op);
      if (precedence < minPrecedence) break;
      if (isWord && !this.options.allowWordOperators) {
        this.error(`el operador "${token.value}" está deshabilitado; usa &, |, ~ o %.`, token);
      }
      this.take();
      const right = this.parseExpression(precedence + (op === "^" ? 0 : 1));
      left = { type: "binary", op, left, right };
    }
    return left;
  }

  parsePrefix() {
    const token = this.peek();
    const upper = normalizeKeyword(token.value);
    if (token.value === "~") {
      this.take();
      return { type: "unary", op: "NO", value: this.parseExpression(3) };
    }
    if (token.type === "identifier" && upper === "NO") {
      if (!this.options.allowWordOperators) {
        this.error('el operador "NO" está deshabilitado; usa "~".', token);
      }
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
        if (!BUILTIN_FUNCTION_NAMES.has(upper)) {
          this.checkIdentifierAccents(token);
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
      this.checkIdentifierAccents(token);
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

function createFunctionContext(fnDef, args, parentContext) {
  const root = parentContext.root || parentContext;
  if ((parentContext.callDepth || 0) >= MAX_CALL_DEPTH) {
    throw new Error(`Línea ${parentContext.line}: se superó el límite de recursión (${MAX_CALL_DEPTH} llamadas).`);
  }
  const localContext = {
    variables: new Map(),
    types: new Map(),
    protectedCounters: new Map(),
    functions: parentContext.functions,
    inputs: root.inputs || [],
    inputPosition: root.inputPosition || 0,
    output: root.output || "",
    line: fnDef.line,
    steps: root.steps || 0,
    callDepth: (parentContext.callDepth || 0) + 1,
    options: parentContext.options,
    root
  };
  fnDef.params.forEach((param, index) => {
    const paramKey = key(param);
    localContext.types.set(paramKey, { type: "DYNAMIC", label: "Parámetro" });
    localContext.variables.set(paramKey, index < args.length ? args[index] : null);
  });
  if (fnDef.returnVar) {
    const retKey = key(fnDef.returnVar);
    localContext.types.set(retKey, { type: "DYNAMIC", label: "Retorno" });
    localContext.variables.set(retKey, null);
  }
  return localContext;
}

function invokeUserFunctionSync(fnDef, args, context) {
  const localContext = createFunctionContext(fnDef, args, context);
  executeBlock(fnDef.body, localContext);
  return fnDef.returnVar ? localContext.variables.get(key(fnDef.returnVar)) ?? null : null;
}

function evalExpression(node, context) {
  const { variables, line } = context;
  const base = context.options?.zeroBasedIndex ? 0 : 1;
  if (node.type === "literal") return node.value;
  if (node.type === "variable") {
    const name = key(node.name);
    if (!variables.has(name)) throw new Error(`Línea ${line}: la variable "${node.name}" no está definida.`);
    let value = variables.get(name);
    for (const indexExpression of node.indices) {
      const index = number(evalExpression(indexExpression, context), line) - base;
      if (!Array.isArray(value) || !Number.isInteger(index) || index < 0 || index >= value.length) {
        throw new Error(`Línea ${line}: índice fuera de los límites del arreglo "${node.name}".`);
      }
      value = value[index];
    }
    if (context.options?.forbidUninitialized && value === null) {
      throw new Error(`Línea ${line}: la variable o posición de arreglo "${node.name}" no está inicializada.`);
    }
    return value;
  }
  if (node.type === "unary") {
    const value = evalExpression(node.value, context);
    if (node.op === "NO") return !value;
    return node.op === "-" ? -number(value, line) : number(value, line);
  }
  if (node.type === "call") {
    const fnKey = normalizeKeyword(node.name);
    if (STRING_FUNCTION_NAMES.has(fnKey) && !context.options?.enableStringFunctions) {
      throw new Error(`Línea ${line}: las funciones de manejo de cadenas están deshabilitadas en la configuración actual.`);
    }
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
      MINUSCULAS: () => String(arg ?? "").toLocaleLowerCase("es"),
      SUBCADENA: () => {
        const str = String(arg ?? "");
        const start = number(args[1], line);
        const end = number(args[2], line);
        const startIdx = Math.max(0, Math.trunc(start) - base);
        const endIdx = Math.trunc(end) - base + 1;
        return str.slice(startIdx, Math.max(startIdx, endIdx));
      },
      CONCATENAR: () => args.map((item) => String(item ?? "")).join(""),
      CONVERTIRANUMERO: () => {
        const raw = String(arg ?? "").trim();
        const parsed = Number(raw);
        if (raw === "" || !Number.isFinite(parsed)) {
          throw new Error(`Línea ${line}: no se pudo convertir "${arg}" a número.`);
        }
        return parsed;
      },
      CONVERTIRATEXTO: () => display(arg)
    };
    const fn = functions[fnKey];
    if (fn) return fn();
    const userFn = context.functions?.get(fnKey);
    if (userFn) return invokeUserFunctionSync(userFn, args, context);
    throw new Error(`Línea ${line}: la función "${node.name}" no está soportada.`);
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
      case "+": {
        if (typeof left === "string" || typeof right === "string") {
          if (!context.options?.allowStringConcatPlus) {
            throw new Error(`Línea ${line}: no está permitido concatenar texto con el operador "+".`);
          }
          return String(left ?? "") + String(right ?? "");
        }
        return number(left, line) + number(right, line);
      }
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
  if (!declared || declared.type === "DYNAMIC") return;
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

function assignTarget(target, value, context, bypassLoopProtection = false) {
  const name = key(target.name);
  if (context.options?.requireVariableDefinitions && !context.types?.has(name)) {
    throw new Error(`Línea ${context.line}: la variable "${target.name}" debe ser definida previamente con Definir.`);
  }
  if (!bypassLoopProtection && context.options?.protectForCounter && (context.protectedCounters?.get(name) || 0) > 0) {
    throw new Error(`Línea ${context.line}: no se puede modificar la variable de control "${target.name}" dentro de un ciclo Para.`);
  }
  if (!Array.isArray(value)) {
    validateDeclaredType(name, target.name, value, context);
  }
  if (!target.indices.length) {
    context.variables.set(name, value);
    return;
  }
  if (!context.variables.has(name)) throw new Error(`Línea ${context.line}: el arreglo "${target.name}" no está dimensionado.`);
  let array = context.variables.get(name);
  const base = context.options?.zeroBasedIndex ? 0 : 1;
  for (let i = 0; i < target.indices.length - 1; i++) {
    const index = number(evalExpression(target.indices[i], context), context.line) - base;
    if (!Array.isArray(array) || !Number.isInteger(index) || index < 0 || index >= array.length) {
      throw new Error(`Línea ${context.line}: índice fuera de los límites del arreglo "${target.name}".`);
    }
    array = array[index];
  }
  const index = number(evalExpression(target.indices.at(-1), context), context.line) - base;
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

function copyArrayOverlap(source, target) {
  if (!Array.isArray(source) || !Array.isArray(target)) return;
  const limit = Math.min(source.length, target.length);
  for (let i = 0; i < limit; i++) {
    if (Array.isArray(source[i]) && Array.isArray(target[i])) {
      copyArrayOverlap(source[i], target[i]);
    } else if (!Array.isArray(source[i]) && !Array.isArray(target[i])) {
      target[i] = source[i];
    }
  }
}

function flattenArray(value) {
  if (!Array.isArray(value)) return [value];
  const items = [];
  for (const item of value) {
    items.push(...flattenArray(item));
  }
  return items;
}

function appendOutput(context, text) {
  const root = context.root || context;
  root.output += text;
}

function tick(context) {
  const root = context.root || context;
  root.steps += 1;
  if (root.steps > MAX_STEPS) {
    throw new Error(`Ejecución detenida: se superó el límite de ${MAX_STEPS} instrucciones.`);
  }
}

function protectCounter(context, varKey, delta) {
  if (!context.protectedCounters) context.protectedCounters = new Map();
  context.protectedCounters.set(varKey, (context.protectedCounters.get(varKey) || 0) + delta);
}

function applyDimension(statement, context, isRedimension = false) {
  for (const array of statement.arrays) {
    const varKey = key(array.name);
    if (context.options?.requireVariableDefinitions && !context.types?.has(varKey)) {
      throw new Error(`Línea ${context.line}: el arreglo "${array.name}" debe ser definido previamente con Definir.`);
    }
    const existing = context.variables.get(varKey);
    if (!isRedimension && !context.options?.allowRedimension && Array.isArray(existing)) {
      throw new Error(`Línea ${context.line}: no está permitido redimensionar el arreglo "${array.name}".`);
    }
    const dimensions = array.sizes.map((size) => number(evalExpression(size, context), context.line));
    const nextArray = makeArray(dimensions, context.line);
    if (isRedimension && Array.isArray(existing)) {
      copyArrayOverlap(existing, nextArray);
    }
    context.variables.set(varKey, nextArray);
  }
}

function executeBlock(statements, context) {
  const root = context.root || context;
  for (const statement of statements) {
    tick(context);
    context.line = statement.line;
    switch (statement.type) {
      case "noop":
      case "function":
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
        applyDimension(statement, context, false);
        break;
      case "redimension":
        applyDimension(statement, context, true);
        break;
      case "assign":
        assignTarget(statement.target, evalExpression(statement.value, context), context);
        break;
      case "callStatement": {
        const userFn = context.functions?.get(normalizeKeyword(statement.name));
        if (!userFn) throw new Error(`Línea ${context.line}: el subproceso "${statement.name}" no está definido.`);
        const args = statement.args.map((arg) => evalExpression(arg, context));
        invokeUserFunctionSync(userFn, args, context);
        break;
      }
      case "write":
        appendOutput(context, statement.expressions.map((expr) => display(evalExpression(expr, context))).join(" "));
        if (!statement.noNewline) appendOutput(context, "\n");
        break;
      case "read":
        for (const target of statement.targets) {
          if (root.inputPosition >= root.inputs.length) {
            throw new Error(`Línea ${context.line}: faltan datos en la entrada para Leer ${target.name}.`);
          }
          const input = root.inputs[root.inputPosition++];
          assignTarget(target, parseInputValue(input, target.name, context), context);
        }
        break;
      case "if":
        if (executeBlock(evalExpression(statement.condition, context) ? statement.yes : statement.no, context)) {
          return true;
        }
        break;
      case "switch": {
        const val = evalExpression(statement.expression, context);
        if (context.options?.limitSwitchToNumbers && typeof val !== "number") {
          throw new Error(`Línea ${context.line}: la estructura Según solo admite variables de control numéricas en la configuración actual.`);
        }
        let matched = false;
        for (const branch of statement.cases) {
          for (const caseExpr of branch.values) {
            if (evalExpression(caseExpr, context) === val) {
              matched = true;
              if (executeBlock(branch.body, context)) return true;
              break;
            }
          }
          if (matched) break;
        }
        if (!matched && statement.defaultBody.length) {
          if (executeBlock(statement.defaultBody, context)) return true;
        }
        break;
      }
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
        } while (statement.repeatWhile ? Boolean(evalExpression(statement.condition, context)) : !evalExpression(statement.condition, context));
        break;
      case "for": {
        const start = number(evalExpression(statement.start, context), context.line);
        const end = number(evalExpression(statement.end, context), context.line);
        let step = number(evalExpression(statement.step, context), context.line);
        if (!statement.explicitStep && context.options?.allowImplicitNegativeStep && start > end) {
          step = -1;
        }
        if (step === 0) throw new Error(`Línea ${context.line}: el paso de Para no puede ser cero.`);
        const target = { name: statement.variable, indices: [] };
        const varKey = key(statement.variable);
        assignTarget(target, start, context, true);
        let value = start;
        while (step > 0 ? value <= end : value >= end) {
          tick(context);
          assignTarget(target, value, context, true);
          protectCounter(context, varKey, 1);
          let stopped = false;
          try {
            stopped = executeBlock(statement.body, context);
          } finally {
            protectCounter(context, varKey, -1);
          }
          if (stopped) return true;
          context.line = statement.line;
          if (!context.options?.protectForCounter) {
            value = number(context.variables.get(varKey), context.line);
          }
          value += step;
        }
        break;
      }
      case "foreach": {
        const collectionVal = evalExpression(statement.collection, context);
        if (!Array.isArray(collectionVal)) {
          throw new Error(`Línea ${context.line}: "Para Cada" requiere un arreglo.`);
        }
        const target = { name: statement.variable, indices: [] };
        const varKey = key(statement.variable);
        for (const item of flattenArray(collectionVal)) {
          tick(context);
          assignTarget(target, item, context, true);
          protectCounter(context, varKey, 1);
          let stopped = false;
          try {
            stopped = executeBlock(statement.body, context);
          } finally {
            protectCounter(context, varKey, -1);
          }
          if (stopped) return true;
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

function* executeStepBlock(statements, context) {
  for (const statement of statements) {
    if (statement.type === "function") continue;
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
        applyDimension(statement, context, false);
        break;
      case "redimension":
        applyDimension(statement, context, true);
        break;
      case "assign":
        assignTarget(statement.target, evalExpression(statement.value, context), context);
        break;
      case "callStatement": {
        const userFn = context.functions?.get(normalizeKeyword(statement.name));
        if (!userFn) throw new Error(`Línea ${context.line}: el subproceso "${statement.name}" no está definido.`);
        const args = statement.args.map((arg) => evalExpression(arg, context));
        const localContext = createFunctionContext(userFn, args, context);
        yield* executeStepBlock(userFn.body, localContext);
        break;
      }
      case "write":
        appendOutput(context, statement.expressions.map((expression) => display(evalExpression(expression, context))).join(" "));
        if (!statement.noNewline) appendOutput(context, "\n");
        break;
      case "if":
        if (yield* executeStepBlock(
          evalExpression(statement.condition, context) ? statement.yes : statement.no,
          context
        )) {
          return true;
        }
        break;
      case "switch": {
        const val = evalExpression(statement.expression, context);
        if (context.options?.limitSwitchToNumbers && typeof val !== "number") {
          throw new Error(`Línea ${context.line}: la estructura Según solo admite variables de control numéricas en la configuración actual.`);
        }
        let matched = false;
        for (const branch of statement.cases) {
          for (const caseExpr of branch.values) {
            if (evalExpression(caseExpr, context) === val) {
              matched = true;
              if (yield* executeStepBlock(branch.body, context)) return true;
              break;
            }
          }
          if (matched) break;
        }
        if (!matched && statement.defaultBody.length) {
          if (yield* executeStepBlock(statement.defaultBody, context)) return true;
        }
        break;
      }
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
        } while (statement.repeatWhile ? Boolean(evalExpression(statement.condition, context)) : !evalExpression(statement.condition, context));
        break;
      }
      case "for": {
        const start = number(evalExpression(statement.start, context), context.line);
        const end = number(evalExpression(statement.end, context), context.line);
        let step = number(evalExpression(statement.step, context), context.line);
        if (!statement.explicitStep && context.options?.allowImplicitNegativeStep && start > end) {
          step = -1;
        }
        if (step === 0) throw new Error(`Línea ${context.line}: el paso de Para no puede ser cero.`);
        const target = { name: statement.variable, indices: [] };
        const varKey = key(statement.variable);
        assignTarget(target, start, context, true);
        let firstIteration = true;
        let value = start;
        while (step > 0 ? value <= end : value >= end) {
          if (!firstIteration) {
            context.line = statement.line;
            yield { type: "step", line: statement.line, action: "for" };
          }
          firstIteration = false;
          tick(context);
          assignTarget(target, value, context, true);
          protectCounter(context, varKey, 1);
          let stopped = false;
          try {
            stopped = yield* executeStepBlock(statement.body, context);
          } finally {
            protectCounter(context, varKey, -1);
          }
          if (stopped) return true;
          context.line = statement.line;
          if (!context.options?.protectForCounter) {
            value = number(context.variables.get(varKey), context.line);
          }
          value += step;
        }
        break;
      }
      case "foreach": {
        const collectionVal = evalExpression(statement.collection, context);
        if (!Array.isArray(collectionVal)) {
          throw new Error(`Línea ${context.line}: "Para Cada" requiere un arreglo.`);
        }
        const target = { name: statement.variable, indices: [] };
        const varKey = key(statement.variable);
        let firstIteration = true;
        for (const item of flattenArray(collectionVal)) {
          if (!firstIteration) {
            context.line = statement.line;
            yield { type: "step", line: statement.line, action: "for" };
          }
          firstIteration = false;
          tick(context);
          assignTarget(target, item, context, true);
          protectCounter(context, varKey, 1);
          let stopped = false;
          try {
            stopped = yield* executeStepBlock(statement.body, context);
          } finally {
            protectCounter(context, varKey, -1);
          }
          if (stopped) return true;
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

function splitProgramDefinitions(program) {
  const functions = new Map();
  const mainStatements = [];
  for (const stmt of program) {
    if (stmt.type === "function") {
      functions.set(normalizeKeyword(stmt.name), stmt);
    } else {
      mainStatements.push(stmt);
    }
  }
  return { functions, mainStatements };
}

export function createProgramStepper(source, options = {}) {
  const normalizedOptions = normalizeLanguageOptions(options);
  const program = new Parser(source, normalizedOptions).parse();
  const { functions, mainStatements } = splitProgramDefinitions(program);
  const state = {
    variables: new Map(),
    types: new Map(),
    protectedCounters: new Map(),
    functions,
    options: normalizedOptions,
    output: "",
    line: 1,
    steps: 0
  };
  return { iterator: executeStepBlock(mainStatements, state), state };
}

export function runProgram(source, inputText = "", options = {}) {
  const normalizedOptions = normalizeLanguageOptions(options);
  const program = new Parser(source, normalizedOptions).parse();
  const { functions, mainStatements } = splitProgramDefinitions(program);
  const context = {
    variables: new Map(),
    types: new Map(),
    protectedCounters: new Map(),
    functions,
    options: normalizedOptions,
    inputs: inputText.replace(/\r\n?/g, "\n").split("\n").filter((line, index, all) => line !== "" || index < all.length - 1),
    inputPosition: 0,
    output: "",
    line: 1,
    steps: 0
  };
  executeBlock(mainStatements, context);
  return { output: context.output, variables: Object.fromEntries(context.variables) };
}

export function parseProgram(source, options = {}) {
  return new Parser(source, options).parse();
}

export function checkSyntax(source, options = {}) {
  try {
    new Parser(source, options).parse();
    return null;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const line = Number(message.match(/Línea\s+(\d+)/i)?.[1] || 1);
    return { line, message };
  }
}
