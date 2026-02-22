// ============= VARIÁVEIS GLOBAIS =============
const API_URL = 'http://localhost:3000/api/questoes';
const DISCIPLINA_API_URL = 'http://localhost:3000/api/disciplinas';
const MATERIA_API_URL = 'http://localhost:3000/api/materias';
const ALTERNATIVAS_API_URL = 'http://localhost:3000/api/alternativas';
const PROVAS_API_URL = 'http://localhost:3000/api/provas'; 

// Use este token de exemplo como referência
const tokenDeExemplo = "SEU_TOKEN_AQUI"; 

let questoesCompletas = [];
let disciplinasCarregadas = [];
let materiasCarregadas = [];
let provasCarregadas = [];
let alternativasCarregadas = [];

/**
 * Função auxiliar para requisições autenticadas.
 * Adiciona o token de autenticação e trata erros da API.
 */
async function makeAuthenticatedRequest(url, method = 'GET', body = null) {
    const token = localStorage.getItem('token') || tokenDeExemplo;
    if (!token) {
        throw new Error('Token de autenticação não encontrado. Faça o login.');
    }

    const headers = {
        'Content-Type': 'application/json',
        'Authorization': token
    };

    const options = {
        method,
        headers,
        body: body ? JSON.stringify(body) : null
    };

    try {
        const response = await fetch(url, options);
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            const errorMessage = errorData.error || errorData.message || 'Falha na requisição. Verifique o console para mais detalhes.';
            throw new Error(`Erro do servidor: ${errorMessage}`);
        }
        return await response.json();
    } catch (error) {
        console.error('Erro na requisição:', error);
        throw error;
    }
}

/**
 * Carrega todos os dados necessários de uma vez
 */
async function carregarTodosDados() {
    console.log('Carregando todos os dados da API...');
    try {
        const [
            questoesData,
            disciplinasData,
            materiasData,
            alternativasData,
            provasData
        ] = await Promise.all([
            makeAuthenticatedRequest(API_URL),
            makeAuthenticatedRequest(DISCIPLINA_API_URL),
            makeAuthenticatedRequest(MATERIA_API_URL),
            makeAuthenticatedRequest(ALTERNATIVAS_API_URL),
            makeAuthenticatedRequest(PROVAS_API_URL)
        ]);

        // Processamento mais robusto dos dados recebidos
        questoesCompletas = Array.isArray(questoesData) ? questoesData : 
                           (questoesData.questoes || questoesData.data || []);
        
        disciplinasCarregadas = Array.isArray(disciplinasData) ? disciplinasData : 
                               (disciplinasData.disciplinas || disciplinasData.data || []);
        
        materiasCarregadas = Array.isArray(materiasData) ? materiasData : 
                            (materiasData.materias || materiasData.data || []);
        
        alternativasCarregadas = Array.isArray(alternativasData) ? alternativasData : 
                                (alternativasData.alternativas || alternativasData.data || []);
        
        provasCarregadas = Array.isArray(provasData) ? provasData : 
                          (provasData.provas || provasData.data || []);

        console.log('Dados carregados:');
        console.log('- Questões:', questoesCompletas.length);
        console.log('- Disciplinas:', disciplinasCarregadas.length);
        console.log('- Matérias:', materiasCarregadas.length);
        console.log('- Alternativas:', alternativasCarregadas.length);
        console.log('- Provas:', provasCarregadas.length);

        // Debug: mostrar estrutura das alternativas
        if (alternativasCarregadas.length > 0) {
            console.log('Exemplo de alternativa:', alternativasCarregadas[0]);
        }

        // Mescla os dados para facilitar a busca
        questoesCompletas.forEach(questao => {
            // Buscar dados da prova
            const prova = provasCarregadas.find(p => 
                parseInt(p.id) === parseInt(questao.id_prova || questao.prova_id)
            );
            
            // Buscar dados da matéria
            const materia = materiasCarregadas.find(m => 
                parseInt(m.id) === parseInt(questao.id_materia || questao.materia_id)
            );
            
            // Buscar dados da disciplina
            const disciplina = disciplinasCarregadas.find(d => 
                parseInt(d.id) === parseInt(questao.id_disciplina || questao.disciplina_id)
            );

            // Adicionar informações mescladas
            questao.ano = prova ? prova.ano : 'N/A';
            questao.materia_nome = materia ? materia.nome : 'N/A';
            questao.disciplina_nome = disciplina ? disciplina.nome : 'N/A';
        });

        console.log('Todos os dados foram processados e mesclados.');

    } catch (error) {
        console.error('Erro ao carregar todos os dados:', error);
        throw error;
    }
}

/**
 * Carrega as disciplinas disponíveis da API e preenche o select.
 */
function carregarDisciplinas() {
    const selectDisciplina = document.getElementById('disciplina-select');
    if (!selectDisciplina) return;
    
    selectDisciplina.innerHTML = '<option value="">Selecione uma Disciplina</option>';
    disciplinasCarregadas.forEach(disciplina => {
        const option = document.createElement('option');
        option.value = disciplina.id;
        option.textContent = disciplina.nome;
        selectDisciplina.appendChild(option);
    });
    
    console.log(`${disciplinasCarregadas.length} disciplinas carregadas no select`);
}

/**
 * Carrega as matérias com base na disciplina selecionada
 */
function carregarMaterias(disciplinaId = null) {
    const selectMateria = document.getElementById('materia-select');
    if (!selectMateria) return;
    
    // Sempre limpa o select primeiro
    selectMateria.innerHTML = '<option value="">Selecione uma Matéria</option>';
    
    if (!disciplinaId || disciplinaId === '') {
        // Se não há disciplina selecionada, desabilita o select
        selectMateria.disabled = true;
        console.log('Nenhuma disciplina selecionada, desabilitando select de matérias');
        return;
    }
    
    console.log('Disciplina ID selecionada:', disciplinaId);
    
    // Converte disciplinaId para número para comparação
    const disciplinaIdNum = parseInt(disciplinaId);
    
    // Filtra as matérias com base no ID da disciplina
    const materiasFiltradas = materiasCarregadas.filter(materia => {
        const materiaDiscId = parseInt(materia.id_disciplina || materia.disciplina_id);
        return materiaDiscId === disciplinaIdNum;
    });
    
    console.log('Matérias filtradas:', materiasFiltradas);
    
    if (materiasFiltradas.length > 0) {
        // Habilita o select se houver matérias
        selectMateria.disabled = false;
        console.log('Habilitando select de matérias');
        
        materiasFiltradas.forEach(materia => {
            const option = document.createElement('option');
            option.value = materia.id;
            option.textContent = materia.nome;
            selectMateria.appendChild(option);
        });
    } else {
        console.log('Nenhuma matéria encontrada para esta disciplina');
        selectMateria.disabled = true;
        selectMateria.innerHTML = '<option value="">Nenhuma matéria disponível</option>';
    }
}

/**
 * Carrega os anos (provas) disponíveis da API e preenche o select.
 */
function carregarAnos() {
    const anoSelect = document.getElementById('ano-select');
    if (!anoSelect) return;
    
    const anosUnicos = [...new Set(provasCarregadas.map(p => p.ano))].sort((a, b) => b - a);
    anoSelect.innerHTML = '<option value="">Selecione o Ano</option>';
    anosUnicos.forEach(ano => {
        const option = document.createElement('option');
        option.value = ano;
        option.textContent = ano;
        anoSelect.appendChild(option);
    });
    
    console.log(`${anosUnicos.length} anos únicos carregados no select:`, anosUnicos);
}

/**
 * Gera mensagem de filtros aplicados para o usuário
 */
function gerarMensagemFiltros(filtro) {
    const filtrosAplicados = [];
    if (filtro.disciplina_id) {
        const disciplina = disciplinasCarregadas.find(d => parseInt(d.id) === parseInt(filtro.disciplina_id));
        if (disciplina) filtrosAplicados.push(`Disciplina: ${disciplina.nome}`);
    }
    if (filtro.materia_id) {
        const materia = materiasCarregadas.find(m => parseInt(m.id) === parseInt(filtro.materia_id));
        if (materia) filtrosAplicados.push(`Matéria: ${materia.nome}`);
    }
    if (filtro.ano) {
        filtrosAplicados.push(`Ano: ${filtro.ano}`);
    }
    return filtrosAplicados.length > 0 
        ? `Filtros aplicados: ${filtrosAplicados.join(' | ')}`
        : 'Nenhum filtro aplicado';
}

/**
 * Filtra as questões já carregadas com base nos filtros da interface.
 */
function filtrarQuestoes(filtro) {
    let questoesFiltradas = [...questoesCompletas];
    const { disciplina_id, materia_id, ano } = filtro;
    
    console.log('Iniciando filtragem com:', filtro);
    console.log('Total de questões antes do filtro:', questoesFiltradas.length);
    
    if (disciplina_id) {
        questoesFiltradas = questoesFiltradas.filter(q => {
            const disciplinaMatch = parseInt(q.id_disciplina || q.disciplina_id) === parseInt(disciplina_id);
            return disciplinaMatch;
        });
        console.log('Após filtro disciplina:', questoesFiltradas.length);
    }
    
    if (materia_id) {
        questoesFiltradas = questoesFiltradas.filter(q => {
            const materiaMatch = parseInt(q.id_materia || q.materia_id) === parseInt(materia_id);
            return materiaMatch;
        });
        console.log('Após filtro matéria:', questoesFiltradas.length);
    }
    
    if (ano) {
        questoesFiltradas = questoesFiltradas.filter(q => {
            return q.ano == ano;
        });
        console.log('Após filtro ano:', questoesFiltradas.length);
    }
    
    console.log('Questões filtradas final:', questoesFiltradas.length);
    return questoesFiltradas;
}

/**
 * Mostra mensagem quando não há questões com base nos filtros
 */
function mostrarMensagemSemQuestoes(filtro) {
    const questoesContainer = document.getElementById('questoes-container');
    if (!questoesContainer) return;
    
    const mensagemFiltros = gerarMensagemFiltros(filtro);
    const temFiltros = filtro.disciplina_id || filtro.materia_id || filtro.ano;
    
    let mensagemTitulo = "📝 Nenhuma questão encontrada";
    let mensagemTexto = "Não encontramos questões que correspondam aos critérios selecionados.";
    
    if (temFiltros) {
        mensagemTexto += " Tente ajustar os filtros para ver mais resultados.";
    } else {
        mensagemTitulo = "📚 Nenhuma questão disponível";
        mensagemTexto = "Não há questões cadastradas no sistema no momento.";
    }
    
    questoesContainer.innerHTML = `
        <div class="no-questions">
            <h3>${mensagemTitulo}</h3>
            <p>${mensagemTexto}</p>
            ${temFiltros ? `<p><strong>${mensagemFiltros}</strong></p>` : ''}
            <div style="margin-top: 1rem;">
                <button onclick="limparFiltros()" class="botao-pesquisar" style="width: auto; padding: 0.5rem 1rem;">
                    <i class="bx bx-refresh"></i> Limpar Filtros
                </button>
            </div>
        </div>
    `;
}

/**
 * Limpa todos os filtros e recarrega as questões
 */
function limparFiltros() {
    const disciplinaSelect = document.getElementById('disciplina-select');
    const materiaSelect = document.getElementById('materia-select');
    const anoSelect = document.getElementById('ano-select');
    
    if (disciplinaSelect) disciplinaSelect.value = '';
    if (materiaSelect) {
        materiaSelect.value = '';
        materiaSelect.disabled = true;
        materiaSelect.innerHTML = '<option value="">Selecione uma Matéria</option>';
    }
    if (anoSelect) anoSelect.value = '';
    
    pesquisarErenderizarQuestoes();
}

/**
 * Função de pesquisa principal
 */
async function pesquisarErenderizarQuestoes() {
    const disciplinaSelect = document.getElementById('disciplina-select');
    const materiaSelect = document.getElementById('materia-select');
    const anoSelect = document.getElementById('ano-select');
    const questoesContainer = document.getElementById('questoes-container');

    const filtro = {
        disciplina_id: disciplinaSelect ? disciplinaSelect.value : '',
        materia_id: materiaSelect ? materiaSelect.value : '',
        ano: anoSelect ? anoSelect.value : ''
    };

    console.log('Pesquisando com filtros:', filtro);

    if (questoesContainer) {
        questoesContainer.innerHTML = '<div class="loading">🔍 Buscando questões...</div>';
    }

    try {
        const questoesFiltradas = filtrarQuestoes(filtro);
        
        if (questoesFiltradas.length === 0) {
            mostrarMensagemSemQuestoes(filtro);
        } else {
            renderizarQuestoes(questoesFiltradas, alternativasCarregadas);
        }
    } catch (error) {
        console.error('Erro ao filtrar e renderizar questões:', error);
        if (questoesContainer) {
            questoesContainer.innerHTML = `<div class="no-questions">
                <h3>❌ Erro ao exibir questões</h3>
                <p>Ocorreu um problema ao processar os dados. Tente recarregar a página.</p>
                <p><small>Detalhes do erro: ${error.message}</small></p>
            </div>`;
        }
    }
}

/**
 * Renderiza as questões na interface, já com todos os dados mesclados
 */
function renderizarQuestoes(questoes, todasAlternativas) {
    const questoesContainer = document.getElementById('questoes-container');
    if (!questoesContainer) {
        console.error('Container de questões não encontrado');
        return;
    }

    console.log('Renderizando', questoes.length, 'questões');
    console.log('Total de alternativas disponíveis:', todasAlternativas.length);

    questoesContainer.innerHTML = '';
    
    // Informações sobre os resultados
    const infoDiv = document.createElement('div');
    infoDiv.className = 'questoes-info';
    infoDiv.style.cssText = `
        background-color: var(--container-color);
        border-radius: 12px;
        padding: 1rem;
        margin-bottom: 1rem;
        text-align: center;
        color: var(--text-color);
        border: 2px solid var(--first-color);
    `;
    infoDiv.innerHTML = `<p><strong>✅ ${questoes.length} questão(ões) encontrada(s)</strong></p>`;
    questoesContainer.appendChild(infoDiv);

    questoes.forEach((questao, index) => {
        console.log(`Processando questão ${index + 1}:`, questao);
        
        const questaoCard = document.createElement('div');
        questaoCard.className = 'questao-card';

        const anoProva = questao.ano || 'N/A';
        const materiaNome = questao.materia_nome || 'N/A';
        const disciplinaNome = questao.disciplina_nome || 'N/A';
        const enunciado = questao.enunciado || questao.texto || 'Enunciado não encontrado';
        const numeroQuestao = questao.numero_questao || questao.id;

        questaoCard.innerHTML = `
            <div class="questao-header">
                <div class="questao-numero">Questão #${numeroQuestao}</div>
            </div>
            <div class="questao-item">
                <p class="enunciado-questao">${enunciado}</p>
                <p class="questao-meta" style="font-size: 0.875rem; color: var(--text-color-light); margin-bottom: 1rem;">
                    <strong>📚 Disciplina:</strong> ${disciplinaNome} | 
                    <strong>📖 Matéria:</strong> ${materiaNome} | 
                    <strong>📅 Ano:</strong> ${anoProva}
                </p>
                <div class="alternativas" id="alternativas-q-${questao.id}"></div>
                <div class="botoesquestao">
                    <button class="botao-responder" data-questao-id="${questao.id}">
                        <i class="bx bx-check"></i> Responder
                    </button>
                </div>
            </div>
        `;
        questoesContainer.appendChild(questaoCard);

        // Processar alternativas
        const alternativasDiv = document.getElementById(`alternativas-q-${questao.id}`);
        if (alternativasDiv) {
            // Buscar alternativas desta questão - usando múltiplas possibilidades de campo
            const alternativasQuestao = todasAlternativas.filter(alt => {
                const questaoIdMatch = parseInt(alt.questao_id || alt.id_questao) === parseInt(questao.id);
                return questaoIdMatch;
            });
            
            console.log(`Questão ${questao.id} tem ${alternativasQuestao.length} alternativas:`, alternativasQuestao);
            
            if (alternativasQuestao.length === 0) {
                alternativasDiv.innerHTML = '<p style="color: #999; font-style: italic;">⚠️ Nenhuma alternativa encontrada para esta questão.</p>';
            } else {
                // Ordenar alternativas por posição
                alternativasQuestao.sort((a, b) => {
                    const ordemA = a.ordem || a.posicao || a.id;
                    const ordemB = b.ordem || b.posicao || b.id;
                    return ordemA - ordemB;
                });
                
                alternativasQuestao.forEach((alt, i) => {
                    const label = document.createElement('label');
                    const textoAlternativa = alt.alternativa_texto || alt.texto || alt.descricao || 'Texto não encontrado';
                    const letra = String.fromCharCode(65 + i); // A, B, C, D...
                    
                    label.innerHTML = `
                        <input type="radio" name="q-${questao.id}" value="${alt.id}" />
                        <span>${letra}) ${textoAlternativa}</span>
                    `;
                    alternativasDiv.appendChild(label);
                });
            }
        }
    });

    // Adicionar event listeners aos botões de responder
    document.querySelectorAll('.botao-responder').forEach(button => {
        button.addEventListener('click', (e) => {
            const questaoId = e.target.closest('.botao-responder').dataset.questaoId;
            verificarResposta(questaoId);
        });
    });
}

/**
 * Mostra feedback visual na interface
 */
function mostrarFeedback(mensagem, tipo = 'info') {
    const feedbackDiv = document.createElement('div');
    feedbackDiv.className = `feedback-message feedback-${tipo}`;
    feedbackDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 1rem 1.5rem;
        border-radius: 8px;
        background-color: ${tipo === 'success' ? '#2ecc71' : tipo === 'error' ? '#e74c3c' : '#3498db'};
        color: white;
        font-weight: 500;
        z-index: 10000;
        animation: slideIn 0.3s ease-out;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    `;
    feedbackDiv.textContent = mensagem;
    document.body.appendChild(feedbackDiv);
    
    setTimeout(() => {
        feedbackDiv.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => feedbackDiv.remove(), 300);
    }, 3000);
}

/**
 * Verifica a resposta do usuário com base no banco de dados
 */
async function verificarResposta(questaoId) {
    const selectedOption = document.querySelector(`input[name="q-${questaoId}"]:checked`);
    if (!selectedOption) {
        mostrarFeedback("⚠️ Por favor, selecione uma alternativa!", 'info');
        return;
    }

    const button = document.querySelector(`[data-questao-id="${questaoId}"]`);
    const originalText = button.innerHTML;
    button.innerHTML = '<i class="bx bx-loader-alt bx-spin"></i> Verificando...';
    button.disabled = true;

    try {
        console.log(`Verificando resposta para questão ${questaoId}`);
        console.log('Alternativa selecionada:', selectedOption.value);
        
        // Buscar a alternativa correta para esta questão
        const alternativaCorreta = alternativasCarregadas.find(alt => {
            const pertenceQuestao = parseInt(alt.questao_id || alt.id_questao) === parseInt(questaoId);
            const eCorreta = parseInt(alt.alternativa_correta) === 1 || alt.correta === true || alt.alternativa_correta === true;
            return pertenceQuestao && eCorreta;
        });
        
        console.log('Alternativa correta encontrada:', alternativaCorreta);
        
        if (alternativaCorreta) {
            const isCorrect = parseInt(selectedOption.value) === parseInt(alternativaCorreta.id);
            console.log('Resposta está correta?', isCorrect);
            
            const card = selectedOption.closest('.questao-card');
            const allLabels = card.querySelectorAll('label');
            const allInputs = card.querySelectorAll('input[type="radio"]');

            // Desabilitar todos os inputs
            allInputs.forEach(input => input.disabled = true);

            // Destacar as alternativas
            allLabels.forEach(label => {
                label.classList.remove('incorrect', 'correct');
                const input = label.querySelector('input');
                
                if (parseInt(input.value) === parseInt(alternativaCorreta.id)) {
                    label.classList.add('correct');
                } else if (parseInt(input.value) === parseInt(selectedOption.value) && !isCorrect) {
                    label.classList.add('incorrect');
                }
            });
            
            // Atualizar o botão
            if (isCorrect) {
                button.innerHTML = '<i class="bx bx-check"></i> Correto!';
                button.style.backgroundColor = '#2ecc71';
                mostrarFeedback("Resposta correta! 🎉", 'success');
            } else {
                button.innerHTML = '<i class="bx bx-x"></i> Incorreto';
                button.style.backgroundColor = '#e74c3c';
                mostrarFeedback("Resposta incorreta. A resposta correta foi destacada em verde. 😓", 'error');
            }
        } else {
            console.error('Nenhuma alternativa correta encontrada para a questão', questaoId);
            button.innerHTML = originalText;
            button.disabled = false;
            mostrarFeedback('⚠️ Não foi possível encontrar a resposta correta para esta questão.', 'error');
        }
    } catch (error) {
        console.error('Erro ao verificar resposta:', error);
        button.innerHTML = originalText;
        button.disabled = false;
        mostrarFeedback('❌ Erro ao verificar resposta. Tente novamente mais tarde.', 'error');
    }
}

/**
 * Configurar event listeners dos filtros
 */
function configurarEventListeners() {
    const disciplinaSelect = document.getElementById('disciplina-select');
    const materiaSelect = document.getElementById('materia-select');
    const btnPesquisar = document.getElementById('btn-pesquisar');
    const anoSelect = document.getElementById('ano-select');

    if (!disciplinaSelect || !materiaSelect || !anoSelect || !btnPesquisar) {
        console.error('Um ou mais elementos de filtro não foram encontrados');
        return;
    }

    // Event listener para mudança de disciplina
    disciplinaSelect.addEventListener('change', (e) => {
        const disciplinaId = e.target.value;
        console.log('Disciplina selecionada:', disciplinaId);
        
        materiaSelect.value = '';
        carregarMaterias(disciplinaId);
        pesquisarErenderizarQuestoes();
    });

    // Event listener para mudança de matéria
    materiaSelect.addEventListener('change', () => {
        pesquisarErenderizarQuestoes();
    });

    // Event listener para mudança de ano
    anoSelect.addEventListener('change', () => {
        pesquisarErenderizarQuestoes();
    });

    // Event listener para o botão pesquisar
    btnPesquisar.addEventListener('click', () => {
        const originalText = btnPesquisar.innerHTML;
        btnPesquisar.innerHTML = '<i class="bx bx-loader-alt bx-spin"></i> Pesquisando...';
        btnPesquisar.disabled = true;

        setTimeout(() => {
            pesquisarErenderizarQuestoes();
            btnPesquisar.innerHTML = originalText;
            btnPesquisar.disabled = false;
        }, 500);
    });
}

// Adicionar estilos CSS para as animações de feedback
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

/**
 * Inicialização do sistema
 */
document.addEventListener('DOMContentLoaded', async function() {
    console.log('=== INICIANDO SISTEMA DE QUESTÕES ===');
    const questoesContainer = document.getElementById('questoes-container');
    if (questoesContainer) {
        questoesContainer.innerHTML = '<div class="loading">🚀 Inicializando sistema...</div>';
    }

    try {
        await carregarTodosDados();
        
        if (questoesCompletas.length === 0) {
            throw new Error('Nenhuma questão foi carregada da API');
        }
        
        carregarDisciplinas();
        carregarAnos();
        configurarEventListeners();
        pesquisarErenderizarQuestoes();
        
        console.log('=== SISTEMA INICIALIZADO COM SUCESSO ===');
        
    } catch (error) {
        console.error('Erro na inicialização:', error);
        if (questoesContainer) {
            questoesContainer.innerHTML = `
                <div class="no-questions">
                    <h3>❌ Erro na inicialização</h3>
                    <p>Não foi possível inicializar o sistema de questões.</p>
                    <p><strong>Detalhes:</strong> ${error.message}</p>
                    <div style="margin-top: 1rem;">
                        <button onclick="location.reload()" class="botao-pesquisar" style="width: auto; padding: 0.5rem 1rem;">
                            <i class="bx bx-refresh"></i> Tentar Novamente
                        </button>
                    </div>
                </div>
            `;
        }
    }
});

// Mobile navigation functionality
const navToggle = document.getElementById('nav-toggle');
const navbar = document.getElementById('navbar');
const navOverlay = document.getElementById('nav-overlay');

if (navToggle && navbar && navOverlay) {
    function toggleNav() {
        navbar.classList.toggle('nav-expanded');
        navToggle.classList.toggle('active');
        navOverlay.classList.toggle('active');
    }

    navToggle.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        toggleNav();
    });

    navOverlay.addEventListener('click', function() {
        navbar.classList.remove('nav-expanded');
        navToggle.classList.remove('active');
        navOverlay.classList.remove('active');
    });

    document.querySelectorAll('.nav__link').forEach(link => {
        link.addEventListener('click', function() {
            if (window.innerWidth <= 768) {
                navbar.classList.remove('nav-expanded');
                navToggle.classList.remove('active');
                navOverlay.classList.remove('active');
            }
        });
    });

    window.addEventListener('resize', function() {
        if (window.innerWidth > 768) {
            navbar.classList.remove('nav-expanded');
            navToggle.classList.remove('active');
            navOverlay.classList.remove('active');
        }
    });
}