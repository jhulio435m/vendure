import {useEffect, useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {
    api,
    AssetPickerDialog,
    Badge,
    Button,
    ConfirmDialog,
    defineDashboardExtension,
    Input,
    Label,
    Link,
    NativeSelect,
    NativeSelectOption,
    Page,
    PageBlock,
    PageLayout,
    PageTitle,
    PermissionGuard,
    Switch,
    Textarea,
    toast,
    useNavigate,
} from '@vendure/dashboard';
import {graphql, type VariablesOf} from '@/gql';
import {FileTextIcon} from 'lucide-react';
import {CONTENT_SECTIONS, DEFAULTS_ES, type ContentField} from '../fields';

const PERMISSION = 'ManageContent';

const LANGUAGE_NAMES: Record<string, string> = {es: 'Español', en: 'Inglés', de: 'Alemán', qu: 'Quechua'};
const languageName = (code: string) => LANGUAGE_NAMES[code] ?? code;

const channelLanguagesQuery = graphql(`
    query ContentChannelLanguages {
        activeChannel {
            id
            defaultLanguageCode
            availableLanguageCodes
        }
    }
`);

const siteContentQuery = graphql(`
    query SiteContent($languageCode: LanguageCode) {
        siteContent(languageCode: $languageCode) {
            languageCode
            fields
            images {
                key
                asset {
                    id
                    preview
                }
            }
        }
    }
`);

const updateSiteContentMutation = graphql(`
    mutation UpdateSiteContent($input: UpdateSiteContentInput!) {
        updateSiteContent(input: $input) {
            languageCode
            fields
            images {
                key
                asset {
                    id
                    preview
                }
            }
        }
    }
`);

const contentPagesQuery = graphql(`
    query ContentPages {
        contentPages {
            id
            languageCode
            slug
            title
            enabled
            position
            updatedAt
        }
    }
`);

const contentPageQuery = graphql(`
    query ContentPage($id: ID!) {
        contentPage(id: $id) {
            id
            languageCode
            slug
            title
            body
            enabled
            position
        }
    }
`);

const createContentPageMutation = graphql(`
    mutation CreateContentPage($input: CreateContentPageInput!) {
        createContentPage(input: $input) {
            id
        }
    }
`);

const updateContentPageMutation = graphql(`
    mutation UpdateContentPage($input: UpdateContentPageInput!) {
        updateContentPage(input: $input) {
            id
        }
    }
`);

const deleteContentPageMutation = graphql(`
    mutation DeleteContentPage($id: ID!) {
        deleteContentPage(id: $id)
    }
`);

function useChannelLanguages() {
    const {data} = useQuery({queryKey: ['content-channel-languages'], queryFn: () => api.query(channelLanguagesQuery)});
    const channel = data?.activeChannel;
    return {
        defaultLanguage: (channel?.defaultLanguageCode as string | undefined) ?? 'es',
        languages: (channel?.availableLanguageCodes as string[] | undefined) ?? ['es'],
    };
}

function LanguagePicker({value, onChange, languages}: {value: string; onChange: (code: string) => void; languages: string[]}) {
    if (languages.length < 2) return null;
    return (
        <div className="flex items-center gap-2">
            <Label htmlFor="content-language">Idioma</Label>
            <NativeSelect id="content-language" value={value} onChange={event => onChange(event.target.value)}>
                {languages.map(code => (
                    <NativeSelectOption key={code} value={code}>
                        {languageName(code)}
                    </NativeSelectOption>
                ))}
            </NativeSelect>
        </div>
    );
}

type Image = {id: string; preview: string};

function ImageField({field, image, onChange}: {field: ContentField; image: Image | null; onChange: (image: Image | null) => void}) {
    const [open, setOpen] = useState(false);
    return (
        <div className="flex items-start gap-4">
            <div className="size-32 shrink-0 overflow-hidden rounded-md border bg-muted flex items-center justify-center">
                {image ? (
                    <img src={`${image.preview}?preset=small`} alt="" className="size-full object-cover" />
                ) : (
                    <span className="px-3 text-center text-xs text-muted-foreground">Sin imagen</span>
                )}
            </div>
            <div className="grid gap-2">
                <Button type="button" variant="outline" onClick={() => setOpen(true)}>
                    {image ? 'Cambiar imagen' : 'Elegir imagen'}
                </Button>
                {image && (
                    <Button type="button" variant="ghost" onClick={() => onChange(null)}>
                        Quitar imagen
                    </Button>
                )}
            </div>
            <AssetPickerDialog
                open={open}
                onClose={() => setOpen(false)}
                multiSelect={false}
                title={field.label}
                onSelect={assets => {
                    const asset = assets[0];
                    if (asset) onChange({id: asset.id, preview: asset.preview});
                    setOpen(false);
                }}
            />
        </div>
    );
}

/** Formulario de los textos de inicio, agrupado por sección. Un campo vacío deja el texto original. */
function HomeContentForm() {
    const queryClient = useQueryClient();
    const {defaultLanguage, languages} = useChannelLanguages();
    const [language, setLanguage] = useState<string | null>(null);
    const languageCode = language ?? defaultLanguage;
    const queryKey = ['site-content', languageCode];
    const {data, isLoading} = useQuery({queryKey, queryFn: () => api.query(siteContentQuery, {languageCode: languageCode as any})});
    const [values, setValues] = useState<Record<string, string>>({});
    const [images, setImages] = useState<Record<string, Image | null>>({});

    useEffect(() => {
        const content = data?.siteContent;
        if (!content) return;
        setValues({...(content.fields as Record<string, string>)});
        setImages(Object.fromEntries(content.images.map(image => [image.key, image.asset])));
    }, [data]);

    const save = useMutation({
        mutationFn: () => {
            const fields: Record<string, string> = {...values};
            for (const section of CONTENT_SECTIONS) {
                for (const field of section.fields) {
                    if (field.type === 'image') fields[field.key] = images[field.key]?.id ?? '';
                }
            }
            return api.mutate(updateSiteContentMutation, {input: {languageCode: languageCode as any, fields}});
        },
        onSuccess: result => {
            queryClient.setQueryData(queryKey, result);
            toast.success('Contenido guardado. La tienda se actualiza en unos segundos.');
        },
        onError: (error: Error) => toast.error(error.message),
    });

    const set = (key: string, value: string) => setValues(current => ({...current, [key]: value}));

    // PageLayout solo reconoce PageBlock como hijos directos: nada de <form> envolviendo los bloques.
    return (
        <PageLayout>
            <PageBlock column="main" blockId="content-intro">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <p className="text-sm text-muted-foreground max-w-2xl">
                        Cambia aquí los textos de la página de inicio de tu tienda. Si dejas un campo vacío, se muestra el
                        texto que la tienda muestra hoy (el que aparece en gris dentro del campo).
                    </p>
                    <div className="flex items-center gap-4">
                        <LanguagePicker value={languageCode} onChange={setLanguage} languages={languages} />
                        <Button type="button" onClick={() => save.mutate()} disabled={save.isPending || isLoading}>
                            {save.isPending ? 'Guardando…' : 'Guardar cambios'}
                        </Button>
                    </div>
                </div>
            </PageBlock>
            {isLoading ? (
                <PageBlock column="main" blockId="content-loading">
                    <p className="text-sm text-muted-foreground">Cargando…</p>
                </PageBlock>
            ) : (
                CONTENT_SECTIONS.map(section => (
                    <PageBlock key={section.id} column="main" blockId={`content-${section.id}`} title={section.title} description={section.description}>
                        <div className="grid gap-5 max-w-2xl">
                            {section.fields.map(field => {
                                const id = `content-${field.key}`;
                                return (
                                    <div key={field.key} className="grid gap-2">
                                        <Label htmlFor={id}>{field.label}</Label>
                                        {field.type === 'image' ? (
                                            <ImageField
                                                field={field}
                                                image={images[field.key] ?? null}
                                                onChange={image => setImages(current => ({...current, [field.key]: image}))}
                                            />
                                        ) : field.type === 'text' ? (
                                            <Input
                                                id={id}
                                                placeholder={languageCode === 'es' ? DEFAULTS_ES[field.key] : undefined}
                                                value={values[field.key] ?? ''}
                                                onChange={event => set(field.key, event.target.value)}
                                            />
                                        ) : (
                                            <Textarea
                                                id={id}
                                                rows={field.type === 'lines' ? 4 : 3}
                                                placeholder={languageCode === 'es' ? DEFAULTS_ES[field.key] : undefined}
                                                value={values[field.key] ?? ''}
                                                onChange={event => set(field.key, event.target.value)}
                                            />
                                        )}
                                        {field.hint && <p className="text-xs text-muted-foreground">{field.hint}</p>}
                                    </div>
                                );
                            })}
                        </div>
                    </PageBlock>
                ))
            )}
            {!isLoading && (
                <PageBlock column="main" blockId="content-save" layout="bare">
                    <Button type="button" onClick={() => save.mutate()} disabled={save.isPending}>
                        {save.isPending ? 'Guardando…' : 'Guardar cambios'}
                    </Button>
                </PageBlock>
            )}
        </PageLayout>
    );
}

function PagesList() {
    const navigate = useNavigate();
    const {data, isLoading} = useQuery({queryKey: ['content-pages'], queryFn: () => api.query(contentPagesQuery)});
    const pages = data?.contentPages ?? [];
    return (
        <div className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-muted-foreground max-w-2xl">
                    Páginas informativas como «Cambios y devoluciones» o «Preguntas frecuentes». Las páginas publicadas
                    aparecen como enlaces al pie de la tienda, en el orden indicado.
                </p>
                <Button type="button" onClick={() => navigate({to: '/contenido/paginas/$id', params: {id: 'nueva'}})}>
                    Nueva página
                </Button>
            </div>
            {isLoading ? (
                <p className="text-sm text-muted-foreground">Cargando…</p>
            ) : pages.length === 0 ? (
                <p className="text-sm text-muted-foreground">Todavía no hay páginas.</p>
            ) : (
                <table className="w-full text-sm">
                    <thead>
                        <tr className="border-b text-left text-muted-foreground">
                            <th className="py-2 pr-3 font-medium">Título</th>
                            <th className="py-2 pr-3 font-medium">Dirección</th>
                            <th className="py-2 pr-3 font-medium">Idioma</th>
                            <th className="py-2 pr-3 font-medium">Orden</th>
                            <th className="py-2 font-medium">Estado</th>
                        </tr>
                    </thead>
                    <tbody>
                        {pages.map(page => (
                            <tr key={page.id} className="border-b last:border-0">
                                <td className="py-2 pr-3">
                                    <Link to="/contenido/paginas/$id" params={{id: String(page.id)}} className="font-medium hover:underline">
                                        {page.title}
                                    </Link>
                                </td>
                                <td className="py-2 pr-3 font-mono text-xs">/info/{page.slug}</td>
                                <td className="py-2 pr-3">{languageName(page.languageCode)}</td>
                                <td className="py-2 pr-3">{page.position}</td>
                                <td className="py-2">
                                    {page.enabled ? <Badge>Publicada</Badge> : <Badge variant="outline">Borrador</Badge>}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}

const slugify = (text: string) =>
    text
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80);

function PageEditor({id}: {id: string}) {
    const isNew = id === 'nueva';
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const {defaultLanguage, languages} = useChannelLanguages();
    const {data, isLoading} = useQuery({
        queryKey: ['content-page', id],
        queryFn: () => api.query(contentPageQuery, {id}),
        enabled: !isNew,
    });
    const [form, setForm] = useState({title: '', slug: '', body: '', enabled: false, position: '0', languageCode: ''});
    const [slugTouched, setSlugTouched] = useState(!isNew);

    useEffect(() => {
        const page = data?.contentPage;
        if (!page) return;
        setForm({
            title: page.title,
            slug: page.slug,
            body: page.body,
            enabled: page.enabled,
            position: String(page.position),
            languageCode: page.languageCode,
        });
    }, [data]);

    const languageCode = form.languageCode || defaultLanguage;
    const set = (patch: Partial<typeof form>) => setForm(current => ({...current, ...patch}));

    const save = useMutation({
        mutationFn: async () => {
            const input: VariablesOf<typeof createContentPageMutation>['input'] = {
                title: form.title,
                slug: form.slug,
                body: form.body,
                enabled: form.enabled,
                position: Number(form.position) || 0,
                languageCode: languageCode as any,
            };
            if (isNew) return (await api.mutate(createContentPageMutation, {input})).createContentPage.id;
            return (await api.mutate(updateContentPageMutation, {input: {...input, id}})).updateContentPage.id;
        },
        onSuccess: savedId => {
            queryClient.invalidateQueries({queryKey: ['content-pages']});
            queryClient.invalidateQueries({queryKey: ['content-page', String(savedId)]});
            toast.success(form.enabled ? 'Página guardada y publicada.' : 'Página guardada como borrador.');
            if (isNew) navigate({to: '/contenido/paginas/$id', params: {id: String(savedId)}});
        },
        onError: (error: Error) => toast.error(error.message),
    });

    const remove = useMutation({
        mutationFn: () => api.mutate(deleteContentPageMutation, {id}),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: ['content-pages']});
            toast.success('Página eliminada.');
            navigate({to: '/contenido/paginas'});
        },
        onError: (error: Error) => toast.error(error.message),
    });

    if (!isNew && isLoading) return <p className="text-sm text-muted-foreground">Cargando…</p>;
    if (!isNew && !data?.contentPage) return <p className="text-sm text-muted-foreground">Esta página no existe.</p>;

    return (
        <form
            className="grid gap-6 max-w-3xl"
            onSubmit={event => {
                event.preventDefault();
                save.mutate();
            }}
        >
            <div className="grid gap-2">
                <Label htmlFor="page-title">Título</Label>
                <Input
                    id="page-title"
                    maxLength={120}
                    value={form.title}
                    onChange={event => set({title: event.target.value, ...(slugTouched ? {} : {slug: slugify(event.target.value)})})}
                />
            </div>
            <div className="grid gap-2">
                <Label htmlFor="page-slug">Dirección de la página</Label>
                <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">/info/</span>
                    <Input
                        id="page-slug"
                        maxLength={80}
                        value={form.slug}
                        onChange={event => {
                            setSlugTouched(true);
                            set({slug: event.target.value});
                        }}
                    />
                </div>
                <p className="text-xs text-muted-foreground">Letras minúsculas sin tildes, números y guiones. Ej.: cambios-y-devoluciones</p>
            </div>
            <div className="grid gap-2">
                <Label htmlFor="page-body">Texto</Label>
                <Textarea id="page-body" rows={18} value={form.body} onChange={event => set({body: event.target.value})} />
                <p className="text-xs text-muted-foreground">
                    Deja una línea en blanco entre párrafos. Formatos: <code>## Subtítulo</code>, <code>**negrita**</code>,{' '}
                    <code>*cursiva*</code>, <code>- elemento de lista</code>, <code>1. paso numerado</code>,{' '}
                    <code>[texto del enlace](https://…)</code>.
                </p>
            </div>
            <div className="flex flex-wrap items-end gap-6">
                <div className="flex items-center gap-2">
                    <Switch id="page-enabled" checked={form.enabled} onCheckedChange={checked => set({enabled: checked})} />
                    <Label htmlFor="page-enabled">Publicada (visible en la tienda)</Label>
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="page-position">Orden en el pie de página</Label>
                    <Input id="page-position" type="number" className="w-24" value={form.position} onChange={event => set({position: event.target.value})} />
                </div>
                <LanguagePicker value={languageCode} onChange={code => set({languageCode: code})} languages={languages} />
            </div>
            <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={save.isPending}>
                    {save.isPending ? 'Guardando…' : 'Guardar'}
                </Button>
                <Button type="button" variant="outline" onClick={() => navigate({to: '/contenido/paginas'})}>
                    Volver
                </Button>
                {!isNew && (
                    <ConfirmDialog
                        title="¿Eliminar esta página?"
                        description="Desaparece de la tienda y no se puede recuperar. Si solo quieres ocultarla, desactiva «Publicada»."
                        confirmLabel="Eliminar"
                        cancelLabel="Cancelar"
                        variant="destructive"
                        onConfirm={() => remove.mutateAsync().then(() => undefined)}
                    >
                        <Button type="button" variant="destructive" className="ml-auto">
                            Eliminar
                        </Button>
                    </ConfirmDialog>
                )}
            </div>
        </form>
    );
}

const builderEditorUrlQuery = graphql(`
    query BuilderEditorUrl {
        builderEditorUrl
        builderPages {
            id
            slug
            title
            publishedAt
            hasUnpublishedChanges
        }
    }
`);

/**
 * Abre el editor visual del storefront con la sesión de este panel: el token va en el #fragmento
 * (no se envía a ningún servidor ni queda en los registros) y el editor lo quita de la barra al cargar.
 */
function VisualEditorLauncher() {
    const {data, isLoading} = useQuery({queryKey: ['builder-editor-url'], queryFn: () => api.query(builderEditorUrlQuery)});
    const [missingSession, setMissingSession] = useState(false);
    const open = () => {
        const token = localStorage.getItem('vendure-session-token');
        const channel = localStorage.getItem('vendure-selected-channel-token');
        if (!data?.builderEditorUrl || !token || !channel) {
            setMissingSession(true);
            return;
        }
        window.open(`${data.builderEditorUrl}#token=${encodeURIComponent(token)}&channel=${encodeURIComponent(channel)}`, '_blank', 'noopener');
    };
    const pages = data?.builderPages ?? [];
    return (
        <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
                Arma la página de inicio y páginas especiales (campañas, temporadas) arrastrando bloques: portada, productos, colecciones,
                textos, fotos y botón de WhatsApp. Los cambios se guardan como borrador y solo se ven en la tienda al pulsar «Publicar».
            </p>
            <div>
                <Button onClick={open} disabled={isLoading}>
                    Abrir editor visual
                </Button>
            </div>
            {missingSession && <p className="text-sm text-destructive">No se encontró la sesión del panel. Vuelve a iniciar sesión e inténtalo otra vez.</p>}
            {pages.length > 0 && (
                <ul className="divide-y rounded-md border text-sm">
                    {pages.map(page => (
                        <li key={page.id} className="flex items-center justify-between gap-4 px-3 py-2">
                            <span>{page.slug ? page.title : 'Inicio'}</span>
                            <Badge variant={page.publishedAt ? (page.hasUnpublishedChanges ? 'warning' : 'success') : 'outline'}>
                                {page.publishedAt ? (page.hasUnpublishedChanges ? 'Cambios sin publicar' : 'Publicada') : 'Borrador'}
                            </Badge>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

defineDashboardExtension({
    navSections: [{id: 'contenido', title: 'Contenido', icon: FileTextIcon, placement: 'top', order: 360}],
    routes: [
        {
            path: '/contenido/editor',
            navMenuItem: {sectionId: 'contenido', id: 'contenido-editor', url: '/contenido/editor', title: 'Editor visual', requiresPermission: PERMISSION},
            loader: () => ({breadcrumb: 'Contenido · Editor visual'}),
            component: () => (
                <Page pageId="contenido-editor">
                    <PageTitle>Editor visual de la tienda</PageTitle>
                    <PermissionGuard requires={[PERMISSION]}>
                        <PageLayout>
                            <PageBlock column="main" blockId="builder-launcher">
                                <VisualEditorLauncher />
                            </PageBlock>
                        </PageLayout>
                    </PermissionGuard>
                </Page>
            ),
        },
        {
            path: '/contenido/inicio',
            navMenuItem: {sectionId: 'contenido', id: 'contenido-inicio', url: '/contenido/inicio', title: 'Inicio', requiresPermission: PERMISSION},
            loader: () => ({breadcrumb: 'Contenido · Inicio'}),
            component: () => (
                <Page pageId="contenido-inicio">
                    <PageTitle>Textos de la página de inicio</PageTitle>
                    <PermissionGuard requires={[PERMISSION]}>
                        <HomeContentForm />
                    </PermissionGuard>
                </Page>
            ),
        },
        {
            path: '/contenido/paginas',
            navMenuItem: {sectionId: 'contenido', id: 'contenido-paginas', url: '/contenido/paginas', title: 'Páginas', requiresPermission: PERMISSION},
            loader: () => ({breadcrumb: 'Contenido · Páginas'}),
            component: () => (
                <Page pageId="contenido-paginas">
                    <PageTitle>Páginas informativas</PageTitle>
                    <PermissionGuard requires={[PERMISSION]}>
                        <PageLayout>
                            <PageBlock column="main" blockId="content-pages">
                                <PagesList />
                            </PageBlock>
                        </PageLayout>
                    </PermissionGuard>
                </Page>
            ),
        },
        {
            path: '/contenido/paginas/$id',
            loader: ({params}: {params: {id: string}}) => ({
                breadcrumb: [{path: '/contenido/paginas', label: 'Páginas'}, params.id === 'nueva' ? 'Nueva página' : 'Editar página'],
            }),
            component: route => {
                const {id} = route.useParams() as {id: string};
                return (
                    <Page pageId="contenido-pagina">
                        <PageTitle>{id === 'nueva' ? 'Nueva página' : 'Editar página'}</PageTitle>
                        <PermissionGuard requires={[PERMISSION]}>
                            <PageLayout>
                                <PageBlock column="main" blockId="content-page-form">
                                    {/* key: al pasar de «nueva» a la recién creada se vuelve a cargar el formulario. */}
                                    <PageEditor key={id} id={id} />
                                </PageBlock>
                            </PageLayout>
                        </PermissionGuard>
                    </Page>
                );
            },
        },
    ],
});
