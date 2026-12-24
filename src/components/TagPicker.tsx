import { Button } from './Button';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import type { Tag } from '../types';
import { getTagKind } from '../types';
import { getPaletteById, pickRandomColorId } from '../lib/colors';
import { DemandCreateModal } from './DemandCreateModal';

interface TagPickerProps {
  existingTags: Tag[];
  assignedTagIds: string[];
  onSelectExisting: (tagId: string) => void;
  onCreateNew: (name: string, colorId: string, clientId?: string, newClientName?: string) => void;
  onCreateClient: (name: string) => string;
  onClose: () => void;
}

export const TagPicker: React.FC<TagPickerProps> = ({
  existingTags,
  assignedTagIds,
  onSelectExisting,
  onCreateNew,
  onCreateClient,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const previewColorId = useMemo(
    () => pickRandomColorId(existingTags.map((t) => t.colorId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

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
      if (!creating && cardRef.current && !cardRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (creating) setCreating(false);
        else onClose();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [onClose, creating]);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canCreate) {
      setCreating(true);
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
        <Button
          type="button"
          className="tag-picker__close"
          onClick={onClose}
          aria-label="Fechar"
        >
          <X size={13} />
        </Button>
      </form>

      <div className="tag-picker__list">
        <Button type="button" className="tag-picker__item tag-picker__item--create"
          onClick={() => setCreating(true)}>
          <span className="tag-picker__badge"><Plus size={11} /> Nova demanda</span>
        </Button>

        {filteredDemands.map((tag) => {
          const palette = getPaletteById(tag.colorId);
          const already = assignedTagIds.includes(tag.id);
          const nestedClient = tag.clientId ? tagsById.get(tag.clientId) : undefined;
          const clientPalette = nestedClient ? getPaletteById(nestedClient.colorId) : null;

          return (
            <Button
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
            </Button>
          );
        })}

        {!canCreate && filteredDemands.length === 0 && (
          <div className="tag-picker__empty">
            Nenhuma demanda encontrada.
          </div>
        )}
      </div>
      {creating && (
        <DemandCreateModal clients={clientTags} demands={demandTags} colorId={previewColorId} initialName={trimmed}
          onCreateClient={onCreateClient} onClose={() => setCreating(false)}
          onSelectDemand={(id) => { onSelectExisting(id); onClose(); }}
          onCreateDemand={(name, clientId) => {
            onCreateNew(name, previewColorId, clientId);
            onClose();
          }} />
      )}
    </div>
  );
};
