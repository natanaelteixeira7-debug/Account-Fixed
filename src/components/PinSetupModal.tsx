import { useState, type FormEvent } from 'react';
import { X, ShieldCheck } from 'lucide-react';
import { saveUserPin, clearUserPin } from '../lib/storage';

interface PinSetupModalProps {
  userId: string;
  hasPin: boolean;
  onClose: () => void;
  onPinUpdated: (enabled: boolean) => void;
}

export function PinSetupModal({
  userId,
  hasPin,
  onClose,
  onPinUpdated,
}: PinSetupModalProps) {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleDigitInput = (value: string, setter: (v: string) => void) => {
    const clean = value.replace(/\D/g, '').slice(0, 4);
    setter(clean);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (pin.length !== 4) {
      setError('O PIN deve conter exatamente 4 dígitos numéricos.');
      return;
    }
    if (pin !== confirmPin) {
      setError('Os dois campos do PIN não coincidem.');
      return;
    }

    setSaving(true);
    try {
      await saveUserPin(userId, pin);
      onPinUpdated(true);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleRemovePin = () => {
    clearUserPin(userId);
    onPinUpdated(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/60 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-setup-title"
    >
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-sm p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0F172A] dark:text-slate-100" aria-hidden="true" />
            <h2 id="pin-setup-title" className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
              {hasPin ? 'Alterar PIN rápido' : 'Configurar PIN rápido'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 rounded-lg transition-colors"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-5">
          Defina um PIN numérico de 4 dígitos para desbloquear o aplicativo rapidamente neste dispositivo.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="new-pin"
              className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5"
            >
              PIN de 4 dígitos
            </label>
            <input
              id="new-pin"
              type="password"
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              autoFocus
              placeholder="••••"
              value={pin}
              onChange={(e) => handleDigitInput(e.target.value, setPin)}
              className="w-full h-11 px-3.5 text-base tracking-[0.4em] font-mono bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0F172A] dark:text-slate-100 focus:outline-none focus:border-[#15803D] dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-colors"
              required
            />
          </div>

          <div>
            <label
              htmlFor="confirm-pin"
              className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5"
            >
              Confirmar PIN
            </label>
            <input
              id="confirm-pin"
              type="password"
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              placeholder="••••"
              value={confirmPin}
              onChange={(e) => handleDigitInput(e.target.value, setConfirmPin)}
              className="w-full h-11 px-3.5 text-base tracking-[0.4em] font-mono bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0F172A] dark:text-slate-100 focus:outline-none focus:border-[#15803D] dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-colors"
              required
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#DC2626] dark:text-red-400">
              {error}
            </p>
          )}

          <div className="pt-2 flex flex-col gap-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full h-11 px-4 text-sm font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-50 transition-colors"
            >
              {saving ? 'Salvando...' : hasPin ? 'Atualizar PIN' : 'Ativar PIN'}
            </button>

            {hasPin && (
              <button
                type="button"
                onClick={handleRemovePin}
                className="w-full h-10 px-4 text-xs font-medium text-[#DC2626] dark:text-red-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-[#FEF2F2] dark:hover:bg-red-950/30 hover:border-[#FECACA] dark:hover:border-red-900/60 transition-colors"
              >
                Desativar PIN neste dispositivo
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
