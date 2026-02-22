// ==========================================
// SIMULADO-PROVA.JS - VERSÃO OTIMIZADA (COM PADRONIZAÇÃO FINAL)
// ==========================================

const API_BASE_URL = 'http://localhost:3000/api';

// Variáveis globais do simulado
let questions = [];
let currentQuestionIndex = 0;
let userAnswers = {};
let timeRemaining = 4 * 60 * 60; // 4 horas em segundos
let timerInterval;
let simuladoIniciado = false;
let startTime = null;
let currentUsuarioId = null; // <-- MUDANÇA

// ==========================================
// FUNÇÕES DE AUTENTICAÇÃO
// ==========================================

async function obterUsuarioIdAtual() {
    try {
        if (currentUsuarioId) {
            return currentUsuarioId;
        }
        
        // PRIMEIRO: Tentar obter do token JWT (mais confiável)
        const token = localStorage.getItem('token');
        if (token) {
            try {
                const parts = token.split('.');
                if (parts.length === 3) {
                    const payload = JSON.parse(atob(parts[1]));
                    // Buscando o ID do usuário
                    const usuarioId = payload.id || payload.userId || payload.user_id || payload.sub;
                    if (usuarioId && !isNaN(usuarioId)) {
                        const usuarioIdInt = parseInt(usuarioId);
                        currentUsuarioId = usuarioIdInt;
                        return usuarioIdInt;
                    }
                }
            } catch (jwtError) {
                console.warn('Erro ao decodificar JWT:', jwtError);
            }
        }

        // SEGUNDO: Tentar via API /usuarios/me (se disponível) - Assumindo que a rota retorna {id: ...}
        try {
            const userResponse = await makeAuthenticatedRequest(`${API_BASE_URL}/usuarios/me`);
            if (userResponse && userResponse.id) {
                currentUsuarioId = parseInt(userResponse.id);
                return currentUsuarioId;
            }
        } catch (error) {
            console.warn('Endpoint /usuarios/me não disponível:', error);
        }

        throw new Error('Não foi possível obter usuarioId');
        
    } catch (error) {
        console.error('Erro ao obter usuarioId:', error);
        throw error;
    }
}

async function makeAuthenticatedRequest(url, method = 'GET', body = null) {
    const token = localStorage.getItem('token');
    
    if (!token) {
        redirectToLogin();
        return null;
    }

    try {
        console.log(`Fazendo requisição ${method} para: ${url}`);
        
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
        
        console.log(`Resposta: ${response.status} ${response.statusText}`);

        if (!response.ok) {
            if (response.status === 403 || response.status === 401) {
                redirectToLogin();
                return null;
            }
            
            let errorMessage = `Erro ${response.status}: ${response.statusText}`;
            try {
                const errorData = await response.json();
                errorMessage = errorData.error || errorData.message || errorMessage;
            } catch (e) {
                // Ignorar erro de parse
            }
            
            throw new Error(errorMessage);
        }

        const result = await response.json();
        console.log('Dados recebidos da API:', result);
        return result;

    } catch (error) {
        console.error('Erro na requisição:', error);
        throw error;
    }
}

function redirectToLogin() {
    console.error('Redirecionando para login...');
    localStorage.clear();
    mostrarNotificacao('Sessão expirada. Redirecionando...', 'warning');
    setTimeout(() => {
        window.location.href = '/login/login/login.html';
    }, 2000);
}

// ==========================================
// CARREGAMENTO DE QUESTÕES - VERSÃO CORRIGIDA
// ==========================================

async function loadQuestions() {
    try {
        console.log('=== CARREGANDO QUESTÕES ===');
        
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('Token não encontrado');
        }

        // Fazer requisições para os endpoints corretos
        console.log('Fazendo requisições para API...');
        const questoesPromise = makeAuthenticatedRequest(`${API_BASE_URL}/questoes`);
        const alternativasPromise = makeAuthenticatedRequest(`${API_BASE_URL}/alternativas`);

        const [questoesData, alternativasData] = await Promise.all([questoesPromise, alternativasPromise]);

        console.log('=== DADOS RECEBIDOS DA API ===');
        console.log('Questões recebidas:', questoesData);
        console.log('Alternativas recebidas:', alternativasData);

        // VALIDAÇÃO MAIS ROBUSTA DOS DADOS
        if (!questoesData) {
            throw new Error('Resposta de questões é null ou undefined');
        }

        if (!alternativasData) {
            throw new Error('Resposta de alternativas é null ou undefined');
        }

        // Verificar se são arrays ou se estão dentro de uma propriedade
        let questoesArray = Array.isArray(questoesData) ? questoesData : 
                                questoesData.data ? questoesData.data :
                                questoesData.questoes ? questoesData.questoes : null;

        let alternativasArray = Array.isArray(alternativasData) ? alternativasData :
                                    alternativasData.data ? alternativasData.data :
                                    alternativasData.alternativas ? alternativasData.alternativas : null;

        console.log('Arrays extraídos:');
        console.log('- questoesArray:', questoesArray);
        console.log('- alternativasArray:', alternativasArray);

        if (!Array.isArray(questoesArray) || questoesArray.length === 0) {
            console.error('Questões inválidas ou vazias:', questoesArray);
            throw new Error('Nenhuma questão válida encontrada na resposta da API');
        }

        if (!Array.isArray(alternativasArray) || alternativasArray.length === 0) {
            console.error('Alternativas inválidas ou vazias:', alternativasArray);
            throw new Error('Nenhuma alternativa válida encontrada na resposta da API');
        }

        console.log(`Processando ${questoesArray.length} questões e ${alternativasArray.length} alternativas`);

        const questoesProcessadas = processarQuestoesDoBanco(questoesArray, alternativasArray);

        if (questoesProcessadas.length === 0) {
            console.error('Nenhuma questão foi processada com sucesso');
            throw new Error('Erro no processamento das questões - verifique estrutura dos dados');
        }

        questions = shuffleArray(questoesProcessadas).slice(0, 50);
        console.log(`✓ ${questions.length} questões selecionadas para o simulado`);
        
        return questions;
        
    } catch (error) {
        console.error('=== ERRO NO CARREGAMENTO ===');
        console.error('Erro detalhado:', error);
        console.error('Stack trace:', error.stack);
        throw error;
    }
}

function processarQuestoesDoBanco(questoes, alternativas) {
    console.log('=== PROCESSANDO QUESTÕES ===');
    console.log(`Processando ${questoes.length} questões e ${alternativas.length} alternativas`);
    
    // Log das primeiras entradas para debug
    console.log('Primeira questão (estrutura):', questoes[0]);
    console.log('Primeira alternativa (estrutura):', alternativas[0]);
    
    // Mapear todos os possíveis nomes de campos (flexibilidade)
    const mapearCamposQuestao = (questao) => {
        return {
            id: questao.id || questao.questao_id || questao.idQuestao,
            enunciado: questao.enunciado || questao.pergunta || questao.texto || questao.question,
            ativo: questao.ativo || questao.ativa || questao.status || 1,
            id_materia: questao.id_materia || questao.materia_id || questao.disciplina_id
        };
    };

    const mapearCamposAlternativa = (alternativa) => {
        return {
            id: alternativa.id || alternativa.alternativa_id || alternativa.idAlternativa,
            id_questao: alternativa.id_questao || alternativa.questao_id || alternativa.questaoId,
            texto: alternativa.alternativa_texto || alternativa.texto || alternativa.opcao || alternativa.alternativa,
            correta: alternativa.alternativa_correta || alternativa.correta || alternativa.is_correct || alternativa.correct,
            posicao: alternativa.posicao || alternativa.posicao_alternativa || alternativa.ordem || alternativa.position || 'A'
        };
    };
    
    // Agrupar alternativas por questão com mapeamento flexível
    const alternativasPorQuestao = new Map();
    
    alternativas.forEach((alt, index) => {
        try {
            const altMapeada = mapearCamposAlternativa(alt);
            console.log(`Alternativa ${index + 1} mapeada:`, altMapeada);
            
            const questaoId = altMapeada.id_questao;
            const textoAlternativa = altMapeada.texto;
            
            if (!questaoId || !textoAlternativa) {
                console.warn(`Alternativa ${index + 1} inválida - questaoId: ${questaoId}, texto: ${textoAlternativa}`);
                return;
            }
            
            const qId = parseInt(questaoId);
            if (isNaN(qId)) {
                console.warn(`ID de questão inválido: ${questaoId}`);
                return;
            }
            
            if (!alternativasPorQuestao.has(qId)) {
                alternativasPorQuestao.set(qId, []);
            }
            
            // Verificação mais flexível para campo "correta"
            const isCorreta = altMapeada.correta === 1 || 
                                 altMapeada.correta === '1' || 
                                 altMapeada.correta === true || 
                                 altMapeada.correta === 'true' ||
                                 altMapeada.correta === 'sim' ||
                                 altMapeada.correta === 'S';
            
            alternativasPorQuestao.get(qId).push({
                id: parseInt(altMapeada.id) || index,
                texto: String(textoAlternativa).trim(),
                correta: isCorreta,
                posicao: altMapeada.posicao || 'A'
            });
            
        } catch (error) {
            console.error(`Erro ao processar alternativa ${index + 1}:`, error, alt);
        }
    });
    
    console.log(`Alternativas agrupadas para ${alternativasPorQuestao.size} questões`);
    
    // Processar questões com mapeamento flexível
    const questoesValidas = [];
    
    questoes.forEach((questao, index) => {
        try {
            const questaoMapeada = mapearCamposQuestao(questao);
            console.log(`Questão ${index + 1} mapeada:`, questaoMapeada);
            
            const questaoId = parseInt(questaoMapeada.id);
            const enunciado = questaoMapeada.enunciado;
            
            if (isNaN(questaoId) || !enunciado) {
                console.warn(`Questão ${index + 1} inválida - ID: ${questaoMapeada.id}, enunciado: ${enunciado ? 'OK' : 'VAZIO'}`);
                return;
            }
            
            const alternativasQuestao = alternativasPorQuestao.get(questaoId);
            
            if (!alternativasQuestao || alternativasQuestao.length < 2) {
                console.warn(`Questão ${questaoId} tem apenas ${alternativasQuestao ? alternativasQuestao.length : 0} alternativas`);
                return;
            }
            
            // Verificar se tem exatamente uma alternativa correta
            const alternativasCorretas = alternativasQuestao.filter(alt => alt.correta);
            if (alternativasCorretas.length === 0) {
                console.warn(`Questão ${questaoId} não tem nenhuma alternativa correta`);
                if (alternativasQuestao.length > 0) {
                    alternativasQuestao[0].correta = true;
                    console.log(`Marcando primeira alternativa da questão ${questaoId} como correta`);
                }
            } else if (alternativasCorretas.length > 1) {
                console.warn(`Questão ${questaoId} tem ${alternativasCorretas.length} alternativas corretas - usando apenas a primeira`);
                alternativasQuestao.forEach((alt, i) => {
                    if (i > 0 && alt.correta) alt.correta = false;
                });
            }
            
            // Embaralhar alternativas mantendo IDs
            const alternativasEmbaralhadas = shuffleArray([...alternativasQuestao]);
            const indiceCorreto = alternativasEmbaralhadas.findIndex(alt => alt.correta);
            
            const questaoProcessada = {
                id: questaoId,
                subject: 'Geral',
                question: String(enunciado).trim(),
                options: alternativasEmbaralhadas.map(alt => alt.texto),
                correct: Math.max(0, indiceCorreto),
                alternativasIds: alternativasEmbaralhadas.map(alt => alt.id),
                alternativasCompletas: alternativasEmbaralhadas // NOVO: guardar alternativas completas
            };
            
            questoesValidas.push(questaoProcessada);
            console.log(`✓ Questão ${questaoId} processada - Opções: ${questaoProcessada.options.length}, Correta: ${questaoProcessada.correct}`);
            
        } catch (error) {
            console.error(`Erro fatal na questão ${index + 1}:`, error, questao);
        }
    });
    
    console.log(`=== RESULTADO DO PROCESSAMENTO ===`);
    console.log(`${questoesValidas.length} questões válidas de ${questoes.length} originais`);
    
    return questoesValidas;
}

// ==========================================
// SALVAR SIMULADO COMPLETO - VERSÃO CORRIGIDA
// ==========================================

async function salvarSimuladoCompleto(dadosSimulado) {
    console.log('=== SALVANDO SIMULADO ===');
    
    try {
        const usuarioId = await obterUsuarioIdAtual();
        console.log('Salvando para usuário:', usuarioId);
        
        // Salvar simulado principal
        const simuladoData = {
            id_usuario: usuarioId,
            data_realizacao: new Date().toISOString()
        };
        
        console.log('Salvando simulado:', simuladoData);
        
        // CORREÇÃO DO 404: Usando a rota padrão /simulados
        const simuladoResposta = await makeAuthenticatedRequest(
            `${API_BASE_URL}/simulados`, // CORREÇÃO CRÍTICA AQUI
            'POST', 
            simuladoData
        );
        
        if (!simuladoResposta || !simuladoResposta.id) {
            throw new Error('Falha ao salvar simulado');
        }
        
        const simuladoId = simuladoResposta.id;
        console.log(`✓ Simulado salvo com ID: ${simuladoId}`);
        
        // Salvar respostas usando alternativasCompletas
        console.log(`Salvando ${questions.length} respostas...`);
        let respostasSalvas = 0;
        
        for (let i = 0; i < questions.length; i++) {
            try {
                const questao = questions[i];
                const indiceResposta = userAnswers[i];
                
                if (indiceResposta === undefined) continue;
                
                // CORREÇÃO: Usar alternativasIds para pegar o ID correto
                const alternativaId = questao.alternativasIds ? 
                    questao.alternativasIds[indiceResposta] :
                    null;
                
                if (!alternativaId) {
                    console.warn(`Alternativa ID não encontrado para questão ${i + 1}`);
                    continue;
                }
                
                const respostaData = {
                    id_simulado: simuladoId,
                    id_questao: questao.id,
                    id_alternativa: alternativaId
                };
                
                const respostaResult = await makeAuthenticatedRequest(
                    `${API_BASE_URL}/simuladoRespostas`,
                    'POST', 
                    respostaData
                );
                
                if (respostaResult) {
                    respostasSalvas++;
                }
                
                await new Promise(resolve => setTimeout(resolve, 50));
                
            } catch (error) {
                console.error(`Erro ao salvar resposta ${i + 1}:`, error);
            }
        }
        
        console.log(`✓ ${respostasSalvas} respostas salvas`);
        
        try {
            localStorage.setItem('ultimo_simulado_concluido', JSON.stringify({
                simuladoId,
                timestamp: Date.now()
            }));
        } catch (error) {
            console.warn('Erro ao notificar conclusão:', error);
        }
        
        return {
            success: true,
            simuladoId,
            respostasSalvas,
            total: questions.length
        };
        
    } catch (error) {
        console.error('Erro ao salvar simulado:', error);
        throw error;
    }
}

// ==========================================
// FUNÇÕES DE INTERFACE
// ==========================================

async function finishQuiz() {
    console.log('=== FINALIZANDO SIMULADO ===');
    
    if (timerInterval) {
        clearInterval(timerInterval);
    }
    
    const stats = calculateStats();
    const tempoUtilizado = startTime ? Math.floor((Date.now() - startTime) / 1000) : 0;
    
    try {
        mostrarNotificacao('Salvando resultados...', 'info');
        
        const resultado = await salvarSimuladoCompleto({
            pontuacao: stats.score,
            percentual: parseFloat(stats.percentage),
            total_questoes: questions.length,
            tempo_utilizado: tempoUtilizado
        });
        
        if (resultado.success) {
            mostrarNotificacao(`Simulado salvo! ${resultado.respostasSalvas} respostas registradas`, 'success');
        }
        
    } catch (error) {
        console.error('Erro ao salvar:', error);
        mostrarNotificacao('Erro ao salvar: ' + error.message, 'error');
    }
    
    displayResults(stats, tempoUtilizado);
}

function calculateStats() {
    let correctAnswers = 0;
    let answeredQuestions = 0;
    let subjectStats = {};
    
    for (let i = 0; i < questions.length; i++) {
        const question = questions[i];
        const userAnswer = userAnswers[i];
        
        // Inicializar stats da matéria se não existir
        if (!subjectStats[question.subject]) {
            subjectStats[question.subject] = { correct: 0, total: 0 };
        }
        subjectStats[question.subject].total++;
        
        if (userAnswer !== undefined) {
            answeredQuestions++;
            if (userAnswer === question.correct) {
                correctAnswers++;
                subjectStats[question.subject].correct++;
            }
        }
    }
    
    const percentage = answeredQuestions > 0 ? ((correctAnswers / answeredQuestions) * 100).toFixed(1) : '0.0';
    
    return {
        score: correctAnswers,
        total: questions.length,
        answered: answeredQuestions,
        percentage: percentage,
        subjectStats: subjectStats
    };
}

function displayResults(stats, tempoUtilizado) {
    document.getElementById('quizContainer').style.display = 'none';
    const resultsScreen = document.getElementById('resultsScreen');
    resultsScreen.style.display = 'block';
    
    // Atualizar score circle
    const scoreCircle = document.getElementById('scoreCircle');
    document.getElementById('scoreText').textContent = `${stats.score}/${stats.total}`;
    
    const percentage = parseFloat(stats.percentage);
    document.getElementById('scorePercentage').textContent = `${percentage}%`;
    
    // Aplicar classe do círculo baseada na performance
    if (percentage >= 80) {
        scoreCircle.className = 'score-circle score-excellent';
    } else if (percentage >= 60) {
        scoreCircle.className = 'score-circle score-good';
    } else if (percentage >= 40) {
        scoreCircle.className = 'score-circle score-fair';
    } else {
        scoreCircle.className = 'score-circle score-poor';
    }
    
    // Atualizar título e mensagem
    const resultTitle = document.getElementById('resultTitle');
    const resultMessage = document.getElementById('resultMessage');
    
    if (percentage >= 80) {
        resultTitle.textContent = 'Excelente!';
        resultMessage.textContent = 'Parabéns! Você está muito bem preparado para a ETEC!';
    } else if (percentage >= 60) {
        resultTitle.textContent = 'Muito Bom!';
        resultMessage.textContent = 'Bom desempenho! Continue estudando para melhorar ainda mais.';
    } else if (percentage >= 40) {
        resultTitle.textContent = 'Razoável';
        resultMessage.textContent = 'Você está no caminho certo, mas precisa estudar um pouco mais.';
    } else {
        resultTitle.textContent = 'Continue Estudando';
        resultMessage.textContent = 'Não desista! Com mais dedicação você conseguirá melhores resultados.';
    }
    
    // Atualizar cards de estatísticas
    document.getElementById('correctAnswers').textContent = stats.score;
    document.getElementById('incorrectAnswers').textContent = stats.total - stats.score;
    document.getElementById('successRate').textContent = `${percentage}%`;
    
    const horas = Math.floor(tempoUtilizado / 3600);
    const minutos = Math.floor((tempoUtilizado % 3600) / 60);
    document.getElementById('timeUsed').textContent = `${horas}h ${minutos}m`;
    
    // Atualizar desempenho por matéria - ESTRUTURA EXATA DO DOCUMENT 9
    const subjectStatsElement = document.getElementById('subjectStats');
    if (subjectStatsElement && stats.subjectStats) {
        subjectStatsElement.innerHTML = '';
        
        Object.entries(stats.subjectStats).forEach(([subject, subjectData]) => {
            const subjectPercentage = Math.round((subjectData.correct / subjectData.total) * 100);
            const div = document.createElement('div');
            div.className = 'subject-item';
            div.innerHTML = `
                <span class="subject-name">${subject}</span>
                <div class="subject-score">
                    <span>${subjectData.correct}/${subjectData.total}</span>
                    <div class="score-bar">
                        <div class="score-fill" style="width: ${subjectPercentage}%"></div>
                    </div>
                    <span>${subjectPercentage}%</span>
                </div>
            `;
            subjectStatsElement.appendChild(div);
        });
    }
}

function nextQuestion() {
    if (currentQuestionIndex < questions.length - 1) {
        currentQuestionIndex++;
        showQuestion();
    }
}

function previousQuestion() {
    if (currentQuestionIndex > 0) {
        currentQuestionIndex--;
        showQuestion();
    }
}

function showQuestion() {
    const question = questions[currentQuestionIndex];
    const questionSection = document.getElementById('questionSection');
    
    let html = `
        <div class="question-content">
            <h3>Questão ${currentQuestionIndex + 1}</h3>
            <p class="question-text">${question.question}</p>
            <div class="options">
    `;
    
    question.options.forEach((option, index) => {
        const isSelected = userAnswers[currentQuestionIndex] === index;
        html += `
            <label class="option ${isSelected ? 'selected' : ''}">
                <input type="radio" name="question${currentQuestionIndex}" value="${index}" 
                       ${isSelected ? 'checked' : ''} onchange="selectAnswer(${index})">
                <span class="option-text">${option}</span>
            </label>
        `;
    });
    
    html += `</div></div>`;
    
    questionSection.innerHTML = html;
    updateProgress();
    updateNavigation();
}

function selectAnswer(optionIndex) {
    userAnswers[currentQuestionIndex] = optionIndex;
    console.log(`Resposta selecionada para questão ${currentQuestionIndex + 1}: opção ${optionIndex}`);
    
    const options = document.querySelectorAll('.option');
    options.forEach(option => option.classList.remove('selected'));
    options[optionIndex].classList.add('selected');
}

function updateProgress() {
    const progress = ((currentQuestionIndex + 1) / questions.length) * 100;
    const progressFill = document.getElementById('progressFill');
    const questionCounter = document.getElementById('questionCounter');
    
    if (progressFill) progressFill.style.width = `${progress}%`;
    if (questionCounter) questionCounter.textContent = `Questão ${currentQuestionIndex + 1} de ${questions.length}`;
}

function updateNavigation() {
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    
    if (prevBtn) prevBtn.disabled = currentQuestionIndex === 0;
    
    if (nextBtn) {
        if (currentQuestionIndex === questions.length - 1) {
            nextBtn.textContent = 'Finalizar';
            nextBtn.onclick = finishQuiz;
        } else {
            nextBtn.textContent = 'Próxima';
            nextBtn.onclick = nextQuestion;
        }
    }
}

function startTimer() {
    timerInterval = setInterval(() => {
        timeRemaining--;
        
        if (timeRemaining <= 0) {
            finishQuiz();
            return;
        }
        
        const hours = Math.floor(timeRemaining / 3600);
        const minutes = Math.floor((timeRemaining % 3600) / 60);
        const seconds = timeRemaining % 60;
        
        const timerElement = document.getElementById('timer');
        if (timerElement) {
            timerElement.textContent = 
                `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        }
    }, 1000);
}

function goToStart() {
    window.location.href = '/painel usuario/simulado/simulado.html';
}

function restartQuiz() {
    currentQuestionIndex = 0;
    userAnswers = {};
    timeRemaining = 4 * 60 * 60;
    simuladoIniciado = false;
    startTime = null;
    
    document.getElementById('resultsScreen').style.display = 'none';
    document.getElementById('loadingScreen').style.display = 'flex';
    
    initializeQuizWithRecovery();
}

function shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

function mostrarNotificacao(mensagem, tipo = 'info') {
    document.querySelectorAll('.simulado-notification').forEach(n => n.remove());
    
    const cores = {
        success: '#4CAF50',
        warning: '#FF9800', 
        error: '#F44336',
        info: '#2196F3'
    };
    
    const notification = document.createElement('div');
    notification.className = 'simulado-notification';
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${cores[tipo]};
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.2);
        z-index: 10000;
        max-width: 400px;
    `;
    
    notification.textContent = mensagem;
    document.body.appendChild(notification);
    
    setTimeout(() => notification.remove(), 4000);
}

// Função para recuperar progresso se a página foi recarregada
function recuperarProgressoTemporario() {
    try {
        const progressData = localStorage.getItem('simulado_progress_temp');
        if (progressData) {
            const data = JSON.parse(progressData);
            const tempoDecorrido = Date.now() - data.timestamp;
            
            if (tempoDecorrido < 5 * 60 * 1000 && data.questionsCount > 0) {
                const recuperar = confirm(
                    `Encontramos um simulado em progresso iniciado há ${Math.floor(tempoDecorrido / 1000 / 60)} minuto(s). ` +
                    `Você estava na questão ${data.currentIndex + 1} de ${data.questionsCount}. ` +
                    `Deseja continuar de onde parou?`
                );
                
                if (recuperar) {
                    return data;
                }
            }
            
            localStorage.removeItem('simulado_progress_temp');
        }
    } catch (error) {
        console.warn('Erro ao recuperar progresso:', error);
        localStorage.removeItem('simulado_progress_temp');
    }
    
    return null;
}

function aplicarProgressoRecuperado(progressData) {
    try {
        currentQuestionIndex = progressData.currentIndex || 0;
        userAnswers = progressData.answers || {};
        timeRemaining = progressData.timeRemaining || (4 * 60 * 60);
        startTime = progressData.startTime || Date.now();
        
        mostrarNotificacao('Progresso recuperado com sucesso!', 'success');
        console.log('Progresso recuperado:', progressData);
        
        return true;
    } catch (error) {
        console.error('Erro ao aplicar progresso recuperado:', error);
        mostrarNotificacao('Erro ao recuperar progresso anterior', 'warning');
        return false;
    }
}

// ==========================================
// INICIALIZAÇÃO COM RECUPERAÇÃO
// ==========================================

async function initializeQuizWithRecovery() {
    console.log('=== INICIALIZANDO SIMULADO COM RECUPERAÇÃO ===');
    
    const quizContainer = document.getElementById('quizContainer');
    if (!quizContainer) {
        console.warn('Simulado não inicializado: Elementos HTML do quiz não encontrados.');
        return; 
    }
    
    try {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('Token não encontrado');
        }
        
        document.getElementById('loadingScreen').style.display = 'flex';
        document.getElementById('errorScreen').style.display = 'none';
        document.getElementById('quizContainer').style.display = 'none';
        document.getElementById('resultsScreen').style.display = 'none';
        
        // Verificar recuperação de progresso
        const progressoAnterior = recuperarProgressoTemporario();
        
        await loadQuestions();
        
        if (questions.length === 0) {
            throw new Error('Nenhuma questão carregada');
        }
        
        // Aplicar progresso recuperado se disponível
        if (progressoAnterior && questions.length === progressoAnterior.questionsCount) {
            aplicarProgressoRecuperado(progressoAnterior);
        } else {
            // Inicialização normal
            currentQuestionIndex = 0;
            userAnswers = {};
            startTime = Date.now();
        }
        
        simuladoIniciado = true;
        
        document.getElementById('loadingScreen').style.display = 'none';
        document.getElementById('quizContainer').style.display = 'block';
        
        showQuestion();
        startTimer();
        
        console.log('✓ Simulado inicializado');
        mostrarNotificacao(`Simulado iniciado com ${questions.length} questões!`, 'success');
        
    } catch (error) {
        console.error('Erro na inicialização:', error);
        
        document.getElementById('loadingScreen').style.display = 'none';
        document.getElementById('quizContainer').style.display = 'none';
        document.getElementById('errorScreen').style.display = 'block';
        
        const errorMessage = document.getElementById('errorMessage');
        if (errorMessage) {
            errorMessage.textContent = error.message;
        }
        
        mostrarNotificacao('Erro: ' + error.message, 'error');
    }
}

// Função para forçar reinício
function forcarReinicio() {
    localStorage.removeItem('simulado_progress_temp');
    window.location.reload();
}

// Expor funções
window.initializeQuiz = initializeQuizWithRecovery;
window.forcarReinicio = forcarReinicio;

// ==========================================
// INICIALIZAÇÃO DA PÁGINA
// ==========================================

document.addEventListener('DOMContentLoaded', function() {
    console.log('=== SIMULADO CARREGADO ===');
    
    if (!document.querySelector('#simulado-styles')) {
        const style = document.createElement('style');
        style.id = 'simulado-styles';
        style.textContent = `
            .option {
                cursor: pointer;
                transition: all 0.2s ease;
                padding: 12px;
                margin: 8px 0;
                border: 2px solid #e0e0e0;
                border-radius: 8px;
                background: white;
                display: block;
            }
            
            .option:hover {
                background-color: #f5f5f5;
                border-color: #ccc;
            }
            
            .option.selected {
                background-color: #e3f2fd;
                border-color: #2196f3;
                color: #1976d2;
            }
            
            .option input[type="radio"] {
                margin-right: 10px;
            }
            
            .question-content {
                padding: 20px;
            }
            
            .question-text {
                font-size: 18px;
                line-height: 1.6;
                margin-bottom: 20px;
                color: #333;
            }
        `;
        document.head.appendChild(style);
    }
    
    // Verificar elementos necessários
    const requiredElements = [
        'loadingScreen', 'errorScreen', 'quizContainer', 'resultsScreen'
    ];
    
    const missingElements = requiredElements.filter(id => !document.getElementById(id));
    
    if (missingElements.length > 0) {
        console.warn('Elementos HTML do quiz ausentes:', missingElements);
        return; 
    }
    
    // Adicionar botões de debug se necessário
    if (window.location.search.includes('debug=true')) {
        const debugContainer = document.createElement('div');
        debugContainer.style.cssText = `
            position: fixed;
            bottom: 20px;
            left: 20px;
            z-index: 9999;
            display: flex;
            flex-direction: column;
            gap: 10px;
        `;
        
        const debugButton = document.createElement('button');
        debugButton.textContent = 'Debug Questões';
        debugButton.style.cssText = `
            background: #FF5722;
            color: white;
            border: none;
            padding: 10px 15px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 12px;
        `;
        debugButton.onclick = () => {
            console.log('=== DEBUG SIMULADO ===');
            console.log('Questions loaded:', questions.length);
            console.log('Current question index:', currentQuestionIndex);
            console.log('User answers:', userAnswers);
            console.log('Timer remaining:', timeRemaining);
            console.log('Token exists:', !!localStorage.getItem('token'));
            
            if (questions.length > 0) {
                console.log('Sample question:', questions[0]);
            }
        };
        
        const reloadButton = document.createElement('button');
        reloadButton.textContent = 'Recarregar';
        reloadButton.style.cssText = `
            background: #2196F3;
            color: white;
            border: none;
            padding: 10px 15px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 12px;
        `;
        reloadButton.onclick = () => window.location.reload();
        
        const testApiButton = document.createElement('button');
        testApiButton.textContent = 'Testar API';
        testApiButton.style.cssText = `
            background: #4CAF50;
            color: white;
            border: none;
            padding: 10px 15px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 12px;
        `;
        testApiButton.onclick = async () => {
            try {
                console.log('Testando API...');
                const questoesTest = await makeAuthenticatedRequest(`${API_BASE_URL}/questoes`);
                console.log('Teste questões:', questoesTest);
                const alternativasTest = await makeAuthenticatedRequest(`${API_BASE_URL}/alternativas`);
                console.log('Teste alternativas:', alternativasTest);
                mostrarNotificacao('Teste de API concluído - veja o console', 'info');
            } catch (error) {
                console.error('Erro no teste:', error);
                mostrarNotificacao('Erro: ' + error.message, 'error');
            }
        };
        
        debugContainer.appendChild(debugButton);
        debugContainer.appendChild(reloadButton);
        debugContainer.appendChild(testApiButton);
        document.body.appendChild(debugContainer);
    }
    
    setTimeout(() => initializeQuizWithRecovery(), 1000);
});

// Função de limpeza ao sair
window.addEventListener('beforeunload', function() {
    if (timerInterval) {
        clearInterval(timerInterval);
    }
    
    // Salvar progresso temporário se houver respostas
    if (Object.keys(userAnswers).length > 0 && simuladoIniciado) {
        try {
            const progressData = {
                currentIndex: currentQuestionIndex,
                answers: userAnswers,
                timeRemaining: timeRemaining,
                startTime: startTime,
                questionsCount: questions.length,
                timestamp: Date.now()
            };
            localStorage.setItem('simulado_progress_temp', JSON.stringify(progressData));
        } catch (error) {
            console.warn('Erro ao salvar progresso:', error);
        }
    }
});

console.log('simulado-prova.js - VERSÃO OTIMIZADA - carregado');