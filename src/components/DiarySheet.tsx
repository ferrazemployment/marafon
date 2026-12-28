import { useEffect, useMemo, useRef, useState } from 'react';
import { GripVertical, Maximize2, Minimize2, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { DiaryEntry, DiaryTag } from '../types';
import { createId } from '../lib/storage';
import { Button } from './Button';

const PAGE_SIZE = 30;
const blankTag = (): DiaryTag => ({ id: createId('diarytag'), name: '', owner: '', content: '' });
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function DiarySheet({ entries, onChange }: { entries: DiaryEntry[]; onChange: (entries: DiaryEntry[]) => void }) {
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState({ description: '', tag: '', owner: '', content: '' });
  const [page, setPage] = useState(0);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropId, setDropId] = useState<string | null>(null);
  const dragRef = useRef<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const viewing = entries.find((entry) => entry.id === viewingId);
  const [draft, setDraft] = useState<DiaryEntry | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [readingExpanded, setReadingExpanded] = useState(false);
  const [contentExpanded, setContentExpanded] = useState(false);
  const [contentDraft, setContentDraft] = useState<{ tagId: string; value: string } | null>(null);
  const filtered = useMemo(() => {
    const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
    return entries.filter((entry) => {
      const haystack = normalize([entry.description, ...entry.tags.flatMap((tag) => [tag.name, tag.owner, tag.content])].join(' '));
      const matches = (value: string, filter: string) => normalize(filter).trim().split(/\s+/).filter(Boolean).every((term) => normalize(value).includes(term));
      return terms.every((term) => haystack.includes(term))
        && matches(entry.description, filters.description)
        && matches(entry.tags.map((tag) => tag.name).join(' '), filters.tag)
        && matches(entry.tags.map((tag) => tag.owner).join(' '), filters.owner)
        && matches(entry.tags.map((tag) => tag.content).join(' '), filters.content);
    });
  }, [entries, query, filters]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  useEffect(() => {
    if (!draft) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') { if (contentDraft) setContentDraft(null); else setDraft(null); } };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [draft, contentDraft]);
  useEffect(() => {
    if (!viewingId) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setViewingId(null); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [viewingId]);
  const moveEntry = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    const source = entries.findIndex((entry) => entry.id === sourceId);
    const target = entries.findIndex((entry) => entry.id === targetId);
    if (source < 0 || target < 0) return;
    const reordered = [...entries];
    const [entry] = reordered.splice(source, 1);
    reordered.splice(target, 0, entry);
    onChange(reordered);
  };
  const edit = (entry: DiaryEntry) => { setViewingId(null); setConfirmDelete(false); setDraft({ ...entry, tags: entry.tags.map((tag) => ({ ...tag })) }); };
  const updateTag = (id: string, patch: Partial<DiaryTag>) => setDraft((current) => current && ({ ...current, tags: current.tags.map((tag) => tag.id === id ? { ...tag, ...patch } : tag) }));
  const save = () => {
    if (!draft) return;
    const clean = { ...draft, description: draft.description.trim(), tags: draft.tags.filter((tag) => tag.name.trim() || tag.owner.trim() || tag.content.trim()).map((tag) => ({ ...tag, name: tag.name.trim(), owner: tag.owner.trim() })) };
    if (!clean.description && clean.tags.length === 0) return;
    onChange(entries.some((entry) => entry.id === clean.id) ? entries.map((entry) => entry.id === clean.id ? clean : entry) : [clean, ...entries]);
    setDraft(null);
    setPage(0);
  };
  return <>
    <article className="sheet diary-sheet" aria-label="Diário">
      <div className="paper-grain" aria-hidden="true" /><div className="sheet__margin-line" aria-hidden="true" />
      <div className="diary-filters" role="search" aria-label="Buscar no diário">
        <label className="diary-search"><Search size={17} /><span className="diary-sr-only">Busca geral</span><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder="Busca geral" /></label>
        {([['description', 'Descrição'], ['tag', 'Tag'], ['owner', 'Dono'], ['content', 'Conteúdo']] as const).map(([key, label]) => <label className="diary-search" key={key}><Search size={15} /><span className="diary-sr-only">Buscar por {label}</span><input value={filters[key]} onChange={(event) => { setFilters((current) => ({ ...current, [key]: event.target.value })); setPage(0); }} placeholder={label} /></label>)}
        <Button variant="primary" className="diary-new" aria-label="Nova anotação" title="Nova anotação" onClick={() => edit({ id: createId('diary'), description: '', tags: [blankTag()], createdAt: new Date().toISOString() })}><Plus size={16} /></Button>
      </div>
      <div className="diary-content">
        <div className="diary-list">
          {filtered.length === 0 && (query.trim() || Object.values(filters).some((value) => value.trim())) && <p className="diary-empty">Nenhuma anotação encontrada.</p>}
          {filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE).map((entry) => <div className={`diary-row ${draggingId === entry.id ? 'diary-row--dragging' : ''} ${dropId === entry.id ? 'diary-row--target' : ''}`} key={entry.id} data-diary-row={entry.id}>
            <Button className="diary-row__handle" aria-label={`Reordenar ${entry.description || 'anotação'}; use as setas para cima e para baixo`} title="Arraste para reordenar" onPointerDown={(event) => { if (event.button !== 0) return; event.currentTarget.setPointerCapture(event.pointerId); dragRef.current = entry.id; setDraggingId(entry.id); }} onPointerMove={(event) => { if (!dragRef.current) return; const row = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-diary-row]'); setDropId(row?.dataset.diaryRow || null); }} onPointerUp={(event) => { const row = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-diary-row]'); if (dragRef.current && row?.dataset.diaryRow) moveEntry(dragRef.current, row.dataset.diaryRow); dragRef.current = null; setDraggingId(null); setDropId(null); }} onPointerCancel={() => { dragRef.current = null; setDraggingId(null); setDropId(null); }} onKeyDown={(event) => { if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return; event.preventDefault(); const index = filtered.findIndex((item) => item.id === entry.id); const target = filtered[index + (event.key === 'ArrowUp' ? -1 : 1)]; if (target) moveEntry(entry.id, target.id); }}><GripVertical size={17} /></Button>
            <button type="button" className="diary-line" onClick={() => { setReadingExpanded(false); setViewingId(entry.id); }}><span className="diary-line__description">{entry.description || 'Sem descrição'}</span><span className="diary-line__tags">{entry.tags.map((tag) => <span className="diary-tag" key={tag.id}>{tag.owner && <small>{tag.owner}</small>}{tag.name || 'Anotação'}</span>)}</span></button>
          </div>)}
        </div>
        {pageCount > 1 && <nav className="diary-pagination" aria-label="Páginas do diário"><Button disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>← Anterior</Button><span>Página {safePage + 1} de {pageCount}</span><Button disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>Próxima →</Button></nav>}
      </div>
    </article>
    {viewing && <div className="welcome-backdrop" onMouseDown={() => setViewingId(null)}>
      <section className={`diary-reading ${readingExpanded ? 'diary-modal--expanded' : ''}`} role="dialog" aria-modal="true" aria-labelledby="diary-reading-title" onMouseDown={(event) => event.stopPropagation()}>
        <header className="diary-reading__header"><span>MARAFON · DIÁRIO</span><div className="diary-modal__actions"><Button className="diary-reading__close" onClick={() => setReadingExpanded(!readingExpanded)} aria-label={readingExpanded ? 'Restaurar tamanho' : 'Expandir para tela inteira'} title={readingExpanded ? 'Restaurar tamanho' : 'Expandir para tela inteira'}>{readingExpanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</Button><Button className="diary-reading__close" onClick={() => setViewingId(null)} aria-label="Fechar"><X size={18} /></Button></div></header>
        <div className="diary-reading__paper">
          <div className="diary-reading__margin" aria-hidden="true" />
          <div className="diary-reading__writing">
            <span className="diary-reading__eyebrow">Anotação</span>
            <h2 id="diary-reading-title">{viewing.description || 'Sem descrição'}</h2>
            {viewing.tags.map((tag) => <section className="diary-reading__entry" key={tag.id}>
              <div className="diary-reading__tag-row"><span className="diary-tag">{tag.owner && <small>{tag.owner}</small>}{tag.name || 'Anotação'}</span></div>
              {tag.content ? <pre className="diary-reading__content">{tag.content}</pre> : <p className="diary-reading__empty">Sem conteúdo.</p>}
            </section>)}
            {viewing.tags.length === 0 && <p className="diary-reading__empty">Esta anotação não tem tags.</p>}
          </div>
        </div>
        <footer className="diary-reading__footer"><Button className="diary-reading__edit" onClick={() => edit(viewing)}><Pencil size={15} /> Editar anotação</Button></footer>
      </section>
    </div>}
    {draft && !contentDraft && <div className="welcome-backdrop" onMouseDown={() => setDraft(null)}><section className="diary-editor" role="dialog" aria-modal="true" aria-labelledby="diary-editor-title" onMouseDown={(event) => event.stopPropagation()}><header className="diary-editor__header"><span>MARAFON · DIÁRIO</span><Button className="diary-reading__close" onClick={() => setDraft(null)} aria-label="Fechar"><X size={18} /></Button></header>
      <div className="diary-editor__body"><div className="diary-editor__writing"><span className="diary-reading__eyebrow">Anotação</span><h2 id="diary-editor-title">Anotação do diário</h2><label>Descrição<input autoFocus value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} placeholder="Sobre o que é esta anotação?" /></label>
      {draft.tags.map((tag, index) => <fieldset key={tag.id}><legend>Tag {index + 1}</legend><div className="diary-editor__fields"><label>Nome da tag<input value={tag.name} onChange={(event) => updateTag(tag.id, { name: event.target.value })} placeholder="Ex.: LoginAdmin" /></label><label>Dono<input value={tag.owner} onChange={(event) => updateTag(tag.id, { owner: event.target.value })} placeholder="Ex.: TMS" /></label></div><label>Conteúdo<textarea rows={5} readOnly value={tag.content} onClick={() => (setContentExpanded(false), setContentDraft({ tagId: tag.id, value: tag.content }))} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); (setContentExpanded(false), setContentDraft({ tagId: tag.id, value: tag.content })); } }} aria-label={`Editar conteúdo da tag ${index + 1}`} placeholder="Escreva sua anotação, comando ou código…" /></label><Button className="diary-remove" onClick={() => setDraft({ ...draft, tags: draft.tags.filter((item) => item.id !== tag.id) })}><Trash2 size={14} /> Remover tag</Button></fieldset>)}
      <Button className="diary-add" onClick={() => setDraft({ ...draft, tags: [...draft.tags, blankTag()] })}><Plus size={15} /> Adicionar tag</Button></div></div>
      <footer className="diary-editor__footer">{entries.some((entry) => entry.id === draft.id) && (confirmDelete ? <Button className="diary-remove" onClick={() => { onChange(entries.filter((entry) => entry.id !== draft.id)); setDraft(null); }}>Confirmar exclusão</Button> : <Button className="diary-remove" onClick={() => setConfirmDelete(true)}><Trash2 size={14} /> Excluir</Button>)}<span /><Button onClick={() => setDraft(null)}>Cancelar</Button><Button variant="primary" onClick={save} disabled={!draft.description.trim() && !draft.tags.some((tag) => tag.name.trim() || tag.owner.trim() || tag.content.trim())}>Salvar</Button></footer>
    </section></div>}
    {draft && contentDraft && <div className="welcome-backdrop" onMouseDown={() => setContentDraft(null)}>
      <section className={`diary-editor diary-content-editor ${contentExpanded ? 'diary-modal--expanded' : ''}`} role="dialog" aria-modal="true" aria-labelledby="diary-content-title" onMouseDown={(event) => event.stopPropagation()}>
        <header className="diary-editor__header"><span>MARAFON · DIÁRIO</span><div className="diary-modal__actions"><Button className="diary-reading__close" onClick={() => setContentExpanded(!contentExpanded)} aria-label={contentExpanded ? 'Restaurar tamanho' : 'Expandir para tela inteira'} title={contentExpanded ? 'Restaurar tamanho' : 'Expandir para tela inteira'}>{contentExpanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</Button><Button className="diary-reading__close" onClick={() => setContentDraft(null)} aria-label="Fechar"><X size={18} /></Button></div></header>
        <div className="diary-editor__body"><div className="diary-editor__writing">
          <span className="diary-reading__eyebrow">Conteúdo</span><h2 id="diary-content-title">{draft.tags.find((tag) => tag.id === contentDraft.tagId)?.name || 'Anotação'}</h2>
          <label>Conteúdo<textarea autoFocus rows={10} value={contentDraft.value} onChange={(event) => setContentDraft({ ...contentDraft, value: event.target.value })} placeholder="Escreva sua anotação, comando ou código…" /></label>
        </div></div>
        <footer className="diary-editor__footer"><span /><Button onClick={() => setContentDraft(null)}>Cancelar</Button><Button variant="primary" onClick={() => { updateTag(contentDraft.tagId, { content: contentDraft.value }); setContentDraft(null); }}>Concluir</Button></footer>
      </section>
    </div>}
  </>;
}
