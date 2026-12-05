/**
 * Campos editables del contenido de la página de inicio. Lo usan el backend (para validar qué se
 * guarda) y el panel (para dibujar el formulario). Las claves coinciden con las de los textos de la
 * tienda (`Home.*` y `Sizing.*` en los messages del storefront): un campo vacío deja el texto original.
 */
export type ContentFieldType = 'text' | 'textarea' | 'lines' | 'image';

export interface ContentField {
    key: string;
    label: string;
    type: ContentFieldType;
    hint?: string;
}

export interface ContentSection {
    id: string;
    title: string;
    description: string;
    fields: ContentField[];
}

const VALUES: Array<[string, string]> = [
    ['love', 'Amor maternal'],
    ['authenticity', 'Autenticidad'],
    ['comfort', 'Comodidad'],
    ['freedom', 'Libertad'],
    ['joy', 'Alegría'],
    ['trust', 'Confianza'],
];

const STEPS: Array<[string, string]> = [
    ['choose', 'Paso 1'],
    ['pickup', 'Paso 2'],
    ['collect', 'Paso 3'],
];

export const CONTENT_SECTIONS: ContentSection[] = [
    {
        id: 'hero',
        title: 'Portada',
        description: 'Lo primero que se ve al entrar a la tienda.',
        fields: [
            { key: 'hero.titleScript', label: 'Título en letra manuscrita', type: 'text' },
            { key: 'hero.title', label: 'Título principal', type: 'text' },
            { key: 'hero.subtitle', label: 'Texto de presentación', type: 'textarea' },
            { key: 'hero.ctaCatalog', label: 'Botón «ver catálogo»', type: 'text' },
            { key: 'hero.ctaSize', label: 'Botón «encontrar talla»', type: 'text' },
            { key: 'hero.facts.made', label: 'Dato breve 1', type: 'text' },
            { key: 'hero.facts.ages', label: 'Dato breve 2', type: 'text' },
            { key: 'hero.facts.pickup', label: 'Dato breve 3', type: 'text' },
        ],
    },
    {
        id: 'occasions',
        title: 'Colecciones',
        description: 'Encabezado de la sección de colecciones (las fotos y nombres salen del catálogo).',
        fields: [
            { key: 'occasions.title', label: 'Título', type: 'text' },
            { key: 'occasions.titleAccent', label: 'Palabra destacada del título', type: 'text' },
            { key: 'occasions.intro', label: 'Texto de introducción', type: 'textarea' },
            { key: 'occasions.view', label: 'Enlace «ver la colección»', type: 'text' },
        ],
    },
    {
        id: 'sizing',
        title: 'Guía de tallas',
        description: 'Textos de la sección «¿Qué talla le queda?». La tabla de medidas no cambia.',
        fields: [
            { key: 'sizing.title', label: 'Título', type: 'text' },
            { key: 'sizing.titleAccent', label: 'Palabra destacada del título', type: 'text' },
            { key: 'sizing.intro', label: 'Texto de introducción', type: 'textarea' },
            { key: 'sizing.empty', label: 'Mensaje cuando no hay prendas en una talla', type: 'textarea' },
            { key: 'sizing.notes', label: 'Notas bajo la tabla', type: 'lines', hint: 'Una nota por línea.' },
        ],
    },
    {
        id: 'story',
        title: 'Nuestra historia',
        description: 'La historia de la marca y sus valores.',
        fields: [
            { key: 'story.titleScript', label: 'Título en letra manuscrita', type: 'text' },
            { key: 'story.title', label: 'Título', type: 'text' },
            { key: 'story.p1', label: 'Párrafo 1', type: 'textarea' },
            { key: 'story.p2', label: 'Párrafo 2', type: 'textarea' },
            { key: 'story.p3', label: 'Párrafo final (en negrita)', type: 'textarea' },
            { key: 'story.image', label: 'Foto (opcional)', type: 'image', hint: 'Se muestra bajo la historia. Sin foto, la sección queda como está.' },
            { key: 'story.valuesTitle', label: 'Título de los valores', type: 'text' },
            ...VALUES.flatMap(([id, name]): ContentField[] => [
                { key: `story.values.${id}.name`, label: `Valor «${name}»: nombre`, type: 'text' },
                { key: `story.values.${id}.text`, label: `Valor «${name}»: descripción`, type: 'text' },
            ]),
        ],
    },
    {
        id: 'visit',
        title: 'Visítanos',
        description: 'Cómo comprar y recoger, y la dirección del stand.',
        fields: [
            { key: 'visit.title', label: 'Título', type: 'text' },
            { key: 'visit.titleAccent', label: 'Palabra destacada del título', type: 'text' },
            { key: 'store.stand', label: 'Stand', type: 'text' },
            { key: 'store.gallery', label: 'Galería', type: 'text' },
            { key: 'store.street', label: 'Dirección (calle y número)', type: 'text' },
            { key: 'store.city', label: 'Ciudad', type: 'text' },
            { key: 'visit.directions', label: 'Botón «cómo llegar»', type: 'text' },
            { key: 'visit.whatsapp', label: 'Botón de WhatsApp', type: 'text' },
            { key: 'visit.whatsappMessage', label: 'Mensaje que se escribe al abrir WhatsApp', type: 'textarea' },
            ...STEPS.flatMap(([id, name]): ContentField[] => [
                { key: `visit.steps.${id}.title`, label: `${name}: título`, type: 'text' },
                { key: `visit.steps.${id}.text`, label: `${name}: texto`, type: 'text' },
            ]),
            { key: 'visit.customTitle', label: 'Confección a medida: título', type: 'text' },
            { key: 'visit.customText', label: 'Confección a medida: texto', type: 'textarea' },
        ],
    },
    {
        id: 'seo',
        title: 'Google y redes sociales',
        description: 'Cómo aparece la tienda en Google y al compartir el enlace por WhatsApp o Facebook.',
        fields: [
            { key: 'pageTitle', label: 'Título en Google', type: 'text', hint: 'Se muestra después de «Angibell Creaciones —».' },
            { key: 'description', label: 'Descripción en Google', type: 'textarea', hint: 'Idealmente menos de 160 caracteres.' },
            { key: 'ogDescription', label: 'Descripción al compartir el enlace', type: 'textarea' },
            { key: 'seo.image', label: 'Imagen al compartir el enlace (opcional)', type: 'image' },
        ],
    },
];

export const CONTENT_FIELDS: ContentField[] = CONTENT_SECTIONS.flatMap(section => section.fields);

/** Largo máximo de cada texto: evita pegar por error documentos enteros en un campo. */
export const CONTENT_TEXT_MAX = 2000;

/**
 * Textos actuales de la tienda en español (copiados de los messages del storefront). El panel los muestra
 * en gris dentro de cada campo vacío para que la dueña sepa qué se ve hoy. Solo informativos.
 */
export const DEFAULTS_ES: Record<string, string> = {
    "hero.titleScript": "Creaciones únicas,",
    "hero.title": "para niños únicos.",
    "hero.subtitle": "Ropa infantil que confeccionamos en nuestro taller para el día a día y para sus momentos especiales: bautizo, primera comunión, cumpleaños y fiestas en familia.",
    "hero.ctaCatalog": "Ver toda la ropa",
    "hero.ctaSize": "Encontrar su talla",
    "hero.facts.made": "Confección propia",
    "hero.facts.ages": "De 0 a 14 años",
    "hero.facts.pickup": "Recojo en el stand 118",
    "occasions.title": "¿Qué estás",
    "occasions.titleAccent": "buscando?",
    "occasions.intro": "Ternos, vestidos de ceremonia, ropa para bebés y para todos los días, confeccionados en nuestro taller.",
    "occasions.view": "Ver la colección",
    "sizing.title": "¿Qué talla le queda?",
    "sizing.titleAccent": "mídelo aquí",
    "sizing.intro": "Las tallas como vienen en la etiqueta: en meses para bebés y en tallas pares desde el año. Elige una talla o escribe cuánto mide y te mostramos las prendas que tenemos en esa talla.",
    "sizing.empty": "Todavía no tenemos prendas listas en esta talla. Acércate al stand 118: también confeccionamos a medida.",
    "sizing.notes": "Medidas referenciales de tallas peruanas: cada niño crece a su ritmo, guíate primero por la estatura.\nSi está entre dos tallas, elige la mayor.\nTernos y vestidos de ceremonia: te ajustamos la basta y la cintura en el taller.",
    "story.titleScript": "Hecho con amor de mamá",
    "story.title": "Así nació Angibell",
    "story.p1": "Angibell Creaciones nació del amor más puro: el amor de una madre por su hija. Cuando Angelina Belén llegó a nuestras vidas, entendimos que cada niño merece sentirse especial, único e irrepetible.",
    "story.p2": "Detrás de cada vestido, cada terno y cada detalle hay una mamá que quiere ver brillar los ojos de su hijo cuando se mira al espejo. Por eso cada pieza se piensa, se ajusta y se confecciona para que se sienta cómodo siendo él mismo.",
    "story.p3": "No vendemos solo ropa: creamos recuerdos que se quedan en las fotos y en las historias de la familia.",
    "story.valuesTitle": "Lo que cosemos en cada prenda",
    "visit.title": "Compra en línea,",
    "visit.titleAccent": "recoge en el stand",
    "store.stand": "Stand 118",
    "store.gallery": "Galerías Mubarak",
    "store.street": "Calle Real 666",
    "store.city": "Huancayo",
    "visit.directions": "Cómo llegar",
    "visit.whatsapp": "Escríbenos por WhatsApp",
    "visit.whatsappMessage": "Hola, Angibell Creaciones. Quisiera hacer una consulta sobre una prenda.",
    "visit.customTitle": "¿Buscas algo que no ves aquí?",
    "visit.customText": "También confeccionamos a medida. Trae tu idea al stand y la creamos juntos.",
    "pageTitle": "Ropa infantil para el día a día y ocasiones especiales en Huancayo",
    "description": "Ropa y accesorios de confección propia para niñas y niños de 0 a 14 años: bautizo, primera comunión, fiesta y uso diario. Stand 118, Galerías Mubarak, Huancayo.",
    "ogDescription": "Creaciones únicas, para niños únicos. Ropa infantil de confección propia en Huancayo.",
    "story.values.love.name": "Amor maternal",
    "story.values.love.text": "Cada puntada lleva el cuidado de una madre vistiendo a su hija.",
    "story.values.authenticity.name": "Autenticidad",
    "story.values.authenticity.text": "Cada prenda cuenta una historia única.",
    "story.values.comfort.name": "Comodidad",
    "story.values.comfort.text": "Pensamos en su bienestar antes que en la tendencia.",
    "story.values.freedom.name": "Libertad",
    "story.values.freedom.text": "Elegancia que les deja jugar, correr y ser niños.",
    "story.values.joy.name": "Alegría",
    "story.values.joy.text": "Diseños que provocan sonrisas y ojos brillantes.",
    "story.values.trust.name": "Confianza",
    "story.values.trust.text": "Cumplimos lo que prometemos, con calidez y responsabilidad.",
    "visit.steps.choose.title": "Elige la prenda y su talla",
    "visit.steps.choose.text": "Usa la cinta de tallas si tienes dudas sobre cuál le queda.",
    "visit.steps.pickup.title": "Selecciona recojo en tienda",
    "visit.steps.pickup.text": "Al finalizar la compra, el recojo en el stand no tiene costo.",
    "visit.steps.collect.title": "Recógela en el stand 118",
    "visit.steps.collect.text": "Te la entregamos en Galerías Mubarak, en la Calle Real.",
};
