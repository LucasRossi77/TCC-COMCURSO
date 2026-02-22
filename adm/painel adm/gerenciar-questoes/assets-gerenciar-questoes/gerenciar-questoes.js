// ============= VARIÁVEIS GLOBAIS =============
const API_URL = 'http://localhost:3000/api/questoes';
const DISCIPLINA_API_URL = 'http://localhost:3000/api/disciplinas';
const MATERIA_API_URL = 'http://localhost:3000/api/materias';
const ALTERNATIVAS_API_URL = 'http://localhost:3000/api/alternativas';

let questoes = [];
let disciplinasCarregadas = [];
let materiasCarregadas = [];
let editingQuestionId = null;

// Mapeamento fixo de ID da prova para Ano e Semestre.
// Isso precisa ser ajustado de acordo com a sua necessidade real.
const provaMapping = {
    '1': { ano: 2023, semestre: 1 },
    '2': { ano: 2023, semestre: 2 },
    '3': { ano: 2024, semestre: 1 },
    '4': { ano: 2024, semestre: 2 },
    '5': { ano: 2025, semestre: 1 },
    '6': { ano: 2025, semestre: 2 },
};

/**
 * Função auxiliar para requisições autenticadas
 */
async function makeAuthenticatedRequest(url, method = 'GET', body = null) {
    const token = localStorage.getItem('token');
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
        const responseText = await response.text();
        const data = responseText ? JSON.parse(responseText) : {};

        if (!response.ok) {
            const errorMessage = data.error || data.message || 'Falha na requisição. Verifique o console para mais detalhes.';
            throw new Error(`Erro do servidor: ${errorMessage}`);
        }

        return data;
    } catch (error) {
        console.error('Erro na requisição:', error);
        throw error;
    }
}

/**
 * Carrega as matérias disponíveis da API
 */
async function carregarMaterias() {
    try {
        const data = await makeAuthenticatedRequest(MATERIA_API_URL);
        materiasCarregadas = data.materias || data || [];
        console.log('Matérias carregadas:', materiasCarregadas);

        const selectMateria = document.getElementById('materia');
        if (selectMateria) {
            selectMateria.innerHTML = '<option value="">Selecione uma matéria</option>';
            materiasCarregadas.forEach(materia => {
                const option = document.createElement('option');
                option.value = materia.id;
                option.textContent = materia.nome;
                selectMateria.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Erro ao carregar matérias:', error);
        // Fallback com dados padrão
        materiasCarregadas = [
            { id: 1, nome: 'Matemática' },
            { id: 2, nome: 'Física' },
            { id: 3, nome: 'Química' },
            { id: 4, nome: 'Português' },
            { id: 5, nome: 'História' },
            { id: 6, nome: 'Geografia' }
        ];

        const selectMateria = document.getElementById('materia');
        if (selectMateria) {
            selectMateria.innerHTML = '<option value="">Selecione uma matéria</option>';
            materiasCarregadas.forEach(materia => {
                const option = document.createElement('option');
                option.value = materia.id;
                option.textContent = materia.nome;
                selectMateria.appendChild(option);
            });
        }
    }
}

/**
 * Carrega as disciplinas disponíveis da API
 */
async function carregarDisciplinas() {
    const selectDisciplina = document.getElementById('disciplina');

    if (!selectDisciplina) {
        console.error('Elemento select#disciplina não encontrado.');
        return;
    }

    selectDisciplina.innerHTML = '<option value="">Carregando disciplinas...</option>';

    try {
        const data = await makeAuthenticatedRequest(DISCIPLINA_API_URL);
        disciplinasCarregadas = data.disciplinas || data || [];
        console.log('Disciplinas carregadas:', disciplinasCarregadas);

        selectDisciplina.innerHTML = '<option value="">Selecione uma disciplina</option>';

        disciplinasCarregadas.forEach(disciplina => {
            const option = document.createElement('option');
            option.value = disciplina.id;
            option.textContent = disciplina.nome;
            selectDisciplina.appendChild(option);
        });

    } catch (error) {
        console.error('Erro ao carregar disciplinas:', error);
        // Fallback com dados padrão
        disciplinasCarregadas = [
            { id: 1, nome: 'Álgebra' },
            { id: 2, nome: 'Literatura' },
            { id: 3, nome: 'Gramática' }
        ];

        selectDisciplina.innerHTML = '<option value="">Selecione uma disciplina</option>';
        disciplinasCarregadas.forEach(disciplina => {
            const option = document.createElement('option');
            option.value = disciplina.id;
            option.textContent = disciplina.nome;
            selectDisciplina.appendChild(option);
        });
    }
}

/**
 * Busca e renderiza todas as questões da API
 */
async function fetchAndRenderQuestions() {
    const questionsContainer = document.querySelector('.questions-container');
    const listHeader = document.querySelector('.list-header');

    if (!questionsContainer || !listHeader) {
        console.error('Elementos necessários não encontrados na página');
        return;
    }

    questionsContainer.innerHTML = '';
    listHeader.innerHTML = '<i class="ri-loader-4-line spin-icon"></i> Carregando questões...';

    try {
        const data = await makeAuthenticatedRequest(API_URL);
        questoes = data.questoes || data || [];
        console.log('Questões carregadas:', questoes);
        renderQuestionsList(questoes);
    } catch (error) {
        console.error('Erro ao buscar questões:', error);
        listHeader.innerHTML = `<i class="ri-error-warning-line"></i> Erro: ${error.message}`;
    }
}

/**
 * Renderiza a lista de questões
 */
function renderQuestionsList(lista) {
    const questionsContainer = document.querySelector('.questions-container');
    const listHeader = document.querySelector('.list-header');

    if (!questionsContainer || !listHeader) return;

    if (!lista || lista.length === 0) {
        questionsContainer.innerHTML = '';
        listHeader.innerHTML = '<i class="ri-question-answer-line"></i> Nenhuma questão encontrada';
        return;
    }

    questionsContainer.innerHTML = '';
    lista.forEach(question => addQuestionToList(question));
    updateQuestionsCount(lista.length);
}

/**
 * Adiciona uma questão à lista visual
 */
function addQuestionToList(questionData) {
    const questionsContainer = document.querySelector('.questions-container');
    if (!questionsContainer) return;

    const questionItem = document.createElement('div');
    questionItem.className = 'question-item';
    questionItem.setAttribute('data-id', questionData.id);

    console.log('Dados da questão para exibição:', questionData);

    const materiaNome = questionData.materia?.nome ||
        materiasCarregadas.find(m => m.id === questionData.id_materia)?.nome ||
        'Matéria não definida';

    const disciplinaNome = questionData.disciplina?.nome ||
        disciplinasCarregadas.find(d => d.id === questionData.id_disciplina)?.nome ||
        'Disciplina não definida';

    const numeroQuestao = questionData.numero_questao || 'N/A';
    
    // Buscar resposta correta nas alternativas
    let resposta = 'N/A';
    if (questionData.alternativas && Array.isArray(questionData.alternativas)) {
        const alternativaCorreta = questionData.alternativas.find(alt => alt.alternativa_correta === true);
        if (alternativaCorreta) {
            resposta = alternativaCorreta.posicao;
        }
    }

    const enunciadoTruncado = questionData.enunciado ?
        (questionData.enunciado.length > 80 ?
            questionData.enunciado.substring(0, 80) + '...' :
            questionData.enunciado
        ) : 'Enunciado não definido';

    const idProva = questionData.id_prova || 'N/A';
    const provaInfo = provaMapping[idProva] ? `Ano: ${provaMapping[idProva].ano} | Semestre: ${provaMapping[idProva].semestre}` : 'N/A';

    questionItem.innerHTML = `
        <div class="question-info" onclick="viewQuestion(${questionData.id})">
            <div class="question-name">${enunciadoTruncado}</div>
            <div class="question-code">Prova: ${idProva} | ${provaInfo} | Número: ${numeroQuestao}</div>
            <div class="question-meta">${materiaNome} • ${disciplinaNome} • Resposta: ${resposta}</div>
        </div>
        <div class="question-actions">
            <button class="btn btn-primary btn-sm" onclick="editQuestion(${questionData.id})">
                <i class="ri-edit-line"></i>
                Editar
            </button>
            <button class="btn btn-danger btn-sm" onclick="deleteQuestion(${questionData.id})">
                <i class="ri-delete-bin-line"></i>
                Excluir
            </button>
        </div>
    `;
    questionsContainer.appendChild(questionItem);
}

/**
 * Abre o modal para criar ou editar questão
 */
async function openModal(questionId = null) {
    const modal = document.getElementById('questionModal');
    const modalTitle = document.getElementById('modalTitle');
    const saveButtonText = document.getElementById('saveButtonText');
    const form = document.getElementById('questionForm');
    const idProvaDropdown = document.getElementById('idProva');
    
    if (!modal || !form || !idProvaDropdown) {
        console.error('Modal ou formulário não encontrados');
        return;
    }

    // Carregar dados se necessário
    if (materiasCarregadas.length === 0) {
        await carregarMaterias();
    }
    if (disciplinasCarregadas.length === 0) {
        await carregarDisciplinas();
    }

    form.reset();
    const imagePreview = document.getElementById('imagePreview');
    if (imagePreview) {
        imagePreview.style.display = 'none';
    }

    editingQuestionId = questionId;

    if (questionId) {
        // Modo edição
        if (modalTitle) modalTitle.textContent = 'Editar Questão';
        if (saveButtonText) saveButtonText.textContent = 'Salvar Alterações';

        try {
            console.log('Buscando dados da questão ID:', questionId);
            const response = await makeAuthenticatedRequest(`${API_URL}/${questionId}`);

            if (!response || (!response.success && !response.questao)) {
                throw new Error('Questão não encontrada ou dados incompletos');
            }

            const questao = response.questao || response;
            console.log('Dados da questão carregados:', questao);

            // Preencher campos básicos
            if (questao.id_prova) idProvaDropdown.value = questao.id_prova;
            if (questao.numero_questao) document.getElementById('numeroQuestao').value = questao.numero_questao;
            if (questao.enunciado) document.getElementById('enunciado').value = questao.enunciado;

            // Preencher matéria e disciplina
            if (questao.id_materia) document.getElementById('materia').value = questao.id_materia;
            if (questao.id_disciplina) document.getElementById('disciplina').value = questao.id_disciplina;

            // Limpar alternativas
            document.getElementById('alternativaA').value = '';
            document.getElementById('alternativaB').value = '';
            document.getElementById('alternativaC').value = '';
            document.getElementById('alternativaD').value = '';
            document.getElementById('alternativaE').value = '';

            // Limpar seleção de resposta correta
            const radioButtons = document.querySelectorAll('input[name="respostaCerta"]');
            radioButtons.forEach(radio => radio.checked = false);

            // Processar alternativas
            if (questao.alternativas && Array.isArray(questao.alternativas)) {
                questao.alternativas.forEach(alternativa => {
                    const posicao = alternativa.posicao ? alternativa.posicao.toUpperCase() : '';
                    const inputId = `alternativa${posicao}`;
                    const input = document.getElementById(inputId);

                    if (input && alternativa.alternativa_texto) {
                        input.value = alternativa.alternativa_texto;
                    }

                    // Marcar como resposta correta
                    if (alternativa.alternativa_correta === true) {
                        const radioId = `resposta${posicao}`;
                        const radio = document.getElementById(radioId);
                        if (radio) {
                            radio.checked = true;
                        }
                    }
                });
            }

        } catch (error) {
            console.error('Erro ao carregar dados da questão:', error);
            alert('Erro ao carregar dados da questão: ' + error.message);
            closeModal();
            return;
        }
    } else {
        // Modo criação
        if (modalTitle) modalTitle.textContent = 'Nova Questão';
        if (saveButtonText) saveButtonText.textContent = 'Salvar Questão';
    }

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

/**
 * Fecha o modal
 */
function closeModal() {
    const modal = document.getElementById('questionModal');
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = '';
    }
    editingQuestionId = null;
}

/**
 * Salva questão (criar ou editar)
 */
async function saveQuestion() {
    const saveButton = document.querySelector('#questionModal .btn-success');

    if (saveButton) {
        saveButton.disabled = true;
        saveButton.innerHTML = '<i class="ri-loader-4-line spin-icon"></i> Salvando...';
    }

    try {
        const formData = {
            id_prova: parseInt(document.getElementById('idProva').value) || 0,
            numero_questao: parseInt(document.getElementById('numeroQuestao').value) || 0,
            id_materia: parseInt(document.getElementById('materia').value) || 0,
            id_disciplina: parseInt(document.getElementById('disciplina').value) || 0,
            enunciado: document.getElementById('enunciado').value.trim(),
            alternativas: [
                {
                    posicao: 'A',
                    alternativa_texto: document.getElementById('alternativaA').value.trim(),
                    alternativa_correta: document.querySelector('input[name="respostaCerta"][value="A"]').checked
                },
                {
                    posicao: 'B',
                    alternativa_texto: document.getElementById('alternativaB').value.trim(),
                    alternativa_correta: document.querySelector('input[name="respostaCerta"][value="B"]').checked
                },
                {
                    posicao: 'C',
                    alternativa_texto: document.getElementById('alternativaC').value.trim(),
                    alternativa_correta: document.querySelector('input[name="respostaCerta"][value="C"]').checked
                },
                {
                    posicao: 'D',
                    alternativa_texto: document.getElementById('alternativaD').value.trim(),
                    alternativa_correta: document.querySelector('input[name="respostaCerta"][value="D"]').checked
                },
                {
                    posicao: 'E',
                    alternativa_texto: document.getElementById('alternativaE').value.trim(),
                    alternativa_correta: document.querySelector('input[name="respostaCerta"][value="E"]').checked
                }
            ]
        };

        // Validação
        const validationErrors = [];
        if (formData.id_prova <= 0 || formData.id_prova > 6) validationErrors.push('ID da Prova');
        if (formData.numero_questao <= 0) validationErrors.push('Número da Questão');
        if (formData.id_materia <= 0) validationErrors.push('Matéria');
        if (formData.id_disciplina <= 0) validationErrors.push('Disciplina');
        if (!formData.enunciado) validationErrors.push('Enunciado');
        if (!formData.alternativas.some(alt => alt.alternativa_correta)) validationErrors.push('Resposta Correta');
        if (formData.alternativas.some(alt => !alt.alternativa_texto)) validationErrors.push('Todas as alternativas (A-E)');
        
        if (validationErrors.length > 0) {
            throw new Error('Campos obrigatórios não preenchidos ou inválidos:\n• ' + validationErrors.join('\n• '));
        }

        const questionData = {
            id_prova: formData.id_prova,
            numero_questao: formData.numero_questao,
            id_materia: formData.id_materia,
            id_disciplina: formData.id_disciplina,
            enunciado: formData.enunciado
        };

        console.log('Dados da Questão sendo enviados:', questionData);

        let response;
        let successMessage;
        let createdQuestionId;

        if (editingQuestionId) {
            response = await makeAuthenticatedRequest(
                `${API_URL}/${editingQuestionId}`,
                'PUT',
                questionData
            );
            successMessage = 'Questão atualizada com sucesso!';
            createdQuestionId = editingQuestionId;
        } else {
            response = await makeAuthenticatedRequest(API_URL, 'POST', questionData);
            successMessage = 'Questão cadastrada com sucesso!';
            createdQuestionId = response.questao.id;
        }

        console.log('Resposta da API (Questão):', response);

        // Salvar/atualizar alternativas
        await Promise.all(formData.alternativas.map(async (alternativa, index) => {
            const alternativaData = {
                id_questao: createdQuestionId,
                alternativa_texto: alternativa.alternativa_texto,
                alternativa_correta: alternativa.alternativa_correta,
                posicao: alternativa.posicao
            };

            if (editingQuestionId) {
                const questaoAtual = questoes.find(q => q.id === editingQuestionId);
                if (questaoAtual) {
                    const alternativaExistente = questaoAtual.alternativas.find(alt => alt.posicao === alternativa.posicao);
                    
                    if (alternativaExistente) {
                        await makeAuthenticatedRequest(
                            `${ALTERNATIVAS_API_URL}/${alternativaExistente.id}`,
                            'PUT',
                            alternativaData
                        );
                    } else {
                        await makeAuthenticatedRequest(ALTERNATIVAS_API_URL, 'POST', alternativaData);
                    }
                }
            } else {
                await makeAuthenticatedRequest(ALTERNATIVAS_API_URL, 'POST', alternativaData);
            }
        }));

        alert(successMessage);
        closeModal();
        await fetchAndRenderQuestions();

    } catch (error) {
        console.error('Erro ao salvar questão:', error);
        let userMessage = 'Erro desconhecido ao salvar questão.';
        if (error.message.includes('Campos obrigatórios')) {
            userMessage = error.message;
        } else if (error.message.includes('Token de autenticação')) {
            userMessage = 'Sua sessão expirou. Faça login novamente.';
        } else if (error.message.includes('Erro do servidor:')) {
            userMessage = error.message;
        } else {
            userMessage = `Erro ao salvar questão: ${error.message}`;
        }
        alert(userMessage);

    } finally {
        if (saveButton) {
            saveButton.disabled = false;
            if (editingQuestionId) {
                saveButton.innerHTML = '<i class="ri-save-line"></i> Salvar Alterações';
            } else {
                saveButton.innerHTML = '<i class="ri-save-line"></i> Salvar Questão';
            }
        }
    }
}

/**
 * Edita uma questão
 */
async function editQuestion(questionId) {
    console.log('Editando questão ID:', questionId);
    
    // Primeiro, busca os dados completos da questão, incluindo as alternativas
    const questaoParaEditar = await makeAuthenticatedRequest(`${API_URL}/${questionId}`);
    
    // Atualiza a lista de questões com os dados mais recentes
    questoes = questoes.map(q => q.id === questionId ? questaoParaEditar.questao : q);

    // Abre o modal com o ID para que a função possa buscar os dados e preencher
    openModal(questionId);
}

/**
 * Deleta uma questão
 */
async function deleteQuestion(questionId) {
    if (confirm('Tem certeza que deseja excluir esta questão e todas as suas alternativas? Esta ação é irreversível.')) {
        try {
            const response = await makeAuthenticatedRequest(
                `${API_URL}/${questionId}`,
                'DELETE'
            );

            const questionItem = document.querySelector(`.question-item[data-id="${questionId}"]`);
            if (questionItem) {
                questionItem.remove();
            }

            questoes = questoes.filter(q => q.id != questionId);
            updateQuestionsCount(questoes.length);

            alert(response.message || 'Questão e alternativas excluídas com sucesso!');

        } catch (error) {
            console.error('Erro ao deletar questão:', error);
            alert(`Erro ao excluir questão: ${error.message}`);
        }
    }
}

/**
 * Visualiza detalhes de uma questão
 */
function viewQuestion(questionId) {
    const question = questoes.find(q => q.id == questionId);
    if (question) {
        console.log('Detalhes da questão:', question);
        alert('Detalhes da questão foram exibidos no console do navegador (F12)');
    }
}

/**
 * Atualiza o contador de questões
 */
function updateQuestionsCount(count) {
    const listHeader = document.querySelector('.list-header');
    if (!listHeader) return;

    if (count === 0) {
        listHeader.innerHTML = '<i class="ri-question-answer-line"></i> Nenhuma questão encontrada';
    } else {
        listHeader.innerHTML = `<i class="ri-question-answer-line"></i> ${count} questão(ões) encontrada(s)`;
    }
}

/**
 * Filtra questões baseado no termo de busca
 */
function filterQuestions(searchTerm) {
    const normalizedTerm = searchTerm.toLowerCase().trim();

    if (normalizedTerm === '') {
        renderQuestionsList(questoes);
        return;
    }

    const filtered = questoes.filter(q => {
        const enunciado = q.enunciado?.toLowerCase() || '';
        const materiaNome = q.materia?.nome?.toLowerCase() || '';
        const disciplinaNome = q.disciplina?.nome?.toLowerCase() || '';
        const idProva = (q.id_prova || '').toString().toLowerCase();
        const numeroQuestao = (q.numero_questao || '').toString().toLowerCase();

        return enunciado.includes(normalizedTerm) ||
            idProva.includes(normalizedTerm) ||
            materiaNome.includes(normalizedTerm) ||
            disciplinaNome.includes(normalizedTerm) ||
            numeroQuestao.includes(normalizedTerm);
    });

    renderQuestionsList(filtered);
}

/**
 * Preview de imagem
 */
function previewImage(event) {
    const file = event.target.files[0];
    const preview = document.getElementById('imagePreview');

    if (file && preview) {
        const reader = new FileReader();
        reader.onload = e => {
            preview.src = e.target.result;
            preview.style.display = 'block';
        };
        reader.readAsDataURL(file);
    } else if (preview) {
        preview.style.display = 'none';
    }
}

/**
 * Gerar relatório
 */
function gerarRelatorio() {
    if (questoes.length === 0) {
        alert('Não há questões para gerar relatório.');
        return;
    }

    let relatorio = '=== RELATÓRIO DE QUESTÕES ===\n';
    relatorio += `Data: ${new Date().toLocaleString('pt-BR')}\n`;
    relatorio += `Total de questões: ${questoes.length}\n\n`;

    questoes.forEach((q, index) => {
        let resposta = 'N/A';
        const alternativaCorreta = q.alternativas.find(alt => alt.alternativa_correta === true);
        if (alternativaCorreta) {
            resposta = alternativaCorreta.posicao;
        }
        
        const provaInfo = provaMapping[q.id_prova] ? `Ano: ${provaMapping[q.id_prova].ano} | Semestre: ${provaMapping[q.id_prova].semestre}` : 'N/A';

        relatorio += `${index + 1}. ID: ${q.id} | Prova: ${q.id_prova}\n`;
        relatorio += `   ${provaInfo}\n`;
        relatorio += `   Número: ${q.numero_questao}\n`;
        relatorio += `   Matéria: ${q.materia?.nome || 'N/A'} | Disciplina: ${q.disciplina?.nome || 'N/A'}\n`;
        relatorio += `   Resposta Correta: ${resposta}\n`;
        relatorio += `   Enunciado: ${q.enunciado ? q.enunciado.substring(0, 100) + '...' : 'N/A'}\n\n`;
    });

    console.log(relatorio);

    const blob = new Blob([relatorio], { type: 'text/plain;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio_questoes_${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);

    alert('Relatório gerado! Verifique o console (F12) e o arquivo baixado.');
}

/**
 * Inicialização
 */
document.addEventListener('DOMContentLoaded', async function() {
    console.log('=== INICIANDO SISTEMA DE QUESTÕES ===');

    try {
        const token = localStorage.getItem('token');
        if (!token) {
            alert('Token de autenticação não encontrado. Redirecionando para login...');
            window.location.href = '/login.html';
            return;
        }

        await Promise.all([
            carregarMaterias(),
            carregarDisciplinas(),
            fetchAndRenderQuestions()
        ]);

        console.log(`Sistema carregado com sucesso`);
        console.log(`Questões: ${questoes.length}, Matérias: ${materiasCarregadas.length}, Disciplinas: ${disciplinasCarregadas.length}`);

        const searchInput = document.querySelector('.search-input');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                filterQuestions(e.target.value);
            });
        }

        const searchBtn = document.querySelector('.search-btn');
        if (searchBtn) {
            searchBtn.addEventListener('click', () => {
                const searchInput = document.querySelector('.search-input');
                if (searchInput) {
                    filterQuestions(searchInput.value);
                }
            });
        }

        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal-overlay')) {
                closeModal();
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeModal();
            }
        });

    } catch (error) {
        console.error('Erro na inicialização:', error);
        if (error.message.includes('Token de autenticação')) {
            alert('Sessão expirada. Redirecionando para login...');
            localStorage.removeItem('token');
            window.location.href = '/login.html';
        } else {
            alert('Erro ao carregar sistema: ' + error.message);
        }
    }
});

// Expor funções no escopo global
window.openModal = openModal;
window.closeModal = closeModal;
window.editQuestion = editQuestion;
window.deleteQuestion = deleteQuestion;
window.saveQuestion = saveQuestion;
window.viewQuestion = viewQuestion;
window.previewImage = previewImage;
window.gerarRelatorio = gerarRelatorio;

// Mobile navigation functionality
const navToggle = document.getElementById('nav-toggle');
const navbar = document.getElementById('navbar');
const navOverlay = document.getElementById('nav-overlay');

function toggleNav() {
  navbar.classList.toggle('nav-expanded');
  navToggle.classList.toggle('active');
  navOverlay.classList.toggle('active');
}

// Toggle navigation
if (navToggle) {
  navToggle.addEventListener('click', toggleNav);
}

// Close navigation when clicking overlay
if (navOverlay) {
  navOverlay.addEventListener('click', () => {
    navbar.classList.remove('nav-expanded');
    navToggle.classList.remove('active');
    navOverlay.classList.remove('active');
  });
}

// Close navigation when clicking a link (mobile)
document.querySelectorAll('.nav__link').forEach(link => {
  link.addEventListener('click', () => {
    if (window.innerWidth <= 768) {
      navbar.classList.remove('nav-expanded');
      navToggle.classList.remove('active');
      navOverlay.classList.remove('active');
    }
  });
});

// Handle window resize
window.addEventListener('resize', () => {
  if (window.innerWidth > 768) {
    navbar.classList.remove('nav-expanded');
    navToggle.classList.remove('active');
    navOverlay.classList.remove('active');
  }
});