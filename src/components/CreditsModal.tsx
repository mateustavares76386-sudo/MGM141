import React, { useEffect } from 'react';
import { Award, X } from 'lucide-react';

interface CreditsModalProps {
  open: boolean;
  onClose: () => void;
}

const CREDIT_ROLES = [
  {
    role: 'Criação e Direção Geral',
    credit: 'JZINN',
  },
  {
    role: 'Conceito de Personagens e Habilidades',
    credit: 'JZINN',
  },
  {
    role: 'Design das Ondas, Chefões e Loja',
    credit: 'JZINN',
  },
  {
    role: 'Trilha Sonora e Efeitos',
    credit: 'Áudio procedural sintetizado para combate voxel',
  },
  {
    role: 'Agradecimento Especial',
    credit: 'A todos os jogadores que defendem a vila a cada partida',
  },
] as const;

export function CreditsModal({ open, onClose }: CreditsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6 pointer-events-auto"
      style={{ backgroundColor: 'rgba(11, 16, 13, 0.74)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Créditos do jogo"
    >
      <div className="voxel-panel w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/12 bg-[#121714]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 bg-[#3a2c0f] border-2 border-[#e0b23c] flex items-center justify-center text-[#ffe082] shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl text-white text-voxel-shadow-sm truncate">
                Créditos
              </h2>
              <p className="text-xs text-white/70 truncate">
                Bloco Vivo · The Zombie
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar créditos"
            className="voxel-btn-stone p-2 text-white cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 overflow-y-auto touch-pan-y">
          <div className="pb-5 border-b border-white/12">
            <p className="text-xs font-medium text-[#b8ff9c]">
              Idealizador e criador da série
            </p>
            <h3 className="mt-1.5 font-display text-2xl sm:text-3xl text-[#ffe082] text-voxel-shadow-sm tracking-tight">
              MGM141
            </h3>
            <p className="mt-2 text-sm text-white/80 leading-relaxed">
              Idealizador e criador da série que inspira Bloco Vivo: The Zombie, desenvolvido com criação, direção, personagens, ondas e chefes de JZINN.
            </p>
          </div>

          <dl className="divide-y divide-white/10">
            {CREDIT_ROLES.map((item) => (
              <div
                key={item.role}
                className="py-3.5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4"
              >
                <dt className="text-xs font-medium text-white/60">
                  {item.role}
                </dt>
                <dd className="text-sm font-semibold text-white sm:text-right">
                  {item.credit}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-4 pt-4 border-t border-white/12 flex items-center justify-between gap-4">
            <p className="text-xs text-white/55">
              Obrigado por jogar!
            </p>
            <button
              type="button"
              onClick={onClose}
              className="voxel-btn-stone px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
