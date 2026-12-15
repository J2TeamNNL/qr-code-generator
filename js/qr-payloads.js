// Payload builders for structured QR content (VietQR, vCard) and short-link detection.

const VIETQR_BANKS = [
    { bin: '970436', code: 'VCB', name: 'Vietcombank' },
    { bin: '970415', code: 'ICB', name: 'VietinBank' },
    { bin: '970418', code: 'BIDV', name: 'BIDV' },
    { bin: '970405', code: 'VBA', name: 'Agribank' },
    { bin: '970407', code: 'TCB', name: 'Techcombank' },
    { bin: '970422', code: 'MB', name: 'MB Bank' },
    { bin: '970416', code: 'ACB', name: 'ACB' },
    { bin: '970432', code: 'VPB', name: 'VPBank' },
    { bin: '970423', code: 'TPB', name: 'TPBank' },
    { bin: '970403', code: 'STB', name: 'Sacombank' },
    { bin: '970437', code: 'HDB', name: 'HDBank' },
    { bin: '970441', code: 'VIB', name: 'VIB' },
    { bin: '970443', code: 'SHB', name: 'SHB' },
    { bin: '970431', code: 'EIB', name: 'Eximbank' },
    { bin: '970426', code: 'MSB', name: 'MSB' },
    { bin: '970448', code: 'OCB', name: 'OCB' },
    { bin: '970440', code: 'SEAB', name: 'SeABank' },
    { bin: '970449', code: 'LPB', name: 'LPBank' },
    { bin: '970428', code: 'NAB', name: 'Nam A Bank' },
    { bin: '970409', code: 'BAB', name: 'Bac A Bank' },
    { bin: '970425', code: 'ABB', name: 'ABBANK' },
    { bin: '970427', code: 'VAB', name: 'VietABank' },
    { bin: '970438', code: 'BVB', name: 'BaoViet Bank' },
    { bin: '970412', code: 'PVCB', name: 'PVcomBank' },
    { bin: '970452', code: 'KLB', name: 'Kienlongbank' },
    { bin: '970419', code: 'NCB', name: 'NCB' },
    { bin: '970433', code: 'VIETBANK', name: 'VietBank' },
    { bin: '970454', code: 'VCCB', name: 'BVBank' },
    { bin: '970400', code: 'SGICB', name: 'Saigonbank' },
    { bin: '970430', code: 'PGB', name: 'PGBank' },
    { bin: '970429', code: 'SCB', name: 'SCB' },
    { bin: '970406', code: 'VIKKI', name: 'Vikki (DongA)' },
    { bin: '970408', code: 'GPB', name: 'GPBank' },
    { bin: '970414', code: 'MBV', name: 'MBV (OceanBank)' },
    { bin: '970424', code: 'SHBVN', name: 'Shinhan Bank' },
    { bin: '970457', code: 'WVN', name: 'Woori Bank' },
    { bin: '546034', code: 'CAKE', name: 'CAKE by VPBank' },
    { bin: '546035', code: 'UBANK', name: 'Ubank by VPBank' },
];

const tlv = (id, value) => `${id}${String(value.length).padStart(2, '0')}${value}`;

// CRC-16/CCITT-FALSE as required by EMVCo QR (tag 63).
function crc16(input) {
    let crc = 0xffff;
    for (let i = 0; i < input.length; i++) {
        crc ^= input.charCodeAt(i) << 8;
        for (let bit = 0; bit < 8; bit++) {
            crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
        }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
}

function stripVietnamese(text) {
    return String(text || '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .replace(/[^a-zA-Z0-9 ]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function buildVietQR({ bin, account, amount, message }) {
    const accountNo = String(account || '').replace(/\s/g, '');
    if (!/^\d{6}$/.test(bin || '')) throw new Error('error_vietqr_bank');
    if (!/^[0-9A-Za-z]{4,19}$/.test(accountNo)) throw new Error('error_vietqr_account');

    const amountValue = String(amount || '').replace(/[^\d]/g, '');
    if (amountValue && (amountValue.length > 13 || Number(amountValue) <= 0)) {
        throw new Error('error_vietqr_amount');
    }

    const beneficiary = tlv('00', bin) + tlv('01', accountNo);
    const merchantInfo = tlv('00', 'A000000727') + tlv('01', beneficiary) + tlv('02', 'QRIBFTTA');
    const purpose = stripVietnamese(message).slice(0, 50);

    let payload = tlv('00', '01')
        + tlv('01', amountValue ? '12' : '11')
        + tlv('38', merchantInfo)
        + tlv('53', '704');
    if (amountValue) payload += tlv('54', amountValue);
    payload += tlv('58', 'VN');
    if (purpose) payload += tlv('62', tlv('08', purpose));
    payload += '6304';
    return payload + crc16(payload);
}

const escapeVCard = (value) => String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/([,;])/g, '\\$1');

function buildVCard({ fullName, phone, email, org, title, website, address }) {
    const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
    const name = escapeVCard(fullName);
    lines.push(`N:${name};;;;`, `FN:${name}`);
    if (org) lines.push(`ORG:${escapeVCard(org)}`);
    if (title) lines.push(`TITLE:${escapeVCard(title)}`);
    if (phone) lines.push(`TEL;TYPE=CELL:${escapeVCard(phone)}`);
    if (email) lines.push(`EMAIL:${escapeVCard(email)}`);
    if (website) lines.push(`URL:${escapeVCard(website)}`);
    if (address) lines.push(`ADR;TYPE=WORK:;;${escapeVCard(address)};;;;`);
    lines.push('END:VCARD');
    return lines.join('\n');
}

const SHORTENER_HOSTS = new Set([
    'bit.ly', 'bitly.com', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly',
    'cutt.ly', 'rebrand.ly', 'shorturl.at', 's.id', 'rb.gy', 't.ly', 'tiny.cc', 'lnkd.in',
    'shorte.st', 'adf.ly', 'bl.ink', 'short.io', 'v.gd', 'qrco.de', 'tinyurl.vn', 'link1s.com',
    'urlz.vn', '1link.vn', 'gg.gg', 'trimurl.co', 'clck.ru', 'surl.li',
]);

function detectShortLink(url) {
    try {
        const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
        return SHORTENER_HOSTS.has(host) ? host : null;
    } catch {
        return null;
    }
}

export { VIETQR_BANKS, buildVietQR, buildVCard, detectShortLink, crc16, stripVietnamese };
