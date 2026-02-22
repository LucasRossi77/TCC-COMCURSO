// =================================================================
// 1. CONFIGURAÇÕES GLOBAIS E FUNÇÕES DE AUTENTICAÇÃO
// =================================================================
const API_BASE_URL = 'http://localhost:3000/api/usuarios'; // Endpoint ajustado

let userData = {}; 
let isEditing = false; // Variável de estado
let selectedIconClass = 'fas fa-user'; 
let currentUserId = null; 

// Obtém o token (seja 'token' ou 'authToken')
function getAuthToken() {
    return localStorage.getItem('token') || localStorage.getItem('authToken'); 
}

// *** FUNÇÃO ROBUSTA: Obtém o ID do usuário decodificando o Token ***
async function getUserIdFromToken() {
    if (currentUserId) return currentUserId;
    
    const token = getAuthToken(); 
    if (!token) return null;

    try {
        const parts = token.split('.');
        if (parts.length !== 3) throw new Error('Token inválido.');

        const payload = JSON.parse(atob(parts[1]));
        // Busca o ID em várias propriedades comuns
        const userId = payload.id || payload.userId || payload.user_id || payload.sub; 

        if (userId && !isNaN(userId)) {
            currentUserId = parseInt(userId);
            return currentUserId;
        }
    } catch (e) {
        console.error('Falha ao decodificar token para obter User ID:', e.message);
        // Limpa tokens se a decodificação falhar
        localStorage.removeItem('token');
        localStorage.removeItem('authToken');
    }
    
    return null;
}

// =================================================================
// 2. FUNÇÕES DE UTILIDADE (Removidas as funções de CPF)
// =================================================================
// As funções formatarCPF, aplicarMascaraCPF e validarCPF foram removidas,
// pois o campo CPF foi retirado do escopo de gerenciamento.

// =================================================================
// 3. FUNÇÕES DE FORMULÁRIO (Preencher e Editar)
// =================================================================

function preencherFormularioComDados() {
    // Busca os elementos input (IDs: nome, email, senha)
    const nomeInput = document.getElementById('nome');
    const cpfInput = document.getElementById('cpf'); // **ATENÇÃO: Este campo ainda existe no HTML, mas será ignorado no preenchimento/salvamento**
    const emailInput = document.getElementById('email');
    const senhaInput = document.getElementById('senha');
    const selectedIconElement = document.getElementById('selectedIcon');

    if (!userData || Object.keys(userData).length === 0) {
        if (nomeInput) nomeInput.value = 'Nome do Usuário';
        if (cpfInput) cpfInput.value = '000.000.000-00'; // Mantém o placeholder original do HTML
        if (emailInput) emailInput.value = 'email@exemplo.com';
        if (senhaInput) senhaInput.value = '********';
        if (selectedIconElement) selectedIconElement.className = 'fas fa-user';
        return;
    }
    
    // Preenche os campos do formulário com os dados da API
    if (nomeInput) nomeInput.value = userData.nome || '';
    if (cpfInput) cpfInput.value = userData.cpf || '000.000.000-00'; // Se o backend retornar, usa, senão, o placeholder.
    if (emailInput) emailInput.value = userData.email || '';
    if (senhaInput) senhaInput.value = '********'; // Mantém o placeholder da senha
    
    const iconClass = userData.foto || userData.avatar || 'fas fa-user';
    if (selectedIconElement) {
        selectedIconElement.className = iconClass;
    }
    selectedIconClass = iconClass;
}

// *** FUNÇÃO CRÍTICA: Alterna o estado de Edição ***
function toggleEditar() {
    isEditing = !isEditing;

    // Mapeamento dos botões (IDs necessários no seu HTML)
    const editBtn = document.getElementById('editBtn');
    const btnGroup = document.getElementById('btnGroup'); // Grupo Salvar/Cancelar
    const returnBtn = document.querySelector('.btn-dark'); // Botão Voltar

    // Todos os campos de input do formulário (incluindo o CPF que agora ignoraremos)
    const inputs = document.querySelectorAll('form input');

    if (isEditing) {
        // --- MODO EDIÇÃO ---
        inputs.forEach(input => {
            // Habilita todos, exceto o CPF, que você deseja desabilitar permanentemente,
            // ou se quiser desabilitar o CPF, descomente a linha abaixo:
            if (input.id !== 'cpf') {
                input.disabled = false;
            }
        }); 
        
        // Limpa o campo de senha (para o usuário saber que pode digitar a nova senha)
        const senhaInput = document.getElementById('senha');
        if (senhaInput) senhaInput.value = '';

        // Alterna a visibilidade dos botões
        if (editBtn) editBtn.style.display = 'none';
        if (returnBtn) returnBtn.style.display = 'none'; 
        if (btnGroup) btnGroup.style.display = 'flex'; 
    } else {
        // --- MODO VISUALIZAÇÃO ---
        // Volta a desabilitar todos os campos editáveis
        inputs.forEach(input => {
            if (input.id !== 'cpf') {
                input.disabled = true;
            }
        });

        // Alterna a visibilidade dos botões
        if (editBtn) editBtn.style.display = 'inline-flex'; 
        if (returnBtn) returnBtn.style.display = 'inline-flex'; 
        if (btnGroup) btnGroup.style.display = 'none'; 

        // Recarrega os dados originais (isso sobrescreve qualquer alteração de formulário não salva)
        preencherFormularioComDados(); 
    }
}


// =================================================================
// 4. FUNÇÕES DE REQUISIÇÃO À API (GET e PUT)
// =================================================================

// Função para buscar dados do usuário logado (GET /api/usuarios/:id)
async function buscarDadosDaAPI() {
    const token = getAuthToken();
    const userId = await getUserIdFromToken(); 

    if (!token || !userId) {
        console.error('ERRO DE AUTENTICAÇÃO: Token ou ID do usuário ausente.');
        return false;
    }

    try {
        const url = `${API_BASE_URL}/${userId}`; 
        
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Authorization': token, 
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            if (response.status === 403 || response.status === 401) {
                console.error('ERRO 401/403: Token rejeitado pelo servidor.');
                localStorage.removeItem('token');
                localStorage.removeItem('authToken');
                return false;
            }
            throw new Error(`Erro ${response.status}: ${errorData.message || response.statusText}`);
        }

        const responseData = await response.json();
        // Ajusta a forma como você espera os dados do usuário (mantendo a flexibilidade)
        userData = responseData.usuario || responseData.user || {}; 
        
        return Object.keys(userData).length > 0;
        
    } catch (error) {
        console.error('Erro ao carregar dados do usuário:', error);
        return false;
    }
}

// Função para salvar alterações na API (PUT /api/usuarios/:id)
async function salvarAlteracoes(event) {
    if (event && event.preventDefault) {
        event.preventDefault(); 
    }
    
    const nome = document.getElementById('nome').value;
    const email = document.getElementById('email').value;
    const senha = document.getElementById('senha').value;
    // CPF é ignorado no salvamento

    const userId = await getUserIdFromToken();
    const token = getAuthToken();

    if (!token || !userId) {
        alert('Sessão expirada. Por favor, faça login novamente.');
        return;
    }
    
    // --- Validação (Apenas Nome e Email) ---
    if (!nome.trim() || !email.trim()) { 
        alert('Por favor, preencha Nome e Email!'); return;
    }

    // --- Preparar os dados para o envio ---
    const dadosParaAtualizar = {
        nome: nome,
        email: email,
        foto: selectedIconClass, // Atualiza o ícone
        // Envia a senha APENAS se o valor no campo não for vazio e for diferente do placeholder '********'
        senha: senha.trim() !== '' && senha.trim() !== '********' ? senha : undefined, 
    };
    
    const saveButton = document.querySelector('#btnGroup .btn-success');
    const originalContent = saveButton.innerHTML;
    
    try {
        saveButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Salvando...';
        saveButton.disabled = true;

        const url = `${API_BASE_URL}/${userId}`; 
        const response = await fetch(url, {
            method: 'PUT',
            headers: {
                'Authorization': token,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(dadosParaAtualizar)
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.message || `Erro ${response.status}: ${response.statusText}`);
        }
        
        // SUCESSO: ATUALIZA O ESTADO LOCAL DO USUÁRIO com os dados enviados (exceto a senha)
        Object.assign(userData, {
            nome: nome,
            email: email,
            foto: selectedIconClass,
            // Não atualiza 'userData.cpf' para refletir a mudança de que ele não é editável
        }); 
        
        preencherFormularioComDados();

        saveButton.innerHTML = '<i class="fas fa-check"></i> Salvo!';
        
        setTimeout(() => {
            saveButton.innerHTML = originalContent;
            toggleEditar(); // Volta para o modo de visualização
        }, 1500);

    } catch (error) {
        console.error('Erro ao salvar alterações:', error);
        alert(`Falha ao salvar: ${error.message}`);
        
        saveButton.innerHTML = originalContent;
        saveButton.disabled = false;
    }
}

// =================================================================
// 5. FUNÇÕES DE ÍCONE (Modal) - Implementações necessárias
// =================================================================
const iconModal = document.getElementById("iconModal");
const avatarDisplay = document.getElementById("avatarDisplay");

function abrirModalIcone() {
    iconModal.style.display = "block";
    // Garante que o ícone selecionado na modal seja o atual ou o temporário
    const tempIcon = document.querySelector('.icon-grid .icon-option i');
    if (tempIcon) {
        tempIcon.className = selectedIconClass;
    }
}

function fecharModalIcone() {
    iconModal.style.display = "none";
    // Reseta o ícone temporário na modal para o ícone atualmente selecionado/salvo
    const selectedInModal = document.querySelector('.icon-grid .icon-option i');
    if (selectedInModal) {
        selectedInModal.className = selectedIconClass;
    }
}

function selecionarIcone(iconClass) {
    selectedIconClass = iconClass;
    // Atualiza visualmente na modal
    document.querySelectorAll('.icon-grid .icon-option i').forEach(icon => {
        icon.className = 'fas fa-circle-notch fa-spin'; // Limpa visualmente
    });
    const selectedOptionElement = document.querySelector(`.icon-grid [onclick*="${iconClass}"] i`);
    if (selectedOptionElement) {
        selectedOptionElement.className = iconClass; // Aplica a classe do ícone selecionado
    }
}

function confirmarSelecaoIcone() {
    // Atualiza o ícone principal na página de perfil
    document.getElementById('selectedIcon').className = selectedIconClass;
    
    // Se estiver em modo de edição, o ícone será salvo no próximo clique em "Salvar"
    // Se não estiver editando, é bom forçar a edição ou salvar imediatamente.
    if (!isEditing) {
        // Se não está editando, ativamos o modo edição para forçar o salvamento subsequente
        // ou simplesmente atualizamos os dados locais e deixamos para o usuário salvar
        userData.foto = selectedIconClass; 
    }
    
    fecharModalIcone();
}

// Fecha a modal se o usuário clicar fora dela
window.onclick = function (event) {
    if (event.target == iconModal) {
        fecharModalIcone();
    }
}


// =================================================================
// 6. INICIALIZAÇÃO E OUTRAS FUNÇÕES
// =================================================================

async function carregarTudo() {
    // 1. Tenta buscar os dados da API
    await buscarDadosDaAPI();
    
    // 2. Preenche o formulário (com dados reais ou placeholders)
    preencherFormularioComDados();
    
    // 3. Desabilita todos os campos editáveis no início
    const inputs = document.querySelectorAll('form input');
    inputs.forEach(input => {
        // Deixa o CPF desabilitado permanentemente, pois não será mais gerenciado
        if (input.id !== 'cpf') {
            input.disabled = true;
        } else {
            input.disabled = true; // Garante que o CPF fique desabilitado
        }
    });
    
    // 4. Configura os botões
    const form = document.querySelector('form');
    const btnGroup = document.getElementById('btnGroup'); 
    const editBtn = document.getElementById('editBtn');
    const cancelButton = document.getElementById('cancelBtn');
    const saveButton = document.getElementById('saveBtn');
    
    // Listener para o FORMULARIO (para submissão via Enter)
    if (form) {
        form.removeEventListener('submit', salvarAlteracoes);
        form.addEventListener('submit', salvarAlteracoes);
    }
    
    // Listener para o botão EDITAR
    if (editBtn) {
        editBtn.removeEventListener('click', toggleEditar);
        editBtn.addEventListener('click', toggleEditar);
    }

    // Listener para o botão CANCELAR 
    if (cancelButton) {
        cancelButton.removeEventListener('click', toggleEditar);
        cancelButton.addEventListener('click', toggleEditar);
    }

    // Listener para o botão SALVAR 
    if (saveButton) {
        saveButton.removeEventListener('click', salvarAlteracoes);
        saveButton.addEventListener('click', salvarAlteracoes);
    }

    // Configuração inicial dos botões (Esconde Salvar/Cancelar e mostra Editar/Voltar)
    if (editBtn) editBtn.style.display = 'inline-flex';
    if (btnGroup) btnGroup.style.display = 'none'; // O grupo de Salvar/Cancelar deve começar escondido
    
    // O botão "Voltar" (se houver)
    const returnBtn = document.querySelector('.btn-dark'); 
    if (returnBtn) returnBtn.style.display = 'inline-flex';
}

// *** Chamada principal após o DOM estar pronto ***
document.addEventListener('DOMContentLoaded', () => {
    carregarTudo();
});
// *** Funções de Navegação (Deve ser copiado do seu script-usuario.js original) ***
// Você deve garantir que a funcionalidade de navegação lateral (toggle e overlay) esteja presente aqui ou no seu script-usuario.js
const navToggle = document.getElementById('nav-toggle');
const navMenu = document.querySelector('.nav__menu');
const navOverlay = document.getElementById('nav-overlay');

if (navToggle && navOverlay) {
    navToggle.addEventListener('click', () => {
        const navbar = document.getElementById('navbar');
        const navOverlay = document.getElementById('nav-overlay');
        navbar.classList.toggle('show-menu');
        navOverlay.classList.toggle('show-overlay');
    });

    navOverlay.addEventListener('click', () => {
        const navbar = document.getElementById('navbar');
        const navOverlay = document.getElementById('nav-overlay');
        navbar.classList.remove('show-menu');
        navOverlay.classList.remove('show-overlay');
    });
}