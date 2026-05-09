"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  API_BASE_URL,
  apiRequest,
  decodeToken,
  formatCurrency,
  formatDate,
  isExpiredToken,
  todayInputValue,
} from "../_lib/api";
import { getHelpContent } from "../_lib/help-content";

const STORAGE_TOKEN_KEY = "snacktrack.token";
const STORAGE_REFRESH_KEY = "snacktrack.refreshToken";

const VIEW_META = {
  workspaces: {
    label: "Workspaces",
    eyebrow: "Inicio",
    title: "Selecionar workspace",
    description: "Escolha o contexto operacional antes de abrir caixa ou lancar valores.",
  },
  dashboard: {
    label: "Dashboard",
    eyebrow: "Resumo",
    title: "Dashboard do workspace",
    description: "Saldo, status do caixa e ultimos lancamentos em uma visao rapida.",
  },
  opening: {
    label: "Caixas",
    eyebrow: "Caixa",
    title: "Caixas",
    description: "Abra, acompanhe, reabra e feche caixas do workspace.",
  },
  movements: {
    label: "Lancamentos",
    eyebrow: "Operacao",
    title: "Lancamentos",
    description: "Registre entradas, saidas e reforcos sem poluir o dashboard.",
  },
  statement: {
    label: "Extrato",
    eyebrow: "Historico",
    title: "Historico e extrato",
    description: "Consulte os eventos financeiros do workspace.",
  },
  closing: {
    label: "Fechamento",
    eyebrow: "Caixa",
    title: "Fechamento de caixa",
    description: "Confira o saldo e encerre o caixa aberto com seguranca.",
  },
  settings: {
    label: "Mais",
    eyebrow: "Administracao",
    title: "Mais opcoes",
    description: "Origens, configuracoes do workspace e dados do perfil.",
  },
  profile: {
    label: "Perfil",
    eyebrow: "Conta",
    title: "Perfil do usuario",
    description: "Dados da sessao, cadastro basico e saida segura.",
  },
};

const APP_TABS = [
  { key: "dashboard", label: "Inicio", icon: "I" },
  { key: "opening", label: "Caixas", icon: "C", matches: ["opening", "closing"] },
  { key: "movements", label: "Lancar", icon: "+" },
  { key: "statement", label: "Extrato", icon: "E" },
  { key: "settings", label: "Mais", icon: "M", matches: ["settings", "profile"] },
];

const MOVEMENT_TYPE_LABELS = {
  entrada: "Entrada",
  saida: "Saida",
};

const initialAuthForm = {
  firstName: "",
  lastName: "",
  email: "",
  password: "",
};

const initialOpeningForm = {
  initialValue: "0",
  description: "",
};

const initialMovementForm = {
  type: "entrada",
  value: "",
  date: todayInputValue(),
  description: "",
  originId: "",
};

const initialRefillForm = {
  value: "",
  date: todayInputValue(),
  description: "",
};

const initialOriginForm = {
  name: "",
  type: "entrada",
  description: "",
};

function sortedByDateDesc(items, field = "date") {
  return [...items].sort((a, b) => new Date(b[field] || b.createdAt) - new Date(a[field] || a.createdAt));
}

function sortedOrigins(items) {
  return [...items].sort((a, b) => {
    if (a.type !== b.type) {
      return a.type === "entrada" ? -1 : 1;
    }

    return String(a.name || "").localeCompare(String(b.name || ""), "pt-BR");
  });
}

function getOriginTypeLabel(type) {
  return MOVEMENT_TYPE_LABELS[type] || "Origem";
}

function isMovementType(type) {
  return type === "entrada" || type === "saida";
}

function statusLabel(status) {
  return status === "open" ? "Caixa aberto" : "Sem caixa aberto";
}

function getCashStats(cashRegister) {
  const movements = Array.isArray(cashRegister?.movements)
    ? cashRegister.movements.filter((item) => typeof item === "object")
    : [];
  const refills = Array.isArray(cashRegister?.refills)
    ? cashRegister.refills.filter((item) => typeof item === "object")
    : [];

  return {
    entradas: movements
      .filter((movement) => movement.type === "entrada")
      .reduce((total, movement) => total + Number(movement.value || 0), 0),
    saidas: movements
      .filter((movement) => movement.type === "saida")
      .reduce((total, movement) => total + Number(movement.value || 0), 0),
    reforcos: refills.reduce((total, refill) => total + Number(refill.value || 0), 0),
    movimentos: movements.length,
    refills: refills.length,
  };
}

function combineActivity(movements, refills) {
  const normalizedMovements = movements.map((movement) => ({
    ...movement,
    kind: movement.type,
    kindLabel: movement.type === "saida" ? "Saida" : "Entrada",
    originLabel: movement.originId?.name || "Operacao",
    signedValue: movement.type === "saida" ? -Number(movement.value || 0) : Number(movement.value || 0),
  }));

  const normalizedRefills = refills.map((refill) => ({
    ...refill,
    kind: "reforco",
    kindLabel: "Reforco",
    originLabel: "Caixa",
    signedValue: Number(refill.value || 0),
  }));

  return sortedByDateDesc([...normalizedMovements, ...normalizedRefills]);
}

function ContextualHelp({ helpKey, onClose }) {
  const content = getHelpContent(helpKey);

  return (
    <div className="modal-backdrop" role="presentation">
      <section aria-labelledby="help-title" aria-modal="true" className="help-modal" role="dialog">
        <header className="help-modal__header">
          <div>
            <span className="eyebrow">Ajuda contextual</span>
            <h2 id="help-title">{content.title}</h2>
          </div>
          <button aria-label="Fechar ajuda" className="icon-button" onClick={onClose} type="button">
            x
          </button>
        </header>

        <div className="help-modal__body">
          <section>
            <h3>Objetivo</h3>
            <p>{content.objective}</p>
          </section>
          <section>
            <h3>Passo a passo</h3>
            <ol>
              {content.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>
          <section>
            <h3>Dicas</h3>
            <ul>
              {content.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </section>
          <section>
            <h3>Erros comuns</h3>
            <ul>
              {content.commonErrors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </section>
        </div>
      </section>
    </div>
  );
}

function HelpButton({ helpKey, onOpen }) {
  return (
    <button aria-label={`Abrir ajuda de ${VIEW_META[helpKey]?.label || "tela"}`} className="help-button" onClick={onOpen} type="button">
      ?
    </button>
  );
}

function Notice({ notice, onDismiss }) {
  if (!notice?.message) {
    return null;
  }

  return (
    <div className={`notice notice--${notice.type || "info"}`} role="status">
      <span>{notice.message}</span>
      <button aria-label="Dispensar aviso" onClick={onDismiss} type="button">
        x
      </button>
    </div>
  );
}

function EmptyState({ title, description, action }) {
  return (
    <div className="empty-state">
      <div className="empty-state__mark">ST</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

function AuthScreen({
  authMode,
  setAuthMode,
  authForm,
  setAuthForm,
  handleAuth,
  loading,
  notice,
  sessionNotice,
  onDismissNotice,
  onOpenHelp,
}) {
  return (
    <main className="auth-page">
      <section className="auth-brand">
        <div className="auth-brand__top">
          <Image
            alt="SnackTrack"
            className="auth-brand__logo"
            height={180}
            priority
            src="/brand/snacktrack-logo-horizontal.png"
            width={360}
          />
          <HelpButton helpKey="auth" onOpen={() => onOpenHelp("auth")} />
        </div>

        <div className="auth-brand__copy">
          <span className="eyebrow">SnackTrack</span>
          <h1>Caixa claro para negocios pequenos.</h1>
          <p>
            Workspaces, abertura de caixa, entradas, saidas, reforcos e fechamento em uma rotina mais simples de operar.
          </p>
        </div>

        <div className="auth-brand__status">
          <span>API conectada em</span>
          <strong>{API_BASE_URL}</strong>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-panel__header">
          <div>
            <span className="eyebrow">Acesso</span>
            <h2>{authMode === "login" ? "Entrar" : "Criar conta"}</h2>
          </div>
        </div>

        {sessionNotice && <div className="notice notice--warning">{sessionNotice}</div>}
        <Notice notice={notice} onDismiss={onDismissNotice} />

        <div className="segmented-control" role="tablist">
          <button className={authMode === "login" ? "active" : ""} onClick={() => setAuthMode("login")} type="button">
            Entrar
          </button>
          <button
            className={authMode === "register" ? "active" : ""}
            onClick={() => setAuthMode("register")}
            type="button"
          >
            Criar conta
          </button>
        </div>

        <form className="form-stack" onSubmit={handleAuth}>
          {authMode === "register" && (
            <div className="field-row">
              <label>
                Nome
                <input
                  autoComplete="given-name"
                  minLength={2}
                  onChange={(event) => setAuthForm({ ...authForm, firstName: event.target.value })}
                  required
                  value={authForm.firstName}
                />
              </label>
              <label>
                Sobrenome
                <input
                  autoComplete="family-name"
                  minLength={2}
                  onChange={(event) => setAuthForm({ ...authForm, lastName: event.target.value })}
                  required
                  value={authForm.lastName}
                />
              </label>
            </div>
          )}

          <label>
            Email
            <input
              autoComplete="email"
              onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })}
              required
              type="email"
              value={authForm.email}
            />
          </label>

          <label>
            Senha
            <input
              autoComplete={authMode === "login" ? "current-password" : "new-password"}
              minLength={6}
              onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })}
              required
              type="password"
              value={authForm.password}
            />
          </label>

          <button className="button button--primary button--wide" disabled={loading} type="submit">
            {loading ? "Processando" : authMode === "login" ? "Entrar" : "Criar e entrar"}
          </button>
        </form>
      </section>
    </main>
  );
}

function WorkspaceSelectionScreen({
  loading,
  onCreateWorkspace,
  onLogout,
  onOpenHelp,
  onSelectWorkspace,
  user,
  workspaces,
  workspaceName,
  setWorkspaceName,
}) {
  return (
    <main className="workspace-select-page">
      <header className="workspace-select-header">
        <Image
          alt="SnackTrack"
          className="workspace-select-logo"
          height={86}
          priority
          src="/brand/snacktrack-logo-horizontal.png"
          width={220}
        />
        <div className="workspace-select-actions">
          <HelpButton helpKey="workspaces" onOpen={() => onOpenHelp("workspaces")} />
          <button className="button button--subtle" onClick={onLogout} type="button">
            Sair
          </button>
        </div>
      </header>

      <section className="workspace-hero">
        <div>
          <span className="eyebrow">Ola, {user?.firstName || "usuario"}</span>
          <h1>Escolha um workspace para comecar.</h1>
          <p>
            O SnackTrack funciona como uma ferramenta de trabalho: sua conta acessa os workspaces que voce criou ou dos
            quais participa. Se ainda nao houver nenhum, crie seu primeiro workspace e voce entra como Owner.
          </p>
        </div>
      </section>

      <section className="workspace-selection-grid">
        <article className="panel">
          <div className="panel__header">
            <div>
              <span className="eyebrow">Seus workspaces</span>
              <h2>{workspaces.length ? "Selecione para entrar" : "Nenhum workspace vinculado"}</h2>
            </div>
          </div>
          <div className="workspace-grid workspace-grid--large">
            {workspaces.map((workspace) => (
              <button
                className="workspace-card workspace-card--large"
                key={workspace._id}
                onClick={() => onSelectWorkspace(workspace._id)}
                type="button"
              >
                <strong>{workspace.name}</strong>
                <span>{workspace.members?.length || 0} membro(s)</span>
                <small>Entrar no painel</small>
              </button>
            ))}
            {workspaces.length === 0 && (
              <EmptyState
                description="Crie um workspace para organizar caixas, lancamentos, origens e extratos deste negocio."
                title="Voce ainda nao participa de nenhum workspace"
              />
            )}
          </div>
        </article>

        <article className="panel panel--highlight">
          <div className="panel__header">
            <div>
              <span className="eyebrow">Novo workspace</span>
              <h2>Criar meu workspace</h2>
            </div>
          </div>
          <form className="form-stack" onSubmit={onCreateWorkspace}>
            <label>
              Nome do workspace
              <input
                minLength={3}
                onChange={(event) => setWorkspaceName(event.target.value)}
                placeholder="Ex: Snack da Praca"
                required
                value={workspaceName}
              />
            </label>
            <button className="button button--primary" disabled={loading} type="submit">
              Criar e entrar
            </button>
          </form>
          <p>
            Ao criar, o backend vincula seu usuario ao workspace com a role Owner, com as maiores permissoes do fluxo atual.
          </p>
        </article>
      </section>
    </main>
  );
}

function BottomTabs({ activeView, onSelectView }) {
  return (
    <nav aria-label="Navegacao principal" className="bottom-tabs">
      {APP_TABS.map((tab) => {
        const matches = tab.matches || [tab.key];
        const active = matches.includes(activeView);

        return (
          <button className={active ? "bottom-tab active" : "bottom-tab"} key={tab.key} onClick={() => onSelectView(tab.key)} type="button">
            <span>{tab.icon}</span>
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}

function Topbar({ activeView, cashRegister, onOpenHelp, onSelectWorkspaceView, selectedWorkspace }) {
  const meta = VIEW_META[activeView] || VIEW_META.dashboard;

  return (
    <header className="topbar">
      <div>
        <span className="eyebrow">{meta.eyebrow}</span>
        <h1>{meta.title}</h1>
        <p>{meta.description}</p>
      </div>
      <div className="topbar-actions">
        <div className="workspace-chip">
          <span>{selectedWorkspace?.name || "Sem workspace"}</span>
          <strong>{statusLabel(cashRegister?.status)}</strong>
        </div>
        <button className="button button--subtle" onClick={onSelectWorkspaceView} type="button">
          Trocar workspace
        </button>
        <HelpButton helpKey={activeView} onOpen={() => onOpenHelp(activeView)} />
      </div>
    </header>
  );
}

function MetricCard({ label, value, tone, detail }) {
  return (
    <article className={`metric-card ${tone ? `metric-card--${tone}` : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </article>
  );
}

function DashboardView({ activity, cashRegister, movementTotals, refillTotal, selectedWorkspace, setActiveView }) {
  const nextAction = !selectedWorkspace
    ? { label: "Criar workspace", view: "workspaces" }
    : cashRegister?.status === "open"
      ? { label: "Novo lancamento", view: "movements" }
      : { label: "Abrir caixa", view: "opening" };

  return (
    <div className="view-stack">
      <section className="metrics-grid">
        <MetricCard detail={cashRegister ? statusLabel(cashRegister.status) : "Aguardando abertura"} label="Saldo do caixa" value={formatCurrency(cashRegister?.balance)} />
        <MetricCard label="Entradas" tone="positive" value={formatCurrency(movementTotals.entradas)} />
        <MetricCard label="Saidas" tone="negative" value={formatCurrency(movementTotals.saidas)} />
        <MetricCard label="Reforcos" tone="warning" value={formatCurrency(refillTotal)} />
      </section>

      <section className="dashboard-grid">
        <article className="panel panel--highlight">
          <div className="panel__header">
            <div>
              <span className="eyebrow">Proximo passo</span>
              <h2>{nextAction.label}</h2>
            </div>
            <button className="button button--primary" onClick={() => setActiveView(nextAction.view)} type="button">
              Ir agora
            </button>
          </div>
          <p>
            {cashRegister?.status === "open"
              ? "O caixa esta aberto. Registre entradas, saidas ou reforcos e acompanhe o saldo no extrato."
              : "A rotina financeira fica mais clara quando o dia comeca pela abertura do caixa."}
          </p>
        </article>

        <article className="panel">
          <div className="panel__header">
            <div>
              <span className="eyebrow">Caixa atual</span>
              <h2>{cashRegister?.description || "Nenhum caixa aberto"}</h2>
            </div>
            <span className={`badge ${cashRegister?.status === "open" ? "badge--success" : "badge--warning"}`}>
              {statusLabel(cashRegister?.status)}
            </span>
          </div>
          <div className="definition-list">
            <span>Abertura</span>
            <strong>{formatDate(cashRegister?.openingDate)}</strong>
            <span>Valor inicial</span>
            <strong>{formatCurrency(cashRegister?.initialValue)}</strong>
            <span>Final previsto</span>
            <strong>{formatCurrency(cashRegister?.finalValue || cashRegister?.balance)}</strong>
          </div>
        </article>
      </section>

      <ActivityPanel activity={activity.slice(0, 8)} title="Ultimos eventos" />
    </div>
  );
}

function OpeningView({ cashRegister, loading, onOpenCashRegister, openingForm, setOpeningForm, setActiveView }) {
  if (cashRegister?.status === "open") {
    return (
      <div className="view-stack">
        <article className="panel panel--highlight">
          <div className="panel__header">
            <div>
              <span className="eyebrow">Caixa aberto</span>
              <h2>{cashRegister.description || "Caixa atual"}</h2>
            </div>
            <span className="badge badge--success">Operando</span>
          </div>
          <div className="definition-list definition-list--wide">
            <span>Abertura</span>
            <strong>{formatDate(cashRegister.openingDate)}</strong>
            <span>Valor inicial</span>
            <strong>{formatCurrency(cashRegister.initialValue)}</strong>
            <span>Saldo atual</span>
            <strong>{formatCurrency(cashRegister.balance)}</strong>
          </div>
          <div className="button-row">
            <button className="button button--primary" onClick={() => setActiveView("movements")} type="button">
              Lancar movimento
            </button>
            <button className="button button--subtle" onClick={() => setActiveView("closing")} type="button">
              Conferir fechamento
            </button>
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="view-stack">
      <article className="panel form-panel">
        <div className="panel__header">
          <div>
            <span className="eyebrow">Abertura</span>
            <h2>Abrir caixa</h2>
          </div>
        </div>
        <form className="form-stack" onSubmit={onOpenCashRegister}>
          <div className="field-row">
            <label>
              Valor inicial
              <input
                min="0"
                onChange={(event) => setOpeningForm({ ...openingForm, initialValue: event.target.value })}
                step="0.01"
                type="number"
                value={openingForm.initialValue}
              />
            </label>
            <label>
              Data
              <input readOnly type="text" value={formatDate(new Date())} />
            </label>
          </div>
          <label>
            Descricao
            <input
              onChange={(event) => setOpeningForm({ ...openingForm, description: event.target.value })}
              placeholder="Ex: Caixa do dia"
              value={openingForm.description}
            />
          </label>
          <button className="button button--primary" disabled={loading} type="submit">
            Abrir caixa
          </button>
        </form>
      </article>
    </div>
  );
}

function MovementsView({
  cashRegister,
  loading,
  movementForm,
  onCreateMovement,
  onCreateRefill,
  origins,
  refillForm,
  setActiveView,
  setMovementForm,
  setRefillForm,
}) {
  const isRefill = movementForm.type === "reforco";
  const movementOrigins = origins.filter((origin) => isMovementType(origin.type));
  const selectedOrigin = movementOrigins.find((origin) => origin._id === movementForm.originId) || null;
  const selectedMovementType = selectedOrigin?.type || "entrada";
  const selectedMovementLabel = getOriginTypeLabel(selectedMovementType);
  const firstOrigin = movementOrigins[0] || null;

  return (
    <div className="view-stack">
      {cashRegister?.status !== "open" && (
        <div className="notice notice--warning">
          <span>Sem caixa aberto. O lancamento pode ficar no historico, mas o fluxo recomendado e abrir o caixa antes.</span>
          <button onClick={() => setActiveView("opening")} type="button">
            Abrir caixa
          </button>
        </div>
      )}

      <article className="panel form-panel">
        <div className="panel__header">
          <div>
            <span className="eyebrow">Novo lancamento</span>
            <h2>{isRefill ? "Reforco de caixa" : selectedMovementLabel}</h2>
          </div>
        </div>

        <div className="segmented-control">
          <button
            className={!isRefill ? "active" : ""}
            onClick={() =>
              setMovementForm({
                ...movementForm,
                type: firstOrigin?.type || "entrada",
                originId: movementForm.originId || firstOrigin?._id || "",
              })
            }
            type="button"
          >
            Movimento
          </button>
          <button
            className={isRefill ? "active" : ""}
            onClick={() => setMovementForm({ ...movementForm, type: "reforco" })}
            type="button"
          >
            Reforco
          </button>
        </div>

        {isRefill ? (
          <form className="form-stack" onSubmit={onCreateRefill}>
            <div className="field-row">
              <label>
                Valor
                <input
                  min="0.01"
                  onChange={(event) => setRefillForm({ ...refillForm, value: event.target.value })}
                  required
                  step="0.01"
                  type="number"
                  value={refillForm.value}
                />
              </label>
              <label>
                Data
                <input
                  onChange={(event) => setRefillForm({ ...refillForm, date: event.target.value })}
                  required
                  type="date"
                  value={refillForm.date}
                />
              </label>
            </div>
            <label>
              Descricao
              <input
                onChange={(event) => setRefillForm({ ...refillForm, description: event.target.value })}
                placeholder="Ex: Troco extra"
                value={refillForm.description}
              />
            </label>
            <button className="button button--primary" disabled={loading} type="submit">
              Registrar reforco
            </button>
          </form>
        ) : (
          <form className="form-stack" onSubmit={onCreateMovement}>
            {movementOrigins.length === 0 && (
              <div className="notice notice--warning">
                <span>Crie uma origem de entrada ou saida em Mais antes de registrar movimentacoes.</span>
                <button onClick={() => setActiveView("settings")} type="button">
                  Criar origem
                </button>
              </div>
            )}
            <div className="field-row">
              <label>
                Valor
                <input
                  min="0.01"
                  onChange={(event) => setMovementForm({ ...movementForm, value: event.target.value })}
                  required
                  step="0.01"
                  type="number"
                  value={movementForm.value}
                />
              </label>
              <label>
                Data
                <input
                  onChange={(event) => setMovementForm({ ...movementForm, date: event.target.value })}
                  required
                  type="date"
                  value={movementForm.date}
                />
              </label>
            </div>
            <label>
              Origem
              <select
                disabled={movementOrigins.length === 0}
                onChange={(event) => {
                  const origin = movementOrigins.find((item) => item._id === event.target.value);
                  setMovementForm({
                    ...movementForm,
                    originId: event.target.value,
                    type: origin?.type || movementForm.type,
                  });
                }}
                required
                value={movementForm.originId}
              >
                <option value="">Selecione uma origem</option>
                {movementOrigins.map((origin) => (
                  <option key={origin._id} value={origin._id}>
                    {origin.name} - {getOriginTypeLabel(origin.type)}
                  </option>
                ))}
              </select>
            </label>
            {selectedOrigin && (
              <div className={`movement-type-callout movement-type-callout--${selectedMovementType}`}>
                <span>{selectedMovementLabel}</span>
                <p>
                  O tipo do movimento vem da origem selecionada.{" "}
                  {selectedMovementType === "saida" ? "Este valor sera subtraido dos totais." : "Este valor sera somado aos totais."}
                </p>
              </div>
            )}
            <label>
              Descricao
              <input
                onChange={(event) => setMovementForm({ ...movementForm, description: event.target.value })}
                placeholder={selectedMovementType === "entrada" ? "Ex: Venda balcao" : "Ex: Compra de insumos"}
                value={movementForm.description}
              />
            </label>
            <button className="button button--primary" disabled={loading || movementOrigins.length === 0} type="submit">
              Registrar {selectedMovementLabel.toLowerCase()}
            </button>
          </form>
        )}
      </article>
    </div>
  );
}

function ActivityPanel({ activity, title = "Extrato" }) {
  return (
    <article className="panel">
      <div className="panel__header">
        <div>
          <span className="eyebrow">Historico</span>
          <h2>{title}</h2>
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Data</th>
              <th>Tipo</th>
              <th>Origem</th>
              <th>Descricao</th>
              <th className="align-right">Valor</th>
            </tr>
          </thead>
          <tbody>
            {activity.map((item) => (
              <tr key={`${item.kind}-${item._id}`}>
                <td>{formatDate(item.date)}</td>
                <td>
                  <span className={`badge badge--${item.kind === "saida" ? "danger" : item.kind === "reforco" ? "warning" : "success"}`}>
                    {item.kindLabel}
                  </span>
                </td>
                <td>{item.originLabel}</td>
                <td>{item.description || "-"}</td>
                <td className={item.signedValue < 0 ? "align-right value-negative" : "align-right value-positive"}>
                  {formatCurrency(Math.abs(item.signedValue))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {activity.length === 0 && (
          <EmptyState description="Quando entradas, saidas ou reforcos forem criados, eles aparecem aqui." title="Sem eventos ainda" />
        )}
      </div>
    </article>
  );
}

function StatementView({ activity, filter, setFilter }) {
  const filteredActivity = filter === "todos" ? activity : activity.filter((item) => item.kind === filter);

  return (
    <div className="view-stack">
      <div className="toolbar">
        <div className="segmented-control segmented-control--four">
          {[
            ["todos", "Todos"],
            ["entrada", "Entradas"],
            ["saida", "Saidas"],
            ["reforco", "Reforcos"],
          ].map(([value, label]) => (
            <button className={filter === value ? "active" : ""} key={value} onClick={() => setFilter(value)} type="button">
              {label}
            </button>
          ))}
        </div>
      </div>
      <ActivityPanel activity={filteredActivity} />
    </div>
  );
}

function ClosingView({ cashRegister, loading, onAutoLink, onCloseCashRegister, onReopenCashRegister, setActiveView }) {
  const stats = getCashStats(cashRegister);

  if (!cashRegister) {
    return (
      <EmptyState
        action={
          <button className="button button--primary" onClick={() => setActiveView("opening")} type="button">
            Abrir caixa
          </button>
        }
        description="Abra um caixa para registrar saldo inicial e consolidar movimentacoes."
        title="Nenhum caixa encontrado"
      />
    );
  }

  if (cashRegister.status === "closed") {
    return (
      <article className="panel panel--highlight">
        <div className="panel__header">
          <div>
            <span className="eyebrow">Ultimo caixa</span>
            <h2>{cashRegister.description || "Caixa fechado"}</h2>
          </div>
          <span className="badge badge--neutral">Fechado</span>
        </div>
        <div className="metrics-grid metrics-grid--compact">
          <MetricCard label="Saldo final" value={formatCurrency(cashRegister.finalValue || cashRegister.balance)} />
          <MetricCard label="Abertura" value={formatDate(cashRegister.openingDate)} />
          <MetricCard label="Movimentos" value={stats.movimentos} />
          <MetricCard label="Reforcos" value={stats.refills} />
        </div>
        <button className="button button--subtle" disabled={loading} onClick={onReopenCashRegister} type="button">
          Reabrir caixa
        </button>
      </article>
    );
  }

  return (
    <div className="view-stack">
      <article className="panel panel--highlight">
        <div className="panel__header">
          <div>
            <span className="eyebrow">Conferencia</span>
            <h2>{cashRegister.description || "Caixa aberto"}</h2>
          </div>
          <span className="badge badge--success">Aberto</span>
        </div>
        <section className="metrics-grid metrics-grid--compact">
          <MetricCard label="Saldo atual" value={formatCurrency(cashRegister.balance)} />
          <MetricCard label="Entradas vinculadas" tone="positive" value={formatCurrency(stats.entradas)} />
          <MetricCard label="Saidas vinculadas" tone="negative" value={formatCurrency(stats.saidas)} />
          <MetricCard label="Reforcos vinculados" tone="warning" value={formatCurrency(stats.reforcos)} />
        </section>
        <div className="button-row">
          <button className="button button--subtle" disabled={loading} onClick={onAutoLink} type="button">
            Auto-link do dia
          </button>
          <button className="button button--danger" disabled={loading} onClick={onCloseCashRegister} type="button">
            Fechar caixa
          </button>
        </div>
      </article>
    </div>
  );
}

function SettingsView({
  loading,
  onCreateOrigin,
  onOpenProfile,
  onUpdateWorkspace,
  originForm,
  origins,
  selectedWorkspace,
  setOriginForm,
  workspaceEditName,
  setWorkspaceEditName,
}) {
  return (
    <div className="view-stack">
      <section className="split-layout">
        <article className="panel">
          <div className="panel__header">
            <div>
              <span className="eyebrow">Workspace</span>
              <h2>Dados gerais</h2>
            </div>
          </div>
          <form className="form-stack" onSubmit={onUpdateWorkspace}>
            <label>
              Nome
              <input
                minLength={3}
                onChange={(event) => setWorkspaceEditName(event.target.value)}
                required
                value={workspaceEditName}
              />
            </label>
            <button className="button button--primary" disabled={loading || !selectedWorkspace} type="submit">
              Salvar workspace
            </button>
          </form>
        </article>

        <article className="panel">
          <div className="panel__header">
            <div>
              <span className="eyebrow">Origens</span>
              <h2>Classificacao dos lancamentos</h2>
            </div>
          </div>
          <form className="form-stack" onSubmit={onCreateOrigin}>
            <div className="field-row">
              <label>
                Nome
                <input
                  onChange={(event) => setOriginForm({ ...originForm, name: event.target.value })}
                  placeholder="Ex: Balcao"
                  required
                  value={originForm.name}
                />
              </label>
              <label>
                Tipo
                <select
                  onChange={(event) => setOriginForm({ ...originForm, type: event.target.value })}
                  required
                  value={originForm.type}
                >
                  <option value="entrada">Entrada</option>
                  <option value="saida">Saida</option>
                </select>
              </label>
            </div>
            <label>
              Descricao
              <input
                onChange={(event) => setOriginForm({ ...originForm, description: event.target.value })}
                placeholder="Opcional"
                value={originForm.description}
              />
            </label>
            <button className="button button--primary" disabled={loading} type="submit">
              Criar origem
            </button>
          </form>
        </article>
      </section>

      <article className="panel">
        <div className="panel__header">
          <div>
            <span className="eyebrow">Lista</span>
            <h2>Origens cadastradas</h2>
          </div>
        </div>
        <div className="origin-list">
          {origins.map((origin) => (
            <div className="origin-item" key={origin._id}>
              <strong>{origin.name}</strong>
              <span className={`origin-type origin-type--${origin.type}`}>{getOriginTypeLabel(origin.type)}</span>
              <p>{origin.description || "Sem descricao"}</p>
            </div>
          ))}
          {origins.length === 0 && (
            <EmptyState description="Crie origens de entrada e saida para organizar lancamentos." title="Nenhuma origem cadastrada" />
          )}
        </div>
      </article>

      <article className="panel">
        <div className="panel__header">
          <div>
            <span className="eyebrow">Conta</span>
            <h2>Perfil do usuario</h2>
          </div>
          <button className="button button--subtle" onClick={onOpenProfile} type="button">
            Abrir perfil
          </button>
        </div>
        <p>Confira seus dados de sessao e atualize informacoes basicas da conta.</p>
      </article>
    </div>
  );
}

function ProfileView({ loading, onLogout, onUpdateProfile, profileForm, setProfileForm, user }) {
  return (
    <div className="view-stack">
      <section className="split-layout">
        <article className="panel">
          <div className="panel__header">
            <div>
              <span className="eyebrow">Sessao</span>
              <h2>{user?.firstName || "Usuario"} {user?.lastName || ""}</h2>
            </div>
          </div>
          <div className="definition-list">
            <span>Email</span>
            <strong>{user?.email || "-"}</strong>
            <span>ID</span>
            <strong className="break-anywhere">{user?.id || "-"}</strong>
            <span>Telefone</span>
            <strong>{user?.phoneNumber || "-"}</strong>
          </div>
          <button className="button button--subtle" onClick={onLogout} type="button">
            Sair da conta
          </button>
        </article>

        <article className="panel">
          <div className="panel__header">
            <div>
              <span className="eyebrow">Cadastro</span>
              <h2>Dados basicos</h2>
            </div>
          </div>
          <form className="form-stack" onSubmit={onUpdateProfile}>
            <div className="field-row">
              <label>
                Nome
                <input
                  onChange={(event) => setProfileForm({ ...profileForm, firstName: event.target.value })}
                  required
                  value={profileForm.firstName}
                />
              </label>
              <label>
                Sobrenome
                <input
                  onChange={(event) => setProfileForm({ ...profileForm, lastName: event.target.value })}
                  required
                  value={profileForm.lastName}
                />
              </label>
            </div>
            <label>
              Email
              <input
                onChange={(event) => setProfileForm({ ...profileForm, email: event.target.value })}
                required
                type="email"
                value={profileForm.email}
              />
            </label>
            <label>
              Telefone
              <input
                onChange={(event) => setProfileForm({ ...profileForm, phone: event.target.value })}
                placeholder="Opcional"
                value={profileForm.phone}
              />
            </label>
            <button className="button button--primary" disabled={loading} type="submit">
              Salvar perfil
            </button>
          </form>
        </article>
      </section>
    </div>
  );
}

export default function SnackTrackApp() {
  const [token, setToken] = useState("");
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState(initialAuthForm);
  const [sessionNotice, setSessionNotice] = useState("");
  const [activeView, setActiveView] = useState("workspaces");
  const [helpKey, setHelpKey] = useState("");
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(false);

  const [workspaceName, setWorkspaceName] = useState("");
  const [workspaceEditName, setWorkspaceEditName] = useState("");
  const [workspaces, setWorkspaces] = useState([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState("");
  const [cashRegisters, setCashRegisters] = useState([]);
  const [movements, setMovements] = useState([]);
  const [refills, setRefills] = useState([]);
  const [origins, setOrigins] = useState([]);
  const [openingForm, setOpeningForm] = useState(initialOpeningForm);
  const [movementForm, setMovementForm] = useState(initialMovementForm);
  const [refillForm, setRefillForm] = useState(initialRefillForm);
  const [originForm, setOriginForm] = useState(initialOriginForm);
  const [statementFilter, setStatementFilter] = useState("todos");
  const [profileForm, setProfileForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
  });

  const selectedWorkspace = useMemo(
    () => workspaces.find((workspace) => workspace._id === selectedWorkspaceId) || null,
    [selectedWorkspaceId, workspaces],
  );

  const currentCashRegister = useMemo(() => {
    const sorted = sortedByDateDesc(cashRegisters, "openingDate");
    return sorted.find((cashRegister) => cashRegister.status === "open") || sorted[0] || null;
  }, [cashRegisters]);

  const movementTotals = useMemo(() => {
    return movements.reduce(
      (totals, movement) => {
        const value = Number(movement.value || 0);
        if (movement.type === "entrada") {
          return { ...totals, entradas: totals.entradas + value };
        }
        return { ...totals, saidas: totals.saidas + value };
      },
      { entradas: 0, saidas: 0 },
    );
  }, [movements]);

  const refillTotal = useMemo(
    () => refills.reduce((total, refill) => total + Number(refill.value || 0), 0),
    [refills],
  );

  const activity = useMemo(() => combineActivity(movements, refills), [movements, refills]);

  const clearSession = useCallback((message = "") => {
    localStorage.removeItem(STORAGE_TOKEN_KEY);
    localStorage.removeItem(STORAGE_REFRESH_KEY);
    setToken("");
    setUser(null);
    setWorkspaces([]);
    setSelectedWorkspaceId("");
    setCashRegisters([]);
    setMovements([]);
    setRefills([]);
    setOrigins([]);
    setNotice(null);
    setActiveView("workspaces");
    setSessionNotice(message);
  }, []);

  const handleError = useCallback((error, requestToken = "") => {
    const message = error?.message || "Nao foi possivel concluir a operacao.";
    if (error?.statusCode === 401 || /token/i.test(message)) {
      const currentStoredToken = localStorage.getItem(STORAGE_TOKEN_KEY) || "";
      if (requestToken && currentStoredToken && requestToken !== currentStoredToken) {
        return;
      }

      clearSession("Sessao expirada ou token invalido. Entre novamente.");
      return;
    }

    setNotice({ type: "error", message });
  }, [clearSession]);

  const setSuccess = (message) => {
    setNotice({ type: "success", message });
  };

  const saveSession = (tokens) => {
    const decoded = decodeToken(tokens.token);
    localStorage.setItem(STORAGE_TOKEN_KEY, tokens.token);
    if (tokens.refreshToken) {
      localStorage.setItem(STORAGE_REFRESH_KEY, tokens.refreshToken);
    }
    setSessionNotice("");
    setToken(tokens.token);
    setUser(decoded);
  };

  const loadWorkspaceData = useCallback(async (workspaceId) => {
    if (!token || !workspaceId) {
      setCashRegisters([]);
      setMovements([]);
      setRefills([]);
      setOrigins([]);
      return;
    }

    const query = `workspaceId=${encodeURIComponent(workspaceId)}`;
    const [cashData, movementData, refillData, originData] = await Promise.all([
      apiRequest(`/cashregisters/workspace?${query}`, { token }),
      apiRequest(`/movements/workspace?${query}`, { token }),
      apiRequest(`/cashrefills/workspace?${query}`, { token }),
      apiRequest(`/origins/workspace?${query}`, { token }),
    ]);

    setCashRegisters(sortedByDateDesc(cashData, "openingDate"));
    setMovements(sortedByDateDesc(movementData));
    setRefills(sortedByDateDesc(refillData));
    setOrigins(sortedOrigins(originData));
  }, [token]);

  const loadWorkspaces = useCallback(async (preferredWorkspaceId = "") => {
    if (!token || !user?.id) {
      return;
    }

    const data = await apiRequest(`/workspaces/member/${user.id}`, { token });
    setWorkspaces(data);

    if (!preferredWorkspaceId) {
      setSelectedWorkspaceId("");
      setCashRegisters([]);
      setMovements([]);
      setRefills([]);
      setOrigins([]);
      setActiveView("workspaces");
      return;
    }

    setSelectedWorkspaceId(preferredWorkspaceId);
    await loadWorkspaceData(preferredWorkspaceId);
    setActiveView("dashboard");
  }, [loadWorkspaceData, token, user?.id]);

  useEffect(() => {
    const storedToken = localStorage.getItem(STORAGE_TOKEN_KEY);
    if (!storedToken) {
      return;
    }

    const decoded = decodeToken(storedToken);
    if (!decoded || isExpiredToken(decoded)) {
      clearSession("Sua sessao expirou. Entre novamente.");
      return;
    }

    setToken(storedToken);
    setUser(decoded);
  }, [clearSession]);

  useEffect(() => {
    if (!token || !user?.id) {
      return;
    }

    setLoading(true);
    const requestToken = token;
    loadWorkspaces()
      .catch((error) => handleError(error, requestToken))
      .finally(() => setLoading(false));
  }, [handleError, loadWorkspaces, token, user?.id]);

  useEffect(() => {
    setWorkspaceEditName(selectedWorkspace?.name || "");
  }, [selectedWorkspace]);

  useEffect(() => {
    setProfileForm({
      firstName: user?.firstName || "",
      lastName: user?.lastName || "",
      email: user?.email || "",
      phone: user?.phoneNumber || "",
    });
  }, [user]);

  useEffect(() => {
    if (movementForm.type === "reforco") {
      return;
    }

    const movementOrigins = origins.filter((origin) => isMovementType(origin.type));
    const selectedOrigin = movementOrigins.find((origin) => origin._id === movementForm.originId);

    if (movementOrigins.length === 0 && movementForm.originId) {
      setMovementForm((current) => ({ ...current, originId: "", type: "entrada" }));
      return;
    }

    if (selectedOrigin && movementForm.type !== selectedOrigin.type) {
      setMovementForm((current) => ({ ...current, type: selectedOrigin.type }));
      return;
    }

    if (!selectedOrigin && movementOrigins[0]?._id) {
      setMovementForm((current) => ({
        ...current,
        originId: movementOrigins[0]._id,
        type: movementOrigins[0].type,
      }));
    }
  }, [movementForm.originId, movementForm.type, origins]);

  const openHelp = (key) => setHelpKey(key);

  const logout = () => clearSession("");

  const runAction = async (action) => {
    const requestToken = token;
    setNotice(null);
    setLoading(true);
    try {
      await action();
    } catch (error) {
      handleError(error, requestToken);
    } finally {
      setLoading(false);
    }
  };

  const handleAuth = async (event) => {
    event.preventDefault();

    await runAction(async () => {
      if (authMode === "register") {
        await apiRequest("/user", {
          method: "POST",
          body: {
            firstName: authForm.firstName,
            lastName: authForm.lastName,
            email: authForm.email,
            password: authForm.password,
          },
        });
      }

      const tokens = await apiRequest("/auth/login", {
        method: "POST",
        body: {
          login: authForm.email,
          password: authForm.password,
        },
      });

      saveSession(tokens);
      setSuccess(authMode === "register" ? "Conta criada e sessao iniciada." : "Sessao iniciada.");
    });
  };

  const createWorkspace = async (event) => {
    event.preventDefault();

    await runAction(async () => {
      const workspace = await apiRequest("/workspaces", {
        method: "POST",
        token,
        body: { name: workspaceName },
      });

      setWorkspaceName("");
      setSelectedWorkspaceId(workspace._id);
      setActiveView("dashboard");
      await loadWorkspaces(workspace._id);
      setSuccess("Workspace criado.");
    });
  };

  const selectWorkspace = async (workspaceId) => {
    setSelectedWorkspaceId(workspaceId);

    await runAction(async () => {
      if (!workspaceId) {
        setCashRegisters([]);
        setMovements([]);
        setRefills([]);
        setOrigins([]);
        setActiveView("workspaces");
        return;
      }

      await loadWorkspaceData(workspaceId);
      setSuccess("Workspace selecionado.");
      setActiveView("dashboard");
    });
  };

  const updateWorkspace = async (event) => {
    event.preventDefault();

    if (!selectedWorkspaceId) {
      setNotice({ type: "warning", message: "Selecione um workspace antes de editar." });
      return;
    }

    await runAction(async () => {
      await apiRequest(`/workspaces/${selectedWorkspaceId}`, {
        method: "PUT",
        token,
        body: { name: workspaceEditName },
      });
      await loadWorkspaces(selectedWorkspaceId);
      setSuccess("Workspace atualizado.");
    });
  };

  const createOrigin = async (event) => {
    event.preventDefault();

    await runAction(async () => {
      const origin = await apiRequest("/origins", {
        method: "POST",
        token,
        body: {
          name: originForm.name,
          type: originForm.type,
          description: originForm.description,
          workspaceId: selectedWorkspaceId,
        },
      });

      setOrigins((current) => sortedOrigins([...current, origin]));
      setOriginForm(initialOriginForm);
      setSuccess("Origem criada.");
    });
  };

  const openCashRegister = async (event) => {
    event.preventDefault();

    await runAction(async () => {
      await apiRequest("/cashregisters/open", {
        method: "POST",
        token,
        body: {
          workspaceId: selectedWorkspaceId,
          openingDate: new Date().toISOString(),
          initialValue: Number(openingForm.initialValue || 0),
          description: openingForm.description || "Caixa do dia",
          autoLinkMovements: true,
        },
      });

      setOpeningForm(initialOpeningForm);
      await loadWorkspaceData(selectedWorkspaceId);
      setSuccess("Caixa aberto.");
      setActiveView("dashboard");
    });
  };

  const closeCashRegister = async () => {
    if (!currentCashRegister) {
      return;
    }

    await runAction(async () => {
      await apiRequest(`/cashregisters/${currentCashRegister._id}/close`, {
        method: "POST",
        token,
        body: { autoLinkBeforeClose: true },
      });
      await loadWorkspaceData(selectedWorkspaceId);
      setSuccess("Caixa fechado.");
    });
  };

  const reopenCashRegister = async () => {
    if (!currentCashRegister) {
      return;
    }

    await runAction(async () => {
      await apiRequest(`/cashregisters/${currentCashRegister._id}/reopen`, {
        method: "POST",
        token,
        body: {},
      });
      await loadWorkspaceData(selectedWorkspaceId);
      setSuccess("Caixa reaberto.");
    });
  };

  const autoLinkCurrentCashRegister = async () => {
    if (currentCashRegister?.status !== "open") {
      return;
    }

    await apiRequest(`/cashregisters/${currentCashRegister._id}/auto-link`, {
      method: "POST",
      token,
      body: {},
    });
  };

  const manualAutoLink = async () => {
    await runAction(async () => {
      await autoLinkCurrentCashRegister();
      await loadWorkspaceData(selectedWorkspaceId);
      setSuccess("Lancamentos do dia vinculados ao caixa.");
    });
  };

  const createMovement = async (event) => {
    event.preventDefault();

    await runAction(async () => {
      const selectedOrigin = origins.find((origin) => origin._id === movementForm.originId && isMovementType(origin.type));

      if (!selectedOrigin) {
        throw new Error("Crie e selecione uma origem antes de registrar movimentacao.");
      }

      await apiRequest("/movements", {
        method: "POST",
        token,
        body: {
          workspaceId: selectedWorkspaceId,
          originId: selectedOrigin._id,
          type: selectedOrigin.type,
          value: Number(movementForm.value),
          date: new Date(movementForm.date).toISOString(),
          description: movementForm.description,
        },
      });

      await autoLinkCurrentCashRegister();
      setMovementForm({
        ...initialMovementForm,
        originId: selectedOrigin._id,
        type: selectedOrigin.type,
      });
      await loadWorkspaceData(selectedWorkspaceId);
      setSuccess("Movimentacao registrada.");
    });
  };

  const createRefill = async (event) => {
    event.preventDefault();

    await runAction(async () => {
      await apiRequest("/cashrefills", {
        method: "POST",
        token,
        body: {
          workspaceId: selectedWorkspaceId,
          value: Number(refillForm.value),
          date: new Date(refillForm.date).toISOString(),
          description: refillForm.description,
        },
      });

      await autoLinkCurrentCashRegister();
      setRefillForm(initialRefillForm);
      setMovementForm((current) => ({ ...current, type: "reforco" }));
      await loadWorkspaceData(selectedWorkspaceId);
      setSuccess("Reforco registrado.");
    });
  };

  const updateProfile = async (event) => {
    event.preventDefault();

    await runAction(async () => {
      const updated = await apiRequest(`/user/${user.id}`, {
        method: "PATCH",
        token,
        body: {
          firstName: profileForm.firstName,
          lastName: profileForm.lastName,
          email: profileForm.email,
          phone: profileForm.phone,
        },
      });

      setUser((current) => ({
        ...current,
        firstName: updated.firstName || profileForm.firstName,
        lastName: updated.lastName || profileForm.lastName,
        email: updated.email || profileForm.email,
        phoneNumber: updated.phone || profileForm.phone,
      }));
      setSuccess("Perfil atualizado. Faca novo login para renovar os dados do token quando precisar.");
    });
  };

  const hasWorkspace = Boolean(selectedWorkspaceId);

  if (!token) {
    return (
      <>
        <AuthScreen
          authForm={authForm}
          authMode={authMode}
          handleAuth={handleAuth}
          loading={loading}
          notice={notice}
          onDismissNotice={() => setNotice(null)}
          onOpenHelp={openHelp}
          sessionNotice={sessionNotice}
          setAuthForm={setAuthForm}
          setAuthMode={setAuthMode}
        />
        {helpKey && <ContextualHelp helpKey={helpKey} onClose={() => setHelpKey("")} />}
      </>
    );
  }

  if (!hasWorkspace || activeView === "workspaces") {
    return (
      <>
        <WorkspaceSelectionScreen
          loading={loading}
          onCreateWorkspace={createWorkspace}
          onLogout={logout}
          onOpenHelp={openHelp}
          onSelectWorkspace={selectWorkspace}
          setWorkspaceName={setWorkspaceName}
          user={user}
          workspaceName={workspaceName}
          workspaces={workspaces}
        />
        <div className="workspace-select-notice">
          <Notice notice={notice} onDismiss={() => setNotice(null)} />
        </div>
        {helpKey && <ContextualHelp helpKey={helpKey} onClose={() => setHelpKey("")} />}
      </>
    );
  }

  return (
    <main className="tab-app">
      <section className="main-column main-column--tabs">
        <Topbar
          activeView={activeView}
          cashRegister={currentCashRegister}
          onSelectWorkspaceView={() => setActiveView("workspaces")}
          onOpenHelp={openHelp}
          selectedWorkspace={selectedWorkspace}
        />
        <Notice notice={notice} onDismiss={() => setNotice(null)} />

        <section className="tab-view">
          {activeView === "dashboard" && (
            <DashboardView
              activity={activity}
              cashRegister={currentCashRegister}
              movementTotals={movementTotals}
              refillTotal={refillTotal}
              selectedWorkspace={selectedWorkspace}
              setActiveView={setActiveView}
            />
          )}
          {activeView === "opening" && (
            <OpeningView
              cashRegister={currentCashRegister}
              loading={loading}
              onOpenCashRegister={openCashRegister}
              openingForm={openingForm}
              setActiveView={setActiveView}
              setOpeningForm={setOpeningForm}
            />
          )}
          {activeView === "movements" && (
            <MovementsView
              cashRegister={currentCashRegister}
              loading={loading}
              movementForm={movementForm}
              onCreateMovement={createMovement}
              onCreateRefill={createRefill}
              origins={origins}
              refillForm={refillForm}
              setActiveView={setActiveView}
              setMovementForm={setMovementForm}
              setRefillForm={setRefillForm}
            />
          )}
          {activeView === "statement" && (
            <StatementView activity={activity} filter={statementFilter} setFilter={setStatementFilter} />
          )}
          {activeView === "closing" && (
            <ClosingView
              cashRegister={currentCashRegister}
              loading={loading}
              onAutoLink={manualAutoLink}
              onCloseCashRegister={closeCashRegister}
              onReopenCashRegister={reopenCashRegister}
              setActiveView={setActiveView}
            />
          )}
          {activeView === "settings" && (
            <SettingsView
              loading={loading}
              onCreateOrigin={createOrigin}
              onOpenProfile={() => setActiveView("profile")}
              onUpdateWorkspace={updateWorkspace}
              originForm={originForm}
              origins={origins}
              selectedWorkspace={selectedWorkspace}
              setOriginForm={setOriginForm}
              setWorkspaceEditName={setWorkspaceEditName}
              workspaceEditName={workspaceEditName}
            />
          )}
          {activeView === "profile" && (
            <ProfileView
              loading={loading}
              onLogout={logout}
              onUpdateProfile={updateProfile}
              profileForm={profileForm}
              setProfileForm={setProfileForm}
              user={user}
            />
          )}
        </section>
      </section>

      <BottomTabs activeView={activeView} onSelectView={setActiveView} />
      {helpKey && <ContextualHelp helpKey={helpKey} onClose={() => setHelpKey("")} />}
    </main>
  );
}
