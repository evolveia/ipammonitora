import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronRight,
  FileText,
  History,
  Lock,
  LogOut,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '../services/amazonData';
import type { UserRole } from '../types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REPORTS_STORAGE_KEY = 'ipam_monitora_denuncias_v1';

interface SubmittedReport {
  id: string;
  protocol: string;
  category: string;
  location: string;
  anonymous: boolean;
  description: string;
  createdAt: string;
  status: string;
}

const REPORT_CATEGORIES = [
  'Queimada ou incêndio ilegal',
  'Desmatamento em floresta pública',
  'Irregularidade fundiária (CAR / Terra)',
  'Conduta ética ou integridade',
  'Inconsistência de dados ou alerta',
  'Outro assunto',
];

type ProfileModalType = 'terms' | 'privacy' | 'report' | null;

function readSubmittedReports(): SubmittedReport[] {
  try {
    const raw = localStorage.getItem(REPORTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSubmittedReports(list: SubmittedReport[]) {
  try {
    localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler arquivo'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Imagem inválida'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const ProfileModule: React.FC = () => {
  const { user, updateUserProfile, loginAsRole, requestLogout, auditLog, addAuditEntry, pushToast } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [institution, setInstitution] = useState(user?.institution || '');
  const [jobTitle, setJobTitle] = useState(user?.jobTitle || '');
  const [avatarPreview, setAvatarPreview] = useState<string | undefined>(user?.avatarUrl);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [uploading, setUploading] = useState(false);

  const [activeModal, setActiveModal] = useState<ProfileModalType>(null);
  const [reportCategory, setReportCategory] = useState(REPORT_CATEGORIES[0]);
  const [reportLocation, setReportLocation] = useState('');
  const [reportAnonymous, setReportAnonymous] = useState(true);
  const [reportDescription, setReportDescription] = useState('');
  const [submittedReports, setSubmittedReports] = useState<SubmittedReport[]>(readSubmittedReports);
  const [lastProtocol, setLastProtocol] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setEmail(user.email);
    setInstitution(user.institution);
    setJobTitle(user.jobTitle);
    setAvatarPreview(user.avatarUrl);
  }, [user]);

  useEffect(() => {
    if (!activeModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveModal(null);
        setLastProtocol(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal]);

  if (!user) return null;

  const initials = (name || user.name)
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      pushToast('Arquivo inválido', 'Selecione uma imagem (JPG, PNG ou WebP).', 'warning');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      pushToast('Imagem muito grande', 'Escolha uma imagem de até 5 MB.', 'warning');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setAvatarPreview(dataUrl);
      updateUserProfile({ avatarUrl: dataUrl });
    } catch {
      pushToast('Erro ao processar imagem', 'Tente outro arquivo de foto.', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRemovePhoto = () => {
    setAvatarPreview(undefined);
    updateUserProfile({ avatarUrl: undefined });
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      pushToast('Nome obrigatório', 'Informe seu nome completo.', 'warning');
      return;
    }
    if (!EMAIL_RE.test(email.trim())) {
      pushToast('E-mail inválido', 'Informe um endereço de e-mail válido.', 'warning');
      return;
    }
    updateUserProfile({
      name: name.trim(),
      email: email.trim(),
      institution: institution.trim(),
      jobTitle: jobTitle.trim(),
      avatarUrl: avatarPreview,
    });
  };

  const handlePasswordChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      pushToast('Senha muito curta', 'A nova senha deve ter pelo menos 6 caracteres.', 'warning');
      return;
    }
    if (newPassword !== confirmPassword) {
      pushToast('Senhas divergentes', 'A confirmação não coincide com a nova senha.', 'error');
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    pushToast('Senha atualizada', 'Sua senha de acesso foi alterada com sucesso.', 'success');
  };

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (reportDescription.trim().length < 15) {
      pushToast(
        'Descrição insuficiente',
        'Descreva os detalhes da ocorrência com pelo menos 15 caracteres.',
        'warning',
      );
      return;
    }
    const code = String(Math.floor(10000 + Math.random() * 89999));
    const protocol = `DEN-2026-${code}`;
    const entry: SubmittedReport = {
      id: `den-${Date.now()}`,
      protocol,
      category: reportCategory,
      location: reportLocation.trim() || 'Não informado',
      anonymous: reportAnonymous,
      description: reportDescription.trim(),
      createdAt: new Date().toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      status: 'Recebida para triagem',
    };
    const next = [entry, ...submittedReports];
    setSubmittedReports(next);
    saveSubmittedReports(next);
    setLastProtocol(protocol);
    setReportLocation('');
    setReportDescription('');
    addAuditEntry(`Registrou denúncia sob protocolo ${protocol}`, 'Perfil / Denúncia');
    pushToast('Denúncia registrada', `Protocolo ${protocol} salvo para acompanhamento.`, 'success');
  };

  const closeModal = () => {
    setActiveModal(null);
    setLastProtocol(null);
  };

  return (
    <div className="w-full space-y-6 animate-ipam-enter">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1A241E] dark:text-[#F1F6F3]">
          Perfil do Usuário
        </h1>
        <p className="mt-1 text-sm text-[#4D5E54] dark:text-[#B7C9BE]">
          Atualize nome, e-mail, foto de perfil e preferências de segurança. Sua sessão permanece salva mesmo ao recarregar.
        </p>
      </div>

      {/* User avatar upload header card */}
      <section className="ipam-surface rounded-[24px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="relative group shrink-0">
            {avatarPreview ? (
              <img
                src={avatarPreview}
                alt={user.name}
                className="h-20 w-20 rounded-full object-cover border-3 border-[#139E46]/40 shadow-sm"
              />
            ) : (
              <div className="h-20 w-20 rounded-full bg-gradient-to-br from-[#139E46] to-[#2E6B3E] text-white text-2xl font-bold flex items-center justify-center shadow-sm">
                {initials}
              </div>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-1 -right-1 h-8 w-8 rounded-full bg-[#139E46] hover:bg-[#0F843A] text-white shadow-md flex items-center justify-center cursor-pointer transition-colors"
              aria-label="Alterar foto do perfil"
              title="Alterar foto"
            >
              <Camera className="h-4 w-4" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          <div className="space-y-1">
            <h2 className="text-lg font-bold text-[#1A241E] dark:text-[#F1F6F3]">{user.name}</h2>
            <p className="text-xs text-[#4D5E54] dark:text-[#B7C9BE]">
              {user.email} · {user.institution}
            </p>
            <p className="text-xs font-semibold text-[#139E46] inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              {ROLE_LABELS[user.role]}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="h-8 px-3.5 rounded-full bg-[#139E46] hover:bg-[#0F843A] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                {uploading ? 'Enviando...' : 'Carregar foto'}
              </button>
              {avatarPreview && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="h-8 px-3 rounded-full bg-[#F4F7F5] dark:bg-[#0D2417] text-[#EF4444] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  Remover
                </button>
              )}
            </div>
          </div>
        </div>

        {/* RBAC demo switcher */}
        <div className="flex flex-col gap-1.5 sm:items-end">
          <span className="text-[11px] font-medium text-[#6C7D72] dark:text-[#9FB4A7]">
            Alternar perfil de demonstração
          </span>
          <div className="flex flex-wrap gap-1.5">
            {(['pesquisador', 'gestor', 'publico'] as UserRole[]).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => loginAsRole(role, 'demo')}
                className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                  user.role === role
                    ? 'bg-[#139E46] text-white border-[#139E46]'
                    : 'bg-[#F4F7F5] dark:bg-[#0D2417] text-[#4D5E54] dark:text-[#B7C9BE] border-[#DCE5DF] dark:border-[#1F3D2B]'
                }`}
              >
                {ROLE_LABELS[role].split(' ')[0]}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Editable profile data (including Name and Email) */}
        <form
          onSubmit={handleSaveProfile}
          className="ipam-surface lg:col-span-7 rounded-[24px] p-6 flex flex-col justify-between gap-4"
        >
          <div className="space-y-4">
            <h3 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
              Dados cadastrais
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5 text-[#1A241E] dark:text-[#F1F6F3]">
                  Nome completo
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full h-11 px-4 rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs text-[#1A241E] dark:text-[#F1F6F3] focus:outline-none focus:ring-2 focus:ring-[#139E46]/35"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5 text-[#1A241E] dark:text-[#F1F6F3]">
                  E-mail
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full h-11 px-4 rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs text-[#1A241E] dark:text-[#F1F6F3] focus:outline-none focus:ring-2 focus:ring-[#139E46]/35"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5 text-[#1A241E] dark:text-[#F1F6F3]">
                  Instituição
                </label>
                <input
                  type="text"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  className="w-full h-11 px-4 rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs text-[#1A241E] dark:text-[#F1F6F3]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5 text-[#1A241E] dark:text-[#F1F6F3]">
                  Cargo / Atuação
                </label>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  className="w-full h-11 px-4 rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs text-[#1A241E] dark:text-[#F1F6F3]"
                />
              </div>
            </div>
            <p className="text-[11px] text-[#6C7D72] dark:text-[#9FB4A7]">
              Escopo do perfil atual: {ROLE_DESCRIPTIONS[user.role]}
            </p>
          </div>
          <div>
            <button
              type="submit"
              className="h-10 px-5 rounded-full bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              Salvar alterações
            </button>
          </div>
        </form>

        {/* Password change */}
        <form
          onSubmit={handlePasswordChange}
          className="ipam-surface lg:col-span-5 rounded-[24px] p-6 space-y-4"
        >
          <h3 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
            Segurança e troca de senha
          </h3>
          <div>
            <label className="block text-xs font-semibold mb-1.5 text-[#1A241E] dark:text-[#F1F6F3]">
              Senha atual
            </label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full h-11 px-4 rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs text-[#1A241E] dark:text-[#F1F6F3]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5 text-[#1A241E] dark:text-[#F1F6F3]">
              Nova senha
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="w-full h-11 px-4 rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs text-[#1A241E] dark:text-[#F1F6F3]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5 text-[#1A241E] dark:text-[#F1F6F3]">
              Confirmar nova senha
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full h-11 px-4 rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs text-[#1A241E] dark:text-[#F1F6F3]"
            />
          </div>
          <button
            type="submit"
            className="h-10 px-5 rounded-full bg-[#2E6B3E] hover:bg-[#139E46] text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            Atualizar senha
          </button>
        </form>
      </div>

      {/* Bottom balanced full-width grid: Audit history + Institutional cards & Logout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="ipam-surface xl:col-span-7 rounded-[24px] p-6">
          <div className="flex items-center gap-2 mb-4">
            <History className="h-4 w-4 text-[#139E46]" />
            <h3 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
              Histórico recente de ações
            </h3>
          </div>
          <div className="divide-y divide-[#DCE5DF] dark:divide-[#1F3D2B]">
            {auditLog.map((entry) => (
              <div key={entry.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <span className="text-[#1A241E] dark:text-[#F1F6F3] font-medium">{entry.action}</span>
                <span className="text-[#6C7D72] dark:text-[#9FB4A7] tabular-nums shrink-0">
                  {entry.module} · {entry.timestamp}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Termos de Uso, Política de Privacidade e Canal de Denúncia */}
        <section className="xl:col-span-5 space-y-3" aria-label="Documentos institucionais e canal de denúncia">
          <h3 className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3] px-1">
            Transparência, Termos e Segurança
          </h3>

        <button
          type="button"
          onClick={() => setActiveModal('terms')}
          className="ipam-surface w-full rounded-[22px] p-5 flex items-center justify-between gap-4 text-left hover:border-[#139E46]/50 transition-all cursor-pointer group"
        >
          <div className="flex items-center gap-4 min-w-0">
            <div className="h-11 w-11 rounded-2xl bg-[#139E46]/12 text-[#139E46] flex items-center justify-center shrink-0">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                Termos de Uso
              </p>
              <p className="text-xs text-[#4D5E54] dark:text-[#B7C9BE] mt-0.5">
                Condições de acesso, licença de dados e responsabilidades de uso da plataforma.
              </p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 text-[#6C7D72] group-hover:text-[#139E46] group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('privacy')}
          className="ipam-surface w-full rounded-[22px] p-5 flex items-center justify-between gap-4 text-left hover:border-[#139E46]/50 transition-all cursor-pointer group"
        >
          <div className="flex items-center gap-4 min-w-0">
            <div className="h-11 w-11 rounded-2xl bg-[#38BDF8]/15 text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
              <Lock className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                Política de Privacidade
              </p>
              <p className="text-xs text-[#4D5E54] dark:text-[#B7C9BE] mt-0.5">
                Diretrizes de proteção de dados pessoais (LGPD), sessão e armazenamento local.
              </p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 text-[#6C7D72] group-hover:text-[#139E46] group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('report')}
          className="ipam-surface w-full rounded-[22px] p-5 flex items-center justify-between gap-4 text-left hover:border-[#F59E0B]/60 transition-all cursor-pointer group"
        >
          <div className="flex items-center gap-4 min-w-0">
            <div className="h-11 w-11 rounded-2xl bg-[#F59E0B]/15 text-[#D97706] dark:text-[#F59E0B] flex items-center justify-center shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                  Denúncia
                </p>
                {submittedReports.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FCD34D] tabular-nums">
                    {submittedReports.length} {submittedReports.length === 1 ? 'registro' : 'registros'}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#4D5E54] dark:text-[#B7C9BE] mt-0.5">
                Canal confidencial para reportar queimadas ilegais, crimes ambientais ou condutas impróprias.
              </p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 text-[#6C7D72] group-hover:text-[#D97706] group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        {/* Botão Sair posicionado abaixo do card de Denúncia */}
        <div className="pt-2">
          <button
            type="button"
            onClick={requestLogout}
            className="w-full h-12 px-5 rounded-[20px] bg-red-500/10 hover:bg-red-500/18 border border-red-500/25 text-red-600 dark:text-red-400 text-sm font-semibold inline-flex items-center justify-center gap-2.5 cursor-pointer transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sair da Plataforma
          </button>
        </div>
        </section>
      </div>

      {/* Modal: Termos de Uso */}
      {activeModal === 'terms' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          onClick={closeModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ipam-terms-title"
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] rounded-[28px] bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] shadow-2xl flex flex-col overflow-hidden animate-ipam-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-[#DCE5DF] dark:border-[#1F3D2B] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-[#139E46]/12 text-[#139E46] flex items-center justify-center">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <h2 id="ipam-terms-title" className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                    Termos de Uso — IPAM Monitora
                  </h2>
                  <p className="text-[11px] text-[#6C7D72] dark:text-[#9FB4A7]">
                    Referência institucional TR 71.2026.4752 · Versão 1.0
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="h-9 w-9 rounded-full bg-[#F4F7F5] dark:bg-[#0D2417] text-[#4D5E54] dark:text-[#B7C9BE] flex items-center justify-center cursor-pointer"
                aria-label="Fechar termos de uso"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-6 py-5 overflow-y-auto space-y-4 text-xs leading-relaxed text-[#4D5E54] dark:text-[#C6D6CC]">
              <div>
                <h4 className="font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-1">1. Finalidade da Plataforma</h4>
                <p>
                  O IPAM Monitora é uma plataforma de inteligência territorial voltada ao monitoramento de focos de calor, qualidade do ar e proteção de florestas públicas na Amazônia Legal, destinada a pesquisadores, gestores públicos, brigadas e sociedade civil.
                </p>
              </div>
              <div>
                <h4 className="font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-1">2. Uso Responsável das Informações</h4>
                <p>
                  Os dados exibidos integram fontes públicas e institucionais de sensoriamento remoto e monitoramento ambiental. Indicadores, mapas e relatórios em PDF devem ser interpretados como apoio técnico à tomada de decisão, com citação adequada da fonte em publicações.
                </p>
              </div>
              <div>
                <h4 className="font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-1">3. Perfis de Acesso e Segurança</h4>
                <p>
                  Cada conta possui escopo compatível com seu perfil (Pesquisador, Gestor ou Público Geral). O usuário é responsável por manter a confidencialidade de suas credenciais e utilizar o botão de saída ao acessar dispositivos compartilhados.
                </p>
              </div>
              <div>
                <h4 className="font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-1">4. Propriedade Intelectual</h4>
                <p>
                  A identidade visual, textos, código-fonte e organização metodológica pertencem ao IPAM Amazônia e parceiros autorizados, sendo vedado o uso comercial não autorizado ou adulteração de boletins oficiais.
                </p>
              </div>
              <div>
                <h4 className="font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-1">5. Atualizações</h4>
                <p>
                  Estes termos podem ser atualizados periodicamente para refletir melhorias operacionais e adequações legais, mantendo-se disponíveis para consulta permanente neste módulo de perfil.
                </p>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-[#DCE5DF] dark:border-[#1F3D2B] flex justify-end">
              <button
                type="button"
                onClick={closeModal}
                className="h-10 px-6 rounded-full bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Política de Privacidade */}
      {activeModal === 'privacy' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          onClick={closeModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ipam-privacy-title"
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] rounded-[28px] bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] shadow-2xl flex flex-col overflow-hidden animate-ipam-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-[#DCE5DF] dark:border-[#1F3D2B] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-[#38BDF8]/15 text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center">
                  <Lock className="h-5 w-5" />
                </div>
                <div>
                  <h2 id="ipam-privacy-title" className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                    Política de Privacidade e LGPD
                  </h2>
                  <p className="text-[11px] text-[#6C7D72] dark:text-[#9FB4A7]">
                    Conformidade com a Lei nº 13.709/2018 · IPAM Amazônia
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="h-9 w-9 rounded-full bg-[#F4F7F5] dark:bg-[#0D2417] text-[#4D5E54] dark:text-[#B7C9BE] flex items-center justify-center cursor-pointer"
                aria-label="Fechar política de privacidade"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-6 py-5 overflow-y-auto space-y-4 text-xs leading-relaxed text-[#4D5E54] dark:text-[#C6D6CC]">
              <div>
                <h4 className="font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-1">1. Dados Tratados</h4>
                <p>
                  A plataforma utiliza apenas as informações necessárias para personalização e autenticação: nome completo, e-mail, instituição, cargo, foto de perfil opcional, preferências de tema/mapa e histórico de ações na sessão.
                </p>
              </div>
              <div>
                <h4 className="font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-1">2. Armazenamento e Persistência de Sessão</h4>
                <p>
                  Para manter sua sessão ativa mesmo após atualizar a página, seus dados de perfil e foto são armazenados localmente no navegador e só são limpos quando você confirma a opção “Sair da Plataforma”.
                </p>
              </div>
              <div>
                <h4 className="font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-1">3. Confidencialidade e Denúncias</h4>
                <p>
                  Relatos enviados pelo Canal de Denúncia podem ser registrados de forma anônima. Nenhuma informação pessoal é comercializada ou compartilhada com terceiros para fins publicitários.
                </p>
              </div>
              <div>
                <h4 className="font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-1">4. Direitos do Titular</h4>
                <p>
                  Você pode revisar, atualizar ou remover seu nome, e-mail e foto de perfil a qualquer momento nesta tela, em conformidade com os direitos de acesso, correção e eliminação previstos pela LGPD.
                </p>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-[#DCE5DF] dark:border-[#1F3D2B] flex justify-end">
              <button
                type="button"
                onClick={closeModal}
                className="h-10 px-6 rounded-full bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Canal de Denúncia */}
      {activeModal === 'report' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          onClick={closeModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ipam-report-title"
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] rounded-[28px] bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] shadow-2xl flex flex-col overflow-hidden animate-ipam-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-[#DCE5DF] dark:border-[#1F3D2B] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-[#F59E0B]/15 text-[#D97706] dark:text-[#F59E0B] flex items-center justify-center">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h2 id="ipam-report-title" className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                    Canal de Denúncia
                  </h2>
                  <p className="text-[11px] text-[#6C7D72] dark:text-[#9FB4A7]">
                    Envio seguro e confidencial · Protocolo automático
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="h-9 w-9 rounded-full bg-[#F4F7F5] dark:bg-[#0D2417] text-[#4D5E54] dark:text-[#B7C9BE] flex items-center justify-center cursor-pointer"
                aria-label="Fechar canal de denúncia"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-6 py-5 overflow-y-auto space-y-5">
              {lastProtocol ? (
                <div className="rounded-3xl bg-[#139E46]/10 border border-[#139E46]/25 p-5 text-center space-y-3">
                  <div className="h-12 w-12 rounded-full bg-[#139E46] text-white flex items-center justify-center mx-auto">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <h3 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                    Denúncia registrada com sucesso
                  </h3>
                  <p className="text-xs text-[#4D5E54] dark:text-[#C6D6CC]">
                    Guarde o número de protocolo abaixo para acompanhamento junto à equipe responsável.
                  </p>
                  <div className="inline-block px-5 py-2 rounded-full bg-white dark:bg-[#0D2417] border border-[#139E46]/35 font-mono text-sm font-bold text-[#139E46] tabular-nums">
                    {lastProtocol}
                  </div>
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setLastProtocol(null)}
                      className="h-9 px-4 rounded-full bg-[#F4F7F5] dark:bg-[#0D2417] text-[#1A241E] dark:text-[#F1F6F3] text-xs font-semibold cursor-pointer"
                    >
                      Nova denúncia
                    </button>
                    <button
                      type="button"
                      onClick={closeModal}
                      className="h-9 px-5 rounded-full bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold cursor-pointer"
                    >
                      Concluir
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitReport} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5 text-[#1A241E] dark:text-[#F1F6F3]">
                      Categoria da denúncia
                    </label>
                    <select
                      value={reportCategory}
                      onChange={(e) => setReportCategory(e.target.value)}
                      className="w-full h-11 px-4 rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs text-[#1A241E] dark:text-[#F1F6F3] focus:outline-none focus:ring-2 focus:ring-[#139E46]/35"
                    >
                      {REPORT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1.5 text-[#1A241E] dark:text-[#F1F6F3]">
                      Município / UF ou coordenadas (opcional)
                    </label>
                    <input
                      type="text"
                      value={reportLocation}
                      onChange={(e) => setReportLocation(e.target.value)}
                      placeholder="Ex.: São Félix do Xingu / PA"
                      className="w-full h-11 px-4 rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs text-[#1A241E] dark:text-[#F1F6F3] focus:outline-none focus:ring-2 focus:ring-[#139E46]/35"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1.5 text-[#1A241E] dark:text-[#F1F6F3]">
                      Descrição detalhada
                    </label>
                    <textarea
                      value={reportDescription}
                      onChange={(e) => setReportDescription(e.target.value)}
                      rows={4}
                      required
                      placeholder="Descreva o ocorrido, data aproximada, referências do local e qualquer informação útil para triagem..."
                      className="w-full p-4 rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs text-[#1A241E] dark:text-[#F1F6F3] focus:outline-none focus:ring-2 focus:ring-[#139E46]/35 resize-y"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 cursor-pointer rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417] p-3.5 border border-[#DCE5DF] dark:border-[#1F3D2B]">
                    <input
                      type="checkbox"
                      checked={reportAnonymous}
                      onChange={(e) => setReportAnonymous(e.target.checked)}
                      className="mt-0.5 accent-[#139E46] h-4 w-4 rounded"
                    />
                    <span className="text-xs text-[#1A241E] dark:text-[#F1F6F3]">
                      <strong>Enviar de forma anônima</strong>
                      <span className="block text-[11px] text-[#6C7D72] dark:text-[#9FB4A7] mt-0.5">
                        Seu nome e e-mail não serão vinculados ao protocolo registrado.
                      </span>
                    </span>
                  </label>

                  <div className="flex items-center justify-end gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="h-10 px-5 rounded-full bg-[#F4F7F5] dark:bg-[#0D2417] text-[#4D5E54] dark:text-[#B7C9BE] text-xs font-semibold cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="h-10 px-5 rounded-full bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Enviar denúncia
                    </button>
                  </div>
                </form>
              )}

              {submittedReports.length > 0 && (
                <div className="pt-4 border-t border-[#DCE5DF] dark:border-[#1F3D2B] space-y-2.5">
                  <h4 className="text-xs font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                    Protocolos registrados neste dispositivo
                  </h4>
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {submittedReports.map((rep) => (
                      <div
                        key={rep.id}
                        className="rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1A241E] dark:text-[#F1F6F3] font-mono tabular-nums">
                            {rep.protocol}
                            <span className="ml-2 font-sans font-semibold text-[10px] px-2 py-0.5 rounded-full bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FCD34D]">
                              {rep.status}
                            </span>
                          </p>
                          <p className="text-[11px] text-[#4D5E54] dark:text-[#B7C9BE] truncate">
                            {rep.category} · {rep.location} {rep.anonymous ? '· Anônima' : ''}
                          </p>
                        </div>
                        <span className="text-[10px] text-[#6C7D72] dark:text-[#9FB4A7] tabular-nums shrink-0">
                          {rep.createdAt}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileModule;

