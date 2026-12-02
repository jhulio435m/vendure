import {useEffect, useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {
    api,
    AssetPickerDialog,
    Button,
    defineDashboardExtension,
    Input,
    Label,
    Page,
    PageBlock,
    PageLayout,
    PageTitle,
    PermissionGuard,
    toast,
} from '@vendure/dashboard';
import {graphql} from '@/gql';
import {WalletIcon} from 'lucide-react';

const PERMISSION = 'ManageYape';

const yapeSettingsQuery = graphql(`
    query YapeSettings {
        yapeSettings {
            phone
            holder
            qr {
                id
                preview
            }
        }
    }
`);

const updateYapeSettingsMutation = graphql(`
    mutation UpdateYapeSettings($input: UpdateYapeSettingsInput!) {
        updateYapeSettings(input: $input) {
            phone
            holder
            qr {
                id
                preview
            }
        }
    }
`);

function YapeForm() {
    const queryClient = useQueryClient();
    const {data, isLoading} = useQuery({queryKey: ['yape-settings'], queryFn: () => api.query(yapeSettingsQuery)});
    const [phone, setPhone] = useState('');
    const [holder, setHolder] = useState('');
    const [qr, setQr] = useState<{id: string; preview: string} | null>(null);
    const [pickerOpen, setPickerOpen] = useState(false);

    useEffect(() => {
        const settings = data?.yapeSettings;
        if (!settings) return;
        setPhone(settings.phone ?? '');
        setHolder(settings.holder ?? '');
        setQr(settings.qr ?? null);
    }, [data]);

    const save = useMutation({
        mutationFn: () => api.mutate(updateYapeSettingsMutation, {input: {phone: phone || null, holder: holder || null, qrAssetId: qr?.id ?? null}}),
        onSuccess: result => {
            queryClient.setQueryData(['yape-settings'], result);
            toast.success('Datos de Yape guardados. Ya se muestran en la tienda.');
        },
        onError: (error: Error) => toast.error(error.message),
    });

    if (isLoading) return <p className="text-sm text-muted-foreground">Cargando…</p>;

    return (
        <form
            className="grid gap-6 max-w-xl"
            onSubmit={event => {
                event.preventDefault();
                save.mutate();
            }}
        >
            <p className="text-sm text-muted-foreground">
                Estos datos se muestran a tus clientes al elegir el pago y en la confirmación del pedido, para que te
                paguen con Yape. Solo afectan a tu tienda.
            </p>

            <div className="grid gap-2">
                <Label htmlFor="yape-phone">Número de Yape</Label>
                <Input
                    id="yape-phone"
                    inputMode="tel"
                    placeholder="987654321"
                    value={phone}
                    onChange={event => setPhone(event.target.value)}
                />
                <p className="text-xs text-muted-foreground">9 dígitos, empieza con 9.</p>
            </div>

            <div className="grid gap-2">
                <Label htmlFor="yape-holder">Titular (como aparece en Yape)</Label>
                <Input
                    id="yape-holder"
                    placeholder="Angela B. Pérez"
                    maxLength={60}
                    value={holder}
                    onChange={event => setHolder(event.target.value)}
                />
            </div>

            <div className="grid gap-2">
                <Label>Código QR de Yape</Label>
                <div className="flex items-start gap-4">
                    <div className="size-40 shrink-0 overflow-hidden rounded-md border bg-muted flex items-center justify-center">
                        {qr ? (
                            <img src={`${qr.preview}?preset=small`} alt="QR de Yape" className="size-full object-contain" />
                        ) : (
                            <span className="px-3 text-center text-xs text-muted-foreground">Sin QR</span>
                        )}
                    </div>
                    <div className="grid gap-2">
                        <Button type="button" variant="outline" onClick={() => setPickerOpen(true)}>
                            {qr ? 'Cambiar QR' : 'Subir QR'}
                        </Button>
                        {qr && (
                            <Button type="button" variant="ghost" onClick={() => setQr(null)}>
                                Quitar QR
                            </Button>
                        )}
                        <p className="text-xs text-muted-foreground max-w-56">
                            En Yape: Menú → Mi QR → Descargar. Sube esa imagen.
                        </p>
                    </div>
                </div>
            </div>

            <div>
                <Button type="submit" disabled={save.isPending}>
                    {save.isPending ? 'Guardando…' : 'Guardar'}
                </Button>
            </div>

            <AssetPickerDialog
                open={pickerOpen}
                onClose={() => setPickerOpen(false)}
                multiSelect={false}
                title="Elige o sube tu QR de Yape"
                onSelect={assets => {
                    const asset = assets[0];
                    if (asset) setQr({id: asset.id, preview: asset.preview});
                    setPickerOpen(false);
                }}
            />
        </form>
    );
}

defineDashboardExtension({
    navSections: [{id: 'tienda', title: 'Mi tienda', icon: WalletIcon, placement: 'top', order: 350}],
    routes: [
        {
            path: '/pago-yape',
            navMenuItem: {sectionId: 'tienda', id: 'pago-yape', url: '/pago-yape', title: 'Pago con Yape', requiresPermission: PERMISSION},
            loader: () => ({breadcrumb: 'Pago con Yape'}),
            component: () => (
                <Page pageId="pago-yape">
                    <PageTitle>Pago con Yape</PageTitle>
                    <PermissionGuard requires={[PERMISSION]}>
                        <PageLayout>
                            <PageBlock column="main" blockId="yape-form">
                                <YapeForm />
                            </PageBlock>
                        </PageLayout>
                    </PermissionGuard>
                </Page>
            ),
        },
    ],
});
