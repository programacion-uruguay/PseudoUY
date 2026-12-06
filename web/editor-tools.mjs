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
  const stack = [];
  const formatted = [];

  const level = () => stack.length;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      formatted.push("");
      continue;
    }

    const codeOnly = normalizeWords(stripCommentsAndStrings(trimmed)).trim();

    const isDefaultMode = /^DE\s+OTRO\s+MODO\s*:/.test(codeOnly);
    const isCaseLabel = !isDefaultMode && /^(?:CASO\b.*|[^:=<>←]+):$/.test(codeOnly);
    const isClose =
      /^(?:FIN\s*(?:ALGORITMO|PROCESO|SI|PARA|MIENTRAS|SEGUN|FUNCION|SUBPROCESO|REPETIR)|SI\s*NO|SINO)\b/.test(codeOnly) ||
      /^(?:HASTA|MIENTRAS)\s+QUE\b/.test(codeOnly);

    if (isClose) {
      if (stack.at(-1) === "case") stack.pop();
      if (stack.length) stack.pop();
    } else if ((isDefaultMode || isCaseLabel) && stack.includes("switch")) {
      if (stack.at(-1) === "case") stack.pop();
    }

    formatted.push(`${"  ".repeat(level())}${trimmed}`);

    if (/^(?:ALGORITMO|PROCESO|REPETIR|FUNCION|SUBPROCESO|SINO|SI\s*NO)\b/.test(codeOnly)) {
      stack.push("block");
    } else if (/^SI\b.*\bENTONCES\b/.test(codeOnly)) {
      stack.push("block");
    } else if (/^(?:PARA|MIENTRAS)\b.*\bHACER\b/.test(codeOnly)) {
      stack.push("block");
    } else if (/^SEGUN\b.*\bHACER\b/.test(codeOnly)) {
      stack.push("switch");
    } else if ((isDefaultMode || isCaseLabel) && stack.at(-1) === "switch") {
      stack.push("case");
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
    if (stmt.type === "noop" || stmt.type === "function") continue;
    if (stmt.type === "end") break;
    result.push(stmt);
  }
  return result;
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
    case "redimension":
      return {
        shape: "rect",
        fill: "#e0f2fe",
        stroke: "#0369a1",
        label: `Redimensionar ${stmt.arrays.map((a) => `${a.name}[${a.sizes.map(formatExpr).join(",")}]`).join(", ")}`
      };
    case "assign":
      return {
        shape: "rect",
        fill: "#eaf2ff",
        stroke: "#2b5aa8",
        label: `${formatTarget(stmt.target)} ← ${formatExpr(stmt.value)}`
      };
    case "callStatement":
      return {
        shape: "sub",
        fill: "#f3e8ff",
        stroke: "#7e22ce",
        label: `${stmt.name}(${stmt.args.map(formatExpr).join(", ")})`
      };
    case "read":
      return {
        shape: "read",
        fill: "#fff4de",
        stroke: "#b87414",
        label: `Leer ${stmt.targets.map(formatTarget).join(", ")}`
      };
    case "write":
      return {
        shape: "write",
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
    case "switch": {
      const branches = stmt.cases.map((c) => ({
        label: c.values.map(formatExpr).join(", "),
        block: measureBlock(c.body)
      }));
      if (stmt.defaultBody?.length) {
        branches.push({ label: "Otro", block: measureBlock(stmt.defaultBody) });
      }
      if (!branches.length) {
        branches.push({ label: "—", block: measureBlock([]) });
      }
      let totalBranchesW = 0;
      let maxBranchH = 16;
      branches.forEach((b, idx) => {
        totalBranchesW += b.block.leftW + b.block.rightW;
        if (idx < branches.length - 1) totalBranchesW += H_GAP;
        maxBranchH = Math.max(maxBranchH, b.block.height || 16);
      });
      const halfTotal = Math.max(DIAMOND_W / 2 + 14, totalBranchesW / 2);
      return {
        kind: "switch",
        stmt,
        branches,
        totalBranchesW,
        maxBranchH,
        leftW: halfTotal,
        rightW: halfTotal,
        height: DIAMOND_H + 26 + maxBranchH + 26
      };
    }
    case "while":
    case "for":
    case "foreach": {
      const body = measureBlock(stmt.body);
      const bodyH = body.height || 18;
      const trackLeft = Math.max(DIAMOND_W / 2, body.leftW) + LOOP_PAD;
      const trackRight = Math.max(DIAMOND_W / 2, body.rightW) + LOOP_PAD;
      return {
        kind: stmt.type,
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

function buildClassicalFlowchartSvg(statements, title, useAltIoShapes) {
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
    if (vis.shape === "read" || vis.shape === "write") {
      if (useAltIoShapes && vis.shape === "read") {
        elements.push(`<polygon points="${x - hw},${y + 9} ${x + hw},${y} ${x + hw},${y + BOX_H} ${x - hw},${y + BOX_H}" fill="${vis.fill}" stroke="${vis.stroke}" stroke-width="1.7"/>`);
      } else if (useAltIoShapes && vis.shape === "write") {
        elements.push(`<path d="M ${x - hw} ${y} H ${x + hw} V ${y + BOX_H - 5} Q ${x + hw / 2} ${y + BOX_H - 12} ${x} ${y + BOX_H - 4} T ${x - hw} ${y + BOX_H - 4} Z" fill="${vis.fill}" stroke="${vis.stroke}" stroke-width="1.7"/>`);
      } else {
        const skew = 14;
        elements.push(`<polygon points="${x - hw + skew},${y} ${x + hw + skew},${y} ${x + hw - skew},${y + BOX_H} ${x - hw - skew},${y + BOX_H}" fill="${vis.fill}" stroke="${vis.stroke}" stroke-width="1.7"/>`);
      }
    } else if (vis.shape === "sub") {
      elements.push(`<rect x="${x - hw}" y="${y}" width="${BOX_W}" height="${BOX_H}" rx="4" fill="${vis.fill}" stroke="${vis.stroke}" stroke-width="1.7"/>`);
      elements.push(`<line x1="${x - hw + 12}" y1="${y}" x2="${x - hw + 12}" y2="${y + BOX_H}" stroke="${vis.stroke}" stroke-width="1.4"/>`);
      elements.push(`<line x1="${x + hw - 12}" y1="${y}" x2="${x + hw - 12}" y2="${y + BOX_H}" stroke="${vis.stroke}" stroke-width="1.4"/>`);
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

      if (item.yes.items.length) drawBlock(item.yes, leftCx, branchStartY);
      if (item.no.items.length) drawBlock(item.no, rightCx, branchStartY);

      poly([[leftCx, branchStartY + item.yes.height], [leftCx, mergeY], [itemCx - 4, mergeY]], false);
      poly([[rightCx, branchStartY + item.no.height], [rightCx, mergeY], [itemCx + 4, mergeY]], false);
      elements.push(`<circle cx="${itemCx}" cy="${mergeY}" r="4" fill="#334155"/>`);
      return;
    }

    if (item.kind === "switch") {
      const fanY = y + DIAMOND_H + 10;
      const branchStartY = y + DIAMOND_H + 26;
      const mergeY = branchStartY + item.maxBranchH + 26;
      drawDiamond(itemCx, y, `Según ${formatExpr(item.stmt.expression)}`);
      line(itemCx, y + DIAMOND_H, itemCx, fanY, false);

      let cursorX = itemCx - item.totalBranchesW / 2;
      const centers = [];
      item.branches.forEach((branch, index) => {
        const branchCx = Math.round(cursorX + branch.block.leftW);
        centers.push({ cx: branchCx, branch });
        cursorX += branch.block.leftW + branch.block.rightW;
        if (index < item.branches.length - 1) cursorX += H_GAP;
      });

      const firstCx = centers[0].cx;
      const lastCx = centers[centers.length - 1].cx;
      line(Math.min(firstCx, itemCx), fanY, Math.max(lastCx, itemCx), fanY, false);
      line(Math.min(firstCx, itemCx), mergeY - 6, Math.max(lastCx, itemCx), mergeY - 6, false);
      line(itemCx, mergeY - 6, itemCx, mergeY, false);
      elements.push(`<circle cx="${itemCx}" cy="${mergeY}" r="4" fill="#334155"/>`);

      for (const { cx: bCx, branch } of centers) {
        line(bCx, fanY, bCx, branchStartY, branch.block.items.length > 0);
        textEl(bCx, fanY - 8, branch.label, "#1d4ed8", 10.5, "700");
        if (branch.block.items.length) drawBlock(branch.block, bCx, branchStartY);
        line(bCx, branchStartY + branch.block.height, bCx, mergeY - 6, false);
      }
      return;
    }

    if (item.kind === "while" || item.kind === "for" || item.kind === "foreach") {
      const condCy = y + DIAMOND_H / 2;
      const bodyStartY = y + DIAMOND_H + 22;
      const bodyEndY = bodyStartY + item.bodyH;
      const loopReturnY = bodyEndY + 14;
      const exitY = y + item.height;
      const leftTrackX = itemCx - item.trackLeft;
      const rightTrackX = itemCx + item.trackRight;

      const label = item.kind === "while"
        ? formatExpr(item.stmt.condition)
        : item.kind === "foreach"
          ? `Cada ${item.stmt.variable} ∈ ${formatExpr(item.stmt.collection)}`
          : `${item.stmt.variable}: ${formatExpr(item.stmt.start)}..${formatExpr(item.stmt.end)}`;
      drawDiamond(itemCx, y, label);

      line(itemCx, y + DIAMOND_H, itemCx, bodyStartY, item.body.items.length > 0);
      textEl(itemCx + 12, y + DIAMOND_H + 10, "V", "#15803d", 11, "700");

      if (item.body.items.length) drawBlock(item.body, itemCx, bodyStartY);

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

      if (item.body.items.length) drawBlock(item.body, itemCx, bodyStartY);

      line(itemCx, bodyStartY + item.body.height, itemCx, condY, true);
      drawDiamond(itemCx, condY, formatExpr(item.stmt.condition));

      poly([
        [itemCx - DIAMOND_W / 2, condCy],
        [leftTrackX, condCy],
        [leftTrackX, entryY],
        [itemCx - 4, entryY]
      ], true);
      textEl(itemCx - DIAMOND_W / 2 - 16, condCy - 10, item.stmt.repeatWhile ? "V" : "F", "#b91c1c", 11, "700");
      textEl(itemCx + 12, condY + DIAMOND_H + 10, item.stmt.repeatWhile ? "F" : "V", "#15803d", 11, "700");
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

const NS_ROW_H = 32;
const NS_MIN_W = 160;
const NS_SIDEBAR = 24;
const NS_LOOP_HEADER = 30;
const NS_IF_HEADER = 48;
const NS_SWITCH_HEADER = 44;

function measureNsBlock(statements) {
  const items = filterDrawableStatements(statements).map(measureNsStatement);
  if (!items.length) {
    return { items: [], minW: 110, height: NS_ROW_H };
  }
  let minW = 110;
  let height = 0;
  for (const item of items) {
    minW = Math.max(minW, item.minW);
    height += item.height;
  }
  return { items, minW, height };
}

function measureNsStatement(stmt) {
  if (stmt.type === "if") {
    const yes = measureNsBlock(stmt.yes);
    const no = measureNsBlock(stmt.no);
    return {
      kind: "if",
      stmt,
      yes,
      no,
      minW: Math.max(240, yes.minW + no.minW),
      height: NS_IF_HEADER + Math.max(yes.height, no.height)
    };
  }
  if (stmt.type === "switch") {
    const branches = stmt.cases.map((c) => ({
      label: c.values.map(formatExpr).join(", "),
      block: measureNsBlock(c.body)
    }));
    if (stmt.defaultBody?.length) {
      branches.push({ label: "Otro", block: measureNsBlock(stmt.defaultBody) });
    }
    if (!branches.length) {
      branches.push({ label: "—", block: measureNsBlock([]) });
    }
    const minW = Math.max(240, branches.reduce((sum, b) => sum + b.block.minW, 0));
    const maxBodyH = Math.max(...branches.map((b) => b.block.height));
    return {
      kind: "switch",
      stmt,
      branches,
      minW,
      height: NS_SWITCH_HEADER + maxBodyH
    };
  }
  if (stmt.type === "while" || stmt.type === "for" || stmt.type === "foreach" || stmt.type === "repeat") {
    const body = measureNsBlock(stmt.body);
    return {
      kind: stmt.type,
      stmt,
      body,
      minW: Math.max(NS_MIN_W, body.minW + NS_SIDEBAR),
      height: NS_LOOP_HEADER + body.height
    };
  }
  return {
    kind: "leaf",
    stmt,
    minW: NS_MIN_W,
    height: NS_ROW_H
  };
}

function buildNassiShneidermanSvg(statements, title, useAltIoShapes) {
  const root = measureNsBlock(statements);
  const pad = 20;
  const headerH = 34;
  const totalW = Math.max(360, root.minW);
  const svgW = totalW + pad * 2;
  const svgH = pad * 2 + headerH + root.height;
  const elements = [];

  const rect = (x, y, w, h, fill = "#ffffff", stroke = "#334155") => {
    elements.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`);
  };
  const line = (x1, y1, x2, y2, stroke = "#334155") => {
    elements.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="1.4"/>`);
  };
  const textEl = (x, y, text, color = "#1e293b", size = 12, weight = "600") => {
    elements.push(`<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI, Tahoma, sans-serif" font-size="${size}" font-weight="${weight}" fill="${color}">${escapeXml(truncateLabel(text, 34))}</text>`);
  };

  function drawNsBlock(block, x, y, w, targetHeight) {
    if (!block.items.length) {
      rect(x, y, w, targetHeight, "#f8fafc");
      return;
    }
    let cursorY = y;
    block.items.forEach((item, idx) => {
      const h = idx === block.items.length - 1
        ? item.height + Math.max(0, targetHeight - block.height)
        : item.height;
      drawNsItem(item, x, cursorY, w, h);
      cursorY += h;
    });
  }

  function drawNsItem(item, x, y, w, h) {
    if (item.kind === "leaf") {
      const vis = statementVisual(item.stmt);
      rect(x, y, w, h, vis.fill);
      if (useAltIoShapes && (vis.shape === "read" || vis.shape === "write")) {
        const badge = vis.shape === "read" ? "Entrada" : "Salida";
        elements.push(`<text x="${x + 8}" y="${y + h / 2}" text-anchor="start" dominant-baseline="central" font-family="Segoe UI, Tahoma, sans-serif" font-size="10" font-weight="700" fill="${vis.stroke}">${badge}</text>`);
      }
      textEl(x + w / 2, y + h / 2, vis.label);
      return;
    }

    if (item.kind === "if") {
      const totalMin = item.yes.minW + item.no.minW;
      const leftW = Math.round((w * item.yes.minW) / totalMin);
      const rightW = w - leftW;
      rect(x, y, w, NS_IF_HEADER, "#fff8dc");
      line(x, y, x + leftW, y + NS_IF_HEADER);
      line(x + w, y, x + leftW, y + NS_IF_HEADER);
      textEl(x + w / 2, y + 16, formatExpr(item.stmt.condition), "#1e293b", 11.5, "700");
      textEl(x + 18, y + NS_IF_HEADER - 12, "V", "#15803d", 11, "700");
      textEl(x + w - 18, y + NS_IF_HEADER - 12, "F", "#b91c1c", 11, "700");

      const bodyH = h - NS_IF_HEADER;
      drawNsBlock(item.yes, x, y + NS_IF_HEADER, leftW, bodyH);
      drawNsBlock(item.no, x + leftW, y + NS_IF_HEADER, rightW, bodyH);
      return;
    }

    if (item.kind === "switch") {
      const totalMin = item.branches.reduce((sum, b) => sum + b.block.minW, 0);
      rect(x, y, w, NS_SWITCH_HEADER, "#eef2ff");
      textEl(x + w / 2, y + 14, `Según ${formatExpr(item.stmt.expression)}`, "#1e293b", 11.5, "700");
      line(x, y + 24, x + w, y + 24);
      let cursorX = x;
      const bodyH = h - NS_SWITCH_HEADER;
      item.branches.forEach((branch, idx) => {
        const colW = idx === item.branches.length - 1
          ? x + w - cursorX
          : Math.round((w * branch.block.minW) / totalMin);
        rect(cursorX, y + 24, colW, NS_SWITCH_HEADER - 24, "#e0e7ff");
        textEl(cursorX + colW / 2, y + 34, branch.label, "#1d4ed8", 10.5, "700");
        drawNsBlock(branch.block, cursorX, y + NS_SWITCH_HEADER, colW, bodyH);
        cursorX += colW;
      });
      return;
    }

    if (item.kind === "repeat") {
      const bodyH = h - NS_LOOP_HEADER;
      rect(x, y, w, h, "#f1f5f9");
      const condLabel = `${item.stmt.repeatWhile ? "Mientras Que" : "Hasta Que"} ${formatExpr(item.stmt.condition)}`;
      textEl(x + w / 2, y + h - NS_LOOP_HEADER / 2, condLabel, "#1e293b", 11.5, "700");
      drawNsBlock(item.body, x + NS_SIDEBAR, y, w - NS_SIDEBAR, bodyH);
      return;
    }

    const headerLabel = item.kind === "while"
      ? `Mientras ${formatExpr(item.stmt.condition)}`
      : item.kind === "foreach"
        ? `Para Cada ${item.stmt.variable} De ${formatExpr(item.stmt.collection)}`
        : `Para ${item.stmt.variable} ← ${formatExpr(item.stmt.start)} Hasta ${formatExpr(item.stmt.end)}`;
    rect(x, y, w, h, "#f1f5f9");
    textEl(x + w / 2, y + NS_LOOP_HEADER / 2, headerLabel, "#1e293b", 11.5, "700");
    drawNsBlock(item.body, x + NS_SIDEBAR, y + NS_LOOP_HEADER, w - NS_SIDEBAR, h - NS_LOOP_HEADER);
  }

  rect(pad, pad, totalW, headerH, "#dbeafe");
  textEl(pad + totalW / 2, pad + headerH / 2, `Algoritmo ${title || "sin_titulo"}`, "#1e3a8a", 12.5, "700");
  drawNsBlock(root, pad, pad + headerH, totalW, root.height);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" role="img" aria-label="Diagrama Nassi-Shneiderman de ${escapeXml(title || "Algoritmo")}">` +
    `<rect width="${svgW}" height="${svgH}" fill="#ffffff"/>` +
    elements.join("") +
    `</svg>`;
}

export function buildFlowchartSvg(statements, title = "Algoritmo", options = {}) {
  const useNassi = Boolean(options?.useNassiShneiderman);
  const useAltIo = Boolean(options?.useAltIoShapes);
  if (useNassi) {
    return buildNassiShneidermanSvg(statements, title, useAltIo);
  }
  return buildClassicalFlowchartSvg(statements, title, useAltIo);
}

export function toggleBlockComment(source, selStart = 0, selEnd = selStart) {
  const text = String(source ?? "");
  const start = Math.max(0, Math.min(selStart, selEnd, text.length));
  const end = Math.max(start, Math.min(Math.max(selStart, selEnd), text.length));

  const blockStart = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;
  const effectiveEnd = end > start && text[end - 1] === "\n" ? end - 1 : end;
  let blockEnd = text.indexOf("\n", effectiveEnd);
  if (blockEnd === -1) blockEnd = text.length;

  const lines = text.slice(blockStart, blockEnd).split("\n");
  const nonEmpty = lines.filter((line) => line.trim().length > 0);
  const allCommented = nonEmpty.length > 0 && nonEmpty.every((line) => /^\s*\/\//.test(line));

  let updatedLines;
  if (allCommented) {
    updatedLines = lines.map((line) => line.replace(/^(\s*)\/\/ ?/, "$1"));
  } else if (nonEmpty.length === 0) {
    updatedLines = lines.map((line) => `${line}// `);
  } else {
    const minIndent = Math.min(...nonEmpty.map((line) => line.match(/^\s*/)[0].length));
    updatedLines = lines.map((line) => {
      if (!line.trim()) return line;
      return `${line.slice(0, minIndent)}// ${line.slice(minIndent)}`;
    });
  }

  const replacement = updatedLines.join("\n");
  const value = `${text.slice(0, blockStart)}${replacement}${text.slice(blockEnd)}`;
  if (start === end && lines.length === 1) {
    const delta = replacement.length - (blockEnd - blockStart);
    const nextCursor = Math.max(blockStart, start + delta);
    return { value, selectionStart: nextCursor, selectionEnd: nextCursor };
  }
  return {
    value,
    selectionStart: blockStart,
    selectionEnd: blockStart + replacement.length
  };
}

function countPairBalance(source, openPattern, closePattern) {
  const cleaned = normalizeWords(stripCommentsAndStrings(source));
  let openCount = 0;
  let closeCount = 0;
  for (const line of cleaned.split("\n")) {
    const code = line.trim();
    if (!code) continue;
    if (openPattern.test(code)) openCount += 1;
    if (closePattern.test(code)) closeCount += 1;
  }
  return { openCount, closeCount };
}

export function computeAutoCloseEdit(source, cursorPos, languageOptions = {}) {
  const text = String(source ?? "");
  const pos = Math.max(0, Math.min(cursorPos, text.length));
  const lineStart = pos === 0 ? 0 : text.lastIndexOf("\n", pos - 1) + 1;
  const lineEndRaw = text.indexOf("\n", pos);
  const lineEnd = lineEndRaw === -1 ? text.length : lineEndRaw;

  const beforeOnLine = text.slice(lineStart, pos);
  const afterOnLine = text.slice(pos, lineEnd);
  if (afterOnLine.trim() && !/^\s*\/\//.test(afterOnLine)) return null;

  const indent = beforeOnLine.match(/^\s*/)[0];
  const codeOnly = normalizeWords(stripCommentsAndStrings(beforeOnLine)).trim();
  const blockPairs = [
    { open: /^ALGORITMO\b/, close: /^FIN\s*ALGORITMO\b/, label: "FinAlgoritmo" },
    { open: /^PROCESO\b/, close: /^FIN\s*PROCESO\b/, label: "FinProceso" },
    { open: /^FUNCION\b/, close: /^FIN\s*FUNCION\b/, label: "FinFuncion" },
    { open: /^SUBPROCESO\b/, close: /^FIN\s*SUBPROCESO\b/, label: "FinSubProceso" },
    { open: /^SI\b.*\bENTONCES\b/, close: /^FIN\s*SI\b/, label: "FinSi" },
    { open: /^PARA\b.*\bHACER\b/, close: /^FIN\s*PARA\b/, label: "FinPara" },
    { open: /^MIENTRAS\b.*\bHACER\b/, close: /^FIN\s*MIENTRAS\b/, label: "FinMientras" },
    { open: /^SEGUN\b.*\bHACER\b/, close: /^FIN\s*SEGUN\b/, label: "FinSegun" },
    {
      open: /^REPETIR\b$/,
      close: /^(?:HASTA|MIENTRAS)\s+QUE\b|^FIN\s*REPETIR\b/,
      label: languageOptions?.allowRepeatWhile && languageOptions?.preferRepeatWhile ? "Mientras Que " : "Hasta Que "
    }
  ];

  for (const pair of blockPairs) {
    if (pair.open.test(codeOnly)) {
      const innerIndent = `${indent}  `;
      const { openCount, closeCount } = countPairBalance(text, pair.open, pair.close);
      if (openCount > closeCount) {
        const inserted = `\n${innerIndent}\n${indent}${pair.label}`;
        const value = `${text.slice(0, pos)}${inserted}${text.slice(pos)}`;
        return { value, cursor: pos + 1 + innerIndent.length };
      }
      const inserted = `\n${innerIndent}`;
      const value = `${text.slice(0, pos)}${inserted}${text.slice(pos)}`;
      return { value, cursor: pos + inserted.length };
    }
  }

  if (/^(?:SINO|SI\s*NO|DE\s+OTRO\s+MODO\s*:|CASO\b.*:|[^:=<>←]+:)$/.test(codeOnly)) {
    const inserted = `\n${indent}  `;
    return {
      value: `${text.slice(0, pos)}${inserted}${text.slice(pos)}`,
      cursor: pos + inserted.length
    };
  }

  if (indent.length > 0) {
    const inserted = `\n${indent}`;
    return {
      value: `${text.slice(0, pos)}${inserted}${text.slice(pos)}`,
      cursor: pos + inserted.length
    };
  }

  return null;
}

const AUTOCOMPLETE_CATALOG = [
  { label: "Algoritmo", insertText: "Algoritmo ", kind: "keyword", detail: "Inicio del programa" },
  { label: "FinAlgoritmo", insertText: "FinAlgoritmo", kind: "keyword", detail: "Cierre del programa" },
  { label: "Definir", insertText: "Definir ", kind: "keyword", detail: "Declarar variable y tipo" },
  { label: "Como", insertText: "Como ", kind: "keyword", detail: "Indicar tipo en Definir" },
  { label: "Dimension", insertText: "Dimension ", kind: "keyword", detail: "Declarar arreglo" },
  { label: "Redimensionar", insertText: "Redimensionar ", kind: "keyword", detail: "Redimensionar arreglo" },
  { label: "Escribir", insertText: "Escribir ", kind: "keyword", detail: "Mostrar resultado" },
  { label: "Escribir Sin Saltar", insertText: "Escribir Sin Saltar ", kind: "keyword", detail: "Mostrar sin salto de línea" },
  { label: "Leer", insertText: "Leer ", kind: "keyword", detail: "Leer dato de entrada" },
  { label: "Si", insertText: "Si  Entonces", cursorBack: 9, kind: "keyword", detail: "Condicional Si ... Entonces" },
  { label: "Entonces", insertText: "Entonces", kind: "keyword", detail: "Rama verdadera de Si" },
  { label: "Sino", insertText: "Sino", kind: "keyword", detail: "Rama alternativa de Si" },
  { label: "FinSi", insertText: "FinSi", kind: "keyword", detail: "Cierre de Si" },
  { label: "Segun", insertText: "Segun  Hacer", cursorBack: 6, kind: "keyword", detail: "Selección múltiple" },
  { label: "De Otro Modo:", insertText: "De Otro Modo:", kind: "keyword", detail: "Caso por defecto en Según" },
  { label: "FinSegun", insertText: "FinSegun", kind: "keyword", detail: "Cierre de Según" },
  { label: "Mientras", insertText: "Mientras  Hacer", cursorBack: 6, kind: "keyword", detail: "Ciclo Mientras ... Hacer" },
  { label: "FinMientras", insertText: "FinMientras", kind: "keyword", detail: "Cierre de Mientras" },
  { label: "Repetir", insertText: "Repetir", kind: "keyword", detail: "Inicio de ciclo Repetir" },
  { label: "Hasta Que", insertText: "Hasta Que ", kind: "keyword", detail: "Condición de salida Repetir" },
  { label: "Para", insertText: "Para i <- 1 Hasta 10 Hacer", cursorBack: 0, kind: "keyword", detail: "Ciclo Para con contador" },
  { label: "Para Cada", insertText: "Para Cada item De lista Hacer", kind: "keyword", detail: "Recorrer elementos de arreglo" },
  { label: "Con Paso", insertText: "Con Paso ", kind: "keyword", detail: "Paso del ciclo Para" },
  { label: "FinPara", insertText: "FinPara", kind: "keyword", detail: "Cierre de Para" },
  { label: "Funcion", insertText: "Funcion ", kind: "keyword", detail: "Definir función" },
  { label: "FinFuncion", insertText: "FinFuncion", kind: "keyword", detail: "Cierre de función" },
  { label: "SubProceso", insertText: "SubProceso ", kind: "keyword", detail: "Definir subproceso" },
  { label: "FinSubProceso", insertText: "FinSubProceso", kind: "keyword", detail: "Cierre de subproceso" },
  { label: "Entero", insertText: "Entero", kind: "type", detail: "Tipo entero" },
  { label: "Real", insertText: "Real", kind: "type", detail: "Tipo decimal" },
  { label: "Logico", insertText: "Logico", kind: "type", detail: "Tipo booleano" },
  { label: "Cadena", insertText: "Cadena", kind: "type", detail: "Tipo texto" },
  { label: "Caracter", insertText: "Caracter", kind: "type", detail: "Tipo carácter" },
  { label: "Verdadero", insertText: "Verdadero", kind: "keyword", detail: "Valor lógico verdadero" },
  { label: "Falso", insertText: "Falso", kind: "keyword", detail: "Valor lógico falso" },
  { label: "Abs()", insertText: "Abs()", cursorBack: 1, kind: "func", detail: "Valor absoluto" },
  { label: "Raiz()", insertText: "Raiz()", cursorBack: 1, kind: "func", detail: "Raíz cuadrada" },
  { label: "Trunc()", insertText: "Trunc()", cursorBack: 1, kind: "func", detail: "Parte entera" },
  { label: "Redon()", insertText: "Redon()", cursorBack: 1, kind: "func", detail: "Redondear" },
  { label: "Azar()", insertText: "Azar()", cursorBack: 1, kind: "func", detail: "Aleatorio entero [0..n-1]" },
  { label: "Longitud()", insertText: "Longitud()", cursorBack: 1, kind: "func", detail: "Largo de cadena" },
  { label: "Subcadena()", insertText: "Subcadena()", cursorBack: 1, kind: "func", detail: "Subcadena(txt, ini, fin)" },
  { label: "Mayusculas()", insertText: "Mayusculas()", cursorBack: 1, kind: "func", detail: "Convertir a mayúsculas" },
  { label: "Minusculas()", insertText: "Minusculas()", cursorBack: 1, kind: "func", detail: "Convertir a minúsculas" },
  { label: "Concatenar()", insertText: "Concatenar()", cursorBack: 1, kind: "func", detail: "Unir dos textos" },
  { label: "ConvertirANumero()", insertText: "ConvertirANumero()", cursorBack: 1, kind: "func", detail: "Texto a número" },
  { label: "ConvertirATexto()", insertText: "ConvertirATexto()", cursorBack: 1, kind: "func", detail: "Número a texto" }
];

export function getAutocompleteSuggestions(source, cursorPos, extraVariables = [], { force = false } = {}) {
  const before = String(source ?? "").slice(0, Math.max(0, cursorPos));
  const match = before.match(/[\p{L}_][\p{L}\p{N}_]*$/u);
  const prefix = match?.[0] || "";
  if (!prefix && !force) return [];

  const normalizedPrefix = normalizeWords(prefix);
  const candidates = [];
  const seen = new Set();

  const pushCandidate = (item) => {
    const key = normalizeWords(item.label);
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push(item);
  };

  for (const varName of extraVariables || []) {
    if (varName && typeof varName === "string") {
      pushCandidate({ label: varName, insertText: varName, cursorBack: 0, kind: "var", detail: "Variable declarada" });
    }
  }
  for (const item of AUTOCOMPLETE_CATALOG) pushCandidate(item);

  if (!normalizedPrefix) {
    return candidates.slice(0, 10).map((item) => ({ ...item, prefixLength: 0 }));
  }

  const starts = [];
  const contains = [];
  for (const item of candidates) {
    const normLabel = normalizeWords(item.label);
    if (normLabel === normalizedPrefix) continue;
    if (normLabel.startsWith(normalizedPrefix)) starts.push(item);
    else if (normLabel.includes(normalizedPrefix)) contains.push(item);
  }

  return [...starts, ...contains].slice(0, 10).map((item) => ({ ...item, prefixLength: prefix.length }));
}
