function normalizeWords(text) {
  return text
    .replace(/[áàäâÁÀÄÂ]/g, "A")
    .replace(/[éèëêÉÈËÊ]/g, "E")
    .replace(/[íìïîÍÌÏÎ]/g, "I")
    .replace(/[óòöôÓÒÖÔ]/g, "O")
    .replace(/[úùüûÚÙÜÛ]/g, "U")
    .toUpperCase();
}

function stripCommentsAndStrings(line) {
  return line
    .replace(/\/\/[^\n]*/g, "")
    .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
}

export function autoIndentCode(source) {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  let level = 0;
  const formatted = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      formatted.push("");
      continue;
    }

    const codeOnly = normalizeWords(stripCommentsAndStrings(trimmed)).trim();

    const unindentBefore =
      /^(FINALGORITMO|FINPROCESO|FINSI|FINPARA|FINMIENTRAS|FINSEGUN|FINFUNCION|FINSUBPROCESO|SINO|FINREPETIR)\b/.test(codeOnly) ||
      /^HASTA\s+QUE\b/.test(codeOnly) ||
      /^DE\s+OTRO\s+MODO\s*:/.test(codeOnly);

    if (unindentBefore) {
      level = Math.max(0, level - 1);
    }

    formatted.push(`${"  ".repeat(level)}${trimmed}`);

    const indentAfter =
      /^(ALGORITMO|PROCESO|REPETIR|FUNCION|SUBPROCESO|SINO)\b/.test(codeOnly) ||
      /^SI\b.*\bENTONCES\b/.test(codeOnly) ||
      /^PARA\b.*\bHACER\b/.test(codeOnly) ||
      /^MIENTRAS\b.*\bHACER\b/.test(codeOnly) ||
      /^SEGUN\b.*\bHACER\b/.test(codeOnly) ||
      /^DE\s+OTRO\s+MODO\s*:/.test(codeOnly);

    if (indentAfter) {
      level += 1;
    }
  }

  return formatted.join("\n");
}

function escapeXml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[ch]);
}

function truncateLabel(text, maxLength = 26) {
  const clean = String(text).replace(/\s+/g, " ").trim();
  return clean.length > maxLength ? `${clean.slice(0, maxLength - 1)}…` : clean;
}

function formatExpr(node) {
  if (!node) return "";
  switch (node.type) {
    case "literal":
      if (node.value === true) return "Verdadero";
      if (node.value === false) return "Falso";
      if (typeof node.value === "string") return `"${node.value}"`;
      return String(node.value);
    case "variable":
      return node.indices?.length
        ? `${node.name}[${node.indices.map(formatExpr).join(", ")}]`
        : node.name;
    case "unary":
      return node.op === "NO" ? `NO ${formatExpr(node.value)}` : `${node.op}${formatExpr(node.value)}`;
    case "call":
      return `${node.name}(${node.args.map(formatExpr).join(", ")})`;
    case "binary":
      return `${formatExpr(node.left)} ${node.op} ${formatExpr(node.right)}`;
    default:
      return "";
  }
}

function formatTarget(target) {
  return target.indices?.length
    ? `${target.name}[${target.indices.map(formatExpr).join(", ")}]`
    : target.name;
}

const BOX_W = 200;
const BOX_H = 38;
const DIAMOND_W = 196;
const DIAMOND_H = 66;
const V_GAP = 24;
const H_GAP = 32;
const LOOP_PAD = 34;

function filterDrawableStatements(statements) {
  const result = [];
  for (const stmt of statements || []) {
    if (stmt.type === "noop") continue;
    if (stmt.type === "end") break;
    result.push(stmt);
  }
  return result;
}

function measureStatement(stmt) {
  switch (stmt.type) {
    case "if": {
      const yes = measureBlock(stmt.yes);
      const no = measureBlock(stmt.no);
      const halfDiamond = DIAMOND_W / 2 + 24;
      const leftOffset = Math.max(halfDiamond, yes.rightW + H_GAP / 2);
      const rightOffset = Math.max(halfDiamond, no.leftW + H_GAP / 2);
      const branchHeight = Math.max(yes.height || 14, no.height || 14);
      return {
        kind: "if",
        stmt,
        yes,
        no,
        leftOffset,
        rightOffset,
        branchHeight,
        leftW: Math.max(DIAMOND_W / 2 + 12, leftOffset + yes.leftW),
        rightW: Math.max(DIAMOND_W / 2 + 12, rightOffset + no.rightW),
        height: DIAMOND_H + 20 + branchHeight + 24
      };
    }
    case "while": {
      const body = measureBlock(stmt.body);
      const bodyH = body.height || 18;
      const trackLeft = Math.max(DIAMOND_W / 2, body.leftW) + LOOP_PAD;
      const trackRight = Math.max(DIAMOND_W / 2, body.rightW) + LOOP_PAD;
      return {
        kind: "while",
        stmt,
        body,
        bodyH,
        trackLeft,
        trackRight,
        leftW: trackLeft + 8,
        rightW: trackRight + 8,
        height: DIAMOND_H + 22 + bodyH + 34
      };
    }
    case "for": {
      const body = measureBlock(stmt.body);
      const bodyH = body.height || 18;
      const trackLeft = Math.max(DIAMOND_W / 2, body.leftW) + LOOP_PAD;
      const trackRight = Math.max(DIAMOND_W / 2, body.rightW) + LOOP_PAD;
      return {
        kind: "for",
        stmt,
        body,
        bodyH,
        trackLeft,
        trackRight,
        leftW: trackLeft + 8,
        rightW: trackRight + 8,
        height: DIAMOND_H + 22 + bodyH + 34
      };
    }
    case "repeat": {
      const body = measureBlock(stmt.body);
      const bodyH = body.height || 18;
      const trackLeft = Math.max(DIAMOND_W / 2, body.leftW) + LOOP_PAD;
      return {
        kind: "repeat",
        stmt,
        body,
        bodyH,
        trackLeft,
        leftW: trackLeft + 8,
        rightW: Math.max(DIAMOND_W / 2 + 12, body.rightW + 10),
        height: 18 + bodyH + 20 + DIAMOND_H
      };
    }
    default:
      return {
        kind: "leaf",
        stmt,
        leftW: BOX_W / 2 + 8,
        rightW: BOX_W / 2 + 8,
        height: BOX_H
      };
  }
}

function measureBlock(statements) {
  const items = filterDrawableStatements(statements).map(measureStatement);
  if (!items.length) {
    return { items: [], leftW: 48, rightW: 48, height: 0 };
  }
  let leftW = 48;
  let rightW = 48;
  let height = 0;
  items.forEach((item, index) => {
    leftW = Math.max(leftW, item.leftW);
    rightW = Math.max(rightW, item.rightW);
    height += item.height;
    if (index < items.length - 1) height += V_GAP;
  });
  return { items, leftW, rightW, height };
}

function statementVisual(stmt) {
  switch (stmt.type) {
    case "define":
      return {
        shape: "rect",
        fill: "#eaf2ff",
        stroke: "#2b5aa8",
        label: `Definir ${stmt.names.join(", ")}`
      };
    case "dimension":
      return {
        shape: "rect",
        fill: "#eaf2ff",
        stroke: "#2b5aa8",
        label: `Dimension ${stmt.arrays.map((a) => `${a.name}[${a.sizes.map(formatExpr).join(",")}]`).join(", ")}`
      };
    case "assign":
      return {
        shape: "rect",
        fill: "#eaf2ff",
        stroke: "#2b5aa8",
        label: `${formatTarget(stmt.target)} ← ${formatExpr(stmt.value)}`
      };
    case "read":
      return {
        shape: "io",
        fill: "#fff4de",
        stroke: "#b87414",
        label: `Leer ${stmt.targets.map(formatTarget).join(", ")}`
      };
    case "write":
      return {
        shape: "io",
        fill: "#e7f7ec",
        stroke: "#1c7c3d",
        label: `Escribir ${stmt.expressions.map(formatExpr).join(", ")}`
      };
    default:
      return {
        shape: "rect",
        fill: "#f1f5f9",
        stroke: "#475569",
        label: stmt.type
      };
  }
}

export function buildFlowchartSvg(statements, title = "Algoritmo") {
  const body = measureBlock(statements);
  const padding = 28;
  const startEndH = 38;
  const leftW = Math.max(BOX_W / 2 + 12, body.leftW);
  const rightW = Math.max(BOX_W / 2 + 12, body.rightW);
  const svgW = Math.ceil(leftW + rightW + padding * 2);
  const cx = Math.round(padding + leftW);

  const elements = [];
  const line = (x1, y1, x2, y2, arrow = false) => {
    const marker = arrow ? ' marker-end="url(#fc-arrow)"' : "";
    elements.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#334155" stroke-width="1.6"${marker}/>`);
  };
  const poly = (points, arrow = false) => {
    const marker = arrow ? ' marker-end="url(#fc-arrow)"' : "";
    const pts = points.map(([x, y]) => `${x},${y}`).join(" ");
    elements.push(`<polyline points="${pts}" fill="none" stroke="#334155" stroke-width="1.6" stroke-linejoin="round"${marker}/>`);
  };
  const textEl = (x, y, text, color = "#1e293b", size = 12, weight = "600") => {
    elements.push(`<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI, Tahoma, sans-serif" font-size="${size}" font-weight="${weight}" fill="${color}">${escapeXml(truncateLabel(text))}</text>`);
  };
  const drawOval = (x, y, label, fill, stroke) => {
    const rx = BOX_W / 2;
    elements.push(`<rect x="${x - rx}" y="${y}" width="${BOX_W}" height="${startEndH}" rx="19" ry="19" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>`);
    textEl(x, y + startEndH / 2, label, "#1e293b", 12, "700");
  };
  const drawDiamond = (x, y, label) => {
    const hw = DIAMOND_W / 2;
    const hh = DIAMOND_H / 2;
    const midY = y + hh;
    elements.push(`<polygon points="${x},${y} ${x + hw},${midY} ${x},${y + DIAMOND_H} ${x - hw},${midY}" fill="#fff8dc" stroke="#b45309" stroke-width="1.8"/>`);
    textEl(x, midY, label, "#1e293b", 11.5, "600");
  };
  const drawLeaf = (x, y, stmt) => {
    const vis = statementVisual(stmt);
    const hw = BOX_W / 2;
    if (vis.shape === "io") {
      const skew = 14;
      elements.push(`<polygon points="${x - hw + skew},${y} ${x + hw + skew},${y} ${x + hw - skew},${y + BOX_H} ${x - hw - skew},${y + BOX_H}" fill="${vis.fill}" stroke="${vis.stroke}" stroke-width="1.7"/>`);
    } else {
      elements.push(`<rect x="${x - hw}" y="${y}" width="${BOX_W}" height="${BOX_H}" rx="4" fill="${vis.fill}" stroke="${vis.stroke}" stroke-width="1.7"/>`);
    }
    textEl(x, y + BOX_H / 2, vis.label);
  };

  function drawBlock(block, blockCx, startY) {
    let cursorY = startY;
    block.items.forEach((item, index) => {
      drawItem(item, blockCx, cursorY);
      cursorY += item.height;
      if (index < block.items.length - 1) {
        line(blockCx, cursorY, blockCx, cursorY + V_GAP, true);
        cursorY += V_GAP;
      }
    });
  }

  function drawItem(item, itemCx, y) {
    if (item.kind === "leaf") {
      drawLeaf(itemCx, y, item.stmt);
      return;
    }

    if (item.kind === "if") {
      const condCy = y + DIAMOND_H / 2;
      const branchStartY = y + DIAMOND_H + 20;
      const mergeY = branchStartY + item.branchHeight + 24;
      const leftCx = itemCx - item.leftOffset;
      const rightCx = itemCx + item.rightOffset;

      drawDiamond(itemCx, y, formatExpr(item.stmt.condition));

      poly([[itemCx - DIAMOND_W / 2, condCy], [leftCx, condCy], [leftCx, branchStartY]], item.yes.items.length > 0);
      textEl((itemCx - DIAMOND_W / 2 + leftCx) / 2, condCy - 10, "V", "#15803d", 11, "700");

      poly([[itemCx + DIAMOND_W / 2, condCy], [rightCx, condCy], [rightCx, branchStartY]], item.no.items.length > 0);
      textEl((itemCx + DIAMOND_W / 2 + rightCx) / 2, condCy - 10, "F", "#b91c1c", 11, "700");

      if (item.yes.items.length) {
        drawBlock(item.yes, leftCx, branchStartY);
      }
      if (item.no.items.length) {
        drawBlock(item.no, rightCx, branchStartY);
      }

      poly([[leftCx, branchStartY + item.yes.height], [leftCx, mergeY], [itemCx - 4, mergeY]], false);
      poly([[rightCx, branchStartY + item.no.height], [rightCx, mergeY], [itemCx + 4, mergeY]], false);
      elements.push(`<circle cx="${itemCx}" cy="${mergeY}" r="4" fill="#334155"/>`);
      return;
    }

    if (item.kind === "while" || item.kind === "for") {
      const condCy = y + DIAMOND_H / 2;
      const bodyStartY = y + DIAMOND_H + 22;
      const bodyEndY = bodyStartY + item.bodyH;
      const loopReturnY = bodyEndY + 14;
      const exitY = y + item.height;
      const leftTrackX = itemCx - item.trackLeft;
      const rightTrackX = itemCx + item.trackRight;

      const label = item.kind === "while"
        ? formatExpr(item.stmt.condition)
        : `${item.stmt.variable}: ${formatExpr(item.stmt.start)}..${formatExpr(item.stmt.end)}`;
      drawDiamond(itemCx, y, label);

      line(itemCx, y + DIAMOND_H, itemCx, bodyStartY, item.body.items.length > 0);
      textEl(itemCx + 12, y + DIAMOND_H + 10, "V", "#15803d", 11, "700");

      if (item.body.items.length) {
        drawBlock(item.body, itemCx, bodyStartY);
      }

      poly([
        [itemCx, bodyStartY + item.body.height],
        [itemCx, loopReturnY],
        [leftTrackX, loopReturnY],
        [leftTrackX, condCy],
        [itemCx - DIAMOND_W / 2, condCy]
      ], true);

      poly([
        [itemCx + DIAMOND_W / 2, condCy],
        [rightTrackX, condCy],
        [rightTrackX, exitY - 6],
        [itemCx, exitY - 6],
        [itemCx, exitY]
      ], false);
      textEl(itemCx + DIAMOND_W / 2 + 16, condCy - 10, "F", "#b91c1c", 11, "700");
      return;
    }

    if (item.kind === "repeat") {
      const entryY = y + 6;
      const bodyStartY = y + 18;
      const condY = bodyStartY + item.bodyH + 20;
      const condCy = condY + DIAMOND_H / 2;
      const leftTrackX = itemCx - item.trackLeft;

      line(itemCx, y, itemCx, bodyStartY, item.body.items.length > 0);
      elements.push(`<circle cx="${itemCx}" cy="${entryY}" r="3.5" fill="#334155"/>`);

      if (item.body.items.length) {
        drawBlock(item.body, itemCx, bodyStartY);
      }

      line(itemCx, bodyStartY + item.body.height, itemCx, condY, true);
      drawDiamond(itemCx, condY, formatExpr(item.stmt.condition));

      poly([
        [itemCx - DIAMOND_W / 2, condCy],
        [leftTrackX, condCy],
        [leftTrackX, entryY],
        [itemCx - 4, entryY]
      ], true);
      textEl(itemCx - DIAMOND_W / 2 - 16, condCy - 10, "F", "#b91c1c", 11, "700");
      textEl(itemCx + 12, condY + DIAMOND_H + 10, "V", "#15803d", 11, "700");
    }
  }

  let y = padding;
  drawOval(cx, y, title || "Algoritmo", "#eef2ff", "#1d4ed8");
  y += startEndH;

  if (body.items.length) {
    line(cx, y, cx, y + V_GAP, true);
    y += V_GAP;
    drawBlock(body, cx, y);
    y += body.height;
  }

  line(cx, y, cx, y + V_GAP, true);
  y += V_GAP;
  drawOval(cx, y, "Fin", "#fee2e2", "#b91c1c");
  y += startEndH + padding;

  const svgH = Math.ceil(y);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" role="img" aria-label="Diagrama de flujo de ${escapeXml(title || "Algoritmo")}">` +
    `<defs><marker id="fc-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#334155"/></marker></defs>` +
    `<rect width="${svgW}" height="${svgH}" fill="#ffffff"/>` +
    elements.join("") +
    `</svg>`;
}
