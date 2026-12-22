import React, { useMemo, useState } from 'react';
import { CheckCheck, Download, MapPin, Send, Trash2 } from 'lucide-react';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { useApp } from '../contexts/AppContext';
import { SEVERITY_META } from '../services/amazonData';
import { downloadJsonFile } from '../services/pdfReportService';

export const MessagesModule: React.FC = () => {
  const {
    messages,
    markMessageRead,
    markAllMessagesRead,
    sendTeamMessage,
    deleteMessage,
    applyFilterAndOpenMap,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<'alert' | 'team'>('alert');
  const [filter, setFilter] = useState<'todas' | 'nao-lidas' | 'criticas'>('todas');
  const [selectedId, setSelectedId] = useState<string | null>(messages[0]?.id || null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const [composerOpen, setComposerOpen] = useState(false);
  const [recipient, setRecipient] = useState('Coordenação Estadual · PA');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const list = useMemo(() => {
    return messages.filter((m) => {
      if (m.type !== tab) return false;
      if (filter === 'nao-lidas' && m.read) return false;
      if (filter === 'criticas' && m.severity !== 'critico') return false;
      return true;
    });
  }, [messages, tab, filter]);

  const selected = useMemo(
    () => messages.find((m) => m.id === selectedId) || list[0] || null,
    [messages, selectedId, list],
  );

  const handleSelect = (id: string) => {
    setSelectedId(id);
    markMessageRead(id);
  };

  const handleComposerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !body.trim()) return;
    sendTeamMessage(recipient, subject.trim(), body.trim());
    setSubject('');
    setBody('');
    setComposerOpen(false);
    setTab('team');
  };

  return (
    <div className="space-y-6 animate-ipam-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1A241E] dark:text-[#F1F6F3]">
            Mensagens e Notificações
          </h1>
          <p className="mt-1 text-sm text-[#4D5E54] dark:text-[#B7C9BE]">
            Alertas automáticos do sistema e canal interno de coordenação das brigadas e pesquisadores.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={markAllMessagesRead}
            className="h-9 px-3 rounded-xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCheck className="h-3.5 w-3.5 text-[#139E46]" />
            Marcar todas como lidas
          </button>
          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="h-9 px-3.5 rounded-xl bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            Nova mensagem
          </button>
        </div>
      </div>

      {composerOpen && (
        <form
          onSubmit={handleComposerSubmit}
          className="rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5 space-y-3"
        >
          <h2 className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3]">
            Enviar comunicado à equipe
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs text-[#1A241E] dark:text-[#F1F6F3]"
            >
              <option>Coordenação Estadual · PA</option>
              <option>Brigada Xingu-02</option>
              <option>Núcleo de Geoprocessamento IPAM</option>
              <option>Sala de Situação · AM / RO</option>
            </select>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Assunto"
              required
              className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs text-[#1A241E] dark:text-[#F1F6F3]"
            />
          </div>
          <textarea
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Escreva as orientações ou atualizações de campo..."
            required
            className="w-full p-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs text-[#1A241E] dark:text-[#F1F6F3]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="h-9 px-3 rounded-xl text-xs font-semibold text-[#4D5E54] dark:text-[#B7C9BE] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-9 px-4 rounded-xl bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold cursor-pointer"
            >
              Enviar
            </button>
          </div>
        </form>
      )}

      {/* Tabs & filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center p-1 rounded-xl bg-[#ECF2EE] dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] self-start">
          <button
            type="button"
            onClick={() => setTab('alert')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              tab === 'alert'
                ? 'bg-white dark:bg-[#0D2417] text-[#139E46]'
                : 'text-[#4D5E54] dark:text-[#849B8D]'
            }`}
          >
            Alertas do Sistema
          </button>
          <button
            type="button"
            onClick={() => setTab('team')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              tab === 'team'
                ? 'bg-white dark:bg-[#0D2417] text-[#139E46]'
                : 'text-[#4D5E54] dark:text-[#849B8D]'
            }`}
          >
            Mensagens da Equipe
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'todas', label: 'Todas' },
              { id: 'nao-lidas', label: 'Não lidas' },
              { id: 'criticas', label: 'Críticas' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                filter === f.id
                  ? 'bg-[#139E46] text-white'
                  : 'bg-white dark:bg-[#142B1E] text-[#4D5E54] dark:text-[#B7C9BE] border border-[#DCE5DF] dark:border-[#1F3D2B]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Master-detail layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] divide-y divide-[#DCE5DF] dark:divide-[#1F3D2B] overflow-hidden">
          {list.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#6C7D72] dark:text-[#849B8D]">
              Nenhum registro encontrado neste filtro.
            </div>
          ) : (
            list.map((m) => {
              const active = selected?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelect(m.id)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#139E46]/8'
                      : 'hover:bg-[#F4F7F5] dark:hover:bg-[#193525]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#6C7D72] dark:text-[#849B8D]">
                    <span className="font-semibold" style={{ color: SEVERITY_META[m.severity].color }}>
                      {m.category}
                    </span>
                    <span className="tabular-nums">{m.timestamp}</span>
                  </div>
                  <p
                    className={`mt-1 text-sm leading-snug ${
                      !m.read
                        ? 'font-bold text-[#1A241E] dark:text-white'
                        : 'font-medium text-[#4D5E54] dark:text-[#B7C9BE]'
                    }`}
                  >
                    {!m.read ? '• ' : ''}
                    {m.title}
                  </p>
                  <p className="mt-1 text-xs text-[#6C7D72] dark:text-[#849B8D] line-clamp-2">
                    {m.preview}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <article className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-6 space-y-4">
          {selected ? (
            <>
              <div className="pb-4 border-b border-[#DCE5DF] dark:border-[#1F3D2B] flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold" style={{ color: SEVERITY_META[selected.severity].color }}>
                    {selected.category} · {SEVERITY_META[selected.severity].label}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                    {selected.title}
                  </h2>
                  <p className="mt-1 text-xs text-[#6C7D72] dark:text-[#849B8D]">
                    De: {selected.sender} {selected.senderRole ? `(${selected.senderRole})` : ''} · {selected.timestamp}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      downloadJsonFile(`mensagem-${selected.id}.json`, selected);
                      pushToast('Download concluído', 'Registro salvo em JSON.', 'success');
                    }}
                    title="Baixar JSON"
                    className="p-2 rounded-lg text-[#139E46] hover:bg-[#139E46]/12 cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTargetId(selected.id)}
                    title="Excluir mensagem"
                    className="p-2 rounded-lg text-[#EF4444] hover:bg-red-500/12 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <p className="text-sm text-[#1A241E] dark:text-[#D3E2D8] leading-relaxed whitespace-pre-line">
                {selected.body}
              </p>
              {(selected.relatedState || selected.relatedMunicipality) && (
                <button
                  type="button"
                  onClick={() =>
                    applyFilterAndOpenMap({
                      state: selected.relatedState || 'Todos',
                      municipality: selected.relatedMunicipality || 'Todos',
                      period: '7d',
                    })
                  }
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold cursor-pointer"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Abrir ocorrência no mapa
                </button>
              )}
            </>
          ) : (
            <p className="text-sm text-[#6C7D72] dark:text-[#849B8D]">
              Selecione um alerta ou mensagem para leitura detalhada.
            </p>
          )}
        </article>
      </div>

      <ConfirmDeleteModal
        open={Boolean(deleteTargetId)}
        title="Excluir mensagem ou alerta"
        description="Esta mensagem será removida permanentemente da sua caixa local."
        itemLabel={selected?.title}
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={() => {
          if (deleteTargetId) {
            deleteMessage(deleteTargetId);
            setSelectedId(null);
          }
          setDeleteTargetId(null);
        }}
      />
    </div>
  );
};

export default MessagesModule;
