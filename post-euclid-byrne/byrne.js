// byrne.js — what every interactive page shares: the palette, the canvas, the geometry and the pens.  A page loads it
// first, <script src="byrne.js"></script>, then sets in its own script where its figure sits (S, OX, OY), its points
// (P), and draws them in draw().  The names follow byrne.typ's where it has one (along, foot, circumcenter, …).
//
// Created by Enrique Acosta, 2026 — enriqueacosta.github.io

// ---- the palette -------------------------------------------------------------
const RED = 'rgb(217,77,26)', BLUE = 'rgb(38,89,153)', YEL = 'rgb(242,179,26)', BLK = '#000';

// ---- the canvas --------------------------------------------------------------
const cv = document.getElementById('c'), g = cv.getContext('2d');
// draw at the screen's own resolution (2× on a Retina display), shown at the CSS size
// The canvas is as wide as the page allows, up to its natural size; the figure scales
// to fit it, an angle's sector with it, while the pens, dots and letters keep their
// sizes on the screen.
// A canvas wider than its figure, with empty room at the sides, says how wide the
// figure is, <canvas data-figure-width="480">, and where its middle is when that is
// not the canvas's, data-figure-centre="330", px from the left.  A narrower screen
// then shows that part of the canvas, the rest cut off (cut px on the left), the
// figure at its full size until the screen is narrower than the figure, and only
// then scaled to fit.
const W0 = cv.width, H0 = cv.height, dpr = window.devicePixelRatio || 1;
const figureWidth = +cv.dataset.figureWidth || W0, figureCentre = +cv.dataset.figureCentre || W0 / 2;
let W = W0, Ht = H0, fit = 1, cut = 0;
function resize() {
  W = Math.min(W0, cv.parentElement.clientWidth); fit = Math.min(1, W / figureWidth); Ht = H0 * fit;
  // the part shown stays within the canvas
  cut = Math.max(0, Math.min(W0 * fit - W, figureCentre * fit - W / 2));
  cv.width = W * dpr; cv.height = Ht * dpr;
  cv.style.width = W + 'px'; cv.style.height = Ht + 'px';
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resize();

// a point of the figure on the screen, and back; S (px per unit) and OX, OY (where the origin sits) are the page's
const toS = p => [(OX + p[0] * S) * fit - cut, (OY - p[1] * S) * fit];
const toW = (x, y) => [((x + cut) / fit - OX) / S, (OY - y / fit) / S];

// ---- the geometry ------------------------------------------------------------
const add = (p, q) => [p[0] + q[0], p[1] + q[1]], sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
const mul = (p, k) => [p[0] * k, p[1] * k], dot = (p, q) => p[0] * q[0] + p[1] * q[1];
const cross = (p, q) => p[0] * q[1] - p[1] * q[0], len = p => Math.hypot(...p);
const rot = (p, c, deg) => { const a = deg * Math.PI / 180, v = sub(p, c);
  return add(c, [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)]); };
const along = (p, q, t) => add(p, mul(sub(q, p), t)), mid = (p, q) => along(p, q, 1 / 2);
// how far some points spread from left to right
const spread = pts => Math.max(...pts.map(p => p[0])) - Math.min(...pts.map(p => p[0]));
// the foot of the perpendicular from p on the line ab
const foot = (p, a, b) => { const d = sub(b, a); return add(a, mul(d, dot(sub(p, a), d) / dot(d, d))); };
// where the line p1p2 meets the line p3p4
const meet = (p1, p2, p3, p4) => {
  const d1 = sub(p2, p1), d2 = sub(p4, p3), t = cross(sub(p3, p1), d2) / cross(d1, d2);
  return add(p1, mul(d1, t));
};
// the centre of the circle through a, b, c
const circumcenter = (a, b, c) => {
  const u = sub(b, a), v = sub(c, a), d = 2 * cross(u, v), b2 = dot(u, u), c2 = dot(v, v);
  return add(a, [(v[1] * b2 - u[1] * c2) / d, (u[0] * c2 - v[0] * b2) / d]);
};
// the angle at v between v→p and v→q, in degrees
const angleAt = (v, p, q) => Math.acos(dot(sub(p, v), sub(q, v)) / len(sub(p, v)) / len(sub(q, v))) * 180 / Math.PI;

// ---- the pens ----------------------------------------------------------------
// the pens' widths, in px: a line, and a thin one, as byrne.typ's thin lines are 0.55 of a line
const PEN = 4, THIN = 2.2;
// the dash every dashed line takes, [mark, gap], in the figure and in the glyphs alike: the book's, byrne.typ's
// dash-length and dash-gap (2.4pt and 1.8pt of a 1.75pt line), at this pen.  A thin line takes the same dash.
const DASH = [2.4 / 1.75 * PEN, 1.8 / 1.75 * PEN];
// where the gaps fall on a dashed stretch `span` px long, as [start, end] distances along it (byrne.typ's gap-spans).
// The pattern is centred, so it is the same whichever way the stretch is walked, and both ends stay solid.  Lines
// and circles, in the figure and in the glyphs, all dash through here, so they dash alike.
function gapSpans(span, [mark, gap] = DASH) {
  if (span <= 0) return [];
  const period = mark + gap, n = Math.max(1, Math.round((span + gap) / period));
  const start = (span - (n * mark + (n - 1) * gap)) / 2, out = [];
  for (let i = 0; i < n - 1; i++) out.push([start + i * period + mark, start + (i + 1) * period]);
  return out;
}
// A dashed line's gaps are paper, not see-through, as Byrne's are (byrne.typ's dash-gaps): the line is drawn whole,
// then each gap painted over it in the paper's colour, cut square, a little wider than the line (GAP_OVER px) so
// no hairline of its colour shows along a gap's edge.
const PAPER = '#fff', GAP_OVER = 1;
// a glyph's size in px, a bar's length or a shape's width
const BAR = 44;
// a line of a glyph, as svg, from p to q in the glyph's own px: in the pen w, the figure's unless another is given,
// with round ends as the figure's lines have; dashed as the figure's lines are
const svgLine = (p, q, col, w = PEN, dash) => {
  const line = (a, b, col, w, cap) => `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" ` +
    `y2="${b[1].toFixed(1)}" stroke="${col}" stroke-width="${w}" stroke-linecap="${cap}"/>`;
  const span = len(sub(q, p)), at = s => along(p, q, s / span);
  const gaps = dash ? gapSpans(span).map(([g0, g1]) => line(at(g0), at(g1), PAPER, w + GAP_OVER, 'butt')) : [];
  return line(p, q, col, w, 'round') + gaps.join('');
};
// how long a line drawn to scale is in the text, as a share of its length in the figure (byrne.typ's
// ref-line-to-scale-factor); a page may set its own
let lineToScale = 0.6;
// A line of the figure as a bar in the text, laid level: byrne.typ's ref-line.  The bar is BAR long whatever the
// line's length, as Byrne draws it.  scale: makes it that many times longer; toScale: true draws it at its length
// in the figure (by lineToScale), so the bars of a display compare truly; dash: true dashes it; thin: true draws it
// in the thin pen, as a thin line of the figure.
const refLine = (p, q, col, opts = {}) => refLinePieces([[p, q, col, opts.dash]], opts);
// the same for a line in pieces, each [from, to, colour, dashed], laid end to end: they share the bar as they share
// the line
function refLinePieces(pieces, { scale = 1, toScale = false, thin = false } = {}) {
  const lens = pieces.map(([p, q]) => len(sub(q, p))), whole = lens.reduce((a, b) => a + b, 0);
  // each piece's length in px: to scale, or its share of the bar (an equal share, should the line have no length)
  const px = lens.map(l => scale * (toScale ? l * S * fit * lineToScale : BAR * (whole ? l / whole : 1 / lens.length)));
  const y = PEN / 2;
  let x = y;
  const parts = pieces.map(([p, q, col, dash], i) => { const a = x; x += px[i]; return svgLine([a, y], [x, y], col, thin ? THIN : PEN, dash); });
  return `<svg width="${(x + y).toFixed(1)}" height="${PEN}">${parts.join('')}</svg>`;
}
// an angle glyph's radius in px
const ANGLE = 24;
// An angle of the figure as a wedge in the text: byrne.typ's ref-angle.  The angle at v from v→p to v→q, the short
// way, turned as it lies in the figure, so it follows the drag.  flat: true lays it level, its first arm along the
// line; outline: true draws it unshaded, as the figure's outlined angles; scale: a larger or smaller wedge.
const refAngle = (v, p, q, col, opts = {}) => refAnglePieces(v, [[p, q, col, opts.outline]], opts);
// the same for an angle in pieces side by side at v, each [from, to, colour, outlined]
function refAnglePieces(v, pieces, { flat = false, scale = 1 } = {}) {
  const dir = x => Math.atan2(x[1] - v[1], x[0] - v[0]);
  // the turn from v→p to v→q, the short way
  const turn = (p, q) => { let d = dir(q) - dir(p);
    while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  let level = 0;
  const wedges = pieces.map(([p, q, col, outline]) => {
    if (!flat) return [dir(p), turn(p, q), col, outline];
    const start = level; level += Math.abs(turn(p, q)); return [start, level - start, col, outline];
  });
  return wedgeGlyph(wedges, ANGLE * scale, flat);
}
// A point of the figure by the lines meeting it, as short stubs: byrne.typ's ref-point.  Each stub runs from the
// point towards the line's other end, [other end, colour, dashed, pen], the pen the figure's unless given (THIN); a
// line through the point is a stub each way.  The glyph is BAR across, as the figure lies; scale: a larger one.  Its box
// is one size for every point, and the stubs are centred in it, so a point whose lines all leave one way sits in the
// middle of its box, not off to one side.
function refPoint(v, stubs, { scale = 1 } = {}) {
  const r = scale * BAR / 2, c = r + PEN;
  const end = q => { const d = sub(q, v), n = len(d); return [r * d[0] / n, -r * d[1] / n]; };
  const drawn = stubs.filter(([q]) => len(sub(q, v)) > 1e-6);   // a line with no length has no direction
  // the middle of what is drawn, the point and the stubs' ends, put at the middle of the box
  const pts = [[0, 0], ...drawn.map(([q]) => end(q))], xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
  const at = p => [c + p[0] - mx, c + p[1] - my];
  return `<svg width="${2 * c}" height="${2 * c}">` +
    drawn.map(([q, col, dash, pen]) => svgLine(at([0, 0]), at(end(q)), col, pen, dash)).join('') + '</svg>';
}
// A circle of the figure as a ring in the text, BAR across: byrne.typ's ref-circle.  thin: true, as a thin circle
// of the figure; dash: true, a dashed one, its gaps laid along it as a line's; scale: a larger ring.  lines: lines of the figure drawn across it, each [from, to, colour, dashed],
// set in the ring's own frame, which frame: [centre, a point on the circle] gives.
function refCircle(col, { thin = false, dash = false, scale = 1, frame, lines = [] } = {}) {
  // the box fits the ring, with room for the ends of the lines across it where there are any
  const r = scale * BAR / 2, pen = thin ? THIN : PEN, c = r + (lines.length ? PEN : pen / 2);
  const k = frame ? r / len(sub(frame[1], frame[0])) : 0;
  const at = p => [c + (p[0] - frame[0][0]) * k, c - (p[1] - frame[0][1]) * k];
  const on = s => [c + r * Math.cos(s / r), c + r * Math.sin(s / r)].map(x => x.toFixed(1)).join(' ');
  const gaps = dash ? gapSpans(2 * Math.PI * r).map(([g0, g1]) =>
    `<path d="M ${on(g0)} A ${r} ${r} 0 0 1 ${on(g1)}" fill="none" stroke="${PAPER}" stroke-width="${pen + GAP_OVER}"/>`) : [];
  return `<svg width="${2 * c}" height="${2 * c}"><circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${col}" ` +
    `stroke-width="${pen}"/>` + gaps.join('') + lines.map(([p, q, lc, dash]) => svgLine(at(p), at(q), lc, PEN, dash)).join('') + '</svg>';
}
// how large a shape drawn to scale is in the text, as a share of its size in the figure; a page may set its own.
// byrne.typ's ref-shapes-to-scale-factor is 0.4; less here, as a page's figure is larger against its text than the
// book's, by about half again, so this keeps a shape the size it has in the book beside the words
let shapeToScale = 0.25;
// Areas of the figure as a shape in the text, as they lie in the figure, so it follows the drag: byrne.typ's
// ref-filled-poly.  refFilledPoly([A, B, C], RED) is one area in one colour; refFilledPolys takes several in one
// frame, each [corners, colour].  The shape is fitted to BAR, its wider or taller side that long, whatever its size
// in the figure; scale: a larger one; toScale: true draws it at its size in the figure (by shapeToScale), so the
// shapes of a display compare truly.  lines: lines of the figure drawn over it, each [from, to, colour, dashed,
// pen] (the book's line-walk); clip: the shape's own corners, the areas cut to it, so a shape made of pieces of the
// figure's fills is named by its corners and the fills; box: points whose spread the glyph's box takes, the shape
// in its middle, so the shapes of a display keep one size of box as they change; baseline: 'bottom' seats the
// shape's foot on the text's baseline, where a glyph otherwise has its middle on the middle of the line (the
// book's baseline: bottom, for a lone triangle in a statement's first line).
const refFilledPoly = (corners, col, opts) => refFilledPolys([[corners, col]], opts);
let shapeClips = 0;
function refFilledPolys(fills, { lines = [], clip, box, scale = 1, toScale = false, baseline } = {}) {
  // the left, the top, the width and the height of some points
  const spreadOf = pts => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    return [Math.min(...xs), Math.max(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; };
  const [x0, y1, wide, tall] = spreadOf((clip || fills.flatMap(([c]) => c)).concat(lines.flatMap(([p, q]) => [p, q])));
  const k = scale * (toScale ? S * fit * shapeToScale : BAR / (Math.max(wide, tall) || 1)), m = PEN / 2;
  const [, , boxWide, boxTall] = box ? spreadOf(box) : [0, 0, wide, tall];
  const w = boxWide * k + 2 * m, h = boxTall * k + 2 * m, f = x => x.toFixed(1);
  const at = p => [(w - wide * k) / 2 + (p[0] - x0) * k, (h - tall * k) / 2 + (y1 - p[1]) * k];
  const corners = pts => pts.map(p => at(p).map(f).join(',')).join(' ');
  // each area stroked a hair in its own colour, so no line of paper shows where two meet (byrne.typ's fill-bleed)
  let areas = fills.map(([pts, col]) => `<polygon points="${corners(pts)}" fill="${col}" stroke="${col}" stroke-width="0.5"/>`).join('');
  if (clip) { const id = 'shape' + shapeClips++;
    areas = `<clipPath id="${id}"><polygon points="${corners(clip)}"/></clipPath><g clip-path="url(#${id})">${areas}</g>`; }
  // on the text's baseline, where asked, in place of the middle of its line
  const seat = baseline === 'bottom' ? ' style="vertical-align: baseline"' : '';
  return `<svg width="${f(w)}" height="${f(h)}"${seat}>${areas}` +
    lines.map(([p, q, col, dash, pen]) => svgLine(at(p), at(q), col, pen, dash)).join('') + '</svg>';
}
// Lines of the figure as a shape in the text, as they lie in the figure: byrne.typ's ref-lines.  Each line [from,
// to, colour, dashed, pen], the pen the figure's unless given.  Fitted to BAR, with scale:, toScale: and box: as a
// filled shape.
const refLines = (lines, opts) => refFilledPolys([], { ...opts, lines });
// a closed shape by its corners, its sides in one colour: byrne.typ's ref-poly
const refPoly = (corners, col, opts) => refLines(corners.map((p, i) => [p, corners[(i + 1) % corners.length], col]), opts);
// A point as the figure's dot marks it (disc), black, or in a colour rimmed in black: byrne.typ's ref-dot.  Smaller
// than the figure's, 10px across, the size the book's dot has against its text: a page's figure is larger against
// the text than the book's, and its own dot is too large in a sentence.
// It sits higher in its line than the other glyphs, its middle DOT_AXIS above the baseline, about the middle of the
// line's height: on the text's mid-line a dot this small rests its foot on the baseline, and reads as low.
const DOT_AXIS = 0.3; // em
const refDot = (col = BLK) => `<svg width="11" height="11" style="vertical-align: calc(${DOT_AXIS}em - 5.5px)"><circle cx="5.5" cy="5.5" r="4.4" fill="${col}" stroke="${BLK}" stroke-width="1.2"/></svg>`;
// angles of different corners laid together from the level, each [corner, from, to, colour, outlined]: their sum
// as one glyph (the three angles of a triangle as a half disc)
function laidAngles(angles, { scale = 1 } = {}) {
  let level = 0;
  const wedges = angles.map(([v, p, q, col, outline]) => {
    const start = level; level += angleAt(v, p, q) * Math.PI / 180; return [start, level - start, col, outline];
  });
  return wedgeGlyph(wedges, ANGLE * scale, true);
}
// The wedges about one corner, each [start, turn, colour, outlined], in radians, anticlockwise as in the figure, r px
// across.  The box is of one size for every angle, the wedges, not their corner, in its middle, so a display holds
// still as the points move: an angle is never wider or taller than its diameter, a level one never taller than its
// radius.  An outline keeps byrne.typ's weights, its sides thin and its arc 1.5 of a line, and lies wholly inside
// its own wedge: stroked at twice those and clipped to the wedge, so only the inner half shows and it never spills
// onto the piece beside it.
let wedgeClips = 0;
function wedgeGlyph(wedges, r, flat) {
  const at = a => [r * Math.cos(a), -r * Math.sin(a)], f = x => x.toFixed(1), reach = [[0, 0]];
  const body = wedges.map(([start, turn, col, outline]) => {
    for (let i = 0; i <= 24; i++) reach.push(at(start + turn * i / 24));
    const a = at(start), b = at(start + turn);
    const arc = `A ${r} ${r} 0 ${Math.abs(turn) > Math.PI ? 1 : 0} ${turn > 0 ? 0 : 1} ${f(b[0])} ${f(b[1])}`;
    const wedge = `M 0 0 L ${f(a[0])} ${f(a[1])} ${arc} Z`;
    if (!outline) return `<path d="${wedge}" fill="${col}"/>`;
    const id = 'wedge' + wedgeClips++;
    return `<clipPath id="${id}"><path d="${wedge}"/></clipPath><g clip-path="url(#${id})" fill="none" stroke="${col}">` +
      `<path d="${wedge}" stroke-width="${2 * THIN}"/><path d="M ${f(a[0])} ${f(a[1])} ${arc}" stroke-width="${3 * PEN}"/></g>`;
  });
  const xs = reach.map(p => p[0]), ys = reach.map(p => p[1]), w = 2 * r + 6, h = flat ? r + 6 : w;
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return `<svg width="${w}" height="${h}" viewBox="${f(cx - w / 2)} ${f(cy - h / 2)} ${w} ${h}">${body.join('')}</svg>`;
}
// The styles every page shares, set here once.
// A display is a row of cells, glyphs and fractions with signs and numbers between them, and all sit on one line,
// the cell's middle: a glyph or a fraction by its own middle, a sign by its maths axis, where the bar of = and the
// centre of × are, as a fraction's rule is.  A cell of text is centred by its line, which puts the axis 0.1em under
// the middle in this font (half of ascent less descent, less the axis's 0.25em), so text cells are raised by that:
// .op, the cell displayCell gives a sign, a plain span holding only text, and a page's .sign.
const DISPLAYS = ':where(.display, .fracs, .row, .compare)';
document.head.insertAdjacentHTML('beforeend', '<style>' +
  '.op { display: inline-block; height: 0; line-height: 0; position: relative; top: -0.1em; }' +
  DISPLAYS + ' > span:not([class]):not(:has(*)), ' + DISPLAYS + ' .sign { position: relative; top: -0.1em; }' +
  // a cell holding a glyph: the glyph's middle on the cell's middle, a word's space between it and any text with it
  DISPLAYS + ' > span:not([class]):has(svg), .cell { display: flex; align-items: center; justify-content: center; gap: 0.25em; }' +
  // a glyph anywhere in a page's text: its middle on the middle of the text's line, and a little room each side of
  // it, as a letter has (byrne.typ's place-inline and inline-side-bearing).  The middle here is that of the small
  // letters, for a glyph that set did not place; set raises it to the book's (AXIS)
  ':where(main) svg { vertical-align: middle; margin: 0 0.1em; }' +
  // a fraction: its top, its rule and its bottom in a column, the rule as wide as the wider of the two.  The top
  // and the bottom take the same height, the taller one's, each against the rule, so the rule is the fraction's
  // middle whatever stands on either side of it, and a sign beside it sits on the rule.
  '.frac { display: inline-grid; grid-template-rows: 1fr auto 1fr; justify-items: center; }' +
  '.frac > span { display: flex; align-self: start; }' +
  '.frac > span:first-child { align-self: end; }' +
  '.frac > .rule { justify-self: stretch; align-self: auto; border-top: 1.5px solid #000; margin: 7px 0; }' + '</style>');
// a fraction of glyphs, the top over the bottom
const frac = (top, bottom) => `<span class="frac"><span>${top}</span><span class="rule"></span><span>${bottom}</span></span>`;
// Put a glyph, or anything else, in its place in the page: the element with this id, or, where none has it, every
// element of this class (a glyph that appears twice).  A name no element has is said in the console, as a
// mistyped one would otherwise show nothing.
// A glyph in a line of text has its middle on the text's mid-line, AXIS above the baseline (byrne.typ's inline-axis):
// its foot is set that far up, less half its height.  One that says its own place keeps it (a shape seated on the
// baseline, a dot), and one that is a cell of a display is centred by the display, which takes no notice of this.
const AXIS = 0.26; // em
function set(name, html) {
  const one = document.getElementById(name), all = one ? [one] : [...document.getElementsByClassName(name)];
  if (!all.length) console.warn('set: no element named ' + name);
  for (const el of all) {
    el.innerHTML = html;
    for (const glyph of el.querySelectorAll('svg'))
      if (!glyph.style.verticalAlign) glyph.style.verticalAlign = `calc(${AXIS}em - ${glyph.getAttribute('height') / 2}px)`;
  }
}
// a cell of a display: a glyph or fraction as .cell, plain text (a sign, a number) as .op, both on the cell's
// middle; c, a class of its own
const displayCell = (x, c) => c ? `<span class="${c}">${x}</span>` : /^\s*</.test(x) ? `<span class="cell">${x}</span>` : `<span class="op">${x}</span>`;
// a line from p to q, its ends round; dashed, when dash is given (DASH)
function seg(p, q, col, w, dash) {
  const a = toS(p), b = toS(q);
  g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round';
  g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
  if (!dash) return;
  const span = len(sub(b, a)), at = s => along(a, b, s / span);
  g.strokeStyle = PAPER; g.lineWidth = w + GAP_OVER; g.lineCap = 'butt';
  for (const [g0, g1] of gapSpans(span, dash)) { g.beginPath(); g.moveTo(...at(g0)); g.lineTo(...at(g1)); g.stroke(); }
  g.lineCap = 'round';
}
// a circle about c, of radius r in the figure's units; dashed, when dash is given, its gaps measured along it
function ring(c, r, col, w, dash) {
  const s = toS(c), R = r * S * fit;
  g.strokeStyle = col; g.lineWidth = w;
  g.beginPath(); g.arc(s[0], s[1], R, 0, 2 * Math.PI); g.stroke();
  if (!dash) return;
  g.strokeStyle = PAPER; g.lineWidth = w + GAP_OVER; g.lineCap = 'butt';
  for (const [g0, g1] of gapSpans(2 * Math.PI * R, dash)) { g.beginPath(); g.arc(s[0], s[1], R, g0 / R, g1 / R); g.stroke(); }
  g.lineCap = 'round';
}
// a point as a dot: black, or in a colour rimmed in black
function disc(p, fill) {
  const s = toS(p); g.fillStyle = fill || BLK;
  if (fill) { g.strokeStyle = BLK; g.lineWidth = 1.5; }
  g.beginPath(); g.arc(s[0], s[1], 6, 0, 2 * Math.PI); g.fill(); if (fill) g.stroke();
}
// the angle at v between v→p and v→q, the short way, r px across on the canvas at its natural size, and smaller
// with the figure on a narrower one, so it keeps its size against the lines about it: filled, or outlined (an
// unshaded angle)
function sector(v, p, q, col, r, outline) {
  r *= fit;
  const a = toS(v);
  const ang = x => { const s = toS(x); return Math.atan2(s[1] - a[1], s[0] - a[0]); };
  let a1 = ang(p), d = ang(q) - a1;
  while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  g.beginPath(); g.moveTo(...a); g.arc(a[0], a[1], r, a1, a1 + d, d < 0); g.closePath();
  // an outline at the book's ratios of a 4 px line: the sides 0.55 (byrne.typ's outline-weight-ratio), the arc
  // 1.5 (outline-arc-weight-ratio), drawn again over them, its outer edge level with the thin stroke's
  if (outline) {
    g.strokeStyle = col; g.lineWidth = THIN; g.stroke();
    g.lineWidth = 6; g.beginPath(); g.arc(a[0], a[1], r - 1.9, a1, a1 + d, d < 0); g.stroke();
  } else { g.fillStyle = col; g.fill(); }
}
// a letter beside p, pushed away from the point away; labelGap px off
let labelGap = 16;
function label(t, p, away) {
  const s = toS(p), d = sub(p, away), n = len(d) || 1;
  g.fillStyle = BLK; g.font = 'italic 17px "New Computer Modern", Georgia, serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(t, s[0] + d[0] / n * labelGap, s[1] - d[1] / n * labelGap);
}

// ---- dragging ----------------------------------------------------------------
// the pointer in canvas pixels, read in CSS pixels and scaled when the canvas is shown smaller
const pointer = e => { const r = cv.getBoundingClientRect(), k = W / r.width;
  return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
// whether the handle k is under the pointer; a page whose handles are not its P's entries sets handleAt
let handleAt = k => P[k];
const near = (k, x, y) => { const s = toS(handleAt(k)); return Math.hypot(s[0] - x, s[1] - y) < 18; };
