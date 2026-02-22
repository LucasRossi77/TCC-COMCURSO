// ==========================================
// ESTATISTICAS.JS - VERSÃO CORRIGIDA FINAL (USANDO SIMULADOUSUARIO E ELIMINANDO 403)
// ==========================================

const API_BASE_URL = 'http://localhost:3000/api';

// Dados e cache
let estatisticasCache = null;
let cacheExpiracao = null;
const CACHE_DURACAO = 5 * 60 * 1000;
let currentUsuarioId = null;

// ==========================================
// AUTENTICAÇÃO E REQUISIÇÕES
// ==========================================

async function obterUsuarioIdAtual() {
    try {
        if (currentUsuarioId) {
            return currentUsuarioId;
        }
        
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('Token não encontrado');
        }

        // Tentar extrair usuarioId do token
        try {
            const parts = token.split('.');
            if (parts.length === 3) {
                const payload = JSON.parse(atob(parts[1]));
                // Padronização para 'usuarioId' no frontend
                const usuarioId = payload.id || payload.userId || payload.user_id || payload.sub; 
                if (usuarioId && !isNaN(usuarioId)) {
                    currentUsuarioId = parseInt(usuarioId);
                    return currentUsuarioId;
                }
            }
        } catch (jwtError) {
            console.warn('Erro ao decodificar JWT:', jwtError);
        }

        throw new Error('Não foi possível obter usuarioId do token');
        
    } catch (error) {
        console.error('Erro ao obter usuarioId:', error);
        throw error;
    }
}

async function makeAuthenticatedRequest(url, method = 'GET', body = null) {
    const token = localStorage.getItem('token');
    
    if (!token) {
        console.error('Token não encontrado - redirecionando para login');
        redirectToLogin();
        return null;
    }

    try {
        console.log(`[REQUEST] ${method} ${url}`);
        
        const config = {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': token
            }
        };
        
        if (body && method !== 'GET') {
            config.body = JSON.stringify(body);
        }

        const response = await fetch(url, config);
        console.log(`[RESPONSE] ${response.status} ${response.statusText} - ${url}`);

        if (!response.ok) {
            if (response.status === 403 || response.status === 401) {
                console.error(`Erro ${response.status} - Token inválido ou sem permissão`);
                const errorText = await response.text();
                console.error('Resposta do servidor:', errorText);
                throw new Error('Acesso negado - verifique se você está logado corretamente');
            }
            
            const errorText = await response.text();
            console.error('Erro na resposta:', errorText);
            throw new Error(`Erro ${response.status}: ${response.statusText}`);
        }

        const result = await response.json();
        console.log(`[DATA] Recebidos ${Array.isArray(result) ? result.length : 'N/A'} registros de ${url}`);
        return result;

    } catch (error) {
        console.error('Erro na requisição:', error);
        throw error;
    }
}

function redirectToLogin() {
    localStorage.clear();
    mostrarNotificacao('Sessão expirada. Você será redirecionado para o login.', 'warning');
    setTimeout(() => {
        window.location.href = '/login/login/login.html';
    }, 3000);
}

// ==========================================
// CARREGAMENTO DE DADOS CORRIGIDO
// ==========================================

async function carregarEstatisticas() {
    console.log('=== INICIANDO CARREGAMENTO DE ESTATÍSTICAS ===');
    mostrarLoading();
    
    let respostasUsuario = [];
    
    try {
        // Verificar cache primeiro
        if (estatisticasCache && cacheExpiracao && Date.now() < cacheExpiracao) {
            console.log('Usando dados do cache');
            processarEstatisticasDoCache();
            esconderLoading();
            return;
        }

        // Obter usuarioId
        const usuarioId = await obterUsuarioIdAtual();
        console.log(`Carregando dados para usuário ID: ${usuarioId}`);
        
        // PASSO 1: Carregar simulados do usuário logado (GET /simulados/user/:id)
        console.log('PASSO 1: Carregando simulados do usuário logado...');
        let simuladosUsuario;
        
        try {
            // Chamada da rota de listagem de simulados por usuário (protegida por ownDataOrAdmin)
            simuladosUsuario = await makeAuthenticatedRequest(`${API_BASE_URL}/simulados/user/${usuarioId}`); 
            
            if (!Array.isArray(simuladosUsuario)) {
                if (simuladosUsuario && simuladosUsuario.data && Array.isArray(simuladosUsuario.data)) {
                    simuladosUsuario = simuladosUsuario.data;
                } else {
                    throw new Error('Formato inválido na resposta da API de simulados');
                }
            }
            
            console.log(`Total de simulados do usuário ${usuarioId}: ${simuladosUsuario.length}`);
            
        } catch (error) {
            console.error('Erro ao carregar simulados (Passo 1):', error);
            if (error.message.includes('Acesso negado')) {
                throw new Error('Erro no carregamento. Verifique se o middleware ownDataOrAdmin está configurado corretamente no backend.');
            }
            throw error;
        }

        if (simuladosUsuario.length === 0) {
            console.log('Nenhum simulado encontrado para o usuário');
            mostrarMensagemSemDados();
            mostrarNotificacao('Nenhum simulado encontrado. Realize seu primeiro simulado!', 'info');
            esconderLoading();
            return;
        }

        // =========================================================================
        // PASSO 2: CARREGAR RESPOSTAS DO USUÁRIO USANDO O ENDPOINT FILTRADO (/simuladoUsuario/:id)
        // Isso resolve o 403, pois esta rota é protegida por ownDataOrAdmin e não por authorizeAdmin.
        // =========================================================================
        console.log('PASSO 2: Carregando respostas específicas do usuário...');
        
        respostasUsuario = await makeAuthenticatedRequest(`${API_BASE_URL}/simuladoUsuario/${usuarioId}`);
        
        if (!Array.isArray(respostasUsuario)) {
            if (respostasUsuario && respostasUsuario.data && Array.isArray(respostasUsuario.data)) {
                respostasUsuario = respostasUsuario.data;
            } else if (respostasUsuario && Array.isArray(respostasUsuario.rows)) {
                 respostasUsuario = respostasUsuario.rows;
            } else {
                console.warn('Formato inesperado para respostas do usuario. Revertendo para array vazio.', respostasUsuario);
                respostasUsuario = [];
            }
        }
        
        console.log(`Respostas do usuário carregadas: ${respostasUsuario.length}`);
        // =========================================================================

        // PASSO 3: Carregar alternativas
        console.log('PASSO 3: Carregando alternativas...');
        let alternativas = await makeAuthenticatedRequest(`${API_BASE_URL}/alternativas`);
        
        // Lógica Agressiva para Encontrar o Array de Alternativas
        if (!Array.isArray(alternativas)) {
            if (alternativas && alternativas.alternativas && Array.isArray(alternativas.alternativas)) { 
                alternativas = alternativas.alternativas;
            } else if (alternativas && alternativas.data && Array.isArray(alternativas.data)) {
                alternativas = alternativas.data;
            } else if (alternativas && Array.isArray(alternativas.rows)) {
                 alternativas = alternativas.rows;
            } else {
                console.warn('Formato inesperado para alternativas. Revertendo para array vazio.', alternativas);
                alternativas = [];
            }
        }
        
        console.log(`Alternativas carregadas: ${alternativas.length}`);

        // PASSO 4: Processar estatísticas
        console.log('PASSO 4: Processando estatísticas...');
        
        // O processamento agora usa o 'respostasUsuario' já filtrado e agrupado
        const estatisticas = processarEstatisticas(simuladosUsuario, respostasUsuario, alternativas);
        
        // Salvar no cache
        estatisticasCache = {
            simulados: simuladosUsuario,
            respostas: respostasUsuario,
            alternativas: alternativas,
            estatisticas: estatisticas
        };
        cacheExpiracao = Date.now() + CACHE_DURACAO;
        
        // Atualizar interface
        atualizarInterface(estatisticas);
        
        mostrarNotificacao(`Estatísticas carregadas! ${simuladosUsuario.length} simulado(s) encontrado(s)`, 'success');
        
    } catch (error) {
        console.error('ERRO NO CARREGAMENTO:', error);
        mostrarMensagemSemDados();
        
        let mensagem = 'Erro ao carregar estatísticas: ' + error.message;
        if (error.message.includes('Acesso negado') || error.message.includes('403')) {
            mensagem = 'Acesso negado. Verifique se seu token é válido e se você está logado corretamente.';
        } else if (error.message.includes('Failed to fetch')) {
            mensagem = 'Erro de conexão com o servidor. Verifique se o backend está rodando.';
        }
        
        mostrarNotificacao(mensagem, 'error');
        
    } finally {
        esconderLoading();
    }
}

function processarEstatisticasDoCache() {
    if (estatisticasCache && estatisticasCache.estatisticas) {
        atualizarInterface(estatisticasCache.estatisticas);
    }
}

// ==========================================
// PROCESSAMENTO DE ESTATÍSTICAS (COM CORREÇÃO DE TIPO DE DADO)
// ==========================================

function processarEstatisticas(simulados, respostas, alternativas) {
    console.log('Processando estatísticas...');
    
    // Criar mapa de alternativas corretas
    const alternativasCorretas = new Map();
    alternativas.forEach(alt => {
        
        const valorCorreto = alt.alternativa_correta;

        // CORREÇÃO FINAL: Verifica se o valor é 1 (número), '1' (string) ou true (booleano)
        const isCorreta = valorCorreto === 1 || valorCorreto === '1' || valorCorreto === true;
        
        if (isCorreta) {
            const questaoId = parseInt(alt.id_questao);
            const alternativaId = parseInt(alt.id);
            alternativasCorretas.set(questaoId, alternativaId);
        }
    });
    
    console.log(`Mapeadas ${alternativasCorretas.size} alternativas corretas`);
    
    // Processar cada simulado
    const simuladosProcessados = simulados.map(simulado => {
        const simuladoId = parseInt(simulado.id);
        
        // Usar respostas do usuário já filtradas
        const respostasSimulado = respostas.filter(r => 
            parseInt(r.id_simulado || r.simulado_id) === simuladoId
        );
        
        let acertos = 0;
        const totalQuestoes = respostasSimulado.length;
        
        // Contar acertos
        respostasSimulado.forEach(resposta => {
            const questaoId = parseInt(resposta.id_questao);
            const alternativaSelecionada = parseInt(resposta.id_alternativa);
            const alternativaCorreta = alternativasCorretas.get(questaoId);
            
            if (alternativaCorreta && alternativaSelecionada === alternativaCorreta) {
                acertos++;
            }
        });
        
        const percentual = totalQuestoes > 0 ? (acertos / totalQuestoes) * 100 : 0;
        
        return {
            id: simuladoId,
            data: simulado.data_realizacao,
            dataFormatada: new Date(simulado.data_realizacao).toLocaleDateString('pt-BR'),
            acertos: acertos,
            totalQuestoes: totalQuestoes,
            percentual: parseFloat(percentual.toFixed(1))
        };
    });
    
    // Calcular estatísticas gerais
    const totalSimulados = simuladosProcessados.length;
    const totalQuestoes = simuladosProcessados.reduce((acc, sim) => acc + sim.totalQuestoes, 0);
    const totalAcertos = simuladosProcessados.reduce((acc, sim) => acc + sim.acertos, 0);
    
    const mediaGeral = totalQuestoes > 0 ? (totalAcertos / totalQuestoes) * 100 : 0;
    const percentuais = simuladosProcessados.map(sim => sim.percentual);
    const melhorResultado = percentuais.length > 0 ? Math.max(...percentuais) : 0;
    const piorResultado = percentuais.length > 0 ? Math.min(...percentuais) : 0;
    
    const estatisticas = {
        geral: {
            totalSimulados: totalSimulados,
            totalQuestoes: totalQuestoes,
            totalAcertos: totalAcertos,
            mediaGeral: parseFloat(mediaGeral.toFixed(1)),
            melhorResultado: parseFloat(melhorResultado.toFixed(1)),
            piorResultado: parseFloat(piorResultado.toFixed(1))
        },
        simulados: simuladosProcessados.sort((a, b) => new Date(b.data) - new Date(a.data))
    };
    
    console.log('Estatísticas processadas:', estatisticas);
    return estatisticas;
}

// ==========================================
// INTERFACE E INICIALIZAÇÃO (MANTIDO)
// ==========================================

function atualizarInterface(estatisticas) {
    console.log('Atualizando interface com:', estatisticas);
    
    // Atualizar cards
    atualizarCardsEstatisticas(estatisticas.geral);
    
    // Criar gráfico
    criarGraficoEvolucao(estatisticas.simulados);
    
    // Esconder mensagens de "sem dados"
    document.querySelectorAll('.no-data-message').forEach(el => {
        el.style.display = 'none';
    });
}

function atualizarCardsEstatisticas(geral) {
    const statCards = document.querySelectorAll('.stat-card');
    
    if (statCards.length >= 3) {
        // Card 1: Média de Acertos
        const card1Value = statCards[0]?.querySelector('.stat-value');
        const card1Desc = statCards[0]?.querySelector('.stat-description');
        
        if (card1Value) card1Value.textContent = `${geral.mediaGeral}%`;
        if (card1Desc) card1Desc.textContent = `${geral.totalAcertos}/${geral.totalQuestoes} questões corretas`;
        
        // Card 2: Média de Erros (invertido)
        const card2Value = statCards[1]?.querySelector('.stat-value');
        const card2Desc = statCards[1]?.querySelector('.stat-description');
        
        const mediaErros = parseFloat((100 - geral.mediaGeral).toFixed(1));
        if (card2Value) card2Value.textContent = `${mediaErros}%`;
        if (card2Desc) card2Desc.textContent = `${geral.totalQuestoes - geral.totalAcertos} questões incorretas`;
        
        // Card 3: Total de Questões
        const card3Value = statCards[2]?.querySelector('.stat-value');
        const card3Desc = statCards[2]?.querySelector('.stat-description');
        
        if (card3Value) card3Value.textContent = geral.totalQuestoes;
        if (card3Desc) card3Desc.textContent = `Em ${geral.totalSimulados} simulado(s) realizado(s)`;
    }
}

function criarGraficoEvolucao(simulados) {
    const chartCanvas = document.querySelector('.chart-canvas');
    if (!chartCanvas) {
        console.warn('Chart canvas não encontrado');
        return;
    }
    
    if (simulados.length === 0) {
        chartCanvas.innerHTML = `
            <div style="text-align: center; padding: 40px; color: #666;">
                <p>Nenhum dado para exibir</p>
            </div>
        `;
        return;
    }
    
    // Pegar últimos 10 simulados
    const ultimosSimulados = simulados.slice(0, 10).reverse(); // Mais antigos primeiro para o gráfico
    
    let html = `
        <div style="padding: 20px;">
            <h4 style="text-align: center; margin-bottom: 20px;">Evolução dos Últimos Simulados</h4>
            <div style="display: flex; justify-content: center; align-items: end; height: 200px; border-bottom: 2px solid #ddd;">
    `;
    
    ultimosSimulados.forEach(sim => {
        const altura = Math.max((sim.percentual / 100) * 180, 10);
        const cor = sim.percentual >= 70 ? '#4CAF50' : 
                    sim.percentual >= 50 ? '#FFC107' : '#F44336';
        
        html += `
            <div style="display: flex; flex-direction: column; align-items: center; margin: 0 5px;">
                <div style="font-size: 12px; font-weight: bold; color: ${cor}; margin-bottom: 5px;">
                    ${sim.percentual}%
                </div>
                <div style="
                    width: 30px; 
                    height: ${altura}px; 
                    background: ${cor}; 
                    border-radius: 4px 4px 0 0;
                " title="Simulado ${sim.id}: ${sim.acertos}/${sim.totalQuestoes} (${sim.percentual}%)"></div>
                <div style="font-size: 10px; color: #666; margin-top: 5px;">
                    ${new Date(sim.data).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                </div>
            </div>
        `;
    });
    
    html += `
            </div>
            <div style="text-align: center; margin-top: 15px; color: #666; font-size: 12px;">
                Últimos ${ultimosSimulados.length} simulados
            </div>
        </div>
    `;
    
    chartCanvas.innerHTML = html;
}

function mostrarMensagemSemDados() {
    const statCards = document.querySelectorAll('.stat-card');
    statCards.forEach(card => {
        const value = card.querySelector('.stat-value');
        const desc = card.querySelector('.stat-description');
        if (value) value.textContent = '0';
        if (desc) desc.textContent = 'Realize um simulado para ver dados';
    });
    
    const chartCanvas = document.querySelector('.chart-canvas');
    if (chartCanvas) {
        chartCanvas.innerHTML = `
            <div style="text-align: center; padding: 60px; color: #666;">
                <div style="font-size: 48px; margin-bottom: 20px; opacity: 0.3;">📈</div>
                <h3>Nenhum simulado realizado</h3>
                <p>Complete um simulado para ver suas estatísticas aqui</p>
            </div>
        `;
    }
}

function mostrarLoading() {
    const loading = document.getElementById('loadingStats');
    if (loading) {
        loading.style.display = 'flex';
        loading.innerHTML = `
            <div style="text-align: center;">
                <div style="width: 50px; height: 50px; border: 4px solid #f3f3f3; border-top: 4px solid #0096d1; border-radius: 50%; animation: spin 1s linear infinite; margin: 0 auto 20px;"></div>
                <p style="margin: 0; color: #666;">Carregando estatísticas...</p>
            </div>
        `;
    }
    
    // Adicionar animação CSS se não existir
    if (!document.querySelector('#spin-animation')) {
        const style = document.createElement('style');
        style.id = 'spin-animation';
        style.textContent = `
            @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }
        `;
        document.head.appendChild(style);
    }
}

function esconderLoading() {
    const loading = document.getElementById('loadingStats');
    if (loading) {
        loading.style.display = 'none';
    }
}

function mostrarNotificacao(mensagem, tipo = 'info') {
    // Remover notificações existentes
    document.querySelectorAll('.estatisticas-notification').forEach(n => n.remove());
    
    const cores = {
        success: '#4CAF50',
        warning: '#FF9800', 
        error: '#F44336',
        info: '#2196F3'
    };
    
    const notification = document.createElement('div');
    notification.className = 'estatisticas-notification';
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${cores[tipo]};
        color: white;
        padding: 16px 24px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.2);
        z-index: 10000;
        max-width: 400px;
        font-size: 14px;
        line-height: 1.4;
    `;
    
    notification.innerHTML = `
        <div style="display: flex; align-items: center; gap: 12px;">
            <div style="flex: 1;">${mensagem}</div>
            <button onclick="this.parentElement.parentElement.remove()" style="
                background: none; 
                border: none; 
                color: white; 
                font-size: 18px; 
                cursor: pointer; 
                opacity: 0.8;
            ">×</button>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        if (notification.parentNode) {
            notification.remove();
        }
    }, 5000);
}

// ==========================================
// FUNÇÕES PÚBLICAS (MANTIDO)
// ==========================================

async function atualizarEstatisticasAposSimulado() {
    try {
        mostrarNotificacao('Atualizando estatísticas...', 'info');
        
        // Limpar cache
        estatisticasCache = null;
        cacheExpiracao = null;
        
        // Aguardar um pouco para dar tempo do simulado ser salvo
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // Recarregar
        await carregarEstatisticas();
        return true;
        
    } catch (error) {
        console.error('Erro ao atualizar estatísticas:', error);
        mostrarNotificacao('Erro ao atualizar: ' + error.message, 'error');
        return false;
    }
}

function recarregarEstatisticas() {
    estatisticasCache = null;
    cacheExpiracao = null;
    carregarEstatisticas();
}

function debugEstatisticas() {
    console.log('=== DEBUG ESTATÍSTICAS ===');
    console.log('Current UsuarioId:', currentUsuarioId);
    console.log('Token:', localStorage.getItem('token') ? 'Existe' : 'Não existe');
    console.log('Cache:', estatisticasCache);
    console.log('API Base URL:', API_BASE_URL);
    
    // Testar requisições individuais
    console.log('Testando requisições...');
    
    makeAuthenticatedRequest(`${API_BASE_URL}/simulados`)
        .then(data => console.log('✅ Simulados (Admin Route):', data))
        .catch(err => console.error('❌ Erro simulados (Admin Route):', err));
        
    makeAuthenticatedRequest(`${API_BASE_URL}/simuladoRespostas`)
        .then(data => console.log('✅ Respostas (Admin Route):', data))
        .catch(err => console.error('❌ Erro respostas (Admin Route):', err));
        
    makeAuthenticatedRequest(`${API_BASE_URL}/alternativas`)
        .then(data => console.log('✅ Alternativas:', data))
        .catch(err => console.error('❌ Erro alternativas:', err));
}

// ==========================================
// EXPOSIÇÃO E INICIALIZAÇÃO (MANTIDO)
// ==========================================

window.carregarEstatisticas = carregarEstatisticas;
window.recarregarEstatisticas = recarregarEstatisticas;
window.atualizarEstatisticasAposSimulado = atualizarEstatisticasAposSimulado;
window.debugEstatisticas = debugEstatisticas;

document.addEventListener('DOMContentLoaded', function() {
    console.log('=== SISTEMA DE ESTATÍSTICAS CARREGADO ===');
    
    const token = localStorage.getItem('token');
    if (!token) {
        console.error('Token não encontrado - redirecionando');
        redirectToLogin();
        return;
    }
    
    // Carregar estatísticas após pequeno delay
    setTimeout(() => {
        carregarEstatisticas();
    }, 1000);
    
    // Debug button se debug=true na URL
    if (window.location.search.includes('debug=true')) {
        const debugBtn = document.createElement('button');
        debugBtn.textContent = 'Debug';
        debugBtn.style.cssText = `
            position: fixed; bottom: 20px; left: 20px; z-index: 9999;
            background: #FF5722; color: white; border: none;
            padding: 8px 16px; border-radius: 4px; cursor: pointer;
        `;
        debugBtn.onclick = debugEstatisticas;
        document.body.appendChild(debugBtn);
    }
});

console.log('Sistema de Estatísticas - Versão Corrigida Final - Carregado');