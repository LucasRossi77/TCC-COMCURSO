// ==========================================
// CONFIGURAÇÕES E AUTENTICAÇÃO PADRÃO
// ==========================================
const API_BASE_URL = 'http://localhost:3000/api'; 
let allUsersStats = {};
let detailedUserDataCache = {}; 
let chart = null;

// Novo cache global para as respostas, alternativas E SIMULADOS
let cachedAllData = {
    respostas: [],
    alternativas: [],
    simulados: []
};

// Rotas necessárias para o cálculo de estatísticas
const ALTERNATIVAS_URL = `${API_BASE_URL}/alternativas`;
const SIMULADO_RESPOSTAS_URL = `${API_BASE_URL}/simuladoRespostas`; 
const SIMULADOS_URL = `${API_BASE_URL}/simulados`;

function getAuthToken() {
    return localStorage.getItem('token') || localStorage.getItem('authToken'); 
}

async function makeAuthenticatedRequest(url, method = 'GET', body = null) {
    const token = getAuthToken();
    if (!token) {
        console.error('Token não encontrado - Acesso negado.');
        return null; 
    }

    try {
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

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(`Erro ${response.status}: ${errorData.error || response.statusText} na URL: ${url}`);
        }

        const result = await response.json();
        return result; 

    } catch (error) {
        console.error('Erro na requisição:', error);
        throw error;
    }
}

// ==========================================
// FUNÇÕES DE CÁLCULO DE ESTATÍSTICAS NO FRONTEND
// ==========================================

function normalizeArrayResponse(response, key = null) {
    if (Array.isArray(response)) return response;
    if (response && response.data && Array.isArray(response.data)) return response.data;
    if (response && response.rows && Array.isArray(response.rows)) return response.rows;
    if (key && response && response[key] && Array.isArray(response[key])) return response[key];
    if (response && response.usuarios && Array.isArray(response.usuarios)) return response.usuarios;
    if (response && response.simuladoRespostas && Array.isArray(response.simuladoRespostas)) return response.simuladoRespostas;
    if (response && response.alternativas && Array.isArray(response.alternativas)) return response.alternativas;
    if (response && response.simulados && Array.isArray(response.simulados)) return response.simulados;
    return [];
}

function processarDadosDoGrafico(respostas, alternativas) {
    if (!respostas || respostas.length === 0 || !alternativas || alternativas.length === 0) {
        return [];
    }
    const alternativasCorretas = new Map();
    alternativas.forEach(alt => {
        const isCorreta = alt.alternativa_correta === 1 || alt.alternativa_correta === '1' || alt.alternativa_correta === true;
        if (isCorreta) {
            alternativasCorretas.set(parseInt(alt.id_questao || alt.idQuestao), parseInt(alt.id));
        }
    });
    const respostasPorSimulado = respostas.reduce((acc, resposta) => {
        const simuladoId = parseInt(resposta.id_simulado || resposta.idSimulado);
        const simData = resposta.simulado; 
        if (simuladoId && simData) { 
            if (!acc[simuladoId]) {
                acc[simuladoId] = {
                    data: simData.data_realizacao || null, 
                    respostas: []
                };
            }
            acc[simuladoId].respostas.push(resposta);
        }
        return acc;
    }, {});
    
    const dadosGrafico = [];
    Object.entries(respostasPorSimulado).forEach(([simuladoId, simData]) => {
        let acertos = 0;
        const totalQuestoes = simData.respostas.length;
        simData.respostas.forEach(resposta => {
            const questaoId = parseInt(resposta.id_questao || resposta.idQuestao);
            const alternativaSelecionada = parseInt(resposta.id_alternativa || resposta.idAlternativa);
            const alternativaCorreta = alternativasCorretas.get(questaoId);
            if (alternativaCorreta && alternativaSelecionada === alternativaCorreta) {
                acertos++;
            }
        });
        const percentual = totalQuestoes > 0 ? parseFloat(((acertos / totalQuestoes) * 100).toFixed(1)) : 0;
        if (simData.data) {
            dadosGrafico.push({ x: simData.data, y: percentual });
        }
    });
    return dadosGrafico.sort((a, b) => new Date(a.x) - new Date(b.x));
}

function calculateStatsFromResponses(respostas, alternativas, userName) {
    if (!respostas || respostas.length === 0 || !alternativas || alternativas.length === 0) {
        return {
            nome: userName, mediaGeral: 0, totalQuestoes: 0, acertos: 0,
            materias: {}, 
            evolucao: [] 
        };
    }
    const alternativasCorretas = new Map();
    alternativas.forEach(alt => {
        const isCorreta = alt.alternativa_correta === 1 || alt.alternativa_correta === '1' || alt.alternativa_correta === true;
        if (isCorreta) {
            alternativasCorretas.set(parseInt(alt.id_questao || alt.idQuestao), parseInt(alt.id));
        }
    });
    let totalAcertos = 0;
    const totalQuestoes = respostas.length;
    respostas.forEach(resposta => {
        const questaoId = parseInt(resposta.id_questao || resposta.idQuestao);
        const alternativaSelecionada = parseInt(resposta.id_alternativa || resposta.idAlternativa);
        const alternativaCorreta = alternativasCorretas.get(questaoId);
        if (alternativaCorreta && alternativaSelecionada === alternativaCorreta) {
            totalAcertos++;
        }
    });
    const mediaGeral = totalQuestoes > 0 ? parseFloat(((totalAcertos / totalQuestoes) * 100).toFixed(1)) : 0;
    const dadosEvolucao = processarDadosDoGrafico(respostas, alternativas);
    return {
        nome: userName,
        mediaGeral: mediaGeral,
        totalQuestoes: totalQuestoes,
        acertos: totalAcertos,
        materias: {}, 
        evolucao: dadosEvolucao 
    };
}

// ==========================================
// FUNÇÕES DE BUSCA DE DADOS (API)
// ==========================================

async function fetchAllUsersStats() {
    const url = `${API_BASE_URL}/usuarios`; 

    try {
        const usersListRaw = await makeAuthenticatedRequest(url);
        const usersList = normalizeArrayResponse(usersListRaw, 'usuarios') || normalizeArrayResponse(usersListRaw, 'users');

        if (!usersList || !Array.isArray(usersList)) {
            throw new Error("Resposta da API de usuários não é uma lista válida.");
        }
        
        const alternativasRaw = await makeAuthenticatedRequest(ALTERNATIVAS_URL);
        const alternativas = normalizeArrayResponse(alternativasRaw, 'alternativas');
        
        const respostasRaw = await makeAuthenticatedRequest(SIMULADO_RESPOSTAS_URL);
        const todasRespostas = normalizeArrayResponse(respostasRaw, 'simuladoRespostas');
        
        const simuladosRaw = await makeAuthenticatedRequest(SIMULADOS_URL);
        const todosSimulados = normalizeArrayResponse(simuladosRaw, 'simulados');

        cachedAllData.alternativas = alternativas;
        cachedAllData.respostas = todasRespostas;
        cachedAllData.simulados = todosSimulados;
        
        allUsersStats = usersList.reduce((acc, user) => {
            const userId = user.id;

            const simuladosDoUsuarioId = todosSimulados
                .filter(sim => parseInt(sim.id_usuario) === user.id)
                .map(sim => parseInt(sim.id));
            
            const respostasUsuario = todasRespostas.filter(r => {
                 const idSimuladoResposta = parseInt(r.id_simulado || r.idSimulado);
                 return simuladosDoUsuarioId.includes(idSimuladoResposta);
            });

            const stats = calculateStatsFromResponses(respostasUsuario, alternativas, user.nome);
            
            acc[userId] = {
                id: userId,
                nome: user.nome,
                mediaGeral: stats.mediaGeral 
            };
            return acc;
        }, {});
        
        return true;

    } catch (error) {
        console.error("Erro ao buscar lista de usuários para o Admin:", error);
        document.getElementById('usersGrid').innerHTML = `
            <div class="error-results">
                <h3>Erro ao carregar lista de usuários</h3>
                <p>Verifique se o endpoint ${url} existe e se o token é de Administrador.</p>
                <p>Detalhes: ${error.message}</p>
            </div>
        `;
        allUsersStats = {};
        detailedUserDataCache = {}; 
        return false;
    }
}

async function fetchUserDetail(userId, userName) {
    if (detailedUserDataCache[userId]) {
        return detailedUserDataCache[userId];
    }
    
    try {
        const alternativas = cachedAllData.alternativas;
        const todasRespostas = cachedAllData.respostas;
        const todosSimulados = cachedAllData.simulados;

        if (todasRespostas.length === 0 || alternativas.length === 0 || todosSimulados.length === 0) {
            throw new Error("Dados de base (respostas/alternativas/simulados) não carregados. Tente recarregar a página.");
        }
        
        const simuladosDoUsuarioIds = todosSimulados
            .filter(sim => parseInt(sim.id_usuario) === userId)
            .map(sim => parseInt(sim.id));

        if (simuladosDoUsuarioIds.length === 0) {
            console.warn(`Usuário ${userId} não possui nenhum simulado registrado na tabela 'simulados'.`);
            return calculateStatsFromResponses([], alternativas, userName); 
        }

        const respostasUsuario = todasRespostas.filter(r => {
            const idSimuladoResposta = parseInt(r.id_simulado || r.idSimulado);
            return simuladosDoUsuarioIds.includes(idSimuladoResposta);
        });

        if (respostasUsuario.length === 0) {
            console.warn(`Nenhuma resposta encontrada para os simulados do usuário ${userId}.`);
        }

        const stats = calculateStatsFromResponses(respostasUsuario, alternativas, userName);

        detailedUserDataCache[userId] = stats;
        return stats;

    } catch (error) {
        console.error(`Erro ao calcular dados detalhados para o usuário ${userId}:`, error);
        return calculateStatsFromResponses([], alternativas, userName); 
    }
}

// ==========================================
// FUNÇÕES DE RENDERIZAÇÃO E INTERFACE
// ==========================================

function renderizarUsuarios(usuarios = null) {
  const grid = document.getElementById('usersGrid');
  const dadosUsuarios = usuarios || allUsersStats; 

  if (Object.keys(dadosUsuarios).length === 0) {
    grid.innerHTML = `
        <div class="no-results">
        <i class="ri-search-line"></i>
        <h3>Nenhum usuário encontrado</h3>
        <p>Tente uma pesquisa diferente</p>
        </div>
    `;
    return;
  }

  grid.innerHTML = '';

  Object.entries(dadosUsuarios).forEach(([id, user]) => {
    const card = document.createElement('div');
    card.className = 'user-card';
    card.onclick = () => abrirModal(user.nome, user.id); 

    card.innerHTML = `
        <h3><i class="ri-user-3-line"></i> ${user.nome}</h3>
        <p>Média geral: ${user.mediaGeral}%</p>
    `;

    grid.appendChild(card);
  });
}

function pesquisarUsuario() {
  const searchTerm = document.getElementById('searchInput').value.toLowerCase().trim();
  const clearBtn = document.getElementById('clearBtn');

  if (searchTerm) {
    clearBtn.style.display = 'flex';
  } else {
    clearBtn.style.display = 'none';
  }

  if (searchTerm === '') {
    renderizarUsuarios();
    return;
  }

  const usuariosFiltrados = {};
  Object.entries(allUsersStats).forEach(([id, user]) => {
    if (user.nome.toLowerCase().includes(searchTerm)) {
      usuariosFiltrados[id] = user;
    }
  });

  renderizarUsuarios(usuariosFiltrados);
}

function executarPesquisa() {
  pesquisarUsuario();
  
  const btn = document.querySelector('.search-btn');
  const originalText = btn.innerHTML;
  btn.innerHTML = '<i class="ri-loader-4-line" style="animation: spin 1s linear infinite;"></i> Pesquisando...';
  
  setTimeout(() => {
    btn.innerHTML = originalText;
  }, 800);
}

function limparPesquisa() {
  document.getElementById('searchInput').value = '';
  const clearBtn = document.getElementById('clearBtn');
  if(clearBtn) clearBtn.style.display = 'none';
  renderizarUsuarios();
}

function fecharModal() {
  const modal = document.getElementById("modal");
  if (modal) {
      modal.style.display = "none";
  }
  if (chart) {
    chart.destroy();
    chart = null;
  }
}

function createChart(data, userName) {
  const ctx = document.getElementById('evolutionChart')?.getContext('2d');
  
  if (!ctx) {
      console.warn("Canvas para o gráfico não encontrado.");
      return;
  }

  if (data.length === 0) {
      console.warn("Nenhum dado de evolução encontrado para o gráfico.");
      const container = document.getElementById('evolutionChart')?.parentNode;
      if (container) {
          container.innerHTML = '<p style="text-align: center; padding: 50px; color: #666;">Nenhum simulado registrado para o gráfico.</p>';
      }
      return;
  }

  if (chart) {
    chart.destroy();
  }
    
  const labels = data.map(point => {
      const date = new Date(point.x);
      return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  });
  
  const chartData = data.map(point => point.y);

  const minData = Math.min(...chartData);
  const minScale = Math.max(0, Math.floor((minData - 10) / 10) * 10);
  
  chart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels, 
      datasets: [{
        label: 'Desempenho (%)',
        data: chartData,
        borderColor: '#06b6d4',
        backgroundColor: 'rgba(6, 182, 212, 0.1)',
        borderWidth: 2,
        fill: true,
        tension: 0.3,
        pointBackgroundColor: '#06b6d4',
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
        pointRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: minScale === 0,
          min: minScale, 
          max: 100,
          title: { display: true, text: 'Acerto (%)' },
          grid: { color: '#e2e8f0' }, 
          ticks: { color: '#64748b', font: { size: 11 } }
        },
        x: {
          title: { display: true, text: 'Data do Simulado' },
          grid: { color: '#e2e8f0' }, 
          ticks: { color: '#64748b', font: { size: 11 } }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
            callbacks: {
                title: function(context) {
                    const dataIndex = context[0].dataIndex;
                    const date = new Date(data[dataIndex].x); 
                    if (isNaN(date)) return 'Data Inválida';
                    return date.toLocaleDateString('pt-BR', { year: 'numeric', month: 'long', day: 'numeric' });
                },
                label: function(context) {
                    let label = context.dataset.label || '';
                    if (context.parsed.y !== null) {
                        label += context.parsed.y + '%';
                    }
                    return label;
                }
            }
        }
      }
    }
  });
}

function abrirModal(nome, userId) {
    const modal = document.getElementById("modal");
    const modalDataContainer = document.getElementById("modal-data-container"); 

    document.getElementById("modal-user-name").textContent = `Carregando estatísticas - ${nome}...`;
    if (modalDataContainer) {
      modalDataContainer.innerHTML = `
        <div style="text-align: center; padding: 40px;">
        <i class="ri-loader-4-line" style="font-size: 2em; animation: spin 1s linear infinite;"></i>
        <p>Buscando dados detalhados...</p>
        </div>
    `;
    }
    modal.style.display = "block";

    setTimeout(async () => {
        try {
            const detailData = await fetchUserDetail(userId, nome);
            if (detailData) {
                renderizarModalContent(detailData);
                createChart(detailData.evolucao, detailData.nome);
            } else {
                fecharModal();
            }
        } catch (e) {
            console.error("Falha ao abrir modal:", e);
            fecharModal();
        }
    }, 50);
}

function renderizarModalContent(data) {
    const modalDataContainer = document.getElementById("modal-data-container");

    if (!modalDataContainer) return;

    document.getElementById("modal-user-name").textContent = `Estatísticas - ${data.nome}`;
    
    const metricsHtml = `
        <div class="stats-overview">
            <div class="stat-card">
                <h3 id="media-geral">${data.mediaGeral}%</h3>
                <p>Média Geral</p>
            </div>
            <div class="stat-card">
                <h3 id="total-questoes">${data.totalQuestoes}</h3>
                <p>Questões Respondidas</p>
            </div>
            <div class="stat-card">
                <h3 id="acertos">${data.acertos}</h3>
                <p>Total de Acertos</p>
            </div>
        </div>
        
        <h3 class="section-title" style="margin-top: 20px;">Evolução do Desempenho</h3>
        <div class="chart-container">
            <div class="chart-wrapper">
                <canvas id="evolutionChart"></canvas>
            </div>
        </div>
    `;

    modalDataContainer.innerHTML = metricsHtml;
}

window.onclick = function (event) {
  const modal = document.getElementById("modal");
  if (event.target == modal) {
    fecharModal();
  }
}

// ==========================================
// CONTROLE DO MENU MOBILE
// ==========================================
function initMobileMenu() {
    const navToggle = document.getElementById('nav-toggle');
    const navbar = document.getElementById('navbar');
    const navOverlay = document.getElementById('nav-overlay');

    if (navToggle) {
        navToggle.addEventListener('click', () => {
            navbar.classList.toggle('nav-expanded');
            navToggle.classList.toggle('active');
            navOverlay.classList.toggle('active');
        });
    }

    if (navOverlay) {
        navOverlay.addEventListener('click', () => {
            navbar.classList.remove('nav-expanded');
            navToggle.classList.remove('active');
            navOverlay.classList.remove('active');
        });
    }
}

// ==========================================
// INICIALIZAÇÃO DA PÁGINA (ADMIN)
// ==========================================
document.addEventListener('DOMContentLoaded', async function () {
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
    
    // Inicializa menu mobile
    initMobileMenu();
    
    // Inicia a busca pelos dados dos usuários
    const success = await fetchAllUsersStats();
    if (success) {
        renderizarUsuarios();
    }
    
    // Expor funções globalmente
    window.fetchAllUsersStats = fetchAllUsersStats;
    window.renderizarUsuarios = renderizarUsuarios;
    window.abrirModal = abrirModal;
    window.limparPesquisa = limparPesquisa;
    window.executarPesquisa = executarPesquisa; 
    window.fecharModal = fecharModal;
});