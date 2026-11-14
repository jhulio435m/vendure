import {randomUUID} from 'node:crypto';
import {LanguageCode, PaymentMethodHandler} from '@vendure/core';

/** Local test adapter: these ledger entries NEVER charge or transfer money. */
function assertLocal() {
    if (process.env.APP_ENV !== 'local') throw new Error('Simulated payments are disabled outside localhost development');
}
export const multivendorPaymentMethodHandler = new PaymentMethodHandler({
    code: 'mv-connect-payment-method',
    description: [{languageCode: LanguageCode.es, value: 'PRUEBA LOCAL — sin cobros ni transferencias reales'}],
    args: {},
    createPayment: async (_ctx, order, amount, _args, metadata) => {
        assertLocal();
        return {amount, state: 'Settled', transactionId: `LOCAL-${randomUUID()}`, metadata: {...metadata, simulated: true, orderType: order.type}};
    },
    settlePayment: async () => { assertLocal(); return {success: true}; },
    createRefund: async () => {
        assertLocal();
        return {state: 'Settled', transactionId: `LOCAL-REFUND-${randomUUID()}`, metadata: {simulated: true}};
    },
});
