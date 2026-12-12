package Api.Missoes.services.impl;

import Api.Missoes.dtos.AgenteRecordDto;
import Api.Missoes.dtos.ImportacaoLinhaResponseDto;
import Api.Missoes.dtos.ImportacaoResponseDto;
import Api.Missoes.dtos.TalaoRecordDto;
import Api.Missoes.enums.MotivoFimAssociacao;
import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.enums.OrigemPrestacao;
import Api.Missoes.exceptions.ConflitoEstadoException;
import Api.Missoes.exceptions.NotFoundException;
import Api.Missoes.exceptions.RegraNegocioException;
import Api.Missoes.importacao.CamposImportacao;
import Api.Missoes.importacao.LeitorPlanilha;
import Api.Missoes.models.AgenteModel;
import Api.Missoes.models.AreaModel;
import Api.Missoes.models.ImportacaoLinhaModel;
import Api.Missoes.models.ImportacaoModel;
import Api.Missoes.models.PrestacaoContasModel;
import Api.Missoes.models.TalaoModel;
import Api.Missoes.repositorys.ImportacaoLinhaRepository;
import Api.Missoes.repositorys.ImportacaoRepository;
import Api.Missoes.repositorys.ImportacaoResumo;
import Api.Missoes.repositorys.PrestacaoContasRepository;
import Api.Missoes.services.AgenteService;
import Api.Missoes.services.AuditoriaService;
import Api.Missoes.services.CadastroApoioService;
import Api.Missoes.services.ImportacaoService;
import Api.Missoes.services.TalaoService;
import Api.Missoes.services.UsuarioService;
import Api.Missoes.utils.Relogio;
import Api.Missoes.validates.CpfConstraintImpl;
import jakarta.persistence.EntityManager;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Importação de planilhas. A prévia e a confirmação passam pelo mesmo processamento: a confirmação valida tudo de
 * novo dentro da transação e grava só as linhas válidas. Duplicidades (no banco ou no próprio arquivo) nunca são
 * gravadas.
 */
@Service
public class ImportacaoServiceImpl implements ImportacaoService {

    private static final Set<Integer> FACES = Set.of(2, 10, 20, 50, 100);
    private static final List<DateTimeFormatter> DATAS = List.of(DateTimeFormatter.ofPattern("d/M/uuuu"),
            DateTimeFormatter.ofPattern("d-M-uuuu"), DateTimeFormatter.ofPattern("d.M.uuuu"),
            DateTimeFormatter.ofPattern("d/M/uu"));

    private final ImportacaoRepository importacoes;
    private final ImportacaoLinhaRepository linhas;
    private final PrestacaoContasRepository prestacoes;
    private final JdbcTemplate jdbc;
    private final EntityManager em;
    private final Validator validador;
    private final AgenteService agentes;
    private final TalaoService taloes;
    private final CadastroApoioService<AreaModel> areas;
    private final CongregacaoServiceImpl congregacoes;
    private final UsuarioService usuarios;
    private final AuditoriaService auditoria;

    public ImportacaoServiceImpl(ImportacaoRepository importacoes, ImportacaoLinhaRepository linhas,
                                 PrestacaoContasRepository prestacoes, JdbcTemplate jdbc, EntityManager em,
                                 Validator validador, AgenteService agentes, TalaoService taloes,
                                 CadastroApoioService<AreaModel> areas,
                                 CongregacaoServiceImpl congregacoes, UsuarioService usuarios,
                                 AuditoriaService auditoria) {
        this.importacoes = importacoes;
        this.linhas = linhas;
        this.prestacoes = prestacoes;
        this.jdbc = jdbc;
        this.em = em;
        this.validador = validador;
        this.agentes = agentes;
        this.taloes = taloes;
        this.areas = areas;
        this.congregacoes = congregacoes;
        this.usuarios = usuarios;
        this.auditoria = auditoria;
    }

    // ------------------------------------------------------------------ fluxo

    @Override
    @Transactional
    public ImportacaoResponseDto enviar(String tipo, String nomeArquivo, byte[] conteudo) {
        if (tipo == null || !CamposImportacao.tipoValido(tipo)) {
            throw new RegraNegocioException("Tipo de importação inválido. Use AGENTES, TALOES ou PRESTACOES.");
        }
        LeitorPlanilha.Tabela tabela = LeitorPlanilha.ler(conteudo);
        ImportacaoModel i = new ImportacaoModel();
        i.setTipo(tipo);
        String nome = StringUtils.hasText(nomeArquivo) ? nomeArquivo.strip() : "planilha.xlsx";
        i.setArquivoNome(nome.length() > 255 ? nome.substring(nome.length() - 255) : nome);
        i.setArquivoHash(sha256(conteudo));
        i.setArquivo(conteudo);
        i.setSituacao("ENVIADA");
        i.setColunas(tabela.colunas());
        i.setMapeamento(CamposImportacao.sugerir(tipo, tabela.colunas()));
        i.setLinhasTotal(tabela.linhas().size());
        i.setUsuario(usuarios.buscarAutenticado());
        i.setCriadoEm(Relogio.agora());
        importacoes.saveAndFlush(i);
        auditoria.registrar(OperacaoAuditoria.IMPORTACAO_ENVIADA, "IMPORTACAO", i.getImportacaoId(), null,
                Map.of("tipo", tipo, "arquivo", i.getArquivoNome(), "linhas", i.getLinhasTotal()));
        return dto(i);
    }

    @Override
    @Transactional
    public ImportacaoResponseDto previa(UUID id, Map<String, String> mapeamento) {
        ImportacaoModel i = travarAberta(id);
        i.setMapeamento(validarMapeamento(i, mapeamento));
        processar(i, false);
        i.setSituacao("VALIDADA");
        importacoes.saveAndFlush(i);
        return dto(i);
    }

    @Override
    @Transactional
    public ImportacaoResponseDto confirmar(UUID id, boolean confirmarRepeticao) {
        ImportacaoModel i = travarAberta(id);
        if (!"VALIDADA".equals(i.getSituacao())) {
            throw new ConflitoEstadoException("Faça a pré-visualização antes de confirmar a importação.");
        }
        if (!confirmarRepeticao && jaImportado(i)) {
            throw new ConflitoEstadoException("Este mesmo arquivo já foi importado antes. Confirme se quer "
                    + "importar de novo (as linhas já gravadas aparecem como duplicadas).");
        }
        // Valida de novo dentro da transação: algo pode ter mudado desde a prévia.
        processar(i, true);
        i.setSituacao("CONCLUIDA");
        i.setConcluidoEm(Relogio.agora());
        importacoes.saveAndFlush(i);
        Map<String, Object> detalhe = new LinkedHashMap<>();
        detalhe.put("tipo", i.getTipo());
        detalhe.put("arquivo", i.getArquivoNome());
        detalhe.put("importadas", i.getLinhasImportadas());
        detalhe.put("duplicadas", i.getLinhasDuplicadas());
        detalhe.put("erros", i.getLinhasErro());
        auditoria.registrar(OperacaoAuditoria.IMPORTACAO_CONCLUIDA, "IMPORTACAO", i.getImportacaoId(), null, detalhe);
        return dto(i);
    }

    @Override
    @Transactional
    public ImportacaoResponseDto descartar(UUID id) {
        ImportacaoModel i = travarAberta(id);
        i.setSituacao("DESCARTADA");
        i.setConcluidoEm(Relogio.agora());
        importacoes.saveAndFlush(i);
        auditoria.registrar(OperacaoAuditoria.IMPORTACAO_DESCARTADA, "IMPORTACAO", i.getImportacaoId(), null,
                Map.of("arquivo", i.getArquivoNome()));
        return dto(i);
    }

    @Override
    @Transactional(readOnly = true)
    public ImportacaoResponseDto buscar(UUID id) {
        ImportacaoResumo r = importacoes.resumo(id).orElseThrow(ImportacaoServiceImpl::naoEncontrada);
        return ImportacaoResponseDto.de(r, importacoes.existsByArquivoHashAndSituacaoAndImportacaoIdNot(
                r.arquivoHash(), "CONCLUIDA", r.importacaoId()));
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ImportacaoResponseDto> listar(Pageable pageable) {
        return importacoes.listarResumos(pageable).map(r -> ImportacaoResponseDto.de(r, false));
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ImportacaoLinhaResponseDto> linhas(UUID id, String situacao, Pageable pageable) {
        if (!importacoes.existsById(id)) throw naoEncontrada();
        return (StringUtils.hasText(situacao)
                ? linhas.findByImportacaoIdAndSituacaoOrderByNumeroLinha(id, situacao, pageable)
                : linhas.findByImportacaoIdOrderByNumeroLinha(id, pageable)).map(ImportacaoLinhaResponseDto::de);
    }

    private ImportacaoResponseDto dto(ImportacaoModel i) {
        return ImportacaoResponseDto.de(i, i.getMapeamento(), jaImportado(i));
    }

    private boolean jaImportado(ImportacaoModel i) {
        return importacoes.existsByArquivoHashAndSituacaoAndImportacaoIdNot(i.getArquivoHash(), "CONCLUIDA",
                i.getImportacaoId());
    }

    private ImportacaoModel travarAberta(UUID id) {
        ImportacaoModel i = importacoes.travar(id).orElseThrow(ImportacaoServiceImpl::naoEncontrada);
        if ("CONCLUIDA".equals(i.getSituacao()) || "DESCARTADA".equals(i.getSituacao())) {
            throw new ConflitoEstadoException("Esta importação já foi "
                    + ("CONCLUIDA".equals(i.getSituacao()) ? "concluída" : "descartada") + ".");
        }
        return i;
    }

    private static Map<String, String> validarMapeamento(ImportacaoModel i, Map<String, String> mapeamento) {
        Map<String, String> m = new LinkedHashMap<>();
        List<String> faltando = new ArrayList<>();
        for (CamposImportacao.Campo c : CamposImportacao.de(i.getTipo())) {
            String coluna = mapeamento.get(c.chave());
            if (StringUtils.hasText(coluna)) {
                if (!i.getColunas().contains(coluna)) {
                    throw new RegraNegocioException("A coluna \"" + coluna + "\" não existe na planilha.");
                }
                m.put(c.chave(), coluna);
            } else if (c.obrigatorio()) {
                faltando.add(c.rotulo());
            }
        }
        if (!faltando.isEmpty()) {
            throw new RegraNegocioException("Escolha a coluna de: " + String.join(", ", faltando) + ".");
        }
        return m;
    }

    // ------------------------------------------------------------------ validação e gravação

    /** Uma linha validada: situação, mensagens e, se válida, como gravá-la. */
    private record Resultado(String situacao, List<String> mensagens, Runnable gravar) {
    }

    private void processar(ImportacaoModel i, boolean gravar) {
        LeitorPlanilha.Tabela tabela = LeitorPlanilha.ler(i.getArquivo());
        Contexto ctx = new Contexto();
        linhas.apagarDaImportacao(i.getImportacaoId());
        em.flush();
        int validas = 0;
        int duplicadas = 0;
        int erros = 0;
        int importadas = 0;
        List<ImportacaoLinhaModel> saida = new ArrayList<>();
        for (LeitorPlanilha.Linha l : tabela.linhas()) {
            Map<String, String> d = new LinkedHashMap<>();
            i.getMapeamento().forEach((campo, coluna) -> d.put(campo, l.valores().getOrDefault(coluna, "")));
            Resultado r = switch (i.getTipo()) {
                case "AGENTES" -> agente(d, ctx);
                case "TALOES" -> talao(d, ctx);
                default -> prestacao(d, ctx, i.getImportacaoId());
            };
            String situacao = r.situacao();
            switch (situacao) {
                case "VALIDA" -> {
                    validas++;
                    if (gravar) {
                        r.gravar().run();
                        situacao = "IMPORTADA";
                        importadas++;
                    }
                }
                case "DUPLICADA" -> duplicadas++;
                default -> erros++;
            }
            ImportacaoLinhaModel lm = new ImportacaoLinhaModel();
            lm.setImportacaoId(i.getImportacaoId());
            lm.setNumeroLinha(l.numero());
            lm.setDados(d);
            lm.setSituacao(situacao);
            lm.setMensagens(r.mensagens());
            saida.add(lm);
        }
        linhas.saveAll(saida);
        i.setLinhasTotal(tabela.linhas().size());
        i.setLinhasValidas(validas);
        i.setLinhasDuplicadas(duplicadas);
        i.setLinhasErro(erros);
        i.setLinhasImportadas(importadas);
    }

    private Resultado agente(Map<String, String> d, Contexto ctx) {
        List<String> erros = new ArrayList<>();
        List<String> avisos = new ArrayList<>();
        String nome = d.getOrDefault("nome", "");
        String cong = d.getOrDefault("congregacao", "");
        String area = d.getOrDefault("area", "");
        if (nome.isBlank()) erros.add("Nome em branco.");
        if (cong.isBlank()) erros.add("Congregação em branco.");
        if (area.isBlank()) erros.add("Área em branco.");
        String cpf = CpfConstraintImpl.somenteDigitos(vazio(d.get("cpf")));
        AgenteRecordDto dto = new AgenteRecordDto(nome.isBlank() ? "-" : nome.strip(), vazio(d.get("cpf")),
                vazio(d.get("telefone")), vazio(d.get("email")), UUID.randomUUID(), UUID.randomUUID(), null,
                vazio(d.get("observacoes")), null);
        for (ConstraintViolation<AgenteRecordDto> v : validador.validate(dto)) {
            erros.add(v.getMessage());
        }
        if (!erros.isEmpty()) return erro(erros);
        // Toda congregação pertence a uma área: a da planilha precisa bater com a já cadastrada (ou com a de uma
        // linha anterior que vai cadastrar a mesma congregação).
        String areaDaCongregacao = ctx.areaDaCongregacao.get(CamposImportacao.normalizar(cong));
        if (areaDaCongregacao != null
                && !CamposImportacao.normalizar(areaDaCongregacao).equals(CamposImportacao.normalizar(area))) {
            return erro(List.of("A congregação \"" + cong.strip() + "\" pertence à área \"" + areaDaCongregacao
                    + "\"."));
        }
        if (!ctx.congregacoes.containsKey(CamposImportacao.normalizar(cong))) {
            avisos.add("A congregação \"" + cong + "\" será cadastrada na área \"" + area.strip() + "\".");
            ctx.areaDaCongregacao.putIfAbsent(CamposImportacao.normalizar(cong), area.strip());
        }
        if (!ctx.areas.containsKey(CamposImportacao.normalizar(area))) {
            avisos.add("A área \"" + area + "\" será cadastrada.");
        }
        String chave = CamposImportacao.normalizar(nome) + "|" + CamposImportacao.normalizar(cong);
        if (cpf != null && (ctx.cpfs.contains(cpf) || !ctx.vistos.add("cpf|" + cpf))) {
            return duplicada("Já existe um agente com este CPF.");
        }
        if (ctx.agentesPorNomeCongregacao.contains(chave) || !ctx.vistos.add("agente|" + chave)) {
            return duplicada("Já existe o agente \"" + nome + "\" nesta congregação.");
        }
        return new Resultado("VALIDA", avisos, () -> {
            UUID areaId = ctx.areas.computeIfAbsent(CamposImportacao.normalizar(area),
                    k -> areas.criar(area.strip()).getId());
            UUID congId = ctx.congregacoes.computeIfAbsent(CamposImportacao.normalizar(cong),
                    k -> congregacoes.criar(cong.strip(), areaId).getId());
            agentes.criar(new AgenteRecordDto(nome.strip(), dto.cpf(), dto.telefone(), dto.email(), congId, areaId,
                    null, dto.observacoes(), null));
        });
    }

    private Resultado talao(Map<String, String> d, Contexto ctx) {
        List<String> erros = new ArrayList<>();
        String numero = d.getOrDefault("numero", "").strip();
        BigDecimal face = dinheiro(d.get("valorFace"));
        if (numero.isEmpty()) erros.add("Número do talão em branco.");
        if (face == null) erros.add("Valor da folha em branco ou inválido.");
        else if (!faceValida(face)) erros.add("Valor da folha deve ser 2, 10, 20, 50 ou 100.");
        if (!numero.isEmpty()) {
            for (ConstraintViolation<TalaoRecordDto> v : validador.validate(
                    new TalaoRecordDto(numero, BigDecimal.TEN, vazio(d.get("observacoes"))))) {
                erros.add(v.getMessage());
            }
        }
        AgenteRef agente = null;
        String nomeAgente = d.getOrDefault("agente", "");
        if (!nomeAgente.isBlank()) {
            agente = ctx.agente(nomeAgente, erros, true);
        }
        if (!erros.isEmpty()) return erro(erros);
        String chave = numero + "|" + face.stripTrailingZeros().toPlainString();
        if (ctx.taloes.containsKey(chave) || !ctx.vistos.add("talao|" + chave)) {
            return duplicada("O talão nº " + numero + " de " + moeda(face) + " já está cadastrado.");
        }
        AgenteRef ag = agente;
        return new Resultado("VALIDA", ag == null ? List.of() : List.of("Será entregue a " + ag.nome() + "."), () -> {
            TalaoModel t = taloes.criar(new TalaoRecordDto(numero, face, vazio(d.get("observacoes"))));
            if (ag != null) taloes.associar(t.getTalaoId(), ag.id(), false);
        });
    }

    private Resultado prestacao(Map<String, String> d, Contexto ctx, UUID importacaoId) {
        List<String> erros = new ArrayList<>();
        LocalDate data = data(d.get("data"));
        if (data == null) erros.add("Data em branco ou inválida (use dd/mm/aaaa).");
        else if (data.isAfter(Relogio.agora().toLocalDate())) erros.add("A data está no futuro.");
        String numero = d.getOrDefault("talao", "").strip();
        BigDecimal face = dinheiro(d.get("valorFace"));
        if (numero.isEmpty()) erros.add("Número do talão em branco.");
        boolean faceOk = face != null && faceValida(face);
        if (!faceOk) erros.add("Valor da folha deve ser 2, 10, 20, 50 ou 100.");
        Integer folhas = inteiro(d.get("folhas"));
        if (folhas == null || folhas <= 0) erros.add("Folhas vendidas deve ser um número inteiro maior que zero.");
        else if (folhas > 1000) erros.add("No máximo 1000 folhas por linha.");
        TalaoRef talao = null;
        if (!numero.isEmpty() && faceOk) {
            talao = ctx.taloes.get(numero + "|" + face.stripTrailingZeros().toPlainString());
            if (talao == null) erros.add("Talão nº " + numero + " de " + moeda(face) + " não está cadastrado.");
        }
        String nomeAgente = d.getOrDefault("agente", "");
        AgenteRef agente = null;
        if (nomeAgente.isBlank()) erros.add("Agente em branco.");
        else agente = ctx.agente(nomeAgente, erros, false);
        String totalTexto = d.get("total");
        if (StringUtils.hasText(totalTexto) && faceOk && folhas != null && folhas > 0) {
            BigDecimal esperado = face.multiply(BigDecimal.valueOf(folhas));
            BigDecimal total = dinheiro(totalTexto);
            if (total == null || total.compareTo(esperado) != 0) {
                erros.add("O total (" + totalTexto + ") não confere com " + folhas + " × " + moeda(face) + " = "
                        + moeda(esperado) + ".");
            }
        }
        Boolean finaliza = simNao(d.get("finalizado"));
        if (finaliza == null) erros.add("\"Talão acabou\" deve ser sim ou não.");
        if (!erros.isEmpty()) return erro(erros);
        String chave = talao.id() + "|" + data + "|" + folhas + "|" + agente.id();
        if (ctx.prestacoes.contains(chave) || !ctx.vistos.add("prestacao|" + chave)) {
            return duplicada("Já existe a prestação deste talão, nesta data, com " + folhas + " folha(s) de "
                    + agente.nome() + ".");
        }
        TalaoRef t = talao;
        AgenteRef a = agente;
        int qtd = folhas;
        boolean finalizaAgora = finaliza && "COM_AGENTE".equals(t.situacao()) && a.id().equals(t.agenteAtualId());
        return new Resultado("VALIDA", finalizaAgora ? List.of("O talão será finalizado.") : List.of(), () -> {
            AgenteModel ag = agentes.buscarPorId(a.id());
            PrestacaoContasModel p = new PrestacaoContasModel();
            p.setTalao(em.getReference(TalaoModel.class, t.id()));
            p.setAgente(ag);
            p.setCongregacao(ag.getCongregacao());
            p.setArea(ag.getArea());
            p.setDataPrestacao(data);
            p.setQuantidadeFolhas(qtd);
            p.setValorUnitario(face.setScale(2));
            p.setValorTotal(face.multiply(BigDecimal.valueOf(qtd)).setScale(2));
            p.setFinalizaTalao(finaliza);
            p.setOrigem(OrigemPrestacao.IMPORTACAO);
            p.setImportacaoId(importacaoId);
            p.setRegistradoPor(usuarios.buscarAutenticado());
            p.setRegistradoEm(Relogio.agora());
            prestacoes.save(p);
            if (finalizaAgora && ctx.finalizados.add(t.id())) {
                taloes.encerrarAssociacao(t.id(), MotivoFimAssociacao.FINALIZACAO);
            }
        });
    }

    // ------------------------------------------------------------------ contexto (dados do banco)

    private record AgenteRef(UUID id, String nome, boolean ativo) {
    }

    private record TalaoRef(UUID id, String situacao, UUID agenteAtualId) {
    }

    /** O que já existe no banco, carregado uma vez por processamento. */
    private final class Contexto {
        final Map<String, UUID> areas = new HashMap<>();
        final Map<String, UUID> congregacoes = new HashMap<>();
        /** Congregação (normalizada) → nome da área a que pertence. */
        final Map<String, String> areaDaCongregacao = new HashMap<>();
        final Map<String, List<AgenteRef>> agentesPorNome = new HashMap<>();
        final Set<String> agentesPorNomeCongregacao = new HashSet<>();
        final Set<String> cpfs = new HashSet<>();
        final Map<String, TalaoRef> taloes = new HashMap<>();
        final Set<String> prestacoes = new HashSet<>();
        final Set<String> vistos = new HashSet<>();
        final Set<UUID> finalizados = new HashSet<>();

        Contexto() {
            jdbc.query("SELECT area_id, nome FROM tb_area", rs -> {
                areas.put(CamposImportacao.normalizar(rs.getString(2)), rs.getObject(1, UUID.class));
            });
            jdbc.query("SELECT c.congregacao_id, c.nome, a.nome FROM tb_congregacao c "
                    + "LEFT JOIN tb_area a ON a.area_id = c.area_id", rs -> {
                congregacoes.put(CamposImportacao.normalizar(rs.getString(2)), rs.getObject(1, UUID.class));
                if (rs.getString(3) != null) {
                    areaDaCongregacao.put(CamposImportacao.normalizar(rs.getString(2)), rs.getString(3));
                }
            });
            jdbc.query("SELECT a.agente_id, a.nome, c.nome, a.cpf, a.situacao FROM tb_agente a "
                    + "JOIN tb_congregacao c ON c.congregacao_id = a.congregacao_id", rs -> {
                String nome = CamposImportacao.normalizar(rs.getString(2));
                agentesPorNome.computeIfAbsent(nome, k -> new ArrayList<>()).add(new AgenteRef(
                        rs.getObject(1, UUID.class), rs.getString(2), "ATIVO".equals(rs.getString(5))));
                agentesPorNomeCongregacao.add(nome + "|" + CamposImportacao.normalizar(rs.getString(3)));
                if (rs.getString(4) != null) cpfs.add(rs.getString(4));
            });
            jdbc.query("SELECT talao_id, numero, valor_face, situacao, agente_atual_id FROM tb_talao", rs -> {
                taloes.put(rs.getString(2) + "|" + rs.getBigDecimal(3).stripTrailingZeros().toPlainString(),
                        new TalaoRef(rs.getObject(1, UUID.class), rs.getString(4), rs.getObject(5, UUID.class)));
            });
            jdbc.query("SELECT talao_id, data_prestacao, quantidade_folhas, agente_id FROM tb_prestacao_contas", rs -> {
                prestacoes.add(rs.getObject(1, UUID.class) + "|" + rs.getObject(2, LocalDate.class) + "|"
                        + rs.getInt(3) + "|" + rs.getObject(4, UUID.class));
            });
        }

        AgenteRef agente(String nome, List<String> erros, boolean somenteAtivo) {
            List<AgenteRef> achados = agentesPorNome.getOrDefault(CamposImportacao.normalizar(nome), List.of());
            if (achados.isEmpty()) {
                erros.add("Agente \"" + nome + "\" não encontrado. Cadastre o agente antes ou importe os agentes.");
                return null;
            }
            if (achados.size() > 1) {
                erros.add("Há " + achados.size() + " agentes chamados \"" + nome + "\". Lance esta linha pela tela.");
                return null;
            }
            AgenteRef a = achados.getFirst();
            if (somenteAtivo && !a.ativo()) {
                erros.add("O agente \"" + nome + "\" está inativo e não pode receber talões.");
                return null;
            }
            return a;
        }
    }

    // ------------------------------------------------------------------ conversões

    private static Resultado erro(List<String> erros) {
        return new Resultado("ERRO", erros, null);
    }

    private static Resultado duplicada(String motivo) {
        return new Resultado("DUPLICADA", List.of(motivo + " Não será gravada."), null);
    }

    private static String vazio(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }

    private static boolean faceValida(BigDecimal face) {
        try {
            return FACES.contains(face.intValueExact());
        } catch (ArithmeticException e) {
            return false;
        }
    }

    static BigDecimal dinheiro(String s) {
        if (s == null || s.isBlank()) return null;
        String t = s.replace("R$", "").replace(" ", "").replace(" ", "");
        if (t.contains(",")) t = t.replace(".", "").replace(",", ".");
        try {
            return new BigDecimal(t);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    static Integer inteiro(String s) {
        BigDecimal v = dinheiro(s);
        if (v == null) return null;
        try {
            return v.intValueExact();
        } catch (ArithmeticException e) {
            return null;
        }
    }

    static LocalDate data(String s) {
        if (s == null || s.isBlank()) return null;
        String t = s.strip();
        try {
            return LocalDate.parse(t.length() > 10 ? t.substring(0, 10) : t);
        } catch (Exception ignorado) {
            // tenta os formatos brasileiros abaixo
        }
        for (DateTimeFormatter f : DATAS) {
            try {
                return LocalDate.parse(t, f);
            } catch (Exception ignorado) {
                // próximo formato
            }
        }
        return null;
    }

    /** Vazio = não; null = valor não reconhecido. */
    static Boolean simNao(String s) {
        if (s == null || s.isBlank()) return false;
        String t = CamposImportacao.normalizar(s);
        if (Set.of("sim", "s", "x", "true", "1", "finalizado", "acabou", "yes").contains(t)) return true;
        if (Set.of("nao", "n", "false", "0", "no", "-").contains(t)) return false;
        return null;
    }

    private static String moeda(BigDecimal v) {
        return Api.Missoes.documents.ExtratoTalaoDocument.moeda(v);
    }

    private static String sha256(byte[] conteudo) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(conteudo));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private static NotFoundException naoEncontrada() {
        return new NotFoundException("Importação não encontrada.");
    }
}
