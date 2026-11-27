// Ilustraciones de muestra para el catálogo de Angibell Creaciones.
// Son dibujos planos, no fotos: se reemplazan desde el panel cuando haya fotografías reales.
const PAPER = {
    mantequilla: '#FFEEBB',
    rosa: '#F4C6D7',
    celeste: '#CCE7F2',
    menta: '#B8E6D5',
};
const INK = '#4A2A45';

const stitch = (d, color = INK, width = 5) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="14 12" opacity="0.55"/>`;
const button = (x, y, color) =>
    `<circle cx="${x}" cy="${y}" r="13" fill="${color}"/><circle cx="${x - 4}" cy="${y}" r="2.4" fill="${INK}" opacity="0.5"/><circle cx="${x + 4}" cy="${y}" r="2.4" fill="${INK}" opacity="0.5"/>`;

const DRESS = 'M340 200 Q400 270 460 200 L512 214 Q545 250 532 295 L478 300 L466 420 Q560 600 632 812 Q400 880 168 812 Q240 600 334 420 L322 300 L268 295 Q255 250 288 214 Z';
const GOWN = 'M345 150 Q400 205 455 150 L505 162 Q540 195 528 240 L474 246 L464 330 Q545 600 590 890 Q400 930 210 890 Q255 600 336 330 L326 246 L272 240 Q260 195 295 162 Z';
const JACKET = 'M330 170 L400 230 L470 170 L560 205 Q590 215 598 250 L640 520 L575 535 L552 330 L548 600 L252 600 L248 330 L225 535 L160 520 L202 250 Q210 215 240 205 Z';
const TROUSERS = 'M262 590 L538 590 L560 900 L430 900 L400 680 L370 900 L240 900 Z';
const SHIRT = 'M320 190 L400 240 L480 190 L590 240 L650 400 L565 430 L545 340 L545 800 L255 800 L255 340 L235 430 L150 400 L210 240 Z';
const JEANS = 'M250 160 L550 160 L590 880 L440 880 L400 420 L360 880 L210 880 Z';
const BOW = 'M400 470 L250 380 Q222 500 250 620 L400 530 L550 620 Q578 500 550 380 Z';

const garments = {
    dress: ({fill, accent, light}) => `
        <path d="${DRESS}" fill="${fill}"/>
        <path d="M334 420 Q400 452 466 420 L470 398 Q400 428 330 398 Z" fill="${accent}"/>
        <path d="M400 432 L350 404 Q338 432 350 462 Z M400 432 L450 404 Q462 432 450 462 Z" fill="${accent}"/>
        <circle cx="400" cy="432" r="13" fill="${light}"/>
        ${stitch('M200 778 Q400 842 600 778')}
        ${stitch('M352 226 Q400 282 448 226', INK, 4)}`,
    gown: ({fill, accent, light}) => `
        <path d="${GOWN}" fill="${fill}"/>
        <path d="M336 330 Q400 356 464 330 L462 310 Q400 334 338 310 Z" fill="${accent}"/>
        ${stitch('M238 846 Q400 884 562 846')}
        ${stitch('M262 760 Q400 796 538 760', accent, 6)}
        ${stitch('M286 674 Q400 706 514 674', accent, 6)}
        <path d="M400 345 L372 328 Q364 345 372 362 Z M400 345 L428 328 Q436 345 428 362 Z" fill="${light}"/>
        ${stitch('M356 172 Q400 214 444 172', INK, 4)}`,
    suit: ({fill, accent, light}) => `
        <path d="${TROUSERS}" fill="${accent}"/>
        <path d="${JACKET}" fill="${fill}"/>
        <path d="M352 188 L400 330 L448 188 L400 230 Z" fill="${light}"/>
        <path d="M330 170 L352 188 L400 330 L372 350 L300 232 Z M470 170 L448 188 L400 330 L428 350 L500 232 Z" fill="${accent}"/>
        <path d="M400 246 L366 226 Q358 246 366 266 Z M400 246 L434 226 Q442 246 434 266 Z" fill="${INK}"/>
        ${button(400, 410, light)}${button(400, 480, light)}
        ${stitch('M300 520 L360 520')}${stitch('M440 520 L500 520')}`,
    shirt: ({fill, accent, light}) => `
        <path d="${SHIRT}" fill="${fill}"/>
        <path d="M320 190 L400 240 L362 300 L300 222 Z M480 190 L400 240 L438 300 L500 222 Z" fill="${light}"/>
        ${stitch('M400 250 L400 790')}
        ${button(400, 340, accent)}${button(400, 440, accent)}${button(400, 540, accent)}${button(400, 640, accent)}
        <path d="M455 380 L520 380 L520 450 Q487 470 455 450 Z" fill="${light}" opacity="0.7"/>`,
    polo: ({fill, accent, light}) => `
        <path d="${SHIRT}" fill="${fill}"/>
        <path d="M255 430 L545 430 L545 500 L255 500 Z" fill="${accent}"/>
        <path d="M320 190 L400 240 L372 290 L306 218 Z M480 190 L400 240 L428 290 L494 218 Z" fill="${light}"/>
        ${stitch('M400 248 L400 380')}
        ${button(400, 300, light)}${button(400, 352, light)}
        ${stitch('M270 770 L530 770')}`,
    jeans: ({fill, accent, light}) => `
        <path d="${JEANS}" fill="${fill}"/>
        <path d="M250 160 L550 160 L554 212 L246 212 Z" fill="${accent}"/>
        ${stitch('M270 240 Q290 320 350 318', light)}${stitch('M530 240 Q510 320 450 318', light)}
        ${stitch('M400 222 L400 400', light)}
        ${stitch('M236 840 L366 840', light)}${stitch('M434 840 L574 840', light)}
        ${button(400, 186, light)}`,
    set: ({fill, accent, light}) => `
        <g transform="translate(140 40) scale(0.65)">
            <path d="${SHIRT}" fill="${fill}"/>
            <path d="M320 190 L400 240 L372 290 L306 218 Z M480 190 L400 240 L428 290 L494 218 Z" fill="${light}"/>
            <path d="M330 420 L470 420 L470 560 Q400 600 330 560 Z" fill="${light}" opacity="0.75"/>
        </g>
        <path d="M270 600 L530 600 L560 880 L420 880 L400 740 L380 880 L240 880 Z" fill="${accent}"/>
        <path d="M270 600 L530 600 L534 646 L266 646 Z" fill="${fill}"/>
        ${stitch('M262 846 L374 846', light)}${stitch('M426 846 L550 846', light)}`,
    bowtie: ({fill, accent, light}) => `
        <path d="M150 500 Q400 430 650 500" fill="none" stroke="${accent}" stroke-width="26" stroke-linecap="round"/>
        <path d="${BOW}" fill="${fill}"/>
        <rect x="358" y="440" width="84" height="120" rx="26" fill="${accent}"/>
        ${stitch('M278 420 Q262 500 278 580', light)}${stitch('M522 420 Q538 500 522 580', light)}`,
    hairbow: ({fill, accent, light}) => `
        <path d="M400 500 L318 830 L372 800 L400 850 L428 800 L482 830 Z" fill="${accent}"/>
        <g transform="translate(0 -60)">
            <path d="${BOW}" fill="${fill}"/>
            <rect x="358" y="440" width="84" height="120" rx="26" fill="${accent}"/>
            ${stitch('M278 420 Q262 500 278 580', light)}${stitch('M522 420 Q538 500 522 580', light)}
        </g>
        <circle cx="400" cy="440" r="15" fill="${light}"/>`,
    suspenders: ({fill, accent, light}) => `
        <path d="M250 140 L400 560 L550 140" fill="none" stroke="${fill}" stroke-width="58" stroke-linejoin="round"/>
        <path d="M400 560 L400 820" fill="none" stroke="${fill}" stroke-width="58"/>
        ${stitch('M250 150 L400 560 L550 150', light, 4)}${stitch('M400 580 L400 800', light, 4)}
        <rect x="350" y="520" width="100" height="84" rx="14" fill="${accent}"/>
        <rect x="214" y="96" width="72" height="72" rx="12" fill="${accent}"/>
        <rect x="514" y="96" width="72" height="72" rx="12" fill="${accent}"/>
        <rect x="364" y="800" width="72" height="72" rx="12" fill="${accent}"/>`,
};

export function garmentSvg({kind, paper, fill, accent, light = '#FFFFFF'}) {
    const ground = PAPER[paper];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="1000" height="1250">
    <defs><pattern id="g" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke="#FFFFFF" stroke-width="2" opacity="0.6"/></pattern></defs>
    <rect width="800" height="1000" fill="${ground}"/>
    <rect width="800" height="1000" fill="url(#g)"/>
    <ellipse cx="400" cy="930" rx="230" ry="20" fill="${INK}" opacity="0.07"/>
    ${garments[kind]({fill, accent, light})}
</svg>`;
}
