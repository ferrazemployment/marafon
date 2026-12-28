import { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { DiaryEntry, DiaryTag } from '../types';
import { createId } from '../lib/storage';
import { Button } from './Button';

const PAGE_SIZE = 30;
const blankTag = (): DiaryTag => ({ id: createId('diarytag'), name: '', owner: '', content: '' });
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function DiarySheet({ entries, onChange }: { entries: DiaryEntry[]; onChange: (entries: DiaryEntry[]) => void }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const viewing = entries.find((entry) => entry.id === viewingId);
  const [draft, setDraft] = useState<DiaryEntry | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const filtered = useMemo(() => {
    const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
    return entries.filter((entry) => {
      const haystack = normalize([entry.description, ...entry.tags.flatMap((tag) => [tag.name, tag.owner, tag.content])].join(' '));
      return terms.every((term) => haystack.includes(term));
    });
  }, [entries, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  useEffect(() => {
    if (!draft) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setDraft(null); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [draft]);
  useEffect(() => {
    if (!viewingId) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setViewingId(null); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [viewingId]);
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
      <div className="diary-content">
        <header className="diary-header"><div><h1>Diário</h1><p>Um lugar para guardar ideias, comandos e informações.</p></div><Button variant="primary" onClick={() => edit({ id: createId('diary'), description: '', tags: [blankTag()], createdAt: new Date().toISOString() })}><Plus size={16} /> Nova anotação</Button></header>
        <label className="diary-search"><Search size={17} /><span className="diary-sr-only">Buscar no diário</span><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder="Buscar por descrição, tag, dono ou conteúdo…" /></label>
        <div className="diary-list">
          {filtered.length === 0 && <p className="diary-empty">{query.trim() ? 'Nenhuma anotação encontrada.' : 'Seu diário está em branco. Crie sua primeira anotação.'}</p>}
          {filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE).map((entry) => <button type="button" className="diary-line" key={entry.id} onClick={() => setViewingId(entry.id)}><span className="diary-line__description">{entry.description || 'Sem descrição'}</span><span className="diary-line__tags">{entry.tags.map((tag) => <span className="diary-tag" key={tag.id}>{tag.owner && <small>{tag.owner}</small>}{tag.name || 'Anotação'}</span>)}</span></button>)}
        </div>
        {pageCount > 1 && <nav className="diary-pagination" aria-label="Páginas do diário"><Button disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>← Anterior</Button><span>Página {safePage + 1} de {pageCount}</span><Button disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>Próxima →</Button></nav>}
      </div>
    </article>
    {viewing && <div className="welcome-backdrop" onMouseDown={() => setViewingId(null)}>
      <section className="diary-reading" role="dialog" aria-modal="true" aria-labelledby="diary-reading-title" onMouseDown={(event) => event.stopPropagation()}>
        <header className="diary-reading__header"><span>MARAFON · DIÁRIO</span><Button className="diary-reading__close" onClick={() => setViewingId(null)} aria-label="Fechar"><X size={18} /></Button></header>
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
    {draft && <div className="welcome-backdrop" onMouseDown={() => setDraft(null)}><section className="diary-editor" role="dialog" aria-modal="true" aria-labelledby="diary-editor-title" onMouseDown={(event) => event.stopPropagation()}><header className="diary-editor__header"><h2 id="diary-editor-title">Anotação do diário</h2><Button onClick={() => setDraft(null)} aria-label="Fechar"><X size={18} /></Button></header>
      <div className="diary-editor__body"><label>Descrição<input autoFocus value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} placeholder="Sobre o que é esta anotação?" /></label>
      {draft.tags.map((tag, index) => <fieldset key={tag.id}><legend>Tag {index + 1}</legend><div className="diary-editor__fields"><label>Nome da tag<input value={tag.name} onChange={(event) => updateTag(tag.id, { name: event.target.value })} placeholder="Ex.: LoginAdmin" /></label><label>Dono<input value={tag.owner} onChange={(event) => updateTag(tag.id, { owner: event.target.value })} placeholder="Ex.: TMS" /></label></div><label>Conteúdo<textarea rows={5} value={tag.content} onChange={(event) => updateTag(tag.id, { content: event.target.value })} placeholder="Escreva sua anotação, comando ou código…" /></label><Button className="diary-remove" onClick={() => setDraft({ ...draft, tags: draft.tags.filter((item) => item.id !== tag.id) })}><Trash2 size={14} /> Remover tag</Button></fieldset>)}
      <Button className="diary-add" onClick={() => setDraft({ ...draft, tags: [...draft.tags, blankTag()] })}><Plus size={15} /> Adicionar tag</Button></div>
      <footer className="diary-editor__footer">{entries.some((entry) => entry.id === draft.id) && (confirmDelete ? <Button className="diary-remove" onClick={() => { onChange(entries.filter((entry) => entry.id !== draft.id)); setDraft(null); }}>Confirmar exclusão</Button> : <Button className="diary-remove" onClick={() => setConfirmDelete(true)}><Trash2 size={14} /> Excluir</Button>)}<span /><Button onClick={() => setDraft(null)}>Cancelar</Button><Button variant="primary" onClick={save} disabled={!draft.description.trim() && !draft.tags.some((tag) => tag.name.trim() || tag.owner.trim() || tag.content.trim())}>Salvar</Button></footer>
    </section></div>}
  </>;
}
