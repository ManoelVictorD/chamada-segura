import { useEffect, useMemo, useRef, useState } from 'react';
import { criarAncora, registrarEvento, verificarTrilha } from './lib/auditoria';
import { barrasDoCodigo, codigoCartao, codigoDoDia, formatoValido, normalizarCodigo } from './lib/cartao';
import { cifrarEstado, decifrarEstado } from './lib/cripto';
import { estadoDemo, estadoVazio } from './lib/demo';
import { dataBr, dataCurta, hojeIso, instanteBr, percentualBr, TURNO_ROTULO } from './lib/format';
import {
  chamadaDoDia, diasLetivos, exportarTitular, expurgarAntigos, presencaPorDia,
  registrarChamada, relatorioCsv, resumirAluno, resumirTurma,
} from './lib/frequencia';
import type { Estado, Registro, StatusChamada } from './lib/types';
import { STATUS_ROTULO } from './lib/types';
import { alunoSchema, estadoSchema, importarAlunosCsv, turmaSchema } from './lib/validate';

declare global {
  interface Window {
    chamadaSegura?: {
      carregarEstado: () => Promise<{ estado: unknown; corrompido: boolean; ancoraOk: boolean }>;
      salvarEstado: (estado: unknown) => Promise<boolean>;
      infoApp: () => Promise<{ version: string; platform: string }>;
    };
  }
}

const CHAVE_LOCAL = 'chamada-segura-estado-v1';
type Tela = 'chamada' | 'cartoes' | 'relatorio' | 'auditoria' | 'cadastro';
const ATOR = 'Secretaria';

function baixar(nome: string, conteudo: string, tipo = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  a.click();
  URL.revokeObjectURL(url);
}

async function carregarLocal(): Promise<Estado> {
  try {
    const bruto = localStorage.getItem(CHAVE_LOCAL);
    if (bruto) {
      const decifrado = await decifrarEstado(bruto);
      const parsed = estadoSchema.safeParse(decifrado ?? JSON.parse(bruto));
      if (parsed.success) return parsed.data;
    }
  } catch {
    // Dado local corrompido: volta para a demonstração, sem quebrar.
  }
  return estadoDemo();
}

export default function App() {
  // Estado começa em "carregando": nada é salvo antes de a carga terminar
  // (a demonstração nunca sobrescreve o arquivo real).
  const [estado, setEstado] = useState<Estado | null>(null);
  const [carregado, setCarregado] = useState(false);
  const falhasCartao = useRef(0);
  const travaCartaoAte = useRef(0);
  const filaSalvamento = useRef<Promise<void>>(Promise.resolve());
  const [tela, setTela] = useState<Tela>('chamada');

  // Título único por tela (WCAG 2.4.2): a secretaria sabe em que
  // parte do sistema está sem depender só do conteúdo visível.
  useEffect(() => {
    const titulos: Record<Tela, string> = {
      chamada: 'Folha de chamada: Chamada Segura',
      cartoes: 'Cartões dos alunos: Chamada Segura',
      relatorio: 'Relatório de frequência: Chamada Segura',
      auditoria: 'Auditoria LGPD: Chamada Segura',
      cadastro: 'Turmas e alunos: Chamada Segura',
    };
    document.title = titulos[tela];
  }, [tela]);
  const [turmaId, setTurmaId] = useState<string>('');
  const [data, setData] = useState<string>(hojeIso());
  // Exibição pt-BR dd/mm/aaaa; estado segue ISO. O input nativo de data
  // renderiza mm/dd/yyyy conforme o locale (auditoria 16/12/2026).
  const [dataBrInput, setDataBrInput] = useState<string>(() => dataBr(hojeIso()));
  const [codigoDigitado, setCodigoDigitado] = useState('');
  const [aviso, setAviso] = useState<string>('');
  const desktop = typeof window !== 'undefined' && Boolean(window.chamadaSegura);

  const turmaAtual = estado?.turmas.find((t) => t.id === turmaId) ?? estado?.turmas[0];
  const alunosTurma = useMemo(
    () => (estado?.alunos ?? []).filter((a) => a.turmaId === turmaAtual?.id && a.ativo)
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [estado, turmaAtual],
  );
  const doDia = useMemo(
    () => (turmaAtual && estado ? chamadaDoDia(estado.registros, turmaAtual.id, data) : new Map<string, Registro>()),
    [estado, turmaAtual, data],
  );
  const resumo = useMemo(
    () => (turmaAtual && estado ? resumirTurma(turmaAtual.id, estado.alunos, estado.registros) : null),
    [estado, turmaAtual],
  );
  const verificacao = useMemo(
    () => verificarTrilha(estado?.auditoria ?? [], estado?.ancoraAuditoria
      ? { total: estado.ancoraAuditoria.total, hashCabeca: estado.ancoraAuditoria.hashCabeca }
      : undefined),
    [estado],
  );
  const calor = useMemo(
    () => (turmaAtual && estado ? presencaPorDia(estado.registros, turmaAtual.id).slice(-20) : []),
    [estado, turmaAtual],
  );
  // Índice código -> aluno: conferência O(1), sem varrer a escola inteira.
  const indiceCartoes = useMemo(() => {
    const mapa = new Map<string, NonNullable<typeof estado>['alunos'][number]>();
    if (estado) {
      for (const aluno of estado.alunos) {
        if (!aluno.ativo) continue;
        const versao = aluno.versaoCartao ?? 1;
        mapa.set(codigoCartao(aluno.matricula, estado.segredoCartao, versao), aluno);
        mapa.set(codigoDoDia(aluno.matricula, estado.segredoCartao, hojeIso(), versao), aluno);
      }
    }
    return mapa;
  }, [estado]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      if (window.chamadaSegura) {
        // Desktop: estado só no arquivo do main (0600) — nunca localStorage.
        try { localStorage.removeItem(CHAVE_LOCAL); } catch { /* sem storage */ }
        const resultado = await window.chamadaSegura.carregarEstado();
        if (!vivo) return;
        const parsed = estadoSchema.safeParse(resultado.estado);
        if (parsed.success) {
          setEstado(parsed.data);
          if (!resultado.ancoraOk) {
            setAviso('Atenção: a âncora externa da auditoria não confere com a trilha carregada.');
          }
        } else {
          setEstado(estadoDemo());
          if (resultado.corrompido) {
            setAviso('Arquivo de estado corrompido: cópia preservada pelo app; demonstração carregada sem sobrescrever o original.');
          }
        }
      } else {
        const local = await carregarLocal();
        if (!vivo) return;
        setEstado(local);
      }
      if (vivo) setCarregado(true);
    })().catch(() => {
      if (vivo) { setEstado(estadoDemo()); setCarregado(true); }
    });
    return () => { vivo = false; };
  }, []);

  useEffect(() => {
    if (!carregado || !estado) return;
    const retrato = estado;
    filaSalvamento.current = filaSalvamento.current.then(async () => {
      if (window.chamadaSegura) {
        await window.chamadaSegura.salvarEstado(retrato);
      } else {
        // Web: só envelope cifrado (AES-GCM + chave no IndexedDB).
        localStorage.setItem(CHAVE_LOCAL, await cifrarEstado(retrato));
      }
    }).catch(() => {
      // Falha ao gravar não some em silêncio: a folha segue na tela,
      // mas a secretaria é avisada de que ainda não persistiu e a
      // próxima alteração tenta gravar de novo pela mesma fila.
      // Console do produto segue silencioso (A39); o aviso vai na tela.
      setAviso('Não foi possível salvar o estado agora. A próxima alteração tenta gravar de novo.');
    });
  }, [estado, carregado]);

  function aplicar(novo: Estado, tipo: Parameters<typeof registrarEvento>[1], detalhe: string) {
    const auditoria = registrarEvento(novo.auditoria, tipo, ATOR, detalhe);
    const ancora = criarAncora(auditoria);
    setEstado({
      ...novo,
      auditoria,
      ancoraAuditoria: { ...ancora, atualizadoEm: new Date().toISOString() },
    });
  }

  function marcar(alunoId: string, status: StatusChamada) {
    if (!turmaAtual || !estado) return;
    const aluno = estado.alunos.find((a) => a.id === alunoId);
    if (!aluno) return;
    const { registros, correcao } = registrarChamada(estado.registros, {
      alunoId, turmaId: turmaAtual.id, data, status, origem: 'lista',
      registradoEm: new Date().toISOString(), registradoPor: ATOR,
    });
    aplicar(
      { ...estado, registros },
      correcao ? 'chamada-corrigida' : 'chamada-registrada',
      `${correcao ? 'Correção' : 'Registro'} de chamada em ${dataBr(data)} (${turmaAtual.nome}, via lista).`,
    );
    setAviso(`${aluno.nome}: ${STATUS_ROTULO[status].toLowerCase()} registrado${correcao ? ' (correção)' : ''}.`);
  }

  function registrarPorCodigo() {
    if (!estado) return;
    if (Date.now() < travaCartaoAte.current) {
      setAviso('Muitas tentativas de código: aguarde um minuto e tente de novo.');
      return;
    }
    if (data !== hojeIso()) {
      setAviso('Cartão só registra presença no dia de hoje. Para outro dia, use a folha de chamada.');
      return;
    }
    const codigo = normalizarCodigo(codigoDigitado);
    const aluno = formatoValido(codigo) ? indiceCartoes.get(codigo) : undefined;
    if (!aluno) {
      falhasCartao.current += 1;
      if (falhasCartao.current >= 5) {
        travaCartaoAte.current = Date.now() + 60000;
        falhasCartao.current = 0;
      }
      setAviso('Código não reconhecido: confira o cartão (formato CS-XXXXXXXXXX-C).');
      return;
    }
    falhasCartao.current = 0;
    setTurmaId(aluno.turmaId);
    setCodigoDigitado('');
    const { registros, correcao } = registrarChamada(estado.registros, {
      alunoId: aluno.id, turmaId: aluno.turmaId, data, status: 'presente', origem: 'cartao',
      registradoEm: new Date().toISOString(), registradoPor: ATOR,
    });
    aplicar({ ...estado, registros }, correcao ? 'chamada-corrigida' : 'chamada-registrada',
      `Presença por cartão em ${dataBr(data)} (${turmaAtual?.nome ?? 'turma do aluno'}).`);
    setAviso(`${aluno.nome}: presença registrada pelo cartão.`);
  }

  const presentesHoje = [...doDia.values()].filter((r) => r.status === 'presente' || r.status === 'atraso').length;

  if (!estado) {
    return (
      <div className="app">
        <header className="topo"><div className="marca"><div>
          <h1>Chamada Segura</h1>
          <p role="status" aria-busy="true">Carregando os dados desta máquina…</p>
        </div></div></header>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="topo">
        <div className="marca">
          <span className="marca-selo" aria-hidden="true">✓</span>
          <div>
            <h1>Chamada Segura</h1>
            <p>{estado.escola} · frequência sem biometria, 100% local{desktop ? ' · app desktop' : ' · demonstração no navegador'}</p>
          </div>
        </div>
        <div className="topo-numeros">
          <div><strong>{estado.alunos.filter((a) => a.ativo).length}</strong><span>alunos</span></div>
          <div><strong>{estado.turmas.length}</strong><span>turmas</span></div>
          <div><strong>{resumo ? percentualBr(resumo.percentualMedio) : '-'}</strong><span>presença média</span></div>
          <div className={resumo && resumo.emRisco > 0 ? 'alerta-num' : ''}>
            <strong>{resumo?.emRisco ?? 0}</strong><span>em risco de evasão</span>
          </div>
        </div>
      </header>

      <nav className="abas" aria-label="Telas">
        {([
          ['chamada', 'Folha de chamada'],
          ['cartoes', 'Cartões dos alunos'],
          ['relatorio', 'Relatório de frequência'],
          ['auditoria', 'Auditoria LGPD'],
          ['cadastro', 'Turmas e alunos'],
        ] as [Tela, string][]).map(([id, rotulo]) => (
          <button key={id} className={tela === id ? 'aba ativa' : 'aba'} onClick={() => setTela(id)}>
            {rotulo}
          </button>
        ))}
      </nav>

      {aviso && <p className="aviso" role="status">{aviso}</p>}

      {tela === 'chamada' && turmaAtual && (
        <main className="folha">
          <div className="folha-cabecalho">
            <label>
              Turma
              <select value={turmaAtual.id} onChange={(e) => setTurmaId(e.target.value)}>
                {estado.turmas.map((t) => (
                  <option key={t.id} value={t.id}>{t.nome}, {TURNO_ROTULO[t.turno]}</option>
                ))}
              </select>
            </label>
            <label>
              Dia letivo (dd/mm/aaaa)
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="dd/mm/aaaa"
                maxLength={10}
                value={dataBrInput}
                onChange={(e) => {
                  const digitos = e.target.value.replace(/\D/g, '').slice(0, 8);
                  const texto = [digitos.slice(0, 2), digitos.slice(2, 4), digitos.slice(4)]
                    .filter(Boolean)
                    .join('/');
                  setDataBrInput(texto);
                  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
                  if (m) {
                    const d = new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])));
                    if (
                      d.getUTCFullYear() === Number(m[3]) &&
                      d.getUTCMonth() === Number(m[2]) - 1 &&
                      d.getUTCDate() === Number(m[1])
                    ) {
                      setData(`${m[3]}-${m[2]}-${m[1]}`);
                    }
                  }
                }}
                onBlur={() => setDataBrInput(dataBr(data))}
              />
            </label>
            <p className="folha-resumo">
              {presentesHoje} de {alunosTurma.length} presentes em {dataBr(data)} ·{' '}
              {diasLetivos(estado.registros, turmaAtual.id).length} dias letivos registrados
            </p>
          </div>

          <form className="leitor" onSubmit={(e) => { e.preventDefault(); registrarPorCodigo(); }}>
            <label htmlFor="codigo-cartao">Código do cartão do aluno (digite ou use leitor USB)</label>
            <div>
              <input
                id="codigo-cartao"
                value={codigoDigitado}
                onChange={(e) => setCodigoDigitado(e.target.value.toUpperCase())}
                placeholder="CS-XXXXXXXXXX-C"
                autoComplete="off"
                maxLength={15}
              />
              <button type="submit">Registrar presença</button>
            </div>
            <small>Sem biometria, sem câmera, sem nuvem: o código é conferido nesta máquina.</small>
          </form>

          <div className="tabela-rolavel"><table className="chamada">
            <thead>
              <tr><th>Nº</th><th>Aluno</th><th>Matrícula</th><th>Frequência</th><th>Chamada de {dataCurta(data)}</th></tr>
            </thead>
            <tbody>
              {alunosTurma.map((aluno, i) => {
                const registro = doDia.get(aluno.id);
                const r = resumirAluno(aluno.id, estado.registros, hojeIso());
                return (
                  <tr key={aluno.id} className={r.riscoEvasao ? 'linha-risco' : ''}>
                    <td className="num">{i + 1}</td>
                    <td>
                      {aluno.nome}
                      {r.riscoEvasao && <span className="selo-risco">{r.faltasConsecutivasAtuais} faltas seguidas</span>}
                      {r.abaixoDoMinimoLegal && !r.riscoEvasao && <span className="selo-risco">abaixo de 75%</span>}
                    </td>
                    <td className="mono">{aluno.matricula}</td>
                    <td>
                      <span className="barra-freq"><span style={{ width: `${r.percentualPresenca}%` }} /></span>
                      {percentualBr(r.percentualPresenca)}
                    </td>
                    <td>
                      <div className="carimbos" role="group" aria-label={`Chamada de ${aluno.nome}`}>
                        {(Object.keys(STATUS_ROTULO) as StatusChamada[]).map((status) => (
                          <button
                            key={status}
                            className={`carimbo ${status}${registro?.status === status ? ' marcado' : ''}`}
                            onClick={() => marcar(aluno.id, status)}
                            aria-pressed={registro?.status === status}
                          >
                            {status === 'presente' ? 'P' : status === 'falta' ? 'F' : status === 'atraso' ? 'A' : 'J'}
                            <span>{STATUS_ROTULO[status]}</span>
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
          <p className="nota">
            P = presente · F = falta · A = atraso (conta presença) · J = justificado.
            Corrigir é só tocar de novo: a correção entra na trilha de auditoria.
          </p>
        </main>
      )}

      {tela === 'cartoes' && turmaAtual && (
        <main>
          <p className="intro">
            Cartão imprimível de cada aluno da turma {turmaAtual.nome}. O código é derivado da
            matrícula com um segredo que só existe nesta máquina: foto do cartão de outra escola
            não funciona aqui, e nenhum dado biométrico é coletado, a alternativa que a ANPD
            exigiu ao suspender a biometria nas escolas do Paraná (Despacho 2/2026).
          </p>
          <label className="seletor-turma">
            Turma
            <select value={turmaAtual.id} onChange={(e) => setTurmaId(e.target.value)}>
              {estado.turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </label>
          <div className="cartoes">
            {alunosTurma.map((aluno) => {
              const codigo = codigoCartao(aluno.matricula, estado.segredoCartao, aluno.versaoCartao ?? 1);
              let x = 0;
              const barras = barrasDoCodigo(codigo).map((largura, i) => {
                const atual = x;
                x += largura + 1;
                return i % 2 === 0 ? <rect key={i} x={atual} y={0} width={largura} height={28} /> : null;
              });
              return (
                <article className="cartao" key={aluno.id}>
                  <header>{estado.escola.replace(' (demonstração)', '')}</header>
                  <strong>{aluno.nome}</strong>
                  <span>{turmaAtual.nome} · matrícula {aluno.matricula}</span>
                  <svg className="barras" viewBox="0 0 120 28" role="img" aria-label={`Código ${codigo}`}>{barras}</svg>
                  <code>{codigo}</code>
                  <button
                    className="acao secundaria"
                    onClick={() => {
                      const alunos = estado.alunos.map((a) => a.id === aluno.id
                        ? { ...a, versaoCartao: (a.versaoCartao ?? 1) + 1 } : a);
                      aplicar({ ...estado, alunos }, 'cartao-revogado',
                        `Cartão revogado e reemitido (${turmaAtual.nome}).`);
                      setAviso(`Cartão de ${aluno.nome} revogado: o código antigo não funciona mais; imprima o novo.`);
                    }}
                  >
                    Revogar e reemitir cartão
                  </button>
                </article>
              );
            })}
          </div>
          <button className="acao" onClick={() => window.print()}>Imprimir cartões</button>
        </main>
      )}

      {tela === 'relatorio' && turmaAtual && resumo && (
        <main>
          <div className="folha-cabecalho">
            <label>
              Turma
              <select value={turmaAtual.id} onChange={(e) => setTurmaId(e.target.value)}>
                {estado.turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
              </select>
            </label>
            <button
              className="acao"
              onClick={() => {
                baixar(`frequencia-${turmaAtual.nome.replace(/\s+/g, '-').toLowerCase()}.csv`,
                  relatorioCsv(alunosTurma, estado.registros, turmaAtual.nome), 'text/csv;charset=utf-8');
                aplicar(estado, 'relatorio-exportado', `Relatório de frequência da turma ${turmaAtual.nome} exportado em CSV.`);
                setAviso('Relatório CSV baixado e exportação registrada na auditoria.');
              }}
            >
              Exportar relatório (CSV)
            </button>
          </div>

          <section className="calor" aria-label="Presença por dia">
            <h2>Presença nos últimos dias letivos</h2>
            <div className="calor-grade">
              {calor.map((dia) => (
                <figure key={dia.data} title={`${dataBr(dia.data)}: ${dia.percentual}% de presença`}>
                  <span className="calor-celula" style={{ opacity: 0.25 + (dia.percentual / 100) * 0.75 }}>
                    {dia.percentual}
                  </span>
                  <figcaption>{dataCurta(dia.data)}</figcaption>
                </figure>
              ))}
            </div>
          </section>

          <div className="tabela-rolavel"><table className="chamada">
            <thead>
              <tr><th>Aluno</th><th>Dias</th><th>Presenças</th><th>Faltas</th><th>Atrasos</th><th>Justif.</th><th>Frequência</th><th>Situação</th></tr>
            </thead>
            <tbody>
              {alunosTurma.map((aluno) => {
                const r = resumirAluno(aluno.id, estado.registros, hojeIso());
                return (
                  <tr key={aluno.id} className={r.riscoEvasao ? 'linha-risco' : ''}>
                    <td>{aluno.nome}</td>
                    <td className="num">{r.diasLetivos}</td>
                    <td className="num">{r.presentes}</td>
                    <td className="num">{r.faltas}</td>
                    <td className="num">{r.atrasos}</td>
                    <td className="num">{r.justificados}</td>
                    <td>{percentualBr(r.percentualPresenca)}</td>
                    <td>
                      {r.riscoEvasao
                        ? <span className="selo-risco">risco de evasão</span>
                        : r.abaixoDoMinimoLegal
                          ? <span className="selo-risco">abaixo de 75% (LDB)</span>
                          : <span className="selo-ok">regular</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
          <p className="nota">
            Frequência mínima legal: 75% da carga horária (LDB, art. 24, VI). Três faltas seguidas
            acendem o alerta de risco de evasão para a escola agir cedo, busca ativa, não punição.
          </p>
        </main>
      )}

      {tela === 'auditoria' && (
        <main>
          <section className={verificacao.integra ? 'integridade ok' : 'integridade erro'}>
            <h2>Trilha de auditoria {verificacao.integra ? 'íntegra' : 'ROMPIDA'}</h2>
            <p>
              {verificacao.total} eventos encadeados por SHA-256. {verificacao.motivo}{' '}
              Alterar, apagar ou reordenar um evento quebra a cadeia. A âncora (total + hash da
              cabeça) é conferida contra a cópia guardada fora do estado, no desktop, arquivo
              separado com HMAC; aqui, exporte a âncora e guarde fora desta máquina para detectar
              até truncamento com recomputação da cadeia.
            </p>
            <button
              className="acao secundaria"
              onClick={() => baixar('ancora-auditoria.json',
                JSON.stringify({ ...criarAncora(estado.auditoria), exportadoEm: new Date().toISOString() }, null, 2),
                'application/json')}
            >
              Exportar âncora da auditoria
            </button>
          </section>

          <section className="lgpd">
            <h2>LGPD na prática</h2>
            <ul>
              <li><strong>Sem biometria:</strong> nenhum dado biométrico é coletado (ANPD, Despacho 2/2026, escolas do Paraná).</li>
              <li><strong>Minimização:</strong> só nome, matrícula interna e turma. Sem CPF, sem foto, sem localização.</li>
              <li><strong>Local:</strong> tudo fica nesta máquina. Nenhuma requisição de rede é feita pelo app.</li>
              <li><strong>Base legal:</strong> cumprimento de obrigação legal da escola (LDB) e políticas públicas de educação (LGPD art. 7º, II e III).</li>
              <li><strong>Direitos do titular:</strong> exportação individual na tela de cadastro (art. 18).</li>
              <li><strong>Retenção:</strong> registros com mais de {estado.retencaoDias} dias podem ser expurgados abaixo (art. 15/16).</li>
            </ul>
            <button
              className="acao"
              onClick={() => {
                const { registros, removidos } = expurgarAntigos(estado.registros, estado.retencaoDias, hojeIso());
                aplicar({ ...estado, registros }, 'expurgo-executado',
                  `Expurgo por retenção (${estado.retencaoDias} dias): ${removidos} registros removidos.`);
                setAviso(removidos === 0
                  ? 'Nenhum registro além do prazo de retenção.'
                  : `${removidos} registros expurgados e registrados na auditoria.`);
              }}
            >
              Executar expurgo por retenção
            </button>
          </section>

          <div className="tabela-rolavel"><table className="chamada">
            <thead><tr><th>#</th><th>Quando</th><th>Evento</th><th>Quem</th><th>Detalhe</th><th>Hash</th></tr></thead>
            <tbody>
              {[...estado.auditoria].reverse().slice(0, 60).map((e) => (
                <tr key={e.seq}>
                  <td className="num">{e.seq}</td>
                  <td>{instanteBr(e.instante)}</td>
                  <td>{e.tipo}</td>
                  <td>{e.ator}</td>
                  <td>{e.detalhe}</td>
                  <td className="mono" title={e.hash}>{e.hash.slice(0, 10)}…</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </main>
      )}

      {tela === 'cadastro' && (
        <Cadastro
          estado={estado}
          aplicar={aplicar}
          setAviso={setAviso}
          baixar={baixar}
          reiniciar={(novo, rotulo) => {
            // Backup automático + trilha preservada: reset nunca apaga a
            // auditoria nem acontece sem cópia do estado anterior.
            baixar(`backup-antes-do-reset-${hojeIso()}.json`,
              JSON.stringify(estado, null, 2), 'application/json');
            const auditoria = registrarEvento(estado.auditoria, 'dados-reiniciados', ATOR,
              `Dados reiniciados (${rotulo}); backup exportado e trilha preservada.`);
            const ancora = criarAncora(auditoria);
            setEstado({
              ...novo, auditoria,
              ancoraAuditoria: { ...ancora, atualizadoEm: new Date().toISOString() },
            });
            setTurmaId('');
          }}
        />
      )}

      <footer className="rodape">
        <p>
          Chamada Segura, frequência escolar sem biometria, com trilha de auditoria LGPD, 100%
          local e gratuito. IA Aplicada, Dados, Cloud, LGPD e Cybersecurity sem complicar:
          aqui, a tecnologia certa é a que coleta o mínimo.
        </p>
      </footer>
    </div>
  );
}

function Cadastro(props: {
  estado: Estado;
  aplicar: (novo: Estado, tipo: Parameters<typeof registrarEvento>[1], detalhe: string) => void;
  setAviso: (s: string) => void;
  baixar: (nome: string, conteudo: string, tipo?: string) => void;
  reiniciar: (novo: Estado, rotulo: string) => void;
}) {
  const { estado, aplicar, setAviso } = props;
  const [nomeTurma, setNomeTurma] = useState('');
  const [turno, setTurno] = useState<'manha' | 'tarde' | 'noite' | 'integral'>('manha');
  const [nomeAluno, setNomeAluno] = useState('');
  const [matricula, setMatricula] = useState('');
  const [turmaAluno, setTurmaAluno] = useState('');
  const [csv, setCsv] = useState('nome;matricula\n');
  const [confirmacaoReset, setConfirmacaoReset] = useState('');
  const turmaDestino = turmaAluno || estado.turmas[0]?.id || '';

  return (
    <main className="cadastro">
      <section>
        <h2>Nova turma</h2>
        <form onSubmit={(e) => {
          e.preventDefault();
          const parsed = turmaSchema.safeParse({ nome: nomeTurma, turno, anoLetivo: new Date().getFullYear() });
          if (!parsed.success) { setAviso(parsed.error.issues[0]?.message ?? 'Turma inválida.'); return; }
          const turma = { id: `turma-${Date.now()}`, ...parsed.data };
          aplicar({ ...estado, turmas: [...estado.turmas, turma] }, 'turma-criada', `Turma ${turma.nome} criada.`);
          setNomeTurma('');
          setAviso(`Turma ${turma.nome} criada.`);
        }}>
          <label>Nome da turma
            <input value={nomeTurma} onChange={(e) => setNomeTurma(e.target.value)} placeholder="Ex.: 8º ano C" required />
          </label>
          <label>Turno
            <select value={turno} onChange={(e) => setTurno(e.target.value as typeof turno)}>
              <option value="manha">Manhã</option>
              <option value="tarde">Tarde</option>
              <option value="noite">Noite</option>
              <option value="integral">Integral</option>
            </select>
          </label>
          <button type="submit" className="acao">Criar turma</button>
        </form>
      </section>

      <section>
        <h2>Novo aluno</h2>
        <form onSubmit={(e) => {
          e.preventDefault();
          const parsed = alunoSchema.safeParse({ nome: nomeAluno, matricula, turmaId: turmaDestino });
          if (!parsed.success) { setAviso(parsed.error.issues[0]?.message ?? 'Aluno inválido.'); return; }
          if (estado.alunos.some((a) => a.matricula === parsed.data.matricula)) {
            setAviso(`Matrícula ${parsed.data.matricula} já existe.`);
            return;
          }
          const aluno = { id: `aluno-${Date.now()}`, ...parsed.data, ativo: true };
          aplicar({ ...estado, alunos: [...estado.alunos, aluno] }, 'aluno-criado',
            `Aluno matriculado na turma ${turmaDestino}.`);
          setNomeAluno(''); setMatricula('');
          setAviso(`${aluno.nome} matriculado. O cartão já pode ser impresso.`);
        }}>
          <label>Nome completo
            <input value={nomeAluno} onChange={(e) => setNomeAluno(e.target.value)} required autoComplete="off" />
          </label>
          <label>Matrícula interna
            <input value={matricula} onChange={(e) => setMatricula(e.target.value.toUpperCase())} required autoComplete="off" />
          </label>
          <label>Turma
            <select value={turmaDestino} onChange={(e) => setTurmaAluno(e.target.value)}>
              {estado.turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </label>
          <button type="submit" className="acao">Matricular</button>
        </form>
      </section>

      <section>
        <h2>Importar alunos (CSV)</h2>
        <p>Uma linha por aluno: <code>nome;matricula</code>. Linhas inválidas são reportadas, nunca entram pela metade.</p>
        <form onSubmit={(e) => {
          e.preventDefault();
          if (!turmaDestino) { setAviso('Crie uma turma antes de importar.'); return; }
          const { validos, erros } = importarAlunosCsv(csv);
          const existentes = new Set(estado.alunos.map((a) => a.matricula));
          const novos = validos
            .filter((v) => !existentes.has(v.matricula))
            .map((v, i) => ({ id: `aluno-imp-${Date.now()}-${i}`, nome: v.nome, matricula: v.matricula, turmaId: turmaDestino, ativo: true }));
          aplicar({ ...estado, alunos: [...estado.alunos, ...novos] }, 'importacao-csv',
            `Importação CSV: ${novos.length} alunos, ${erros.length} linhas recusadas.`);
          setAviso(`Importados ${novos.length} alunos.${erros.length ? ` Recusadas: ${erros.map((x) => `linha ${x.linha} (${x.motivo})`).join('; ')}` : ''}`);
        }}>
          <label>Turma de destino
            <select value={turmaDestino} onChange={(e) => setTurmaAluno(e.target.value)}>
              {estado.turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </label>
          <label>Conteúdo do CSV
            <textarea value={csv} onChange={(e) => setCsv(e.target.value)} rows={6} />
          </label>
          <button type="submit" className="acao">Importar</button>
        </form>
      </section>

      <section>
        <h2>Direitos do titular e dados</h2>
        <p>Exporte tudo que existe sobre um aluno (LGPD art. 18) ou recomece do zero.</p>
        <label>Aluno
          <select id="titular" defaultValue={estado.alunos[0]?.id ?? ''}>
            {estado.alunos.filter((a) => a.ativo).map((a) => (
              <option key={a.id} value={a.id}>{a.nome} ({a.matricula})</option>
            ))}
          </select>
        </label>
        <div className="botoes">
          <button className="acao" onClick={() => {
            const id = (document.getElementById('titular') as HTMLSelectElement | null)?.value;
            const aluno = estado.alunos.find((a) => a.id === id);
            if (!aluno) return;
            props.baixar(`titular-${aluno.matricula}.json`, exportarTitular(aluno, estado.registros), 'application/json');
            aplicar(estado, 'dados-exportados-titular', 'Dados do titular exportados (LGPD art. 18).');
            setAviso('Exportação do titular baixada e registrada na auditoria.');
          }}>
            Exportar dados do titular
          </button>
          <label>Para reiniciar, digite APAGAR (backup automático é baixado e a auditoria é preservada)
            <input value={confirmacaoReset} onChange={(e) => setConfirmacaoReset(e.target.value)} autoComplete="off" />
          </label>
          <button className="acao secundaria" disabled={confirmacaoReset !== 'APAGAR'}
            onClick={() => { props.reiniciar(estadoDemo(), 'demonstração restaurada'); setConfirmacaoReset(''); setAviso('Backup baixado. Demonstração restaurada (dados fictícios); auditoria preservada.'); }}>
            Restaurar demonstração
          </button>
          <button className="acao secundaria" disabled={confirmacaoReset !== 'APAGAR'}
            onClick={() => { props.reiniciar(estadoVazio(), 'começando do zero'); setConfirmacaoReset(''); setAviso('Backup baixado. Começando do zero: crie a primeira turma. Auditoria preservada.'); }}>
            Começar do zero
          </button>
        </div>
      </section>
    </main>
  );
}
