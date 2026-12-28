import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = 'Ocorreu um erro inesperado ao comunicar com o banco de dados.';
    if (error.message.includes('permission-denied') || error.message.includes('Missing or insufficient permissions')) {
      readable = 'Permissão negada pelo Firestore. Verifique se sua conta está autorizada.';
    } else if (error.message.includes('Quota exceeded')) {
      readable = 'Limite diário gratuito do Firestore atingido. A cota reinicia à meia-noite (horário do Pacífico).';
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary capturou:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-screen bg-[#141816] text-white flex items-center justify-center p-6">
          <div className="voxel-panel max-w-md w-full p-6 text-center">
            <h2 className="font-display text-xl text-[#ff877c] mb-2">Algo deu errado</h2>
            <p className="text-sm text-white/80 mb-5">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="voxel-btn px-5 py-2.5 font-display text-xs text-white cursor-pointer"
            >
              Recarregar
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
