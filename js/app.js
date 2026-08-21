/**
 * app.js
 * Controlador principal da interface do Dashboard.
 * Gerencia abas, regras de UI (esconder/mostrar apensos), eventos de form e consulta.
 */

document.addEventListener('DOMContentLoaded', () => {
    
    // Elementos da Interface UI
    const sidebarLinks = document.querySelectorAll('.sidebar-menu a[data-view]');
    const viewSections = document.querySelectorAll('.view-section');
    const pageTitle = document.getElementById('pageTitle');
    const loader = document.getElementById('loader');

    // UI: Alternância das views na Sidebar
    const routeTitles = {
        'principal-view': 'Sistema de Controle do Arquivo Móvel',
        'saida-view': 'Saída de PA do Arquivo Móvel',
        'entrada-view': 'Entrada de PA no Arquivo Móvel',
        'consulta-view': 'Consultar Histórico de Processo',
        'config-view': 'Configuração de Integração',
        'usuarios-view': 'Gerenciar Usuários do Sistema',
        'senha-view': 'Alterar Senha do Usuário'
    };

    sidebarLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            // Remove active classes
            sidebarLinks.forEach(l => l.classList.remove('active'));
            viewSections.forEach(v => v.classList.remove('active'));

            // Add active to current
            const targetViewId = link.getAttribute('data-view');
            link.classList.add('active');
            document.getElementById(targetViewId).classList.add('active');
            
            // Alterar Título
            pageTitle.textContent = routeTitles[targetViewId];
            
            if (targetViewId === 'principal-view') {
                if (window.Archive3D) {
                    setTimeout(() => { window.Archive3D.init(); }, 60);
                }
                carregarMetricasDashboard();
            } else if (targetViewId === 'consulta-view') {
                document.getElementById('searchInput').value = '';
            } else if (targetViewId === 'usuarios-view') {
                carregarUsuarios();
            }
        });
    });

    // Restaurar Config da API
    const configForm = document.getElementById('formConfig');
    if (configForm) {
        const inputUrl = document.getElementById('apiUrlInput');
        inputUrl.value = localStorage.getItem('gasApiUrl') || '';

        configForm.addEventListener('submit', (e) => {
            e.preventDefault();
            localStorage.setItem('gasApiUrl', inputUrl.value.trim());
            alert('URL da API salva com sucesso! O sistema está pronto.');
        });
    }

    // Regra UI: Mostrar/Oculcar Apensos no Formulario de Saída e Entrada
    const selectPossuiApenso = document.getElementById('possuiApenso');
    const apensosContainer = document.getElementById('apensosContainer');
    const selectPossuiApensoEntrada = document.getElementById('possuiApensoEntrada');
    const apensosContainerEntrada = document.getElementById('apensosContainerEntrada');
    
    if (selectPossuiApenso && apensosContainer) {
        selectPossuiApenso.addEventListener('change', (e) => {
            if (e.target.value === 'Sim') {
                apensosContainer.style.display = 'block';
            } else {
                apensosContainer.style.display = 'none';
            }
        });
    }

    if (selectPossuiApensoEntrada && apensosContainerEntrada) {
        selectPossuiApensoEntrada.addEventListener('change', (e) => {
            if (e.target.value === 'Sim') {
                apensosContainerEntrada.style.display = 'block';
            } else {
                apensosContainerEntrada.style.display = 'none';
            }
        });
    }

    // Processamento de Formulário de Saída
    const formSaida = document.getElementById('formSaida');
    if (formSaida) {
        formSaida.addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(formSaida);
            const dadosObjeto = Object.fromEntries(formData.entries());

            // Apenso reset caso select seja nao, para limpar lixo visual
            if(dadosObjeto.possuiApenso === 'Não') {
                dadosObjeto.apensos = '';
            }

            loader.style.display = 'flex'; // Exibir loader
            
            const req = await window.API.registrarSaida(dadosObjeto);
            
            loader.style.display = 'none'; // Esconde Loader
            
            if(req && req.status === "SUCCESS") {
                alert(`Saída registrada com sucesso para o PA: ${dadosObjeto.numeroPA}!`);
                formSaida.reset();
                selectPossuiApenso.dispatchEvent(new Event('change')); // recolhe aba apenso
            } else if (req) {
                alert(`Erro: ${req.message}`);
            }
        });
    }

    // Processamento de Formulário de Entrada
    const formEntrada = document.getElementById('formEntrada');
    if(formEntrada) {
        formEntrada.addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(formEntrada);
            const dadosObjeto = Object.fromEntries(formData.entries());

            // Apenso reset caso select seja nao, para limpar lixo visual
            if(dadosObjeto.possuiApenso === 'Não') {
                dadosObjeto.apensos = '';
            }

            loader.style.display = 'flex';
            
            const req = await window.API.registrarEntrada(dadosObjeto);
            
            loader.style.display = 'none';
            
            if(req && req.status === "SUCCESS") {
                alert(`Entrada registrada com sucesso do PA: ${dadosObjeto.numeroPA}!`);
                formEntrada.reset();
                if(selectPossuiApensoEntrada) selectPossuiApensoEntrada.dispatchEvent(new Event('change')); // recolhe aba apenso
            } else if (req) {
                alert(`Erro: ${req.message}`);
            }
        });
    }

    // ======================================
    // PROCESSAMENTO E ESTADO DA CONSULTA
    // ======================================
    const btnSearch = document.getElementById('btnSearch');
    const btnClearFilters = document.getElementById('btnClearFilters');
    const searchInput = document.getElementById('searchInput');
    const filterAction = document.getElementById('filterAction');
    const filterDataInicio = document.getElementById('filterDataInicio');
    const filterDataFim = document.getElementById('filterDataFim');
    const quickFilterInput = document.getElementById('quickFilterInput');
    const pageSizeSelect = document.getElementById('pageSizeSelect');
    const btnExportXLSX = document.getElementById('btnExportXLSX');
    const btnPrintReport = document.getElementById('btnPrintReport');

    // Estado da Consulta em Memória
    let cacheHistoricoCompleto = []; // Dados retornados pelo servidor
    let listaFiltradaAtual = [];     // Dados após filtros locais/rápidos
    let termoPesquisadoAtual = '';   // Termo principal pesquisado
    let paginaAtual = 1;
    let itensPorPagina = 20;

    if (btnSearch && searchInput && filterAction) {
        
        // Disparo de Busca no Servidor
        btnSearch.addEventListener('click', async () => {
            await executarBuscaServidor();
        });
        
        // Pressionar ENTER no input principal
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                btnSearch.click();
            }
        });

        // Botão Limpar Filtros
        if (btnClearFilters) {
            btnClearFilters.addEventListener('click', () => {
                searchInput.value = '';
                filterAction.value = 'TODAS';
                if (filterDataInicio) filterDataInicio.value = '';
                if (filterDataFim) filterDataFim.value = '';
                if (quickFilterInput) quickFilterInput.value = '';
                
                cacheHistoricoCompleto = [];
                listaFiltradaAtual = [];
                termoPesquisadoAtual = '';
                paginaAtual = 1;
                
                const resultadoContainer = document.getElementById('resultadoContainer');
                if (resultadoContainer) resultadoContainer.style.display = 'none';
            });
        }

        // Filtro rápido no cliente ao trocar a Ação (se já houver dados em cache)
        filterAction.addEventListener('change', () => {
            if (cacheHistoricoCompleto.length > 0) {
                aplicarFiltrosLocais();
            }
        });

        // Filtro rápido instantâneo digitado na barra de ferramentas da tabela
        if (quickFilterInput) {
            quickFilterInput.addEventListener('input', () => {
                aplicarFiltrosLocais();
            });
        }

        // Alteração do número de itens por página
        if (pageSizeSelect) {
            pageSizeSelect.addEventListener('change', () => {
                const val = pageSizeSelect.value;
                itensPorPagina = val === 'all' ? (listaFiltradaAtual.length || 100000) : parseInt(val, 10);
                paginaAtual = 1;
                renderizarPaginaAtual();
            });
        }

        // Exportação para Excel (.xlsx)
        if (btnExportXLSX) {
            btnExportXLSX.addEventListener('click', () => {
                exportarConsultaParaXLSX();
            });
        }

        // Impressão Formatada
        if (btnPrintReport) {
            btnPrintReport.addEventListener('click', () => {
                imprimirRelatorioConsulta();
            });
        }
    }

    // Executa a busca remota na API do Google Apps Script
    async function executarBuscaServidor() {
        const numeroPA = searchInput.value.trim();
        const acaoFiltro = filterAction.value;
        const dataInicio = filterDataInicio ? filterDataInicio.value : '';
        const dataFim = filterDataFim ? filterDataFim.value : '';

        loader.style.display = 'flex';
        
        const req = await window.API.consultarPA(numeroPA, acaoFiltro, dataInicio, dataFim);
        
        loader.style.display = 'none';
        
        if (req && req.status === 'SUCCESS' && req.dados && req.dados.historico) {
            cacheHistoricoCompleto = req.dados.historico;
            termoPesquisadoAtual = numeroPA;
            if (quickFilterInput) quickFilterInput.value = '';
            aplicarFiltrosLocais();
        } else {
            cacheHistoricoCompleto = [];
            listaFiltradaAtual = [];
            termoPesquisadoAtual = numeroPA;
            const userRole = (localStorage.getItem('userRole') || '').trim().toLowerCase();
            const canEdit = userRole === 'administrador' || userRole === 'usuário normal' || userRole === 'usuario normal';
            renderConsultaVazia(numeroPA, canEdit);
        }
    }

    // Aplica filtros locais (Ação selecionada + Texto do filtro rápido) instantaneamente sem rede
    function aplicarFiltrosLocais() {
        const acao = filterAction.value;
        const quickText = quickFilterInput ? quickFilterInput.value.trim().toLowerCase() : '';

        let filtrados = [...cacheHistoricoCompleto];

        // Filtro por Ação
        if (acao !== 'TODAS') {
            filtrados = filtrados.filter(item => (item.acao || '').toUpperCase() === acao.toUpperCase());
        }

        // Filtro Rápido (pesquisa em qualquer campo dos resultados)
        if (quickText) {
            filtrados = filtrados.filter(item => {
                const searchCorpus = [
                    item.numeroPA,
                    item.dataAcao,
                    item.responsavel,
                    item.localDestino,
                    item.posicao,
                    item.apensos,
                    item.observacao
                ].join(' ').toLowerCase();
                return searchCorpus.includes(quickText);
            });
        }

        listaFiltradaAtual = filtrados;
        paginaAtual = 1;

        const userRole = (localStorage.getItem('userRole') || '').trim().toLowerCase();
        const canEdit = userRole === 'administrador' || userRole === 'usuário normal' || userRole === 'usuario normal';

        if (listaFiltradaAtual.length === 0) {
            renderConsultaVazia(termoPesquisadoAtual, canEdit);
        } else {
            renderConsultaComPaginacao(canEdit);
        }
    }

    // Renderiza a estrutura da consulta, banner de status e paginação
    function renderConsultaComPaginacao(canEdit = false) {
        const resultadoContainer = document.getElementById('resultadoContainer');
        const statusBanner = document.getElementById('statusBanner');
        const resultsCountBadge = document.getElementById('resultsCountBadge');

        resultadoContainer.style.display = 'block';

        if (resultsCountBadge) {
            resultsCountBadge.textContent = `${listaFiltradaAtual.length} registro(s)`;
        }

        // Banner de Status com tratamento especial para Apensos
        statusBanner.className = 'status-banner';
        statusBanner.style.display = 'flex';

        if (!termoPesquisadoAtual) {
            statusBanner.classList.add('status-in');
            statusBanner.style.backgroundColor = '#6c757d'; // Cinza para global
            statusBanner.innerHTML = `<i class="fa-solid fa-list fa-xl"></i> Exibindo ${listaFiltradaAtual.length} movimentação(ões) no histórico`;
        } else {
            statusBanner.style.backgroundColor = '';
            // Pegamos o último evento cronológico correspondente
            const ultimoEvento = listaFiltradaAtual[listaFiltradaAtual.length - 1];
            const isMatchApenso = ultimoEvento.matchTipo === 'APENSO' || 
                (ultimoEvento.apensos && ultimoEvento.apensos.toLowerCase().includes(termoPesquisadoAtual.toLowerCase()) && !ultimoEvento.numeroPA.toLowerCase().includes(termoPesquisadoAtual.toLowerCase()));

            if (ultimoEvento.acao === 'ENTRADA') {
                statusBanner.classList.add('status-in');
                if (isMatchApenso) {
                    statusBanner.innerHTML = `<i class="fa-solid fa-check-circle fa-xl"></i> O processo pesquisado <strong>${termoPesquisadoAtual}</strong> consta como <u>APENSO</u> do PA <strong>${ultimoEvento.numeroPA}</strong>, que está <strong>NO ARQUIVO MÓVEL</strong>.`;
                } else {
                    statusBanner.innerHTML = `<i class="fa-solid fa-check-circle fa-xl"></i> O PA <strong>${termoPesquisadoAtual}</strong> está <strong>NO ARQUIVO MÓVEL</strong> (Posição: ${ultimoEvento.posicao || '-'}).`;
                }
            } else {
                statusBanner.classList.add('status-out');
                if (isMatchApenso) {
                    statusBanner.innerHTML = `<i class="fa-solid fa-triangle-exclamation fa-xl"></i> O processo pesquisado <strong>${termoPesquisadoAtual}</strong> consta como <u>APENSO</u> do PA <strong>${ultimoEvento.numeroPA}</strong>, que está <strong>FORA DO ARQUIVO MÓVEL</strong>.`;
                } else {
                    statusBanner.innerHTML = `<i class="fa-solid fa-triangle-exclamation fa-xl"></i> O PA <strong>${termoPesquisadoAtual}</strong> está <strong>FORA DO ARQUIVO MÓVEL</strong> (Destino: ${ultimoEvento.localDestino || '-'}).`;
                }
            }
        }

        renderizarPaginaAtual(canEdit);
    }

    // Renderiza a página específica na tabela HTML
    function renderizarPaginaAtual(canEdit = false) {
        const historyTableBody = document.getElementById('historyTableBody');
        const paginationContainer = document.getElementById('paginationContainer');
        const paginationText = document.getElementById('paginationText');
        const paginationButtons = document.getElementById('paginationButtons');

        historyTableBody.innerHTML = '';

        const totalItens = listaFiltradaAtual.length;
        if (totalItens === 0) {
            if (paginationContainer) paginationContainer.style.display = 'none';
            return;
        }

        if (paginationContainer) paginationContainer.style.display = 'flex';

        // Inverter cronologia para exibir o mais recente primeiro
        const historicoOrdenado = [...listaFiltradaAtual].reverse();

        const totalPaginas = Math.ceil(totalItens / itensPorPagina) || 1;
        if (paginaAtual > totalPaginas) paginaAtual = totalPaginas;
        if (paginaAtual < 1) paginaAtual = 1;

        const inicioIndex = (paginaAtual - 1) * itensPorPagina;
        const fimIndex = Math.min(inicioIndex + itensPorPagina, totalItens);
        const itensExibidos = historicoOrdenado.slice(inicioIndex, fimIndex);

        if (paginationText) {
            paginationText.textContent = `Mostrando ${inicioIndex + 1} a ${fimIndex} de ${totalItens} registros`;
        }

        // Renderiza as linhas da tabela
        itensExibidos.forEach(item => {
            const row = document.createElement('tr');
            
            const badgeClass = item.acao === 'ENTRADA' ? 'badge-entrada' : 'badge-saida';
            const actionText = item.acao === 'ENTRADA'
                ? '<i class="fa-solid fa-arrow-right-to-bracket"></i> ENTRADA'
                : '<i class="fa-solid fa-arrow-right-from-bracket"></i> SAÍDA';
            
            const dataVal     = item.dataAcao || 'N/A';
            const responsavel = item.responsavel || '-';
            const destino     = item.localDestino || '-';
            const posicao     = item.posicao || '-';
            const apensosStr  = item.apensos || '-';
            const obsStr      = item.observacao || '-';
            const rowId       = item.rowId || '';

            // Identificação visual se a linha foi achada por Apenso
            const isMatchApenso = item.matchTipo === 'APENSO';
            const apensoTag = isMatchApenso
                ? '<br><span class="badge-apenso-match"><i class="fa-solid fa-link"></i> Encontrado no Apenso</span>'
                : '';

            row.innerHTML = `
                <td><span class="badge ${badgeClass}">${actionText}</span></td>
                <td><strong>${item.numeroPA || ''}</strong>${apensoTag}</td>
                <td>${dataVal}</td>
                <td>${responsavel}</td>
                <td>${destino === '-' ? '' : destino}</td>
                <td>${posicao === '-' ? '' : posicao}</td>
                <td><small>${apensosStr}</small></td>
                <td><small>${obsStr}</small></td>
            `;

            // Coluna de ações
            const tdAcoes = document.createElement('td');
            tdAcoes.style.textAlign = 'center';
            tdAcoes.className = 'no-print';

            if (canEdit) {
                const btnEdit = document.createElement('button');
                btnEdit.className = 'btn btn-primary btn-sm';
                btnEdit.style.cssText = 'padding: 4px 10px; font-size: 0.78rem; white-space: nowrap;';
                btnEdit.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Editar';

                btnEdit._editData = {
                    rowId:       rowId,
                    numeroPA:    item.numeroPA    || '',
                    acao:        item.acao        || '',
                    data:        dataVal,
                    responsavel: item.responsavel || '',
                    destino:     item.localDestino || '',
                    posicao:     item.posicao      || '',
                    apensos:     item.apensos      || '',
                    obs:         item.observacao   || ''
                };

                btnEdit.addEventListener('click', (e) => {
                    e.preventDefault();
                    const d = e.currentTarget._editData;
                    const dialog = document.getElementById('dialogEditRecord');
                    if (!dialog) return;

                    document.getElementById('editRecordRowId').value      = d.rowId;
                    document.getElementById('editRecordNumeroPA').value   = d.numeroPA;
                    document.getElementById('editRecordAcaoSelect').value = d.acao;
                    document.getElementById('editRecordAcao').value       = d.acao;
                    document.getElementById('editRecordData').value       = d.data;
                    document.getElementById('editRecordResp').value       = d.responsavel;
                    document.getElementById('editRecordDestino').value    = d.destino;
                    document.getElementById('editRecordPosicao').value    = d.posicao;
                    document.getElementById('editRecordApensos').value    = d.apensos;
                    document.getElementById('editRecordObs').value        = d.obs;

                    toggleEditRecordFields(d.acao);
                    dialog.showModal();
                });

                tdAcoes.appendChild(btnEdit);
            }

            row.appendChild(tdAcoes);
            historyTableBody.appendChild(row);
        });

        // Montagem dos botões de paginação
        if (paginationButtons) {
            paginationButtons.innerHTML = '';

            // Botão Primeira Página
            const btnFirst = document.createElement('button');
            btnFirst.className = 'page-btn';
            btnFirst.innerHTML = '<i class="fa-solid fa-angles-left"></i>';
            btnFirst.disabled = paginaAtual === 1;
            btnFirst.title = 'Primeira Página';
            btnFirst.addEventListener('click', () => { paginaAtual = 1; renderizarPaginaAtual(canEdit); });
            paginationButtons.appendChild(btnFirst);

            // Botão Página Anterior
            const btnPrev = document.createElement('button');
            btnPrev.className = 'page-btn';
            btnPrev.innerHTML = '<i class="fa-solid fa-angle-left"></i>';
            btnPrev.disabled = paginaAtual === 1;
            btnPrev.title = 'Página Anterior';
            btnPrev.addEventListener('click', () => { paginaAtual--; renderizarPaginaAtual(canEdit); });
            paginationButtons.appendChild(btnPrev);

            // Indicadores de páginas com janela deslizante
            const maxVisibleButtons = 5;
            let startPage = Math.max(1, paginaAtual - Math.floor(maxVisibleButtons / 2));
            let endPage = Math.min(totalPaginas, startPage + maxVisibleButtons - 1);
            if (endPage - startPage + 1 < maxVisibleButtons) {
                startPage = Math.max(1, endPage - maxVisibleButtons + 1);
            }

            for (let p = startPage; p <= endPage; p++) {
                const btnNum = document.createElement('button');
                btnNum.className = `page-btn ${p === paginaAtual ? 'active' : ''}`;
                btnNum.textContent = p;
                btnNum.addEventListener('click', () => { paginaAtual = p; renderizarPaginaAtual(canEdit); });
                paginationButtons.appendChild(btnNum);
            }

            // Botão Próxima Página
            const btnNext = document.createElement('button');
            btnNext.className = 'page-btn';
            btnNext.innerHTML = '<i class="fa-solid fa-angle-right"></i>';
            btnNext.disabled = paginaAtual === totalPaginas;
            btnNext.title = 'Próxima Página';
            btnNext.addEventListener('click', () => { paginaAtual++; renderizarPaginaAtual(canEdit); });
            paginationButtons.appendChild(btnNext);

            // Botão Última Página
            const btnLast = document.createElement('button');
            btnLast.className = 'page-btn';
            btnLast.innerHTML = '<i class="fa-solid fa-angles-right"></i>';
            btnLast.disabled = paginaAtual === totalPaginas;
            btnLast.title = 'Última Página';
            btnLast.addEventListener('click', () => { paginaAtual = totalPaginas; renderizarPaginaAtual(canEdit); });
            paginationButtons.appendChild(btnLast);
        }
    }

    function renderConsultaVazia(termo, canEdit = false) {
        const resultadoContainer = document.getElementById('resultadoContainer');
        const statusBanner = document.getElementById('statusBanner');
        const historyTableBody = document.getElementById('historyTableBody');
        const paginationContainer = document.getElementById('paginationContainer');
        const resultsCountBadge = document.getElementById('resultsCountBadge');
        const colspan = canEdit ? 9 : 8;

        resultadoContainer.style.display = 'block';
        if (resultsCountBadge) resultsCountBadge.textContent = '0 registros';
        if (paginationContainer) paginationContainer.style.display = 'none';

        historyTableBody.innerHTML = `<tr><td colspan="${colspan}" style="text-align: center; padding: 24px; color: var(--text-muted);">Nenhum histórico encontrado para os filtros informados.</td></tr>`;
        
        statusBanner.className = 'status-banner status-not-found';
        statusBanner.style.backgroundColor = '';
        statusBanner.innerHTML = termo
            ? `<i class="fa-solid fa-circle-question fa-xl"></i> Nenhum registro localizado para o PA <strong>${termo}</strong>.`
            : `<i class="fa-solid fa-circle-question fa-xl"></i> Nenhum movimento localizado no histórico.`;
    }

    // Exportador de Consulta para Excel Nativo (.xlsx)
    function exportarConsultaParaXLSX() {
        if (!listaFiltradaAtual || listaFiltradaAtual.length === 0) {
            alert('Não há dados filtrados para exportar.');
            return;
        }

        // Se a biblioteca SheetJS (XLSX) estiver disponível no navegador
        if (typeof XLSX !== 'undefined') {
            try {
                const dadosPlanilha = [...listaFiltradaAtual].reverse().map(item => ({
                    "Ação": item.acao || '',
                    "Número do PA": item.numeroPA || '',
                    "Data": item.dataAcao || '',
                    "Responsável / Solicitante": item.responsavel || '',
                    "Destino (Saída)": item.localDestino === '-' ? '' : (item.localDestino || ''),
                    "Posição (Entrada)": item.posicao === '-' ? '' : (item.posicao || ''),
                    "Possui Apenso": item.possuiApenso || '',
                    "Apensos": item.apensos === '-' ? '' : (item.apensos || ''),
                    "Observação": item.observacao === '-' ? '' : (item.observacao || '')
                }));

                const ws = XLSX.utils.json_to_sheet(dadosPlanilha);

                // Larguras ajustadas para visualização agradável no Excel
                ws['!cols'] = [
                    { wch: 12 }, // Ação
                    { wch: 18 }, // Número do PA
                    { wch: 14 }, // Data
                    { wch: 25 }, // Responsável
                    { wch: 22 }, // Destino
                    { wch: 22 }, // Posição
                    { wch: 14 }, // Possui Apenso
                    { wch: 28 }, // Apensos
                    { wch: 32 }  // Observação
                ];

                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, "Histórico");

                const dataHora = new Date().toISOString().slice(0, 10);
                XLSX.writeFile(wb, `historico_arquivo_movel_${dataHora}.xlsx`);
                return;
            } catch (err) {
                console.error("Erro ao gerar XLSX:", err);
            }
        }

        // Fallback para CSV caso ocorra alguma falha de carregamento da CDN
        const headers = ["Ação", "Número do PA", "Data", "Responsável/Solicitante", "Destino", "Posição", "Possui Apenso", "Apensos", "Observação"];
        const rows = [...listaFiltradaAtual].reverse().map(item => [
            `"${(item.acao || '').replace(/"/g, '""')}"`,
            `"${(item.numeroPA || '').replace(/"/g, '""')}"`,
            `"${(item.dataAcao || '').replace(/"/g, '""')}"`,
            `"${(item.responsavel || '').replace(/"/g, '""')}"`,
            `"${(item.localDestino || '').replace(/"/g, '""')}"`,
            `"${(item.posicao || '').replace(/"/g, '""')}"`,
            `"${(item.possuiApenso || '').replace(/"/g, '""')}"`,
            `"${(item.apensos || '').replace(/"/g, '""')}"`,
            `"${(item.observacao || '').replace(/"/g, '""')}"`
        ]);

        const csvContent = "\uFEFF" + [headers.join(";"), ...rows.map(e => e.join(";"))].join("\r\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        const dataHora = new Date().toISOString().slice(0, 10);
        link.setAttribute("href", url);
        link.setAttribute("download", `historico_arquivo_movel_${dataHora}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    // Impressão Formatada do Relatório
    function imprimirRelatorioConsulta() {
        if (!listaFiltradaAtual || listaFiltradaAtual.length === 0) {
            alert('Não há dados para imprimir.');
            return;
        }
        window.print();
    }

    // Helper: exibe/oculta campos do dialog de edição conforme tipo de ação
    function toggleEditRecordFields(acao) {
        const grupoDestino = document.getElementById('editRecordGrupoDestino');
        const grupoPosicao = document.getElementById('editRecordGrupoPosicao');
        if (!grupoDestino || !grupoPosicao) return;
        if (acao === 'SAIDA') {
            grupoDestino.style.display = 'block';
            grupoPosicao.style.display = 'none';
        } else {
            grupoDestino.style.display = 'none';
            grupoPosicao.style.display = 'block';
        }
    }

    // ======================================
    // GESTÃO DE USUÁRIOS
    // ======================================
    
    async function carregarUsuarios() {
        loader.style.display = 'flex';
        const req = await window.API.listarUsuarios();
        loader.style.display = 'none';

        if (req && req.status === 'SUCCESS') {
            const tbody = document.getElementById('usersTableBody');
            if(!tbody) return;
            tbody.innerHTML = '';
            
            req.usuarios.forEach(u => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td><strong>${u.usuario}</strong></td>
                    <td><span class="badge ${u.role === 'Administrador' ? 'badge-saida' : 'badge-entrada'}">${u.role}</span></td>
                    <td style="text-align: right; gap: 10px; justify-content: flex-end; display: flex;">
                        <button class="btn btn-primary btn-sm btnEditUser" data-user="${u.usuario}" style="padding: 5px 10px; font-size: 0.8rem;"><i class="fa-solid fa-pen"></i> Alterar</button>
                        <button class="btn btn-sm btnDelUser" data-user="${u.usuario}" style="padding: 5px 10px; font-size: 0.8rem; background: var(--danger-color); color: white; border-color: var(--danger-color);"><i class="fa-solid fa-trash"></i> Excluir</button>
                    </td>
                `;
                tbody.appendChild(tr);
            });

            // Bind dos botões
            document.querySelectorAll('.btnEditUser').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    e.preventDefault();
                    const user = e.currentTarget.getAttribute('data-user');
                    if(user === 'admin' && localStorage.getItem('userLogado') !== 'admin') { 
                        alert('Ação bloqueada. Apenas a conta administrativa principal pode se editar.'); 
                        return; 
                    }
                    
                    const dialog = document.getElementById('dialogEditUser');
                    if(dialog) {
                        document.getElementById('editUsername').value = user;
                        document.getElementById('editUsernameDisplay').value = user;
                        
                        const currentRole = e.currentTarget.closest('tr').querySelector('.badge').textContent.trim();
                        const select = document.getElementById('editRoleSelect');
                        for(let i=0; i < select.options.length; i++){
                            if(select.options[i].value === currentRole) select.options[i].selected = true;
                        }
                        
                        dialog.showModal();
                    }
                });
            });

            document.querySelectorAll('.btnDelUser').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    e.preventDefault();
                    const user = e.currentTarget.getAttribute('data-user');
                    if(user === 'admin') { alert('Conta de superadmin está protegida.'); return; }
                    if(user === localStorage.getItem('userLogado')) { alert('Você não pode excluir sua própria conta em uso.'); return; }
                    
                    if(confirm(`Tem certeza que deseja APAGAR o usuário ${user} definitivamente?`)) {
                        loader.style.display = 'flex';
                        const delReq = await window.API.excluirUsuario(user);
                        if(delReq && delReq.status === 'SUCCESS') {
                            carregarUsuarios();
                        } else {
                            alert('Erro ao excluir: ' + (delReq ? delReq.message : 'Falha na rede'));
                            loader.style.display = 'none';
                        }
                    }
                });
            });
        }
    }

    const formUsuario = document.getElementById('formUsuario');
    if (formUsuario) {
        formUsuario.addEventListener('submit', async (e) => {
            e.preventDefault();
            const user = document.getElementById('cadUsername').value.trim();
            const pass = document.getElementById('cadPassword').value.trim();
            const role = document.getElementById('cadRole').value;

            loader.style.display = 'flex';
            const req = await window.API.cadastrarUsuario(user, pass, role);
            loader.style.display = 'none';

            if (req && req.status === 'SUCCESS') {
                alert('Usuário cadastrado com sucesso!');
                formUsuario.reset();
                carregarUsuarios();
            } else {
                alert('Erro ao cadastrar: ' + (req ? req.message : 'Houve uma instabilidade na rede.'));
            }
        });
    }

    // ======================================
    // EDIÇÃO DE REGISTRO DA CONSULTA
    // ======================================
    const dialogEditRecord = document.getElementById('dialogEditRecord');
    if (dialogEditRecord) {
        document.getElementById('btnCloseEditRecord').addEventListener('click', (e) => { e.preventDefault(); dialogEditRecord.close(); });
        document.getElementById('btnCancelEditRecord').addEventListener('click', (e) => { e.preventDefault(); dialogEditRecord.close(); });

        document.getElementById('editRecordAcaoSelect').addEventListener('change', (e) => {
            toggleEditRecordFields(e.target.value);
        });

        document.getElementById('formDialogEditRecord').addEventListener('submit', async (e) => {
            e.preventDefault();
            const payload = {
                rowId:       document.getElementById('editRecordRowId').value,
                numeroPA:    document.getElementById('editRecordNumeroPA').value,
                acao:        document.getElementById('editRecordAcaoSelect').value,
                dataAcao:    document.getElementById('editRecordData').value,
                responsavel: document.getElementById('editRecordResp').value,
                localDestino:document.getElementById('editRecordDestino').value,
                posicao:     document.getElementById('editRecordPosicao').value,
                apensos:     document.getElementById('editRecordApensos').value,
                observacao:  document.getElementById('editRecordObs').value,
            };

            dialogEditRecord.close();
            loader.style.display = 'flex';

            const req = await window.API.editarRegistro(payload);
            loader.style.display = 'none';

            if (req && req.status === 'SUCCESS') {
                alert('Registro atualizado com sucesso!');
                document.getElementById('btnSearch').click(); // Recarrega resultados
            } else {
                alert('Erro ao atualizar: ' + (req ? req.message : 'Falha na rede'));
            }
        });
    }

    // Modal Edit User Events
    const dialogEditUser = document.getElementById('dialogEditUser');
    if (dialogEditUser) {
        document.getElementById('btnCloseDialog').addEventListener('click', (e) => { e.preventDefault(); dialogEditUser.close(); });
        document.getElementById('btnCancelDialog').addEventListener('click', (e) => { e.preventDefault(); dialogEditUser.close(); });
        
        document.getElementById('formDialogEditUser').addEventListener('submit', async (e) => {
            e.preventDefault();
            const user = document.getElementById('editUsername').value;
            const novaRole = document.getElementById('editRoleSelect').value;
            
            dialogEditUser.close();
            loader.style.display = 'flex';
            const updateReq = await window.API.alterarUsuario(user, novaRole);
            if(updateReq && updateReq.status === 'SUCCESS') {
                carregarUsuarios();
            } else {
                alert('Erro ao alterar: ' + (updateReq ? updateReq.message : 'Falha na rede'));
                loader.style.display = 'none';
            }
        });
    }

    // Processamento de Formulário de Alteração de Senha
    const formMudarSenha = document.getElementById('formMudarSenha');
    if (formMudarSenha) {
        formMudarSenha.addEventListener('submit', async (e) => {
            e.preventDefault();
            const senhaAntiga = document.getElementById('senhaAntiga').value;
            const novaSenha = document.getElementById('novaSenha').value;
            const confirmaSenha = document.getElementById('confirmaSenha').value;

            if (novaSenha !== confirmaSenha) {
                alert('A confirmação da nova senha não bate com a nova senha digitada.');
                return;
            }

            if (novaSenha.length < 4) {
                alert('A nova senha deve ter pelo menos 4 caracteres.');
                return;
            }

            const usuario = localStorage.getItem('userLogado');
            if (!usuario) {
                alert('Sessão expirada. Faça login novamente.');
                window.location.href = 'index.html';
                return;
            }

            loader.style.display = 'flex';
            
            const req = await window.API.alterarSenha(usuario, senhaAntiga, novaSenha);
            
            loader.style.display = 'none';
            
            if (req && req.status === "SUCCESS") {
                alert('Senha atualizada com sucesso!');
                formMudarSenha.reset();
            } else if (req) {
                alert(`Erro: ${req.message}`);
            } else {
                alert('Erro de conexão ao tentar alterar a senha.');
            }
        });
    }

    // ======================================
    // CENTRO DE CONTROLE 3D & MÉTRICAS
    // ======================================

    // Configuração dos Botões da Barra de Ferramentas 3D
    const btn3dAutoRotate = document.getElementById('btn3dAutoRotate');
    if (btn3dAutoRotate) {
        btn3dAutoRotate.addEventListener('click', () => {
            if (window.Archive3D) {
                const isRotating = window.Archive3D.toggleAutoRotate();
                btn3dAutoRotate.classList.toggle('active', isRotating);
            }
        });
    }

    const btn3dResetCam = document.getElementById('btn3dResetCam');
    if (btn3dResetCam) {
        btn3dResetCam.addEventListener('click', () => {
            if (window.Archive3D) window.Archive3D.resetCamera();
        });
    }

    const btn3dResetModules = document.getElementById('btn3dResetModules');
    if (btn3dResetModules) {
        btn3dResetModules.addEventListener('click', () => {
            if (window.Archive3D) window.Archive3D.resetPositions();
        });
    }

    // Botões dos Módulos A - F
    document.querySelectorAll('.btn-module-select').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const idx = parseInt(e.currentTarget.getAttribute('data-module'), 10);
            if (window.Archive3D) window.Archive3D.selectModule(idx);
        });
    });

    // Botões de Ação Rápida no Centro de Controle
    const cardActionSaida = document.getElementById('cardActionSaida');
    if (cardActionSaida) {
        cardActionSaida.addEventListener('click', () => {
            const menuSaida = document.querySelector('.sidebar-menu a[data-view="saida-view"]');
            if (menuSaida) menuSaida.click();
        });
    }

    const cardActionEntrada = document.getElementById('cardActionEntrada');
    if (cardActionEntrada) {
        cardActionEntrada.addEventListener('click', () => {
            const menuEntrada = document.querySelector('.sidebar-menu a[data-view="entrada-view"]');
            if (menuEntrada) menuEntrada.click();
        });
    }

    const cardActionConsulta = document.getElementById('cardActionConsulta');
    if (cardActionConsulta) {
        cardActionConsulta.addEventListener('click', () => {
            const menuConsulta = document.querySelector('.sidebar-menu a[data-view="consulta-view"]');
            if (menuConsulta) menuConsulta.click();
        });
    }

    const btnQuickConsultar = document.getElementById('btnQuickConsultar');
    if (btnQuickConsultar) {
        btnQuickConsultar.addEventListener('click', () => {
            const menuConsulta = document.querySelector('.sidebar-menu a[data-view="consulta-view"]');
            if (menuConsulta) menuConsulta.click();
        });
    }

    const btnRefreshDashboardStats = document.getElementById('btnRefreshDashboardStats');
    if (btnRefreshDashboardStats) {
        btnRefreshDashboardStats.addEventListener('click', () => {
            carregarMetricasDashboard(true);
        });
    }

    // Carrega e calcula métricas operacionais para o Dashboard
    async function carregarMetricasDashboard(forceRefresh = false) {
        const statPAsIn = document.getElementById('statPAsIn');
        const statPAsOut = document.getElementById('statPAsOut');
        const statTotalMoves = document.getElementById('statTotalMoves');
        const statLastEvent = document.getElementById('statLastEvent');
        const statLastEventDate = document.getElementById('statLastEventDate');
        const statPAsInPercent = document.getElementById('statPAsInPercent');
        const statPAsOutPercent = document.getElementById('statPAsOutPercent');
        const recentActivityList = document.getElementById('recentActivityList');

        if (!statPAsIn) return;

        // Se não tiver API configurada ainda, usa valores de demonstração
        if (!window.API || !window.API.getUrl()) {
            statPAsIn.textContent = '148';
            statPAsOut.textContent = '24';
            statTotalMoves.textContent = '172';
            statLastEvent.textContent = 'Configure a API';
            statLastEventDate.textContent = 'Para carregar dados reais';
            if (recentActivityList) {
                recentActivityList.innerHTML = `<div class="activity-loading-placeholder">Insira a URL da API no menu "Configurar API" para ver os dados reais.</div>`;
            }
            return;
        }

        try {
            if (forceRefresh) loader.style.display = 'flex';
            const req = await window.API.consultarPA('', 'TODAS');
            if (forceRefresh) loader.style.display = 'none';

            if (req && req.status === 'SUCCESS' && req.dados && req.dados.historico) {
                const historico = req.dados.historico;
                const totalMovimentos = historico.length;

                // Mapeia o estado atual de cada PA único (o último evento define onde ele está)
                const statusPorPA = {};
                historico.forEach(item => {
                    const pa = String(item.numeroPA || '').trim().toLowerCase();
                    if (pa) {
                        statusPorPA[pa] = item.acao; // ENTRADA ou SAIDA
                    }
                });

                let countIn = 0;
                let countOut = 0;
                Object.values(statusPorPA).forEach(status => {
                    if (status === 'ENTRADA') countIn++;
                    else if (status === 'SAIDA') countOut++;
                });

                const totalAtivos = countIn + countOut || 1;
                const pctIn = Math.round((countIn / totalAtivos) * 100);
                const pctOut = Math.round((countOut / totalAtivos) * 100);

                statPAsIn.textContent = countIn;
                statPAsOut.textContent = countOut;
                statTotalMoves.textContent = totalMovimentos;
                
                if (statPAsInPercent) statPAsInPercent.style.width = `${pctIn}%`;
                if (statPAsOutPercent) statPAsOutPercent.style.width = `${pctOut}%`;

                // Último evento
                if (historico.length > 0) {
                    const ultimo = historico[historico.length - 1];
                    const acaoLabel = ultimo.acao === 'ENTRADA' ? 'Entrada' : 'Saída';
                    statLastEvent.textContent = `${acaoLabel} do PA ${ultimo.numeroPA || '-'}`;
                    statLastEventDate.textContent = `${ultimo.dataAcao || ''} por ${ultimo.responsavel || '-'}`;
                } else {
                    statLastEvent.textContent = 'Sem registros';
                    statLastEventDate.textContent = 'Nenhuma movimentação';
                }

                // Renderiza feed de 6 atividades recentes
                if (recentActivityList) {
                    recentActivityList.innerHTML = '';
                    const recentes = [...historico].reverse().slice(0, 6);
                    if (recentes.length === 0) {
                        recentActivityList.innerHTML = `<div class="activity-loading-placeholder">Nenhuma movimentação recente registrada.</div>`;
                    } else {
                        recentes.forEach(item => {
                            const isEntrada = item.acao === 'ENTRADA';
                            const badgeCls = isEntrada ? 'act-entrada' : 'act-saida';
                            const iconHtml = isEntrada
                                ? '<i class="fa-solid fa-arrow-right-to-bracket" style="color: #10b981;"></i>'
                                : '<i class="fa-solid fa-arrow-right-from-bracket" style="color: #ef4444;"></i>';

                            const div = document.createElement('div');
                            div.className = `recent-activity-item ${badgeCls}`;
                            div.innerHTML = `
                                <div class="recent-item-info">
                                    <span class="recent-item-pa">${iconHtml} PA ${item.numeroPA || ''}</span>
                                    <span class="recent-item-meta">${item.dataAcao || ''} • ${item.responsavel || '-'}</span>
                                </div>
                                <span class="badge ${isEntrada ? 'badge-entrada' : 'badge-saida'}" style="font-size: 0.72rem; padding: 2px 6px;">${item.acao}</span>
                            `;
                            recentActivityList.appendChild(div);
                        });
                    }
                }
            }
        } catch (err) {
            console.error('Erro ao carregar métricas:', err);
        }
    }

    // Inicialização do 3D e métricas na carga da página
    setTimeout(() => {
        if (window.Archive3D) {
            window.Archive3D.init();
        }
        carregarMetricasDashboard();
    }, 200);

});

