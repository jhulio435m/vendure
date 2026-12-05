import { Logger, PermissionDefinition } from '@vendure/core';

export const manageContentPermission = new PermissionDefinition({
    name: 'ManageContent',
    description: 'Editar los textos, las páginas informativas y las páginas del constructor visual de la propia tienda',
});

const loggerCtx = 'ContentPlugin';

/**
 * Pide al storefront que descarte su caché de contenido (POST /api/revalidate). Si falla solo se
 * registra: lo guardado ya está en la base y el storefront lo mostrará al expirar su caché.
 */
export async function revalidateStorefront() {
    const secret = process.env.REVALIDATION_SECRET;
    const url = `${(process.env.STOREFRONT_URL || 'http://localhost:3101').replace(/\/$/, '')}/api/revalidate`;
    if (!secret) {
        Logger.warn('REVALIDATION_SECRET no está definido: el storefront tardará en mostrar el contenido nuevo', loggerCtx);
        return;
    }
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'content-type': 'application/json', authorization: `Bearer ${secret}` },
            body: JSON.stringify({ tags: ['cms', 'footer'] }),
            signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) Logger.warn(`Revalidación del storefront respondió ${response.status}`, loggerCtx);
        else Logger.verbose('Caché de contenido del storefront revalidada', loggerCtx);
    } catch (error) {
        Logger.warn(`No se pudo revalidar el storefront (${url}): ${(error as Error).message}`, loggerCtx);
    }
}
