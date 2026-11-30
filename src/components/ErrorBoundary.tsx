import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Ocorreu um erro inesperado no aplicativo.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-4">
            <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] dark:bg-red-950/50 text-[#DC2626] dark:text-red-400 border border-[#FECACA] dark:border-red-900/60 flex items-center justify-center mx-auto">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold">Algo deu errado ao sincronizar</h1>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Não foi possível concluir a operação na nuvem. Recarregue a página para tentar novamente.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 text-xs font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Recarregar aplicativo</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
