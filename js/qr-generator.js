// QR Code Generator & Styling
import { LanguageManager } from './utils.js';
import { buildBodyPath, buildEyePaths, roundRectPath } from './qr-shapes.js';

const PREVIEW_SIZE = 640;
const QUIET_MODULES = 2;
const FONT_FAMILY = 'Inter, "Segoe UI", Roboto, Arial, sans-serif';

const DEFAULT_STYLE = {
    colorDark: '#000000',
    colorLight: '#ffffff',
    transparentBg: false,
    gradientEnabled: false,
    colorGradient: '#4f46e5',
    gradientType: 'linear',
    gradientAngle: 0,
    customEyes: false,
    eyeFrame: '#000000',
    eyeBall: '#000000',
    bodyShape: 'square',
    eyeFrameShape: 'square',
    eyeBallShape: 'square',
    center: { type: 'none' },
    frame: { style: 'none', text: '', color: '#000000', textColor: '#ffffff' },
};

const escapeXml = (value) => String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

let measureCtx = null;
function measureText(text, size) {
    if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
    measureCtx.font = `700 ${size}px ${FONT_FAMILY}`;
    return measureCtx.measureText(text).width;
}

function fitFontSize(text, maxWidth, maxSize) {
    const width = measureText(text, maxSize);
    return width > maxWidth ? Math.max(6, maxSize * (maxWidth / width)) : maxSize;
}

function gradientGeometry(paint) {
    const { x, y, w, h } = paint.box;
    const cx = x + w / 2;
    const cy = y + h / 2;
    if (paint.type === 'radial') return { cx, cy, r: w * 0.62 };
    const rad = ((Number(paint.angle) || 0) * Math.PI) / 180;
    const half = w / 2;
    return {
        x1: cx - Math.cos(rad) * half,
        y1: cy - Math.sin(rad) * half,
        x2: cx + Math.cos(rad) * half,
        y2: cy + Math.sin(rad) * half,
    };
}

// Painter pattern: renderScene() talks only to this interface, so PNG and SVG output stay identical.
class CanvasPainter {
    constructor(canvas, width, height, scale) {
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        this.ctx = canvas.getContext('2d');
        this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
        this.ctx.clearRect(0, 0, width, height);
    }

    resolve(paint) {
        if (typeof paint === 'string') return paint;
        const g = gradientGeometry(paint);
        const gradient = paint.type === 'radial'
            ? this.ctx.createRadialGradient(g.cx, g.cy, 0, g.cx, g.cy, g.r)
            : this.ctx.createLinearGradient(g.x1, g.y1, g.x2, g.y2);
        gradient.addColorStop(0, paint.from);
        gradient.addColorStop(1, paint.to);
        return gradient;
    }

    path(d, paint, evenodd = false) {
        if (!d) return;
        this.ctx.fillStyle = this.resolve(paint);
        this.ctx.fill(new Path2D(d), evenodd ? 'evenodd' : 'nonzero');
    }

    image(asset, x, y, w, h) {
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = 'high';
        this.ctx.drawImage(asset.img, x, y, w, h);
    }

    text(value, x, y, { size, color }) {
        this.ctx.fillStyle = color;
        this.ctx.font = `700 ${size}px ${FONT_FAMILY}`;
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(value, x, y);
    }
}

class SvgPainter {
    constructor(width, height, scale) {
        this.width = width;
        this.height = height;
        this.scale = scale;
        this.defs = [];
        this.nodes = [];
    }

    resolve(paint) {
        if (typeof paint === 'string') return paint;
        const id = `qrg${this.defs.length}`;
        const g = gradientGeometry(paint);
        const stops = `<stop offset="0" stop-color="${paint.from}"/><stop offset="1" stop-color="${paint.to}"/>`;
        this.defs.push(paint.type === 'radial'
            ? `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${g.cx}" cy="${g.cy}" r="${g.r}">${stops}</radialGradient>`
            : `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}">${stops}</linearGradient>`);
        return `url(#${id})`;
    }

    path(d, paint, evenodd = false) {
        if (!d) return;
        const rule = evenodd ? ' fill-rule="evenodd"' : '';
        this.nodes.push(`<path d="${d}" fill="${this.resolve(paint)}"${rule}/>`);
    }

    image(asset, x, y, w, h) {
        this.nodes.push(`<image href="${escapeXml(asset.src)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/>`);
    }

    text(value, x, y, { size, color }) {
        this.nodes.push(`<text x="${x}" y="${y}" fill="${color}" font-family='${FONT_FAMILY}' font-size="${size}" font-weight="700" text-anchor="middle" dominant-baseline="central">${escapeXml(value)}</text>`);
    }

    toString() {
        const w = Math.round(this.width * this.scale);
        const h = Math.round(this.height * this.scale);
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${this.width} ${this.height}">`
            + `<defs>${this.defs.join('')}</defs>${this.nodes.join('')}</svg>`;
    }
}

const QRGenerator = {
    currentLogo: null,
    lastState: null,

    // Normalize hex (#rgb, #rrggbb, optional #), rgb()/rgba() → '#rrggbb'
    parseColor(input) {
        if (typeof input !== 'string') return null;
        const value = input.trim();
        if (!value) return null;

        const rgbMatch = value.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+\s*)?\)$/i);
        if (rgbMatch) {
            const channels = [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
            if (channels.some((c) => c > 255)) return null;
            return `#${channels.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
        }

        let hex = value.startsWith('#') ? value.slice(1) : value;
        if (!/^[0-9a-fA-F]+$/.test(hex)) return null;

        if (hex.length === 3) {
            hex = hex.split('').map((ch) => ch + ch).join('');
        } else if (hex.length === 8) {
            hex = hex.slice(0, 6);
        } else if (hex.length !== 6) {
            return null;
        }

        return `#${hex.toLowerCase()}`;
    },

    isIncompleteColor(input) {
        if (typeof input !== 'string') return true;
        const value = input.trim();
        if (!value) return true;
        if (/^rgba?\(/i.test(value) && !value.includes(')')) return true;
        const hex = value.startsWith('#') ? value.slice(1) : value;
        return /^[0-9a-fA-F]*$/.test(hex) && [0, 1, 2, 4, 5].includes(hex.length);
    },

    luminance(color) {
        const normalized = this.parseColor(color) || '#000000';
        const rgb = parseInt(normalized.slice(1), 16);
        const [r, g, b] = [(rgb >> 16) & 0xff, (rgb >> 8) & 0xff, rgb & 0xff].map((c) => {
            const v = c / 255;
            return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    },

    // WCAG contrast ratio
    getContrast(color1, color2) {
        const lum1 = this.luminance(color1);
        const lum2 = this.luminance(color2);
        return (Math.max(lum1, lum2) + 0.05) / (Math.min(lum1, lum2) + 0.05);
    },

    // Worst contrast between any foreground colour and the background; inverted = foreground lighter than background.
    evaluateContrast(style) {
        const background = style.transparentBg ? '#ffffff' : style.colorLight;
        const foregrounds = [style.colorDark];
        if (style.gradientEnabled) foregrounds.push(style.colorGradient);
        if (style.customEyes) foregrounds.push(style.eyeFrame, style.eyeBall);
        const bgLum = this.luminance(background);
        return {
            ratio: Math.min(...foregrounds.map((c) => this.getContrast(c, background))),
            inverted: foregrounds.some((c) => this.luminance(c) > bgLum),
        };
    },

    normalizeStyle(style = {}) {
        const merged = {
            ...DEFAULT_STYLE,
            ...style,
            center: { ...DEFAULT_STYLE.center, ...style.center },
            frame: { ...DEFAULT_STYLE.frame, ...style.frame },
        };
        merged.colorDark = this.parseColor(merged.colorDark) || '#000000';
        merged.colorLight = this.parseColor(merged.colorLight) || '#ffffff';
        merged.colorGradient = this.parseColor(merged.colorGradient) || '#4f46e5';
        merged.eyeFrame = this.parseColor(merged.eyeFrame) || merged.colorDark;
        merged.eyeBall = this.parseColor(merged.eyeBall) || merged.colorDark;
        merged.frame.color = this.parseColor(merged.frame.color) || '#000000';
        merged.frame.textColor = this.parseColor(merged.frame.textColor) || '#ffffff';
        if (merged.center.textColor) {
            merged.center.textColor = this.parseColor(merged.center.textColor) || '#000000';
        }
        return merged;
    },

    buildModel(data, errorLevel) {
        if (typeof qrcode !== 'function') {
            throw new Error('QR encoder unavailable');
        }
        // qrcode-generator defaults to a Latin-1 encoder; UTF-8 keeps Vietnamese/CJK text intact.
        if (qrcode.stringToBytesFuncs?.['UTF-8']) {
            qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
        }

        const qr = qrcode(0, errorLevel);
        qr.addData(String(data), 'Byte');
        qr.make();

        const moduleCount = qr.getModuleCount();
        const modules = [];
        for (let row = 0; row < moduleCount; row++) {
            modules[row] = [];
            for (let col = 0; col < moduleCount; col++) {
                modules[row][col] = !!qr.isDark(row, col);
            }
        }
        return { moduleCount, modules };
    },

    computeLayout(state, qrSide) {
        const frameStyle = state.style.frame.style;
        const bar = frameStyle === 'none' ? 0 : qrSide * 0.17;
        const pad = frameStyle === 'top' || frameStyle === 'bottom' ? qrSide * 0.045 : 0;
        const layout = { qrSide, pad, bar, frameStyle, width: qrSide, height: qrSide, qrX: 0, qrY: 0, captionY: 0 };

        if (frameStyle === 'bottom') {
            Object.assign(layout, { width: qrSide + pad * 2, height: pad + qrSide + bar, qrX: pad, qrY: pad });
            layout.captionY = pad + qrSide + bar / 2;
        } else if (frameStyle === 'top') {
            Object.assign(layout, { width: qrSide + pad * 2, height: bar + qrSide + pad, qrX: pad, qrY: bar });
            layout.captionY = bar / 2;
        } else if (frameStyle === 'caption') {
            layout.height = qrSide + bar * 0.75;
            layout.captionY = qrSide + bar * 0.3;
        }
        return layout;
    },

    // Logo/text sits in a cleared area: modules under it are skipped instead of painted over.
    computeCenterBox(state, layout, cell) {
        const { center } = state.style;
        const qrSide = layout.qrSide;
        const midX = layout.qrX + qrSide / 2;
        const midY = layout.qrY + qrSide / 2;
        const margin = Math.max(cell * 0.6, qrSide * 0.012);

        if (center.type === 'logo' && state.logoAsset) {
            const { img } = state.logoAsset;
            const ratio = Math.min(0.25, Math.max(0.1, Number(center.logoSizeRatio) || 0.2));
            const maxSide = qrSide * ratio;
            const aspect = (img.naturalWidth || img.width || 1) / (img.naturalHeight || img.height || 1);
            const w = aspect >= 1 ? maxSide : maxSide * aspect;
            const h = aspect >= 1 ? maxSide / aspect : maxSide;
            return {
                kind: 'logo',
                content: { x: midX - w / 2, y: midY - h / 2, w, h },
                clear: { x: midX - w / 2 - margin, y: midY - h / 2 - margin, w: w + margin * 2, h: h + margin * 2 },
            };
        }

        if (center.type === 'text' && center.text) {
            const value = center.text.length > 16 ? `${center.text.slice(0, 15)}…` : center.text;
            const size = fitFontSize(value, qrSide * 0.4, qrSide * 0.06);
            const w = Math.min(qrSide * 0.44, measureText(value, size) + size * 1.2);
            const h = size * 1.9;
            return {
                kind: 'text',
                value,
                size,
                content: { x: midX - w / 2, y: midY - h / 2, w, h },
                clear: { x: midX - w / 2 - margin / 2, y: midY - h / 2 - margin / 2, w: w + margin, h: h + margin },
            };
        }
        return null;
    },

    renderScene(painter, state, layout) {
        const { style, model } = state;
        const { qrSide, qrX, qrY, width, height, frameStyle } = layout;
        const cell = qrSide / (model.moduleCount + QUIET_MODULES * 2);
        const offsetX = qrX + QUIET_MODULES * cell;
        const offsetY = qrY + QUIET_MODULES * cell;
        const radius = qrSide * 0.05;
        const framed = frameStyle === 'top' || frameStyle === 'bottom';
        const qrArea = roundRectPath(qrX, qrY, qrSide, qrSide, Array(4).fill(framed ? radius * 0.6 : 0));

        if (framed) {
            painter.path(roundRectPath(0, 0, width, height, Array(4).fill(radius)) + qrArea, style.frame.color, true);
            if (!style.transparentBg) painter.path(qrArea, style.colorLight);
        } else if (!style.transparentBg) {
            painter.path(roundRectPath(0, 0, width, height, [0, 0, 0, 0]), style.colorLight);
        }

        const centerBox = this.computeCenterBox(state, layout, cell);
        const clear = centerBox?.clear;
        const skip = clear
            ? (row, col) => {
                const x = offsetX + col * cell;
                const y = offsetY + row * cell;
                return x < clear.x + clear.w && x + cell > clear.x && y < clear.y + clear.h && y + cell > clear.y;
            }
            : null;

        const box = { x: offsetX, y: offsetY, w: model.moduleCount * cell, h: model.moduleCount * cell };
        const bodyPaint = style.gradientEnabled
            ? { type: style.gradientType, from: style.colorDark, to: style.colorGradient, angle: style.gradientAngle, box }
            : style.colorDark;

        painter.path(buildBodyPath(model, { cell, offsetX, offsetY, shape: style.bodyShape, skip }), bodyPaint);
        const eyes = buildEyePaths(model, {
            cell,
            offsetX,
            offsetY,
            frameShape: style.eyeFrameShape,
            ballShape: style.eyeBallShape,
        });
        painter.path(eyes.frame, style.customEyes ? style.eyeFrame : bodyPaint, true);
        painter.path(eyes.ball, style.customEyes ? style.eyeBall : bodyPaint);

        if (centerBox?.kind === 'logo') {
            const { x, y, w, h } = centerBox.content;
            painter.image(state.logoAsset, x, y, w, h);
        } else if (centerBox?.kind === 'text') {
            const { x, y, w, h } = centerBox.content;
            painter.text(centerBox.value, x + w / 2, y + h / 2, {
                size: centerBox.size,
                color: style.center.textColor || style.colorDark,
            });
        }

        const caption = (style.frame.text || '').trim();
        if (frameStyle !== 'none' && caption) {
            const maxSize = layout.bar * (frameStyle === 'caption' ? 0.42 : 0.46);
            const size = fitFontSize(caption, qrSide * 0.9, maxSize);
            painter.text(caption, width / 2, layout.captionY, {
                size,
                color: frameStyle === 'caption' ? style.frame.color : style.frame.textColor,
            });
        }
    },

    renderCanvas(qrSide, canvas = document.createElement('canvas')) {
        const layout = this.computeLayout(this.lastState, qrSide);
        const painter = new CanvasPainter(canvas, layout.width, layout.height, 1);
        this.renderScene(painter, this.lastState, layout);
        return canvas;
    },

    renderSVG(qrSide) {
        const layout = this.computeLayout(this.lastState, 1000);
        const painter = new SvgPainter(layout.width, layout.height, qrSide / 1000);
        this.renderScene(painter, this.lastState, layout);
        return painter.toString();
    },

    async generate(data, rawStyle = {}) {
        const qrContainer = document.getElementById('qrcode');
        if (!qrContainer) return null;

        if (!data) {
            alert(LanguageManager.translate('alert_please_fill'));
            return null;
        }

        const style = this.normalizeStyle(rawStyle);
        const hasCenter = (style.center.type === 'logo' && style.center.logoUrl)
            || (style.center.type === 'text' && style.center.text);

        try {
            let logoAsset = null;
            if (style.center.type === 'logo' && style.center.logoUrl) {
                try {
                    logoAsset = { img: await this.loadImageFromUrl(style.center.logoUrl), src: style.center.logoUrl };
                } catch (error) {
                    console.error('Failed to load logo:', error);
                    alert(LanguageManager.translate('alert_logo_load_failed'));
                }
            }

            this.lastState = {
                model: this.buildModel(data, hasCenter ? 'H' : 'M'),
                style,
                logoAsset,
            };

            const scale = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
            const canvas = this.renderCanvas(PREVIEW_SIZE * scale);
            this.syncPreviewImage(qrContainer, canvas);
            qrContainer.classList.toggle('is-transparent', style.transparentBg);
            document.getElementById('downloadSection')?.classList.remove('hidden');
            return { contrast: this.evaluateContrast(style), data };
        } catch (error) {
            const message = String(error?.message || '');
            const tooLong = /overflow|too long|code length/i.test(message);
            alert(LanguageManager.translate(tooLong ? 'alert_data_too_long' : 'alert_qr_failed'));
            console.error(error);
            return null;
        }
    },

    syncPreviewImage(qrContainer, canvas) {
        qrContainer.querySelector('.qr-placeholder')?.remove();
        let img = qrContainer.querySelector('img');
        if (!img) {
            img = document.createElement('img');
            img.alt = 'QR code';
            qrContainer.appendChild(img);
        }
        img.src = canvas.toDataURL('image/png');
    },

    loadImageFromUrl(url) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('Failed to load image'));
            img.src = url;
        });
    },

    fileToDataUrl(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('Failed to read file'));
            reader.readAsDataURL(file);
        });
    },

    removeNearWhiteBackground(img, threshold = 242) {
        const canvas = document.createElement('canvas');
        const width = img.naturalWidth || img.width;
        const height = img.naturalHeight || img.height;
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, width, height);
        const data = imageData.data;

        const isBackground = (index) => {
            if (data[index + 3] < 8) return true;
            const r = data[index];
            const g = data[index + 1];
            const b = data[index + 2];
            const maxc = Math.max(r, g, b);
            const minc = Math.min(r, g, b);
            const avg = (r + g + b) / 3;
            return avg >= threshold && (maxc - minc) <= 28;
        };

        const seen = new Uint8Array(width * height);
        const stack = [];
        const push = (x, y) => {
            if (x < 0 || y < 0 || x >= width || y >= height) return;
            stack.push(y * width + x);
        };
        for (let x = 0; x < width; x++) {
            push(x, 0);
            push(x, height - 1);
        }
        for (let y = 0; y < height; y++) {
            push(0, y);
            push(width - 1, y);
        }

        while (stack.length) {
            const idx = stack.pop();
            if (seen[idx]) continue;
            seen[idx] = 1;
            const pixel = idx * 4;
            if (!isBackground(pixel)) continue;
            data[pixel + 3] = 0;
            const x = idx % width;
            const y = (idx / width) | 0;
            push(x - 1, y);
            push(x + 1, y);
            push(x, y - 1);
            push(x, y + 1);
        }

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const i = (y * width + x) * 4;
                if (data[i + 3] === 0) continue;
                const avg = (data[i] + data[i + 1] + data[i + 2]) / 3;
                if (avg < 200) continue;
                let nearTransparent = false;
                const neighbors = [[-1, 0], [1, 0], [0, -1], [0, 1]];
                for (const [dx, dy] of neighbors) {
                    const nx = x + dx;
                    const ny = y + dy;
                    if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
                    if (data[((ny * width + nx) * 4) + 3] === 0) {
                        nearTransparent = true;
                        break;
                    }
                }
                if (nearTransparent) {
                    const fade = Math.min(1, (252 - avg) / 52);
                    data[i + 3] = Math.round(data[i + 3] * Math.max(0, fade));
                }
            }
        }

        ctx.putImageData(imageData, 0, 0);
        return canvas.toDataURL('image/png');
    },

    async prepareLogo(source) {
        const img = await this.loadImageFromUrl(source.url);
        let processedUrl = source.url;
        try {
            processedUrl = this.removeNearWhiteBackground(img);
        } catch (error) {
            console.warn('Remove-background skipped:', error);
        }
        return {
            url: source.url,
            processedUrl,
            name: source.name || '',
            width: img.naturalWidth || img.width,
            height: img.naturalHeight || img.height,
            source: source.source || 'file',
            galleryId: source.galleryId || null,
        };
    },

    getActiveLogoUrl(removeBg) {
        if (!this.currentLogo) return null;
        return removeBg ? this.currentLogo.processedUrl : this.currentLogo.url;
    },

    saveFile(href, filename, revoke = false) {
        const a = document.createElement('a');
        a.href = href;
        a.download = filename;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            a.remove();
            if (revoke) URL.revokeObjectURL(href);
        }, 100);
    },

    async download(format = 'png', resolution = 1024) {
        if (!this.lastState) return;
        const size = Math.min(4096, Math.max(128, Number(resolution) || 1024));

        if (format === 'png') {
            const canvas = this.renderCanvas(size);
            const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
            if (blob) this.saveFile(URL.createObjectURL(blob), `qrcode-${size}.png`, true);
        } else if (format === 'svg') {
            const blob = new Blob([this.renderSVG(size)], { type: 'image/svg+xml' });
            this.saveFile(URL.createObjectURL(blob), 'qrcode.svg', true);
        } else if (format === 'pdf') {
            const { jsPDF } = window.jspdf;
            const canvas = this.renderCanvas(Math.max(size, 1024));
            const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
            const pageWidth = pdf.internal.pageSize.getWidth();
            const imgWidth = 100;
            const imgHeight = imgWidth * (canvas.height / canvas.width);
            pdf.addImage(canvas.toDataURL('image/png'), 'PNG', (pageWidth - imgWidth) / 2, 20, imgWidth, imgHeight);
            pdf.save('qrcode.pdf');
        }
    },
};

export { QRGenerator, DEFAULT_STYLE };
