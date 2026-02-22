// ==========================================
// CONFIGURAÇÕES E UTILS
// ==========================================
const API_BASE_URL = 'http://localhost:3000/api'; 
const ALTERNATIVAS_URL = `${API_BASE_URL}/alternativas`;
const SIMULADO_RESPOSTA_URL = `${API_BASE_URL}/simuladoResposta`;

let currentUserId = null; 

function getAuthToken() {
    return localStorage.getItem('token') || localStorage.getItem('authToken'); 
}

async function obterUserIdAtual() {
    if (currentUserId) return currentUserId;
    
    const token = getAuthToken();
    if (!token) throw new Error('Token não encontrado');

    try {
        const parts = token.split('.');
        if (parts.length === 3) {
            const payload = JSON.parse(atob(parts[1]));
            
            const userId = payload.id || payload.userId || payload.user_id || payload.sub;
            if (userId && !isNaN(userId)) {
                currentUserId = parseInt(userId);
                return currentUserId;
            }
        }
    } catch (jwtError) {
        console.warn('Erro ao decodificar JWT.', jwtError);
    }
    throw new Error('Não foi possível obter userId do token');
}

async function makeAuthenticatedRequest(url, method = 'GET', body = null) {
    const token = getAuthToken();
    if (!token) {
        console.error('Token não encontrado - Acesso negado.');
        return []; 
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
            console.error(`Erro na API: ${response.status} ao acessar ${url}`);
            return [];
        }

        const result = await response.json();
        return result.usuarios || result.data || result; 

    } catch (error) {
        console.error('Erro na requisição:', error);
        return [];
    }
}

function normalizeArrayResponse(response) {
    if (Array.isArray(response)) return response;
    if (response && response.data && Array.isArray(response.data)) return response.data;
    if (response && response.rows && Array.isArray(response.rows)) return response.rows;
    return [];
}


/**
 * Calcula as estatísticas principais a partir das respostas e alternativas.
 */
function calculateStatsFromResponses(respostas, alternativas) {
    if (!respostas || respostas.length === 0 || !alternativas || alternativas.length === 0) {
        return {
            questoesResolvidas: '0',
            taxaAcerto: '0%',
            mediaErros: '0%'
        };
    }

    // 1. Mapear Alternativas Corretas
    const alternativasCorretas = new Map();
    alternativas.forEach(alt => {
        const valorCorreto = alt.alternativa_correta;
        const isCorreta = valorCorreto === 1 || valorCorreto === '1' || valorCorreto === true;
        if (isCorreta) {
            alternativasCorretas.set(parseInt(alt.id_questao || alt.idQuestao), parseInt(alt.id));
        }
    });

    // 2. Processar Respostas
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

    // 3. Calcular Métricas Finais
    const taxaAcertoDecimal = totalQuestoes > 0 ? (totalAcertos / totalQuestoes) : 0;
    const mediaErrosDecimal = totalQuestoes > 0 ? (1 - taxaAcertoDecimal) : 0;

    return {
        questoesResolvidas: totalQuestoes.toLocaleString('pt-BR'), 
        taxaAcerto: `${(taxaAcertoDecimal * 100).toFixed(0)}%`, 
        mediaErros: `${(mediaErrosDecimal * 100).toFixed(0)}%`
    };
}


/**
 * BUSCA AS ESTATÍSTICAS DO USUÁRIO - SOLUÇÃO DEFINITIVA
 * Busca TODAS as respostas e filtra pelo userId no FRONT
 */
async function fetchUserStats(userId) {
    try {
        console.log('🔍 Buscando estatísticas para userId:', userId);

        // 1. BUSCAR TODAS AS RESPOSTAS DE SIMULADOS
        const respostasRaw = await makeAuthenticatedRequest(SIMULADO_RESPOSTA_URL);
        const todasRespostas = normalizeArrayResponse(respostasRaw);
        
        console.log('📊 Total de respostas no sistema:', todasRespostas.length);
        
        if (todasRespostas.length === 0) {
            console.warn('⚠️ Nenhuma resposta encontrada no sistema');
            return calculateStatsFromResponses([], []);
        }

        // 2. FILTRAR RESPOSTAS DO USUÁRIO ATUAL
        // Testa diferentes campos possíveis para id_usuario
        const respostasDoUsuario = todasRespostas.filter(r => {
            const userIdResposta = parseInt(r.id_usuario || r.idUsuario || r.userId || r.user_id);
            return userIdResposta === userId;
        });
        
        console.log('✅ Respostas do usuário:', respostasDoUsuario.length);
        console.log('📝 Exemplo de resposta:', respostasDoUsuario[0]);

        if (respostasDoUsuario.length === 0) {
            console.warn('⚠️ Nenhuma resposta encontrada para este usuário');
            console.log('🔍 Estrutura da primeira resposta:', todasRespostas[0]);
            return calculateStatsFromResponses([], []);
        }

        // 3. BUSCAR ALTERNATIVAS (GABARITO)
        const alternativasRaw = await makeAuthenticatedRequest(ALTERNATIVAS_URL);
        const alternativas = normalizeArrayResponse(alternativasRaw);
        
        console.log('📝 Alternativas carregadas:', alternativas.length);

        // 4. CALCULAR ESTATÍSTICAS
        const stats = calculateStatsFromResponses(respostasDoUsuario, alternativas);
        console.log('📈 Estatísticas calculadas:', stats);
        
        return stats;

    } catch (error) {
        console.error(`❌ Erro fatal ao buscar estatísticas:`, error);
        return calculateStatsFromResponses([], []); 
    }
}

/**
 * ATUALIZA OS CARDS NO HTML.
 */
function renderStats(stats) {
    const defaultStats = {
        questoesResolvidas: '0',
        taxaAcerto: '0%',
        mediaErros: '0%' 
    };
    const finalStats = stats || defaultStats;

    const isInitialLoad = (stats === null || stats === undefined);

    document.getElementById('questoes-resolvidas').textContent = isInitialLoad ? '...' : finalStats.questoesResolvidas;
    document.getElementById('taxa-acerto').textContent = isInitialLoad ? '...' : finalStats.taxaAcerto;
    document.getElementById('media-erros').textContent = isInitialLoad ? '...' : finalStats.mediaErros;
}


// ==========================================
// FUNÇÕES DE INTERFACE (Menu e Carousel)
// ==========================================

// Carousel functionality
let currentSlide = 0;
const slides = document.querySelectorAll('.carousel-slide');
const dots = document.querySelectorAll('.carousel-dot');

function goToSlide(slideIndex) {
    if (slides.length === 0) return;
    slides[currentSlide]?.classList.remove('active');
    dots[currentSlide]?.classList.remove('active');
    
    currentSlide = slideIndex;
    
    slides[currentSlide]?.classList.add('active');
    dots[currentSlide]?.classList.add('active');
}

function nextSlide() {
    if (slides.length === 0) return;
    const nextIndex = (currentSlide + 1) % slides.length;
    goToSlide(nextIndex);
}

if (slides.length > 0) {
    setInterval(nextSlide, 5000);
}


// Mobile navigation functionality
const navToggle = document.getElementById('nav-toggle');
const navbar = document.getElementById('navbar');
const navOverlay = document.getElementById('nav-overlay');

function toggleNav() {
    if (navbar && navToggle && navOverlay) {
        navbar.classList.toggle('nav-expanded');
        navToggle.classList.toggle('active');
        navOverlay.classList.toggle('active');
    }
}

if(navToggle) navToggle.addEventListener('click', toggleNav);

if(navOverlay) navOverlay.addEventListener('click', () => {
    if (navbar && navToggle && navOverlay) {
        navbar.classList.remove('nav-expanded');
        navToggle.classList.remove('active');
        navOverlay.classList.remove('active');
    }
});

document.querySelectorAll('.nav__link').forEach(link => {
    link.addEventListener('click', () => {
        if (window.innerWidth <= 768 && navbar && navToggle && navOverlay) {
            navbar.classList.remove('nav-expanded');
            navToggle.classList.remove('active');
            navOverlay.classList.remove('active');
        }
    });
});

window.addEventListener('resize', () => {
    if (window.innerWidth > 768 && navbar && navToggle && navOverlay) {
        navbar.classList.remove('nav-expanded');
        navToggle.classList.remove('active');
        navOverlay.classList.remove('active');
    }
});


// ==========================================
// INICIALIZAÇÃO DA PÁGINA
// ==========================================
document.addEventListener('DOMContentLoaded', async function () {
    console.log('🚀 Iniciando painel do usuário...');
    
    const token = getAuthToken();
    try {
        currentUserId = await obterUserIdAtual();
        console.log('👤 UserId obtido:', currentUserId);
    } catch (e) {
        console.error('❌', e.message);
        currentUserId = null;
    }

    renderStats(null); 

    if (!currentUserId) {
        console.warn("⚠️ ID do usuário não encontrado. Exibindo dados zerados.");
        renderStats(calculateStatsFromResponses([], [])); 
        return;
    }

    const stats = await fetchUserStats(currentUserId);
    renderStats(stats);
    console.log('✅ Painel carregado com sucesso!');
});