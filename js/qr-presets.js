// One-click style bundles. Keys mirror the style object read by app.js → QRGenerator.

const qrPresets = [
    {
        id: 'classic',
        labelKey: 'preset_classic',
        style: {
            colorDark: '#000000', colorLight: '#ffffff', gradientEnabled: false, customEyes: false,
            bodyShape: 'square', eyeFrameShape: 'square', eyeBallShape: 'square',
            frame: { style: 'none' },
        },
    },
    {
        id: 'ocean',
        labelKey: 'preset_ocean',
        style: {
            colorDark: '#0369a1', colorGradient: '#1e3a8a', colorLight: '#ffffff',
            gradientEnabled: true, gradientType: 'linear', gradientAngle: 45,
            customEyes: true, eyeFrame: '#1e3a8a', eyeBall: '#0369a1',
            bodyShape: 'rounded', eyeFrameShape: 'rounded', eyeBallShape: 'rounded',
            frame: { style: 'bottom', color: '#1e3a8a', textColor: '#ffffff' },
        },
    },
    {
        id: 'sunset',
        labelKey: 'preset_sunset',
        style: {
            colorDark: '#db2777', colorGradient: '#c2410c', colorLight: '#ffffff',
            gradientEnabled: true, gradientType: 'linear', gradientAngle: 0,
            customEyes: true, eyeFrame: '#be185d', eyeBall: '#c2410c',
            bodyShape: 'dots', eyeFrameShape: 'circle', eyeBallShape: 'circle',
            frame: { style: 'caption', color: '#be185d' },
        },
    },
    {
        id: 'forest',
        labelKey: 'preset_forest',
        style: {
            colorDark: '#166534', colorLight: '#f0fdf4', gradientEnabled: false,
            customEyes: true, eyeFrame: '#14532d', eyeBall: '#15803d',
            bodyShape: 'classy', eyeFrameShape: 'leaf', eyeBallShape: 'leaf',
            frame: { style: 'bottom', color: '#14532d', textColor: '#f0fdf4' },
        },
    },
    {
        id: 'grape',
        labelKey: 'preset_grape',
        style: {
            colorDark: '#7c3aed', colorGradient: '#c026d3', colorLight: '#ffffff',
            gradientEnabled: true, gradientType: 'radial',
            customEyes: false,
            bodyShape: 'vertical', eyeFrameShape: 'rounded', eyeBallShape: 'circle',
            frame: { style: 'top', color: '#6d28d9', textColor: '#ffffff' },
        },
    },
    {
        id: 'gold',
        labelKey: 'preset_gold',
        style: {
            colorDark: '#7c2d12', colorLight: '#fffbeb', gradientEnabled: false,
            customEyes: true, eyeFrame: '#b45309', eyeBall: '#7c2d12',
            bodyShape: 'diamond', eyeFrameShape: 'square', eyeBallShape: 'diamond',
            frame: { style: 'bottom', color: '#b45309', textColor: '#fffbeb' },
        },
    },
    {
        id: 'mono-dots',
        labelKey: 'preset_mono_dots',
        style: {
            colorDark: '#111827', colorLight: '#ffffff', gradientEnabled: false, customEyes: false,
            bodyShape: 'dots', eyeFrameShape: 'rounded', eyeBallShape: 'circle',
            frame: { style: 'none' },
        },
    },
    {
        id: 'cherry',
        labelKey: 'preset_cherry',
        style: {
            colorDark: '#b91c1c', colorLight: '#ffffff', gradientEnabled: false,
            customEyes: true, eyeFrame: '#111827', eyeBall: '#b91c1c',
            bodyShape: 'rounded', eyeFrameShape: 'circle', eyeBallShape: 'rounded',
            frame: { style: 'caption', color: '#b91c1c' },
        },
    },
];

export { qrPresets };
