import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Check, Plus, X } from 'lucide-react';
import type { Tag } from '../types';
import { getTagKind } from '../types';
import { getPaletteById, pickRandomColorId } from '../lib/colors';

interface TagPickerProps {
  existingTags: Tag[];
  assignedTagIds: string[];
  onSelectExisting: (tagId: string) => void;
  onCreateNew: (name: string, colorId: string, clientId?: string, newClientName?: string) => void;
  onClose: () => void;
}

export const TagPicker: React.FC<TagPickerProps> = ({
  existingTags,
  assignedTagIds,
  onSelectExisting,
  onCreateNew,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [newClientMode, setNewClientMode] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const previewColorId = useMemo(
    () => pickRandomColorId(existingTags.map((t) => t.colorId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const previewPalette = getPaletteById(previewColorId);

  const clientTags = useMemo(
    () =>
      existingTags
        .filter((t) => getTagKind(t) === 'client')
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [existingTags]
  );

  const demandTags = useMemo(
    () =>
      existingTags
        .filter((t) => getTagKind(t) === 'demand')
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [existingTags]
  );

  const tagsById = useMemo(() => {
    const map = new Map<string, Tag>();
    for (const t of existingTags) map.set(t.id, t);
    return map;
  }, [existingTags]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const trimmed = query.trim();
  const normalized = trimmed.toLowerCase();

  const filteredDemands = useMemo(() => {
    if (!normalized) return demandTags;
    return demandTags.filter((t) => {
      if (t.name.toLowerCase().includes(normalized)) return true;
      const client = t.clientId ? tagsById.get(t.clientId) : undefined;
      return client ? client.name.toLowerCase().includes(normalized) : false;
    });
  }, [demandTags, normalized, tagsById]);

  const exactMatch = demandTags.some((t) => t.name.trim().toLowerCase() === normalized);
  const canCreate = trimmed.length > 0 && !exactMatch;

  const triggerCreate = () => {
    const cleanNewClient = newClientMode ? newClientName.trim() : '';
    onCreateNew(
      trimmed,
      previewColorId,
      !newClientMode && selectedClientId ? selectedClientId : undefined,
      cleanNewClient || undefined
    );
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canCreate) {
      triggerCreate();
      return;
    }
    if (filteredDemands.length > 0) {
      const firstUnassigned =
        filteredDemands.find((t) => !assignedTagIds.includes(t.id)) ?? filteredDemands[0];
      if (!assignedTagIds.includes(firstUnassigned.id)) {
        onSelectExisting(firstUnassigned.id);
      }
      onClose();
    }
  };

  return (
    <div
      ref={cardRef}
      className="tag-picker"
      role="dialog"
      aria-label="Adicionar ou criar demanda"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <form className="tag-picker__header" onSubmit={handleSubmit}>
        <input
          ref={inputRef}
          type="text"
          className="tag-picker__input"
          placeholder="Buscar ou criar demanda…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          maxLength={32}
        />
        <button
          type="button"
          className="tag-picker__close"
          onClick={onClose}
          aria-label="Fechar"
        >
          <X size={13} />
        </button>
      </form>

      {/* Optional client tag nested INSIDE the new demand */}
      {canCreate && (
        <div className="tag-picker__client-box">
          <div className="tag-picker__client-label">
            <Building2 size={10} /> Cliente dentro da demanda (opcional)
          </div>
          {!newClientMode ? (
            <div className="tag-picker__client-row">
              <select
                className="tag-picker__client-select"
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                aria-label="Selecionar cliente"
              >
                <option value="">Sem cliente</option>
                {clientTags.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="tag-picker__new-client-btn"
                onClick={() => setNewClientMode(true)}
                title="Criar novo cliente"
              >
                <Plus size={11} /> novo
              </button>
            </div>
          ) : (
            <div className="tag-picker__client-row">
              <input
                type="text"
                className="tag-picker__new-client-input"
                placeholder="Nome do cliente…"
                value={newClientName}
                onChange={(e) => setNewClientName(e.target.value)}
                maxLength={28}
              />
              <button
                type="button"
                className="tag-picker__new-client-btn"
                onClick={() => {
                  setNewClientMode(false);
                  setNewClientName('');
                }}
                title="Escolher existente"
              >
                <X size={11} />
              </button>
            </div>
          )}
        </div>
      )}

      <div className="tag-picker__list">
        {canCreate && (
          <button
            type="button"
            className="tag-picker__item tag-picker__item--create"
            onClick={triggerCreate}
          >
            <span
              className="tag-picker__dot"
              style={{ backgroundColor: previewPalette.ink }}
            />
            <span className="tag-picker__name" style={{ color: previewPalette.ink }}>
              {trimmed}
            </span>
            <span className="tag-picker__badge">
              <Plus size={11} /> criar
            </span>
          </button>
        )}

        {filteredDemands.map((tag) => {
          const palette = getPaletteById(tag.colorId);
          const already = assignedTagIds.includes(tag.id);
          const nestedClient = tag.clientId ? tagsById.get(tag.clientId) : undefined;
          const clientPalette = nestedClient ? getPaletteById(nestedClient.colorId) : null;

          return (
            <button
              key={tag.id}
              type="button"
              disabled={already}
              className={`tag-picker__item ${already ? 'tag-picker__item--disabled' : ''}`}
              onClick={() => {
                onSelectExisting(tag.id);
                onClose();
              }}
            >
              <span
                className="tag-picker__dot"
                style={{ backgroundColor: palette.ink }}
              />
              <span className="tag-picker__name-wrap">
                {nestedClient && clientPalette && (
                  <span
                    className="tag-picker__nested-client"
                    style={{
                      color: clientPalette.ink,
                      backgroundColor: clientPalette.pastel,
                    }}
                  >
                    {nestedClient.name}
                  </span>
                )}
                <span className="tag-picker__name" style={{ color: palette.ink }}>
                  {tag.name}
                </span>
              </span>
              {already && (
                <span className="tag-picker__badge tag-picker__badge--done">
                  <Check size={11} /> aqui
                </span>
              )}
            </button>
          );
        })}

        {!canCreate && filteredDemands.length === 0 && (
          <div className="tag-picker__empty">
            Digite o nome da demanda para criar (você pode incluir um cliente dentro dela).
          </div>
        )}
      </div>
    </div>
  );
};
