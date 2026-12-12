import { useEffect, useMemo, useState } from 'react';
import { registrarEvento, verificarTrilha } from './lib/auditoria';
import { barrasDoCodigo, codigoCartao, codigoConfere, codigoDoDia, formatoValido } from './lib/cartao';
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
      carregarEstado: () => Promise<unknown>;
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

function carregarLocal(): Estado {
  try {
    const bruto = localStorage.getItem(CHAVE_LOCAL);
    if (bruto) {
      const parsed = estadoSchema.safeParse(JSON.parse(bruto));
      if (parsed.success) return parsed.data;
    }
  } catch {
    // Dado local corrompido: volta para a demonstração, sem quebrar.
  }
  return estadoDemo();
}

export default function App() {
  const [estado, setEstado] = useState<Estado>(() => carregarLocal());
  const [tela, setTela] = useState<Tela>('chamada');
  const [turmaId, setTurmaId] = useState<string>('');
  const [data, setData] = useState<string>(hojeIso());
  const [codigoDigitado, setCodigoDigitado] = useState('');
  const [aviso, setAviso] = useState<string>('');
  const desktop = typeof window !== 'undefined' && Boolean(window.chamadaSegura);

  const turmaAtual = estado.turmas.find((t) => t.id === turmaId) ?? estado.turmas[0];
  const alunosTurma = useMemo(
    () => estado.alunos.filter((a) => a.turmaId === turmaAtual?.id && a.ativo)
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [estado.alunos, turmaAtual],
  );
  const doDia = useMemo(
    () => (turmaAtual ? chamadaDoDia(estado.registros, turmaAtual.id, data) : new Map<string, Registro>()),
    [estado.registros, turmaAtual, data],
  );
  const resumo = useMemo(
    () => (turmaAtual ? resumirTurma(turmaAtual.id, estado.alunos, estado.registros) : null),
    [estado, turmaAtual],
  );
  const verificacao = useMemo(() => verificarTrilha(estado.auditoria), [estado.auditoria]);
  const calor = useMemo(
    () => (turmaAtual ? presencaPorDia(estado.registros, turmaAtual.id).slice(-20) : []),
    [estado.registros, turmaAtual],
  );

  useEffect(() => {
    if (!window.chamadaSegura) return;
    window.chamadaSegura.carregarEstado().then((bruto) => {
      const parsed = estadoSchema.safeParse(bruto);
      if (parsed.success) setEstado(parsed.data);
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_LOCAL, JSON.stringify(estado));
    } catch {
      // Armazenamento cheio/indisponível: o app segue em memória.
    }
    if (window.chamadaSegura) {
      window.chamadaSegura.salvarEstado(estado).catch(() => undefined);
    }
  }, [estado]);

  function aplicar(novo: Estado, tipo: Parameters<typeof registrarEvento>[1], detalhe: string) {
    setEstado({ ...novo, auditoria: registrarEvento(novo.auditoria, tipo, ATOR, detalhe) });
  }

  function marcar(alunoId: string, status: StatusChamada) {
    if (!turmaAtual) return;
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
    const codigo = codigoDigitado.trim();
    if (!formatoValido(codigo)) {
      setAviso('Código inválido: confira o cartão (formato CS-XXXXXX-C).');
      return;
    }
    const aluno = estado.alunos.find(
      (a) => a.ativo && (codigoConfere(codigo, a.matricula, estado.segredoCartao)
        || codigo.toUpperCase() === codigoDoDia(a.matricula, estado.segredoCartao, data)),
    );
    if (!aluno) {
      setAviso('Código não pertence a nenhum aluno ativo desta escola.');
      return;
    }
    setTurmaId(aluno.turmaId);
    setCodigoDigitado('');
    const { registros, correcao } = registrarChamada(estado.registros, {
      alunoId: aluno.id, turmaId: aluno.turmaId, data, status: 'presente', origem: 'cartao',
      registradoEm: new Date().toISOString(), registradoPor: ATOR,
    });
    aplicar({ ...estado, registros }, correcao ? 'chamada-corrigida' : 'chamada-registrada',
      `Presença por cartão em ${dataBr(data)} (matrícula ${aluno.matricula}).`);
    setAviso(`${aluno.nome}: presença registrada pelo cartão.`);
  }

  const presentesHoje = [...doDia.values()].filter((r) => r.status === 'presente' || r.status === 'atraso').length;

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
          <div><strong>{resumo ? percentualBr(resumo.percentualMedio) : '—'}</strong><span>presença média</span></div>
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
                  <option key={t.id} value={t.id}>{t.nome} — {TURNO_ROTULO[t.turno]}</option>
                ))}
              </select>
            </label>
            <label>
              Dia letivo
              <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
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
                placeholder="CS-XXXXXX-C"
                autoComplete="off"
                maxLength={11}
              />
              <button type="submit">Registrar presença</button>
            </div>
            <small>Sem biometria, sem câmera, sem nuvem: o código é conferido nesta máquina.</small>
          </form>

          <table className="chamada">
            <thead>
              <tr><th>Nº</th><th>Aluno</th><th>Matrícula</th><th>Frequência</th><th>Chamada de {dataCurta(data)}</th></tr>
            </thead>
            <tbody>
              {alunosTurma.map((aluno, i) => {
                const registro = doDia.get(aluno.id);
                const r = resumirAluno(aluno.id, estado.registros);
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
          </table>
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
            não funciona aqui, e nenhum dado biométrico é coletado — a alternativa que a ANPD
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
              const codigo = codigoCartao(aluno.matricula, estado.segredoCartao);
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

          <table className="chamada">
            <thead>
              <tr><th>Aluno</th><th>Dias</th><th>Presenças</th><th>Faltas</th><th>Atrasos</th><th>Justif.</th><th>Frequência</th><th>Situação</th></tr>
            </thead>
            <tbody>
              {alunosTurma.map((aluno) => {
                const r = resumirAluno(aluno.id, estado.registros);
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
          </table>
          <p className="nota">
            Frequência mínima legal: 75% da carga horária (LDB, art. 24, VI). Três faltas seguidas
            acendem o alerta de risco de evasão para a escola agir cedo — busca ativa, não punição.
          </p>
        </main>
      )}

      {tela === 'auditoria' && (
        <main>
          <section className={verificacao.integra ? 'integridade ok' : 'integridade erro'}>
            <h2>Trilha de auditoria {verificacao.integra ? 'íntegra' : 'ROMPIDA'}</h2>
            <p>
              {verificacao.total} eventos encadeados por SHA-256. {verificacao.motivo}{' '}
              Alterar, apagar ou reordenar qualquer evento quebra a cadeia — é a evidência LGPD
              de quem registrou, corrigiu e exportou o quê, sem guardar dado pessoal a mais.
            </p>
          </section>

          <section className="lgpd">
            <h2>LGPD na prática</h2>
            <ul>
              <li><strong>Sem biometria:</strong> nenhum dado biométrico é coletado (ANPD, Despacho 2/2026 — escolas do Paraná).</li>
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

          <table className="chamada">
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
          </table>
        </main>
      )}

      {tela === 'cadastro' && (
        <Cadastro
          estado={estado}
          aplicar={aplicar}
          setAviso={setAviso}
          baixar={baixar}
          reiniciar={(novo) => { setEstado(novo); setTurmaId(''); }}
        />
      )}

      <footer className="rodape">
        <p>
          Chamada Segura — frequência escolar sem biometria, com trilha de auditoria LGPD, 100%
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
  reiniciar: (novo: Estado) => void;
}) {
  const { estado, aplicar, setAviso } = props;
  const [nomeTurma, setNomeTurma] = useState('');
  const [turno, setTurno] = useState<'manha' | 'tarde' | 'noite' | 'integral'>('manha');
  const [nomeAluno, setNomeAluno] = useState('');
  const [matricula, setMatricula] = useState('');
  const [turmaAluno, setTurmaAluno] = useState('');
  const [csv, setCsv] = useState('nome;matricula\n');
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
            `Aluno matriculado (${aluno.matricula}).`);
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
            aplicar(estado, 'dados-exportados-titular', `Dados do titular exportados (matrícula ${aluno.matricula}).`);
            setAviso('Exportação do titular baixada e registrada na auditoria.');
          }}>
            Exportar dados do titular
          </button>
          <button className="acao secundaria" onClick={() => { props.reiniciar(estadoDemo()); setAviso('Demonstração restaurada (dados fictícios).'); }}>
            Restaurar demonstração
          </button>
          <button className="acao secundaria" onClick={() => { props.reiniciar(estadoVazio()); setAviso('Começando do zero: crie a primeira turma.'); }}>
            Começar do zero
          </button>
        </div>
      </section>
    </main>
  );
}
