import React, { useState } from 'react';
import { Check, CreditCard, ShieldCheck, X } from 'lucide-react';
import type { PlanId, UserProfile } from '../types';

interface PlansBillingViewProps {
  user: UserProfile | null;
  currentPlan: PlanId;
  onUpgradePlan: (plan: PlanId, cardLast4: string) => Promise<void>;
  onRequestAuth: () => void;
}

interface PlanSpec {
  id: PlanId;
  name: string;
  audience: string;
  priceMonthly: string;
  limits: string[];
  ctaLabel: string;
}

const PLANS: PlanSpec[] = [
  {
    id: 'inicial',
    name: 'Inicial',
    audience: 'Para probar con tu propio negocio',
    priceMonthly: '0 €',
    limits: [
      '1 negocio guardado y análisis de URL',
      '20 publicaciones en 4 bloques',
      'Hasta 5 regeneraciones individuales con IA',
      'Calendario editorial y eventos Meta simulados',
    ],
    ctaLabel: 'Plan actual gratuito',
  },
  {
    id: 'negocio',
    name: 'Negocio',
    audience: 'Para pymes con publicación continua',
    priceMonthly: '29 €',
    limits: [
      'Hasta 3 negocios guardados en Firestore',
      'Regeneración ilimitada de piezas y bloques con motor Pro',
      'Calendario multi-marca y exportación',
      'Registro histórico completo para Meta API',
    ],
    ctaLabel: 'Elegir plan Negocio',
  },
  {
    id: 'agencia',
    name: 'AsExIA Agencia',
    audience: 'Para consultoras y equipos multi-cliente',
    priceMonthly: '79 €',
    limits: [
      'Hasta 25 negocios de clientes',
      'Consola avanzada AsExIA con auditoría',
      'Control de errores y reintentos por cliente',
      'Soporte prioritario para conexión Meta Graph API',
    ],
    ctaLabel: 'Elegir plan Agencia',
  },
];

export function PlansBillingView({
  user,
  currentPlan,
  onUpgradePlan,
  onRequestAuth,
}: PlansBillingViewProps) {
  const [checkoutPlan, setCheckoutPlan] = useState<PlanSpec | null>(null);
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [expiry, setExpiry] = useState('12/28');
  const [cvc, setCvc] = useState('123');
  const [processing, setProcessing] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  async function handleConfirmSimulatedPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!checkoutPlan) return;
    setProcessing(true);
    try {
      const last4 = cardNumber.replace(/\D/g, '').slice(-4) || '4242';
      await onUpgradePlan(checkoutPlan.id, last4);
      setSuccessMsg(`Plan ${checkoutPlan.name} activado (pago simulado registrado).`);
      setCheckoutPlan(null);
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-12 space-y-8">
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-medium text-slate-500">Tarifas BexIA · IVA incluido</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Elige el plan adaptado a tu volumen de marcas
        </h1>
        <p className="text-sm sm:text-base text-slate-600">
          En este prototipo el cambio de plan utiliza una pasarela de pago simulada: no se realiza ningún cargo bancario real.
        </p>
      </div>

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center gap-2.5">
          <Check className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {PLANS.map((plan) => {
          const isCurrent = currentPlan === plan.id;
          const isHighlighted = plan.id === 'negocio';
          return (
            <section
              key={plan.id}
              className={`rounded-2xl p-6 flex flex-col justify-between gap-6 border ${
                isHighlighted
                  ? 'bg-white border-blue-700'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">{plan.audience}</p>
                  <h2 className="text-xl font-bold text-slate-900 mt-1">{plan.name}</h2>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="text-3xl font-bold text-slate-900 tabular-nums">
                      {plan.priceMonthly}
                    </span>
                    <span className="text-sm text-slate-500">/ mes</span>
                  </div>
                </div>

                <ul className="space-y-2.5 text-sm text-slate-700 pt-2 border-t border-slate-100">
                  {plan.limits.map((lim) => (
                    <li key={lim} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{lim}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent}
                onClick={() => {
                  if (!user) {
                    onRequestAuth();
                    return;
                  }
                  setCheckoutPlan(plan);
                }}
                className={`w-full min-h-[48px] px-4 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer disabled:cursor-default ${
                  isCurrent
                    ? 'bg-slate-100 text-slate-600'
                    : isHighlighted
                      ? 'bg-blue-700 text-white hover:bg-blue-800'
                      : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
                }`}
              >
                {isCurrent ? 'Plan activo actualmente' : plan.ctaLabel}
              </button>
            </section>
          );
        })}
      </div>

      {/* Modal de pago simulado */}
      {checkoutPlan && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="simulated-checkout-title"
        >
          <form
            onSubmit={handleConfirmSimulatedPayment}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="simulated-checkout-title" className="text-lg font-bold text-slate-900">
                  Pago simulado · Plan {checkoutPlan.name}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Importe simulado: {checkoutPlan.priceMonthly} / mes
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                aria-label="Cerrar pasarela simulada"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-amber-800" aria-hidden="true" />
              <span>
                Simulación de entorno de pruebas. No introduzcas una tarjeta bancaria real.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tarjeta de prueba
              </label>
              <div className="relative">
                <CreditCard
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  required
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Caducidad</label>
                <input
                  type="text"
                  required
                  value={expiry}
                  onChange={(e) => setExpiry(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">CVC</label>
                <input
                  type="text"
                  required
                  value={cvc}
                  onChange={(e) => setCvc(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={processing}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              {processing ? 'Activando plan...' : `Confirmar activación simulada (${checkoutPlan.priceMonthly})`}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
