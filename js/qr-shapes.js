// QR module/eye shapes as SVG path data, shared by the canvas (Path2D) and SVG exporters.

const BODY_SHAPES = ['square', 'dots', 'rounded', 'classy', 'vertical', 'diamond'];
const EYE_FRAME_SHAPES = ['square', 'rounded', 'circle', 'leaf'];
const EYE_BALL_SHAPES = ['square', 'rounded', 'circle', 'leaf', 'diamond'];

const n = (value) => Math.round(value * 100) / 100;

function rectPath(x, y, w, h) {
    return `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z`;
}

// radii = [topLeft, topRight, bottomRight, bottomLeft]
function roundRectPath(x, y, w, h, radii) {
    const [tl, tr, br, bl] = radii.map((r) => Math.max(0, Math.min(r, w / 2, h / 2)));
    return `M${n(x + tl)} ${n(y)}`
        + `H${n(x + w - tr)}A${n(tr)} ${n(tr)} 0 0 1 ${n(x + w)} ${n(y + tr)}`
        + `V${n(y + h - br)}A${n(br)} ${n(br)} 0 0 1 ${n(x + w - br)} ${n(y + h)}`
        + `H${n(x + bl)}A${n(bl)} ${n(bl)} 0 0 1 ${n(x)} ${n(y + h - bl)}`
        + `V${n(y + tl)}A${n(tl)} ${n(tl)} 0 0 1 ${n(x + tl)} ${n(y)}z`;
}

function circlePath(cx, cy, r) {
    return `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0z`;
}

function diamondPath(cx, cy, r) {
    return `M${n(cx)} ${n(cy - r)}L${n(cx + r)} ${n(cy)}L${n(cx)} ${n(cy + r)}L${n(cx - r)} ${n(cy)}z`;
}

const bodyPainters = {
    square: (x, y, s) => rectPath(x, y, s + 0.01, s + 0.01),
    dots: (x, y, s) => circlePath(x + s / 2, y + s / 2, s * 0.45),
    diamond: (x, y, s) => diamondPath(x + s / 2, y + s / 2, s * 0.56),
    rounded: (x, y, s, nb) => {
        const r = s / 2;
        return roundRectPath(x, y, s, s, [
            !nb.top && !nb.left ? r : 0,
            !nb.top && !nb.right ? r : 0,
            !nb.bottom && !nb.right ? r : 0,
            !nb.bottom && !nb.left ? r : 0,
        ]);
    },
    classy: (x, y, s, nb) => {
        const r = s * 0.6;
        return roundRectPath(x, y, s, s, [
            !nb.top && !nb.left ? r : 0,
            0,
            !nb.bottom && !nb.right ? r : 0,
            0,
        ]);
    },
    vertical: (x, y, s, nb) => {
        const inset = s * 0.12;
        const r = (s - inset * 2) / 2;
        return roundRectPath(x + inset, y, s - inset * 2, s + (nb.bottom ? 0.01 : 0), [
            nb.top ? 0 : r,
            nb.top ? 0 : r,
            nb.bottom ? 0 : r,
            nb.bottom ? 0 : r,
        ]);
    },
};

function isFinderArea(row, col, count) {
    const near = (v) => v < 7;
    const far = (v) => v >= count - 7;
    return (near(row) && near(col)) || (near(row) && far(col)) || (far(row) && near(col));
}

function buildBodyPath(model, { cell, offsetX = 0, offsetY = 0, shape = 'square', skip = null }) {
    const { moduleCount: count, modules } = model;
    const painter = bodyPainters[shape] || bodyPainters.square;
    const dark = (r, c) => r >= 0 && c >= 0 && r < count && c < count
        && modules[r][c] && !isFinderArea(r, c, count) && !(skip && skip(r, c));

    let d = '';
    for (let row = 0; row < count; row++) {
        for (let col = 0; col < count; col++) {
            if (!dark(row, col)) continue;
            d += painter(offsetX + col * cell, offsetY + row * cell, cell, {
                top: dark(row - 1, col),
                right: dark(row, col + 1),
                bottom: dark(row + 1, col),
                left: dark(row, col - 1),
            });
        }
    }
    return d;
}

// corner: 0 = top-left, 1 = top-right, 2 = bottom-left. Leaf shapes point away from the QR centre.
function leafRadii(corner, r) {
    return corner === 0 ? [r, 0, r, 0] : [0, r, 0, r];
}

function eyeFramePath(x, y, cell, shape, corner) {
    const outer = cell * 7;
    const inner = cell * 5;
    const ix = x + cell;
    const iy = y + cell;
    switch (shape) {
    case 'rounded':
        return roundRectPath(x, y, outer, outer, Array(4).fill(cell * 2))
            + roundRectPath(ix, iy, inner, inner, Array(4).fill(cell * 1.2));
    case 'circle':
        return circlePath(x + outer / 2, y + outer / 2, outer / 2)
            + circlePath(x + outer / 2, y + outer / 2, inner / 2);
    case 'leaf':
        return roundRectPath(x, y, outer, outer, leafRadii(corner, cell * 3))
            + roundRectPath(ix, iy, inner, inner, leafRadii(corner, cell * 2));
    default:
        return rectPath(x, y, outer, outer) + rectPath(ix, iy, inner, inner);
    }
}

function eyeBallPath(x, y, cell, shape, corner) {
    const bx = x + cell * 2;
    const by = y + cell * 2;
    const size = cell * 3;
    switch (shape) {
    case 'rounded':
        return roundRectPath(bx, by, size, size, Array(4).fill(cell * 0.9));
    case 'circle':
        return circlePath(bx + size / 2, by + size / 2, size / 2);
    case 'leaf':
        return roundRectPath(bx, by, size, size, leafRadii(corner, cell * 1.4));
    case 'diamond':
        return diamondPath(bx + size / 2, by + size / 2, size * 0.62);
    default:
        return rectPath(bx, by, size, size);
    }
}

function buildEyePaths(model, { cell, offsetX = 0, offsetY = 0, frameShape = 'square', ballShape = 'square' }) {
    const count = model.moduleCount;
    const origins = [
        [0, 0],
        [0, count - 7],
        [count - 7, 0],
    ];
    let frame = '';
    let ball = '';
    origins.forEach(([row, col], corner) => {
        const x = offsetX + col * cell;
        const y = offsetY + row * cell;
        frame += eyeFramePath(x, y, cell, frameShape, corner);
        ball += eyeBallPath(x, y, cell, ballShape, corner);
    });
    return { frame, ball };
}

// Small preview icons for the shape pickers.
function shapeIconSvg(kind, shape) {
    const fill = 'currentColor';
    if (kind === 'body') {
        const pattern = [
            [1, 1, 0],
            [0, 1, 1],
            [1, 1, 0],
        ];
        const model = {
            moduleCount: 3,
            modules: pattern.map((row) => row.map(Boolean)),
        };
        const painter = bodyPainters[shape] || bodyPainters.square;
        const dark = (r, c) => r >= 0 && c >= 0 && r < 3 && c < 3 && model.modules[r][c];
        let d = '';
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                if (!dark(r, c)) continue;
                d += painter(c * 10 + 3, r * 10 + 3, 10, {
                    top: dark(r - 1, c),
                    right: dark(r, c + 1),
                    bottom: dark(r + 1, c),
                    left: dark(r, c - 1),
                });
            }
        }
        return `<svg viewBox="0 0 36 36" aria-hidden="true"><path fill="${fill}" d="${d}"/></svg>`;
    }
    const d = kind === 'frame'
        ? eyeFramePath(4.5, 4.5, 3.857, shape, 0)
        : eyeBallPath(-3.4, -3.4, 7.8, shape, 0);
    return `<svg viewBox="0 0 36 36" aria-hidden="true"><path fill="${fill}" fill-rule="evenodd" d="${d}"/></svg>`;
}

export {
    BODY_SHAPES,
    EYE_FRAME_SHAPES,
    EYE_BALL_SHAPES,
    buildBodyPath,
    buildEyePaths,
    shapeIconSvg,
    roundRectPath,
};
