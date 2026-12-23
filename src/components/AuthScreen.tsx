import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
  Building2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '../services/amazonData';
import type { UserRole } from '../types';
import { IpamLogo } from './IpamLogo';

type AuthMode = 'login' | 'register' | 'forgot';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const AuthScreen: React.FC = () => {
  const { loginAsRole, loginWithEmail, pushToast } = useApp();

  const [mode, setMode] = useState<AuthMode>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);

  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [email, setEmail] = useState('helena.albuquerque@ipam.org.br');
  const [password, setPassword] = useState('ipam@2026');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('pesquisador');
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const emailError = useMemo(() => {
    if (!email.trim()) return 'Informe seu e-mail institucional ou pessoal.';
    if (!EMAIL_RE.test(email.trim())) return 'Formato de e-mail inválido.';
    return '';
  }, [email]);

  const passwordError = useMemo(() => {
    if (mode === 'forgot') return '';
    if (!password) return 'Informe sua senha.';
    if (password.length < 6) return 'A senha deve ter ao menos 6 caracteres.';
    return '';
  }, [mode, password]);

  const confirmError = useMemo(() => {
    if (mode !== 'register') return '';
    if (!confirmPassword) return 'Confirme sua senha.';
    if (confirmPassword !== password) return 'As senhas não coincidem.';
    return '';
  }, [mode, password, confirmPassword]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, institution: true, email: true, password: true, confirmPassword: true });

    if (mode === 'forgot') {
      if (emailError) return;
      setSubmitting(true);
      window.setTimeout(() => {
        setSubmitting(false);
        setRecoverySent(true);
        pushToast('Link enviado', `Instruções de recuperação enviadas para ${email.trim()}.`, 'success');
      }, 650);
      return;
    }

    if (mode === 'register') {
      if (!name.trim() || !institution.trim() || emailError || passwordError || confirmError) return;
      setSubmitting(true);
      window.setTimeout(() => {
        setSubmitting(false);
        loginWithEmail(email, name, selectedRole, institution);
      }, 600);
      return;
    }

    if (emailError || passwordError) return;
    setSubmitting(true);
    window.setTimeout(() => {
      setSubmitting(false);
      loginWithEmail(email, undefined, selectedRole);
    }, 550);
  };

  const handleGoogleLogin = () => {
    setSubmitting(true);
    window.setTimeout(() => {
      setSubmitting(false);
      loginAsRole(selectedRole, 'google');
    }, 500);
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setRecoverySent(false);
    setTouched({});
  };

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-[#F4F7F5] dark:bg-[#091810]">
      {/* Left cinematic Amazon column (desktop) */}
      <aside className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between overflow-hidden bg-[#0D2417] text-white p-10 xl:p-14">
        <video
          src="https://f2170454.delivery.rocketcdn.me/wp-content/uploads/2026/02/verra-hero-video-min.mp4"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-90"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(13,36,23,0.88) 0%, rgba(13,36,23,0.68) 50%, rgba(13,36,23,0.34) 100%)',
          }}
        />

        <div className="relative z-10 flex items-center justify-between">
          <IpamLogo variant="white" className="h-12" />
          <span className="text-xs font-medium text-[#B7C9BE]">
            Amazônia Legal · Sala de Situação
          </span>
        </div>

        <div className="relative z-10 max-w-xl my-auto py-12">
          <h1 className="text-3xl xl:text-4xl font-bold leading-tight tracking-tight text-white [text-wrap:balance]">
            Inteligência territorial para monitorar fogo, fumaça e florestas públicas.
          </h1>
          <p className="mt-4 text-base text-[#D3E2D8] leading-relaxed">
            Integração de baixa latência entre satélites ambientais, qualidade do ar e cadastros fundiários para apoiar decisões rápidas de prevenção e resposta na Amazônia Legal.
          </p>

          <div className="mt-10 grid grid-cols-3 gap-6 pt-8 border-t border-white/15">
            <div>
              <p className="text-2xl xl:text-3xl font-bold tabular-nums text-white">342</p>
              <p className="mt-1 text-xs text-[#B7C9BE]">Focos ativos (24h)</p>
            </div>
            <div>
              <p className="text-2xl xl:text-3xl font-bold tabular-nums text-white">2,16M</p>
              <p className="mt-1 text-xs text-[#B7C9BE]">Hectares de FPND</p>
            </div>
            <div>
              <p className="text-2xl xl:text-3xl font-bold tabular-nums text-white">9 estados</p>
              <p className="mt-1 text-xs text-[#B7C9BE]">Cobertura contínua</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-[#B7C9BE]">
          <span>IPAM Amazônia · Instituto de Pesquisa Ambiental da Amazônia</span>
          <span className="tabular-nums">Termo de Referência 71.2026.4752</span>
        </div>
      </aside>

      {/* Right auth card column */}
      <main className="lg:col-span-6 xl:col-span-5 flex flex-col items-center justify-center p-5 sm:p-8 lg:p-10">
        <div className="w-full max-w-md">
          {/* Mobile header brand */}
          <div className="lg:hidden flex flex-col items-center text-center mb-7">
            <div className="rounded-2xl bg-[#0D2417] px-5 py-3 mb-3">
              <IpamLogo variant="white" className="h-9" />
            </div>
            <p className="text-xs text-[#4D5E54] dark:text-[#B7C9BE]">
              Monitoramento do Fogo e Florestas Públicas
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] shadow-sm p-6 sm:p-8">
            <div className="flex items-start justify-between gap-3 mb-6">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#1A241E] dark:text-[#F1F6F3] tracking-tight">
                  {mode === 'login' && 'Acessar IPAM Monitora'}
                  {mode === 'register' && 'Criar conta institucional'}
                  {mode === 'forgot' && 'Recuperar senha'}
                </h2>
                <p className="mt-1 text-sm text-[#4D5E54] dark:text-[#B7C9BE]">
                  {mode === 'login' && 'Entre com suas credenciais ou escolha um perfil de demonstração.'}
                  {mode === 'register' && 'Solicite acesso aos módulos de monitoramento da Amazônia Legal.'}
                  {mode === 'forgot' && 'Enviaremos um link seguro para redefinir sua senha.'}
                </p>
              </div>
              {mode !== 'login' && (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#139E46] hover:text-[#0F843A] cursor-pointer shrink-0 pt-1"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Voltar
                </button>
              )}
            </div>

            {mode === 'forgot' && recoverySent ? (
              <div className="py-6 text-center space-y-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#139E46]/12 text-[#139E46]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[#1A241E] dark:text-[#F1F6F3]">
                    Verifique sua caixa de entrada
                  </h3>
                  <p className="mt-1.5 text-sm text-[#4D5E54] dark:text-[#B7C9BE]">
                    Se o endereço <strong className="text-[#1A241E] dark:text-white">{email}</strong> estiver cadastrado, você receberá as instruções em poucos minutos.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="w-full h-11 rounded-xl bg-[#139E46] hover:bg-[#0F843A] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Retornar ao login
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {mode === 'register' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] mb-1.5">
                        Nome completo
                      </label>
                      <div className="relative">
                        <User className="h-4 w-4 text-[#6C7D72] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                          placeholder="Ex.: Dra. Ana Beatriz Silva"
                          className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-sm text-[#1A241E] dark:text-[#F1F6F3] placeholder:text-[#6C7D72] focus:outline-none focus:ring-2 focus:ring-[#139E46]/40 focus:border-[#139E46]"
                        />
                      </div>
                      {touched.name && !name.trim() && (
                        <p className="mt-1 text-xs text-red-600 dark:text-red-400">Informe seu nome completo.</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] mb-1.5">
                        Instituição ou órgão
                      </label>
                      <div className="relative">
                        <Building2 className="h-4 w-4 text-[#6C7D72] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={institution}
                          onChange={(e) => setInstitution(e.target.value)}
                          onBlur={() => setTouched((t) => ({ ...t, institution: true }))}
                          placeholder="Ex.: IPAM, SEMAS-PA, Defesa Civil"
                          className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-sm text-[#1A241E] dark:text-[#F1F6F3] placeholder:text-[#6C7D72] focus:outline-none focus:ring-2 focus:ring-[#139E46]/40 focus:border-[#139E46]"
                        />
                      </div>
                      {touched.institution && !institution.trim() && (
                        <p className="mt-1 text-xs text-red-600 dark:text-red-400">Informe a instituição vinculada.</p>
                      )}
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] mb-1.5">
                    E-mail
                  </label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-[#6C7D72] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                      placeholder="nome@instituicao.org.br"
                      autoComplete="email"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-sm text-[#1A241E] dark:text-[#F1F6F3] placeholder:text-[#6C7D72] focus:outline-none focus:ring-2 focus:ring-[#139E46]/40 focus:border-[#139E46]"
                    />
                  </div>
                  {touched.email && emailError && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">{emailError}</p>
                  )}
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3]">
                        Senha
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-xs font-medium text-[#139E46] hover:text-[#0F843A] cursor-pointer"
                        >
                          Esqueci minha senha
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="h-4 w-4 text-[#6C7D72] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                        placeholder="Mínimo 6 caracteres"
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-sm text-[#1A241E] dark:text-[#F1F6F3] placeholder:text-[#6C7D72] focus:outline-none focus:ring-2 focus:ring-[#139E46]/40 focus:border-[#139E46]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6C7D72] hover:text-[#1A241E] dark:hover:text-white cursor-pointer"
                        aria-label={showPassword ? 'Ocultar senha' : 'Visualizar senha'}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {touched.password && passwordError && (
                      <p className="mt-1 text-xs text-red-600 dark:text-red-400">{passwordError}</p>
                    )}
                  </div>
                )}

                {mode === 'register' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] mb-1.5">
                        Confirmar senha
                      </label>
                      <div className="relative">
                        <Lock className="h-4 w-4 text-[#6C7D72] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type={showConfirm ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          onBlur={() => setTouched((t) => ({ ...t, confirmPassword: true }))}
                          placeholder="Repita sua senha"
                          className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-sm text-[#1A241E] dark:text-[#F1F6F3] placeholder:text-[#6C7D72] focus:outline-none focus:ring-2 focus:ring-[#139E46]/40 focus:border-[#139E46]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirm((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6C7D72] hover:text-[#1A241E] dark:hover:text-white cursor-pointer"
                          aria-label={showConfirm ? 'Ocultar confirmação de senha' : 'Visualizar confirmação de senha'}
                        >
                          {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {touched.confirmPassword && confirmError && (
                        <p className="mt-1 text-xs text-red-600 dark:text-red-400">{confirmError}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] mb-1.5">
                        Perfil solicitado
                      </label>
                      <select
                        value={selectedRole}
                        onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                        className="w-full h-11 px-3.5 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-sm text-[#1A241E] dark:text-[#F1F6F3] focus:outline-none focus:ring-2 focus:ring-[#139E46]/40 focus:border-[#139E46]"
                      >
                        {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                          <option key={role} value={role}>
                            {ROLE_LABELS[role]}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-xs text-[#6C7D72] dark:text-[#9FB4A7]">
                        {ROLE_DESCRIPTIONS[selectedRole]}
                      </p>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-xl bg-[#139E46] hover:bg-[#0F843A] disabled:opacity-70 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {submitting
                    ? 'Processando...'
                    : mode === 'login'
                      ? 'Entrar na plataforma'
                      : mode === 'register'
                        ? 'Criar conta e acessar'
                        : 'Enviar link de recuperação'}
                </button>
              </form>
            )}

            {mode === 'login' && (
              <>
                <div className="my-5 flex items-center gap-3">
                  <div className="h-px flex-1 bg-[#DCE5DF] dark:bg-[#1F3D2B]" />
                  <span className="text-xs text-[#6C7D72] dark:text-[#9FB4A7]">ou continue com</span>
                  <div className="h-px flex-1 bg-[#DCE5DF] dark:bg-[#1F3D2B]" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={submitting}
                  className="w-full h-11 rounded-xl bg-white dark:bg-[#0D2417] hover:bg-[#F4F7F5] dark:hover:bg-[#193525] border border-[#DCE5DF] dark:border-[#1F3D2B] text-sm font-medium text-[#1A241E] dark:text-[#F1F6F3] flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                >
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  Entrar com Google
                </button>

                {/* RBAC quick demo switcher */}
                <div className="mt-6 pt-5 border-t border-[#DCE5DF] dark:border-[#1F3D2B]">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] mb-2.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#139E46]" />
                    Acesso rápido por perfil (RBAC)
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {(['pesquisador', 'gestor', 'publico'] as UserRole[]).map((role) => (
                      <button
                        key={role}
                        type="button"
                        onClick={() => loginAsRole(role, 'demo')}
                        className="group flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] hover:bg-[#ECF2EE] dark:hover:bg-[#193525] border border-transparent hover:border-[#139E46]/40 text-left transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3]">
                            {ROLE_LABELS[role]}
                          </p>
                          <p className="text-[11px] text-[#6C7D72] dark:text-[#9FB4A7] truncate">
                            {ROLE_DESCRIPTIONS[role]}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-[#139E46] shrink-0">
                          Entrar
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="mt-6 text-center text-xs text-[#4D5E54] dark:text-[#B7C9BE]">
              {mode === 'login' ? (
                <>
                  Não possui conta?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="font-semibold text-[#139E46] hover:text-[#0F843A] cursor-pointer"
                  >
                    Criar conta
                  </button>
                </>
              ) : (
                <>
                  Já possui acesso?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-semibold text-[#139E46] hover:text-[#0F843A] cursor-pointer"
                  >
                    Entrar
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
