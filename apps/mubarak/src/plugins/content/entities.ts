import { DeepPartial, LanguageCode, VendureEntity } from '@vendure/core';
import { Column, Entity, Index } from 'typeorm';

// Object.assign en el cuerpo y no super(input): con target ES2022 los campos de clase se inicializan
// después de super() y borrarían lo copiado por VendureEntity.

/** Textos e imágenes de la página de inicio de una tienda (canal) en un idioma. */
@Entity()
@Index(['channelId', 'languageCode'], { unique: true })
export class SiteContent extends VendureEntity {
    constructor(input?: DeepPartial<SiteContent>) {
        super();
        Object.assign(this, input);
    }

    @Column() channelId: string;

    @Column('varchar') languageCode: LanguageCode;

    /** Mapa plano clave → texto (las claves válidas están en fields.ts). Las imágenes guardan el id del Asset. */
    @Column('simple-json') fields: Record<string, string>;
}

/** Página informativa (envíos, cambios, preguntas frecuentes…) de una tienda en un idioma. Cuerpo en Markdown. */
@Entity()
@Index(['channelId', 'languageCode', 'slug'], { unique: true })
export class ContentPage extends VendureEntity {
    constructor(input?: DeepPartial<ContentPage>) {
        super();
        Object.assign(this, input);
    }

    @Column() channelId: string;

    @Column('varchar') languageCode: LanguageCode;

    @Column() slug: string;

    @Column() title: string;

    @Column('text') body: string;

    @Column({ default: false }) enabled: boolean;

    @Column({ default: 0 }) position: number;
}

/**
 * Página armada con el constructor visual (Puck) de una tienda en un idioma. `slug` vacío = inicio.
 * El editor guarda en `draft`; `published` es lo que ve el público y solo cambia al publicar.
 */
@Entity()
@Index(['channelId', 'languageCode', 'slug'], { unique: true })
export class BuilderPage extends VendureEntity {
    constructor(input?: DeepPartial<BuilderPage>) {
        super();
        Object.assign(this, input);
    }

    @Column() channelId: string;

    @Column('varchar') languageCode: LanguageCode;

    @Column({ default: '' }) slug: string;

    @Column() title: string;

    /** Datos de Puck (`{ root, content, zones }`) tal como los deja el editor. */
    @Column('simple-json') draft: Record<string, unknown>;

    @Column('simple-json', { nullable: true }) published: Record<string, unknown> | null;

    @Column({ type: Date, nullable: true }) publishedAt: Date | null;
}

/** Ajustes de diseño de una tienda (canal): por ahora, el tema predefinido elegido en el editor visual. */
@Entity()
@Index(['channelId'], { unique: true })
export class StoreDesign extends VendureEntity {
    constructor(input?: DeepPartial<StoreDesign>) {
        super();
        Object.assign(this, input);
    }

    @Column() channelId: string;

    /** Código del tema del storefront (angibell, boutique, mercado…). El storefront valida que exista. */
    @Column() theme: string;
}
