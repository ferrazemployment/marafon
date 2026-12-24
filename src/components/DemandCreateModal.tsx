import { Button } from './Button';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Building2, Plus, X } from 'lucide-react';
import type { Tag, TagStatus } from '../types';
import { StatusPicker } from './StatusPicker';
import { TutorialPointer } from './TutorialPointer';
import { getPaletteById } from '../lib/colors';
import { formatDurationCompact, getSessionDurationMs } from '../lib/date';

interface DemandCreateModalProps {
  clients: Tag[];
  demands: Tag[];
  colorId: string;
  initialName: string;
  onCreateClient: (name: string) => string;
  onCreateDemand: (name: string, clientId: string, status: TagStatus) => void;
  onSelectDemand: (id: string) => void;
  onClose: () => void;
  tutorial?: boolean;
  tutorialClientId?: string | null;
}

const ChoiceTag: React.FC<{ tag: Tag; client?: boolean; highlight?: boolean }> = ({ tag, client, highlight }) => {
  const palette = getPaletteById(tag.colorId);
  const minutes = tag.sessions.reduce((sum, session) => sum + getSessionDurationMs(session), 0);
  return (
    <span className={['choice-tag', client ? 'choice-tag--client' : '', highlight ? 'tutorial-highlight' : '',
      tag.status === 'completed' ? 'choice-tag--done' : ''].filter(Boolean).join(' ')}
      style={{ '--choice-ink': palette.ink, '--choice-bg': palette.pastel } as React.CSSProperties}>
      {client && <Building2 size={12} />}
      <span className="choice-tag__name">{tag.name}</span>
      {!client && <small>{minutes ? formatDurationCompact(minutes) : '0h'}</small>}
    </span>
  );
};

export const DemandCreateModal: React.FC<DemandCreateModalProps> = ({
  clients, demands, colorId, initialName, onCreateClient, onCreateDemand, onSelectDemand, onClose, tutorial = false, tutorialClientId,
}) => {
  const [step, setStep] = useState<'client' | 'newClient' | 'demand'>('client');
  const [selectedClient, setSelectedClient] = useState<{ id: string; name: string } | null>(null);
  const [clientQuery, setClientQuery] = useState('');
  const [clientName, setClientName] = useState('');
  const [demandQuery, setDemandQuery] = useState(initialName);
  const [status, setStatus] = useState<TagStatus | null>(null);
  const [statusAttempts, setStatusAttempts] = useState(0);
  const palette = getPaletteById(colorId);
  const normalize = (text: string) => text.trim().toLocaleLowerCase('pt-BR');
  const clientMatches = clients.filter((tag) => (!tutorialClientId || tag.id === tutorialClientId) && normalize(tag.name).includes(normalize(clientQuery)));
  const clientDemands = demands.filter((tag) => tag.clientId === selectedClient?.id);
  const demandMatches = clientDemands.filter((tag) => normalize(tag.name).includes(normalize(demandQuery)));
  const exactDemand = clientDemands.find((tag) => normalize(tag.name) === normalize(demandQuery));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const selectClient = (id: string, name: string) => {
    setSelectedClient({ id, name });
    setStep('demand');
  };

  return createPortal(
    <div className="description-backdrop demand-create-backdrop"
      onMouseDown={(e) => { e.stopPropagation(); onClose(); }}>
      <section className="demand-create-modal" role="dialog" aria-modal="true"
        aria-labelledby="demand-create-title" onMouseDown={(e) => e.stopPropagation()}>
        <header className="demand-create-modal__header">
          <div>
            <span className="demand-create-modal__step">{step === 'demand' ? '02 · Demanda' : '01 · Cliente'}</span>
            <h2 id="demand-create-title">
              {step === 'client' ? 'Escolher cliente' : step === 'newClient' ? 'Novo cliente' : 'Escolher demanda'}
            </h2>
          </div>
          <Button type="button" className="demand-create-modal__close" onClick={onClose} aria-label="Fechar"><X size={18} /></Button>
        </header>
        <div className="demand-create-modal__paper">
          {step === 'client' && (
            <>
              <input autoFocus value={clientQuery} onChange={(e) => setClientQuery(e.target.value)}
                placeholder="Buscar cliente…" aria-label="Buscar cliente" />
              {tutorial && clientMatches.length > 0 && <div className="tutorial-note"><TutorialPointer message={tutorialClientId ? 'Escolha o cliente que você já criou.' : 'Escolha um cliente ou crie um novo.'} /></div>}
              <div className="demand-create-modal__choices">
                {clientMatches.map((client) => (
                  <Button type="button" key={client.id} onClick={() => selectClient(client.id, client.name)}>
                    <ChoiceTag tag={client} client highlight={tutorial} />
                  </Button>
                ))}
                {clientMatches.length === 0 && <p>Nenhum cliente encontrado.</p>}
              </div>
              {tutorial && clientMatches.length === 0 && !tutorialClientId && <div className="tutorial-note"><TutorialPointer message="Crie um cliente para continuar." /></div>}
              {!tutorialClientId && <Button type="button" className={`demand-create-modal__action ${tutorial && clientMatches.length === 0 ? 'tutorial-highlight' : ''}`}
                onClick={() => { setClientName(clientQuery.trim()); setStep('newClient'); }}>
                <Plus size={15} /> Criar cliente
              </Button>}
            </>
          )}
          {step === 'newClient' && (
            <form onSubmit={(e) => {
              e.preventDefault();
              const name = clientName.trim();
              if (name) selectClient(onCreateClient(name), name);
            }}>
              {tutorial && !clientName.trim() && <div className="tutorial-note"><TutorialPointer message="Escreva o nome do cliente." /></div>}
              <label>Nome do cliente
                <input autoFocus required className={tutorial && !clientName.trim() ? 'tutorial-highlight' : ''} maxLength={28} value={clientName} onChange={(e) => setClientName(e.target.value)} />
              </label>
              {tutorial && clientName.trim() && <div className="tutorial-note"><TutorialPointer message="Crie o cliente para continuar." /></div>}
              <footer>
                <Button type="button" className="demand-create-modal__action" onClick={() => setStep('client')}>Voltar</Button>
                <Button type="submit" className={`demand-create-modal__action ${tutorial && clientName.trim() ? 'tutorial-highlight' : ''}`} disabled={!clientName.trim()}>Criar e continuar</Button>
              </footer>
            </form>
          )}
          {step === 'demand' && selectedClient && (
            <>
              <div className="demand-create-modal__selected">
                {clients.find((client) => client.id === selectedClient.id)
                  ? <ChoiceTag tag={clients.find((client) => client.id === selectedClient.id)!} client />
                  : <span>Cliente · {selectedClient.name}</span>}
                <Button type="button" className="demand-create-modal__action" onClick={() => setStep('client')}>Trocar</Button>
              </div>
              <form onSubmit={(e) => {
                e.preventDefault();
                if (!demandQuery.trim()) return;
                if (exactDemand) onSelectDemand(exactDemand.id);
                else if (status) onCreateDemand(demandQuery.trim(), selectedClient.id, status);
                else setStatusAttempts((count) => count + 1);
              }}>
                {tutorial && !demandQuery.trim() && <span className="tutorial-note"><TutorialPointer message="Escreva o nome da demanda." /></span>}
                <input autoFocus className={tutorial && !demandQuery.trim() ? 'tutorial-highlight' : ''} maxLength={32} value={demandQuery} onChange={(e) => setDemandQuery(e.target.value)}
                  placeholder="Buscar ou criar demanda…" aria-label="Buscar ou criar demanda" />
                <div className="demand-create-modal__choices">
                  {demandMatches.map((tag) => (
                    <Button type="button" key={tag.id} onClick={() => onSelectDemand(tag.id)}><ChoiceTag tag={tag} /></Button>
                  ))}
                  {demandMatches.length === 0 && <p>Nenhuma demanda encontrada.</p>}
                </div>
                {!exactDemand && demandQuery.trim() && (
                  <>{tutorial && !status && <span className="tutorial-note"><TutorialPointer message="Escolha o status." /></span>}<StatusPicker tutorial={tutorial} value={status} onChange={(value) => { setStatus(value); setStatusAttempts(0); }} error={!status && statusAttempts > 0} attempts={statusAttempts} />
                  {tutorial && status && <div className="tutorial-note"><TutorialPointer message="Crie a demanda para concluir." /></div>}
                  <Button type="submit" className={`demand-create-modal__action ${tutorial && status ? 'tutorial-highlight' : ''}`}
                    style={{ color: palette.ink, borderColor: palette.pastelBorder, background: palette.pastel }}>
                    <Plus size={15} /> Criar demanda · {demandQuery.trim()}
                  </Button></>
                )}
              </form>
            </>
          )}
        </div>
      </section>
    </div>,
    document.body
  );
};
