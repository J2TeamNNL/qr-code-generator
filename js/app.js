// Main application logic
import { translations } from './translations.js';
import { ThemeManager, LanguageManager } from './utils.js';
import { QRGenerator } from './qr-generator.js';
import { ActivityLogger, createErrorReportButton } from './logger.js';
import { logoGallery, svgToDataUrl } from './logo-gallery.js';
import { BODY_SHAPES, EYE_FRAME_SHAPES, EYE_BALL_SHAPES, shapeIconSvg } from './qr-shapes.js';
import { VIETQR_BANKS, buildVietQR, buildVCard, detectShortLink } from './qr-payloads.js';
import { qrPresets } from './qr-presets.js';

window.translations = translations;
const t = (key) => LanguageManager.translate(key);

// Data types shown in the picker, in display order.
const dataTypes = {
    url: { icon: 'fas fa-link text-indigo-600', iconFallback: '🔗', labelKey: 'type_url' },
    text: { icon: 'fas fa-font text-gray-700', iconFallback: '📝', labelKey: 'type_text' },
    vietqr: { icon: 'fas fa-building-columns text-red-600', iconFallback: '🏦', labelKey: 'type_vietqr' },
    wifi: { icon: 'fas fa-wifi text-cyan-600', iconFallback: '📶', labelKey: 'type_wifi' },
    vcard: { icon: 'fas fa-address-card text-amber-600', iconFallback: '📇', labelKey: 'type_vcard' },
    email: { icon: 'fas fa-envelope text-red-500', iconFallback: '📧', labelKey: 'type_email' },
    phone: { icon: 'fas fa-phone text-green-600', iconFallback: '📞', labelKey: 'type_phone' },
    sms: { icon: 'fas fa-comment-sms text-blue-500', iconFallback: '💬', labelKey: 'type_sms' },
    zalo: { icon: 'fas fa-comment-dots text-sky-600', iconFallback: '💙', labelKey: 'type_zalo' },
    location: { icon: 'fas fa-location-dot text-rose-600', iconFallback: '📍', labelKey: 'type_location' },
    whatsapp: { icon: 'fab fa-whatsapp text-green-500', iconFallback: '💚', label: 'WhatsApp' },
    facebook: { icon: 'fab fa-facebook text-blue-600', iconFallback: '👥', label: 'Facebook' },
    youtube: { icon: 'fab fa-youtube text-red-600', iconFallback: '▶️', label: 'YouTube' },
    instagram: { icon: 'fab fa-instagram text-pink-600', iconFallback: '📷', label: 'Instagram' },
    tiktok: { icon: 'fab fa-tiktok text-gray-800', iconFallback: '🎵', label: 'TikTok' },
    x: { icon: 'fab fa-x-twitter text-gray-800', iconFallback: '✖️', label: 'X' },
    linkedin: { icon: 'fab fa-linkedin text-blue-700', iconFallback: '💼', label: 'LinkedIn' },
    telegram: { icon: 'fab fa-telegram text-blue-500', iconFallback: '✈️', label: 'Telegram' },
    discord: { icon: 'fab fa-discord text-indigo-600', iconFallback: '🎮', label: 'Discord' },
    spotify: { icon: 'fab fa-spotify text-green-600', iconFallback: '🎧', label: 'Spotify' },
};

const urlField = { name: 'url', labelKey: 'field_url', type: 'url', placeholderKey: 'placeholder_url', hasCampaign: true };
const usernameField = { name: 'username', labelKey: 'field_username', type: 'text', placeholderKey: 'placeholder_username' };
const phoneField = { name: 'phone', labelKey: 'field_phone', type: 'tel', placeholderKey: 'placeholder_phone' };
const messageField = { name: 'message', labelKey: 'field_message', type: 'text', placeholderKey: 'placeholder_message', optional: true };

const fields = {
    url: [urlField],
    text: [{ name: 'text', labelKey: 'field_text', type: 'textarea', placeholderKey: 'placeholder_text' }],
    vietqr: [
        { name: 'bank', labelKey: 'field_bank', type: 'select', options: VIETQR_BANKS.map((b) => ({ value: b.bin, label: `${b.name} (${b.code})` })) },
        { name: 'account', labelKey: 'field_account', type: 'text', inputMode: 'numeric', placeholderKey: 'placeholder_account' },
        { name: 'amount', labelKey: 'field_amount', type: 'text', inputMode: 'numeric', placeholderKey: 'placeholder_amount', optional: true },
        { name: 'message', labelKey: 'field_transfer_note', type: 'text', placeholderKey: 'placeholder_transfer_note', optional: true, maxLength: 50 },
    ],
    wifi: [
        { name: 'ssid', labelKey: 'field_ssid', type: 'text', placeholderKey: 'placeholder_ssid' },
        { name: 'password', labelKey: 'field_password', type: 'text', placeholderKey: 'placeholder_password', optional: true },
        { name: 'security', labelKey: 'field_security', type: 'select', options: ['WPA', 'WEP', 'nopass'].map((v) => ({ value: v, labelKey: v })) },
    ],
    vcard: [
        { name: 'fullName', labelKey: 'field_full_name', type: 'text', placeholderKey: 'placeholder_full_name' },
        { ...phoneField, optional: true },
        { name: 'email', labelKey: 'field_email', type: 'email', placeholderKey: 'placeholder_email', optional: true },
        { name: 'org', labelKey: 'field_org', type: 'text', placeholderKey: 'placeholder_org', optional: true },
        { name: 'title', labelKey: 'field_job_title', type: 'text', placeholderKey: 'placeholder_job_title', optional: true },
        { name: 'website', labelKey: 'field_website', type: 'url', placeholderKey: 'placeholder_url', optional: true },
        { name: 'address', labelKey: 'field_address', type: 'text', placeholderKey: 'placeholder_address', optional: true },
    ],
    email: [{ name: 'email', labelKey: 'field_email', type: 'email', placeholderKey: 'placeholder_email' }],
    phone: [phoneField],
    sms: [phoneField, messageField],
    zalo: [{ ...phoneField, placeholderKey: 'placeholder_zalo' }],
    location: [{ name: 'query', labelKey: 'field_location', type: 'text', placeholderKey: 'placeholder_location' }],
    whatsapp: [phoneField, messageField],
    facebook: [urlField],
    youtube: [urlField],
    instagram: [usernameField],
    tiktok: [usernameField],
    x: [usernameField],
    linkedin: [urlField],
    telegram: [usernameField],
    discord: [{ name: 'invite', labelKey: 'field_invite', type: 'text', placeholderKey: 'placeholder_invite' }],
    spotify: [urlField],
};

class FieldError extends Error {
    constructor(field, messageKey) {
        super(messageKey);
        this.field = field;
        this.messageKey = messageKey;
    }
}

const required = (data, field) => {
    if (!data[field]) throw new FieldError(field, 'error_required');
    return data[field];
};

const normalizeUrl = (field, value) => {
    const urlPattern = /^(https?:\/\/)?([\w-]+(\.[\w-]+)+)(:\d+)?([^\s]*)?$/i;
    if (!urlPattern.test(value)) throw new FieldError(field, 'error_url_invalid');
    return /^https?:\/\//i.test(value) ? value : `https://${value}`;
};

const extractHandle = (value, hostPattern, errorKey) => {
    const fromUrl = value.match(hostPattern);
    const handle = (fromUrl ? fromUrl[1] : value).replace(/^@/, '');
    if (!/^[a-zA-Z0-9_.]+$/.test(handle)) throw new FieldError('username', errorKey);
    return handle;
};

const escapeWifi = (value) => String(value).replace(/([\\;,:"])/g, '\\$1');

const vietqrErrorField = {
    error_vietqr_bank: 'bank',
    error_vietqr_account: 'account',
    error_vietqr_amount: 'amount',
};

// Each builder turns the raw form values into the string encoded in the QR.
const payloadBuilders = {
    url: (d) => normalizeUrl('url', required(d, 'url')),
    facebook: (d) => normalizeUrl('url', required(d, 'url')),
    linkedin: (d) => normalizeUrl('url', required(d, 'url')),
    youtube: (d) => {
        const value = required(d, 'url');
        return /youtube\.com|youtu\.be/i.test(value) ? normalizeUrl('url', value) : `https://www.youtube.com/@${value.replace(/^@/, '')}`;
    },
    spotify: (d) => {
        const value = required(d, 'url');
        if (!/spotify\.com/i.test(value)) throw new FieldError('url', 'error_spotify_invalid');
        return normalizeUrl('url', value);
    },
    text: (d) => required(d, 'text'),
    email: (d) => {
        const email = required(d, 'email');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new FieldError('email', 'error_email_invalid');
        return `mailto:${email.toLowerCase()}`;
    },
    phone: (d) => {
        const phone = required(d, 'phone');
        if (!/^[\d\s+()-]+$/.test(phone)) throw new FieldError('phone', 'error_phone_invalid');
        return `tel:${phone.replace(/[\s()-]/g, '')}`;
    },
    sms: (d) => {
        const phone = payloadBuilders.phone(d).slice(4);
        return d.message ? `sms:${phone}?body=${encodeURIComponent(d.message)}` : `sms:${phone}`;
    },
    wifi: (d) => {
        const ssid = escapeWifi(required(d, 'ssid'));
        if (d.security === 'nopass') return `WIFI:T:nopass;S:${ssid};;`;
        return `WIFI:T:${d.security};S:${ssid};P:${escapeWifi(d.password || '')};;`;
    },
    whatsapp: (d) => {
        const cleaned = required(d, 'phone').replace(/[\s()-]/g, '');
        if (!/^\+?\d{10,15}$/.test(cleaned)) throw new FieldError('phone', 'error_whatsapp_invalid');
        const digits = cleaned.replace(/\D/g, '');
        return `https://wa.me/${digits}${d.message ? `?text=${encodeURIComponent(d.message)}` : ''}`;
    },
    zalo: (d) => {
        let digits = required(d, 'phone').replace(/\D/g, '');
        if (digits.startsWith('84') && digits.length === 11) digits = `0${digits.slice(2)}`;
        if (!/^0\d{9}$/.test(digits)) throw new FieldError('phone', 'error_zalo_invalid');
        return `https://zalo.me/${digits}`;
    },
    location: (d) => {
        const query = required(d, 'query');
        const coords = query.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
        if (coords) return `https://maps.google.com/?q=${coords[1]},${coords[2]}`;
        return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
    },
    instagram: (d) => `https://www.instagram.com/${extractHandle(required(d, 'username'), /instagram\.com\/([^/?#]+)/i, 'error_instagram_invalid')}`,
    tiktok: (d) => `https://www.tiktok.com/@${extractHandle(required(d, 'username'), /tiktok\.com\/@([^/?#]+)/i, 'error_tiktok_invalid')}`,
    telegram: (d) => `https://t.me/${extractHandle(required(d, 'username'), /t\.me\/([^/?#]+)/i, 'error_telegram_invalid')}`,
    x: (d) => `https://x.com/${extractHandle(required(d, 'username'), /(?:x|twitter)\.com\/([^/?#]+)/i, 'error_username_invalid')}`,
    discord: (d) => {
        const invite = required(d, 'invite');
        const code = (invite.match(/discord(?:\.gg|(?:app)?\.com\/invite)\/([\w-]+)/i) || [null, invite])[1];
        return `https://discord.gg/${code}`;
    },
    vietqr: (d) => {
        try {
            return buildVietQR({ bin: d.bank, account: required(d, 'account'), amount: d.amount, message: d.message });
        } catch (error) {
            if (error instanceof FieldError) throw error;
            throw new FieldError(vietqrErrorField[error.message] || 'account', error.message);
        }
    },
    vcard: (d) => {
        required(d, 'fullName');
        if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) throw new FieldError('email', 'error_email_invalid');
        return buildVCard({ ...d, website: d.website ? normalizeUrl('website', d.website) : '' });
    },
};

const state = {
    dataType: 'url',
    shapes: { bodyShape: 'square', eyeFrameShape: 'square', eyeBallShape: 'square' },
    activePreset: null,
};

let generateTimeout;
const scheduleGenerate = (options = {}) => {
    clearTimeout(generateTimeout);
    generateTimeout = setTimeout(() => window.generateQR(options), 350);
};

const $ = (id) => document.getElementById(id);
const radioValue = (name, fallback) => document.querySelector(`input[name="${name}"]:checked`)?.value || fallback;
const setRadio = (name, value) => {
    const input = document.querySelector(`input[name="${name}"][value="${value}"]`);
    if (input) input.checked = true;
};

function init() {
    ActivityLogger.init();
    ActivityLogger.log('App initialized');

    ThemeManager.init();
    LanguageManager.init();

    renderDataTypes();
    renderFields();
    renderShapePickers();
    renderPresets();
    renderLogoGallery();
    setupEventListeners();
    syncCustomizePanels();
    createErrorReportButton();
}

window.toggleDarkMode = () => {
    ActivityLogger.log('Theme toggled');
    ThemeManager.toggle();
};

window.toggleLanguage = () => {
    ActivityLogger.log('Language toggled', { to: LanguageManager.current === 'vi' ? 'en' : 'vi' });
    LanguageManager.toggle();
    renderDataTypeLabels();
    renderFields({ keepValues: true });
    refreshTitles();
    scheduleGenerate();
};

window.switchTab = (tabName) => {
    ActivityLogger.log('Tab switched', { tab: tabName });
    document.querySelectorAll('.tab-content').forEach((content) => content.classList.add('hidden'));
    document.querySelectorAll('.tab').forEach((tab) => tab.classList.toggle('active', tab.dataset.tab === tabName));
    $(`tab-${tabName}`)?.classList.remove('hidden');
};

function typeLabel(config) {
    return config.labelKey ? t(config.labelKey) : config.label;
}

function renderDataTypes() {
    const container = $('dataTypeGrid');
    if (!container) return;
    container.innerHTML = '';

    Object.entries(dataTypes).forEach(([type, config]) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'data-card';
        card.dataset.type = type;
        card.classList.toggle('active-card', type === state.dataType);
        card.innerHTML = `
            <span class="data-card-icon"><i class="${config.icon}"></i><span class="icon-fallback">${config.iconFallback}</span></span>
            <span class="data-card-label"></span>`;
        card.querySelector('.data-card-label').textContent = typeLabel(config);
        card.addEventListener('click', () => selectDataType(type));
        container.appendChild(card);
    });
}

function renderDataTypeLabels() {
    document.querySelectorAll('.data-card').forEach((card) => {
        card.querySelector('.data-card-label').textContent = typeLabel(dataTypes[card.dataset.type]);
    });
}

function selectDataType(type) {
    state.dataType = type;
    document.querySelectorAll('.data-card').forEach((c) => c.classList.toggle('active-card', c.dataset.type === type));
    ActivityLogger.log('Data type selected', { type });
    renderFields();
    $('shortLinkWarning')?.classList.add('hidden');
    resetPreview();
}

function resetPreview() {
    const qr = $('qrcode');
    if (!qr) return;
    QRGenerator.lastState = null;
    qr.innerHTML = `<p class="qr-placeholder text-gray-400 text-sm text-center px-6">${t('qr_preview_here')}</p>`;
    qr.classList.remove('is-transparent');
    $('downloadSection')?.classList.add('hidden');
    $('contrastWarning')?.classList.add('hidden');
    $('qrMeta').textContent = '';
}

function renderFields({ keepValues = false } = {}) {
    const container = $('inputFields');
    if (!container) return;
    const previous = keepValues ? collectFormValues() : {};
    container.innerHTML = '';

    (fields[state.dataType] || fields.url).forEach((field) => {
        const wrapper = document.createElement('div');
        wrapper.className = 'form-group';

        const label = document.createElement('label');
        label.className = 'field-label';
        label.htmlFor = `field-${field.name}`;
        label.textContent = t(field.labelKey);
        if (field.optional) {
            const optional = document.createElement('span');
            optional.className = 'optional-tag';
            optional.textContent = t('optional');
            label.appendChild(optional);
        }

        let input;
        if (field.type === 'select') {
            input = document.createElement('select');
            field.options.forEach((opt) => {
                const option = document.createElement('option');
                option.value = opt.value;
                option.textContent = opt.labelKey ? t(opt.labelKey) : opt.label;
                input.appendChild(option);
            });
        } else if (field.type === 'textarea') {
            input = document.createElement('textarea');
            input.rows = 3;
        } else {
            input = document.createElement('input');
            input.type = field.type;
        }
        if (field.placeholderKey) input.placeholder = t(field.placeholderKey);
        if (field.inputMode) input.inputMode = field.inputMode;
        if (field.maxLength) input.maxLength = field.maxLength;
        input.id = `field-${field.name}`;
        input.name = field.name;
        input.className = 'field';
        if (previous[field.name] !== undefined) input.value = previous[field.name];

        input.addEventListener('input', () => {
            clearFieldError(field.name);
            scheduleGenerate({ silent: true });
        });
        input.addEventListener('change', () => window.generateQR());

        const error = document.createElement('p');
        error.className = 'field-error hidden';
        error.id = `error-${field.name}`;

        wrapper.append(label, input, error);
        container.appendChild(wrapper);
    });

    const hasCampaign = (fields[state.dataType] || []).some((field) => field.hasCampaign);
    $('campaignSection')?.classList.toggle('hidden', !hasCampaign);
}

function collectFormValues() {
    const values = {};
    document.querySelectorAll('#inputFields input, #inputFields select, #inputFields textarea').forEach((input) => {
        values[input.name] = input.value.trim();
    });
    return values;
}

function clearFieldError(name) {
    $(`error-${name}`)?.classList.add('hidden');
    $(`field-${name}`)?.classList.remove('is-invalid');
}

function showFieldError(name, messageKey) {
    const error = $(`error-${name}`);
    const input = $(`field-${name}`);
    if (error) {
        error.textContent = t(messageKey);
        error.classList.remove('hidden');
    }
    input?.classList.add('is-invalid');
}

function appendCampaign(value) {
    const hasCampaign = (fields[state.dataType] || []).some((field) => field.hasCampaign);
    if (!hasCampaign || !$('enableCampaign')?.checked) return value;
    const params = [['utm_source', 'utmSource'], ['utm_medium', 'utmMedium'], ['utm_campaign', 'utmCampaign']]
        .map(([key, id]) => [key, $(id)?.value.trim()])
        .filter(([, v]) => v)
        .map(([key, v]) => `${key}=${encodeURIComponent(v)}`);
    if (!params.length) return value;
    return value + (value.includes('?') ? '&' : '?') + params.join('&');
}

function updateShortLinkWarning(payload) {
    const box = $('shortLinkWarning');
    if (!box) return;
    const host = /^https?:\/\//i.test(payload || '') ? detectShortLink(payload) : null;
    box.classList.toggle('hidden', !host);
    if (host) box.textContent = t('shortlink_warning').replace('{host}', host);
}

// Returns the QR payload, or null when the form is empty/invalid.
function buildPayload({ silent }) {
    const values = collectFormValues();
    const typeFields = fields[state.dataType] || [];
    const hasInput = typeFields.some((f) => f.type !== 'select' && values[f.name]);
    typeFields.forEach((f) => clearFieldError(f.name));
    if (!hasInput) return null;

    try {
        const payload = appendCampaign(payloadBuilders[state.dataType](values));
        updateShortLinkWarning(payload);
        return payload;
    } catch (error) {
        if (!(error instanceof FieldError)) throw error;
        if (!silent) showFieldError(error.field, error.messageKey);
        return null;
    }
}

function readStyle() {
    const center = radioValue('centerOption', 'none');
    const frameStyle = radioValue('frameStyle', 'none');
    return {
        colorDark: $('qrColorDark').value,
        colorLight: $('qrColorLight').value,
        transparentBg: $('transparentBg').checked,
        gradientEnabled: radioValue('colorMode', 'solid') === 'gradient',
        colorGradient: $('qrColorGradient').value,
        gradientType: radioValue('gradientType', 'linear'),
        gradientAngle: parseInt($('gradientAngle').value || '0', 10),
        customEyes: $('customEyeColor').checked,
        eyeFrame: $('eyeFrameColor').value,
        eyeBall: $('eyeBallColor').value,
        ...state.shapes,
        center: {
            type: center,
            logoUrl: center === 'logo' ? QRGenerator.getActiveLogoUrl($('logoRemoveBg').checked) : null,
            logoSizeRatio: parseInt($('logoSize').value || '20', 10) / 100,
            text: center === 'text' ? $('centerText').value.trim() : '',
            textColor: $('centerTextColor').value,
        },
        frame: {
            style: frameStyle,
            text: $('frameText').value,
            color: $('frameColor').value,
            textColor: $('frameTextColor').value,
        },
    };
}

function showContrast(contrast) {
    const box = $('contrastWarning');
    if (!box) return;
    const messages = [];
    if (contrast.ratio < 3) messages.push(t('contrast_bad'));
    else if (contrast.ratio < 4.5) messages.push(t('contrast_low'));
    if (contrast.inverted) messages.push(t('contrast_inverted'));
    box.classList.toggle('hidden', messages.length === 0);
    box.textContent = messages.join(' ');
}

window.generateQR = async ({ silent = false } = {}) => {
    const payload = buildPayload({ silent });
    if (!payload) return;

    const style = readStyle();
    ActivityLogger.log('QR generation started', {
        dataType: state.dataType,
        dataLength: payload.length,
        center: style.center.type,
        bodyShape: style.bodyShape,
        frame: style.frame.style,
    });

    const result = await QRGenerator.generate(payload, style);
    if (!result) return;
    showContrast(result.contrast);
    const count = QRGenerator.lastState.model.moduleCount;
    $('qrMeta').textContent = `${count}×${count} · ${payload.length} ${t('chars')}`;
};

window.downloadQR = (format) => {
    const size = parseInt(radioValue('exportSize', '1024'), 10);
    ActivityLogger.log('Download QR', { format, size });
    QRGenerator.download(format, size);
};

function renderShapePickers() {
    const groups = {
        bodyShape: BODY_SHAPES,
        eyeFrameShape: EYE_FRAME_SHAPES,
        eyeBallShape: EYE_BALL_SHAPES,
    };
    const iconKind = { bodyShape: 'body', eyeFrameShape: 'frame', eyeBallShape: 'ball' };

    document.querySelectorAll('[data-shape-group]').forEach((container) => {
        const group = container.dataset.shapeGroup;
        container.innerHTML = '';
        groups[group].forEach((shape) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'shape-btn';
            button.dataset.shape = shape;
            button.dataset.labelKey = `shape_${shape}`;
            button.innerHTML = shapeIconSvg(iconKind[group], shape);
            button.addEventListener('click', () => {
                state.shapes[group] = shape;
                markPresetCustom();
                syncShapeButtons();
                scheduleGenerate();
            });
            container.appendChild(button);
        });
    });
    syncShapeButtons();
    refreshTitles();
}

function syncShapeButtons() {
    document.querySelectorAll('[data-shape-group]').forEach((container) => {
        const current = state.shapes[container.dataset.shapeGroup];
        container.querySelectorAll('.shape-btn').forEach((btn) => {
            const selected = btn.dataset.shape === current;
            btn.classList.toggle('is-selected', selected);
            btn.setAttribute('aria-pressed', String(selected));
        });
    });
}

function renderPresets() {
    const container = $('presetGrid');
    if (!container) return;
    container.innerHTML = '';
    qrPresets.forEach((preset) => {
        const s = preset.style;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'preset-btn';
        button.dataset.presetId = preset.id;
        button.dataset.labelKey = preset.labelKey;
        const gradientId = `preset-${preset.id}`;
        const fill = s.gradientEnabled ? `url(#${gradientId})` : s.colorDark;
        const defs = s.gradientEnabled
            ? `<defs><linearGradient id="${gradientId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${s.colorDark}"/><stop offset="1" stop-color="${s.colorGradient}"/></linearGradient></defs>`
            : '';
        const icon = shapeIconSvg('body', s.bodyShape).replace('aria-hidden="true">', `aria-hidden="true">${defs}`).replace('currentColor', fill);
        button.innerHTML = `
            <span class="preset-swatch" style="background:${s.colorLight}"><span class="preset-icon">${icon}</span></span>
            <span class="preset-label"></span>`;
        button.addEventListener('click', () => applyPreset(preset));
        container.appendChild(button);
    });
    refreshTitles();
}

function markPresetCustom() {
    state.activePreset = null;
    document.querySelectorAll('.preset-btn').forEach((btn) => btn.classList.remove('is-selected'));
}

function setColor(id, value) {
    const picker = $(id);
    const parsed = QRGenerator.parseColor(value);
    if (!picker || !parsed) return;
    picker.value = parsed;
    const hex = $(picker.dataset.hexInput);
    if (hex) {
        hex.value = parsed;
        hex.classList.remove('is-invalid');
    }
    $(`${id}Error`)?.classList.add('hidden');
}

function applyPreset(preset) {
    const s = preset.style;
    setColor('qrColorDark', s.colorDark);
    setColor('qrColorLight', s.colorLight);
    if (s.colorGradient) setColor('qrColorGradient', s.colorGradient);
    setRadio('colorMode', s.gradientEnabled ? 'gradient' : 'solid');
    setRadio('gradientType', s.gradientType || 'linear');
    if (s.gradientAngle !== undefined) $('gradientAngle').value = String(s.gradientAngle);
    $('customEyeColor').checked = !!s.customEyes;
    setColor('eyeFrameColor', s.eyeFrame || s.colorDark);
    setColor('eyeBallColor', s.eyeBall || s.colorDark);
    $('transparentBg').checked = false;
    state.shapes = { bodyShape: s.bodyShape, eyeFrameShape: s.eyeFrameShape, eyeBallShape: s.eyeBallShape };

    const frame = s.frame || { style: 'none' };
    setRadio('frameStyle', frame.style);
    if (frame.color) setColor('frameColor', frame.color);
    if (frame.textColor) setColor('frameTextColor', frame.textColor);
    if (frame.style !== 'none' && !$('frameText').value.trim()) $('frameText').value = t('frame_default_text');

    state.activePreset = preset.id;
    document.querySelectorAll('.preset-btn').forEach((btn) => btn.classList.toggle('is-selected', btn.dataset.presetId === preset.id));
    ActivityLogger.log('Preset applied', { preset: preset.id });
    syncShapeButtons();
    syncCustomizePanels();
    scheduleGenerate();
}

function renderLogoGallery() {
    const container = $('logoGallery');
    if (!container) return;
    container.innerHTML = '';

    logoGallery.forEach((item) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'logo-gallery-btn';
        button.dataset.galleryId = item.id;
        button.dataset.labelKey = item.labelKey;
        button.innerHTML = `<img src="${svgToDataUrl(item.svg)}" alt="">`;
        button.addEventListener('click', async () => {
            await applyLogoSource({ url: svgToDataUrl(item.svg), name: item.id, source: 'gallery', galleryId: item.id });
            $('logoFile').value = '';
            setGallerySelection(item.id);
        });
        container.appendChild(button);
    });
    refreshTitles();
}

function refreshTitles() {
    document.querySelectorAll('.logo-gallery-btn, .shape-btn, .preset-btn').forEach((btn) => {
        const label = t(btn.dataset.labelKey);
        btn.setAttribute('aria-label', label);
        btn.title = label;
        const text = btn.querySelector('.preset-label');
        if (text) text.textContent = label;
    });
}

function setGallerySelection(id) {
    document.querySelectorAll('.logo-gallery-btn').forEach((btn) => {
        btn.classList.toggle('is-selected', btn.dataset.galleryId === id);
    });
}

function syncCustomizePanels() {
    const gradientOn = radioValue('colorMode', 'solid') === 'gradient';
    const gradientType = radioValue('gradientType', 'linear');
    const center = radioValue('centerOption', 'none');
    const frameStyle = radioValue('frameStyle', 'none');

    $('gradientControls').classList.toggle('hidden', !gradientOn);
    $('gradientAngleWrap').classList.toggle('hidden', gradientType !== 'linear');
    $('eyeColorControls').classList.toggle('hidden', !$('customEyeColor').checked);
    $('logoControls').classList.toggle('hidden', center !== 'logo');
    $('textControls').classList.toggle('hidden', center !== 'text');
    $('frameControls').classList.toggle('hidden', frameStyle === 'none');
    $('frameTextColorWrap').classList.toggle('hidden', frameStyle === 'caption');

    document.querySelectorAll('.mode-chip input').forEach((input) => {
        input.closest('.mode-chip').classList.toggle('is-active', input.checked);
    });
    $('logoSizeValue').textContent = `${$('logoSize').value}%`;
}

async function applyLogoSource(source) {
    const preview = $('logoPreview');
    preview.classList.remove('hidden');
    preview.innerHTML = `<p class="text-sm text-gray-500">${t('logo_processing')}</p>`;

    try {
        QRGenerator.currentLogo = await QRGenerator.prepareLogo(source);
        refreshLogoPreview();
        ActivityLogger.log('Logo ready', {
            name: QRGenerator.currentLogo.name,
            width: QRGenerator.currentLogo.width,
            height: QRGenerator.currentLogo.height,
            source: QRGenerator.currentLogo.source,
        });
        scheduleGenerate();
    } catch (error) {
        console.error('Failed to process logo:', error);
        ActivityLogger.log('Logo processing error', { error: error.message });
        QRGenerator.currentLogo = null;
        preview.innerHTML = `<p class="text-sm text-red-500">${t('logo_error')}</p>`;
    }
}

function refreshLogoPreview() {
    const preview = $('logoPreview');
    const logo = QRGenerator.currentLogo;
    if (!preview || !logo) return;

    const img = document.createElement('img');
    img.src = $('logoRemoveBg').checked ? logo.processedUrl : logo.url;
    img.alt = logo.name;
    img.className = 'logo-preview-img rounded-lg border-2 border-gray-300';

    preview.classList.remove('hidden');
    preview.innerHTML = `<p class="text-xs text-gray-500 dark:text-gray-400 mb-2">${t('logo_ready')} ${logo.width}×${logo.height}</p>`;
    preview.appendChild(img);
}

function setupEventListeners() {
    document.querySelectorAll('input[name="colorMode"], input[name="gradientType"], input[name="centerOption"], input[name="frameStyle"]').forEach((radio) => {
        radio.addEventListener('change', () => {
            if (radio.name === 'frameStyle' && radio.value !== 'none' && !$('frameText').value.trim()) {
                $('frameText').value = t('frame_default_text');
            }
            if (radio.name !== 'centerOption') markPresetCustom();
            syncCustomizePanels();
            scheduleGenerate();
        });
    });
    document.querySelectorAll('input[name="exportSize"]').forEach((radio) => {
        radio.addEventListener('change', syncCustomizePanels);
    });

    ['customEyeColor', 'transparentBg'].forEach((id) => {
        $(id).addEventListener('change', () => {
            markPresetCustom();
            syncCustomizePanels();
            scheduleGenerate();
        });
    });
    $('gradientAngle').addEventListener('change', scheduleGenerate);

    $('logoFile').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        await applyLogoSource({ url: await QRGenerator.fileToDataUrl(file), name: file.name, source: 'file' });
        setGallerySelection(null);
    });
    $('logoSize').addEventListener('input', () => {
        syncCustomizePanels();
        scheduleGenerate();
    });
    $('logoRemoveBg').addEventListener('change', () => {
        refreshLogoPreview();
        scheduleGenerate();
    });

    ['centerText', 'frameText', 'utmSource', 'utmMedium', 'utmCampaign'].forEach((id) => {
        $(id).addEventListener('input', () => scheduleGenerate({ silent: true }));
    });
    $('enableCampaign').addEventListener('change', function onCampaignToggle() {
        ActivityLogger.log('Campaign tracking toggled', { enabled: this.checked });
        $('campaignFields').classList.toggle('hidden', !this.checked);
        scheduleGenerate();
    });

    bindColorInputs();
}

function bindColorInputs() {
    document.querySelectorAll('input[type="color"][data-hex-input]').forEach((picker) => {
        const hex = $(picker.dataset.hexInput);
        if (!hex) return;
        const errorEl = $(`${picker.id}Error`);
        const showError = (show) => {
            hex.classList.toggle('is-invalid', show);
            errorEl?.classList.toggle('hidden', !show);
        };
        const changed = () => {
            if (!['centerTextColor', 'frameColor', 'frameTextColor'].includes(picker.id)) markPresetCustom();
            scheduleGenerate();
        };

        picker.addEventListener('input', () => {
            hex.value = picker.value;
            showError(false);
            changed();
        });

        hex.addEventListener('input', () => {
            const parsed = QRGenerator.parseColor(hex.value);
            if (parsed) {
                showError(false);
                picker.value = parsed;
                changed();
                return;
            }
            showError(!QRGenerator.isIncompleteColor(hex.value) && hex.value.trim().length > 0);
        });

        hex.addEventListener('blur', () => {
            const parsed = QRGenerator.parseColor(hex.value);
            if (parsed) {
                hex.value = parsed;
                showError(false);
            } else if (hex.value.trim()) {
                showError(true);
            } else {
                hex.value = picker.value;
                showError(false);
            }
        });

        hex.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') hex.blur();
        });
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
