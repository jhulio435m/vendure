import {randomUUID} from 'node:crypto';
import {LanguageCode, PaymentMethodHandler} from '@vendure/core';

/**
 * local: simulated ledger entries, settled immediately.
 * production: manual payment (Yape / transferencia / contra entrega). NOTHING is charged here:
 * payments stay Authorized until an admin confirms receipt and settles them in the dashboard.
 */
const isLocal = () => process.env.APP_ENV === 'local';
export const multivendorPaymentMethodHandler = new PaymentMethodHandler({
    code: 'mv-connect-payment-method',
    description: [{languageCode: LanguageCode.es, value: 'Pago manual (Yape / transferencia / contra entrega); en local, simulado'}],
    args: {},
    createPayment: async (_ctx, order, amount, _args, metadata) => isLocal()
        ? {amount, state: 'Settled', transactionId: `LOCAL-${randomUUID()}`, metadata: {...metadata, simulated: true, orderType: order.type}}
        : {amount, state: 'Authorized', transactionId: `MANUAL-${randomUUID()}`, metadata: {...metadata, manual: true, orderType: order.type}},
    // Admin confirms the money arrived (Yape/transferencia) before settling.
    settlePayment: async () => ({success: true}),
    // Records the refund; the money itself must be returned manually.
    createRefund: async () => ({
        state: 'Settled',
        transactionId: `${isLocal() ? 'LOCAL' : 'MANUAL'}-REFUND-${randomUUID()}`,
        metadata: isLocal() ? {simulated: true} : {manual: true},
    }),
});
