// Elementos do DOM
const searchInput = document.getElementById('searchInput');
const searchButton = document.getElementById('searchButton');
const noResults = document.getElementById('noResults');
const searchView = document.getElementById('searchView');
const profileView = document.getElementById('profileView');
const backButton = document.getElementById('backButton');
const deleteModal = document.getElementById('deleteModal');
const deleteUserBtn = document.getElementById('deleteUserBtn');
const cancelDelete = document.getElementById('cancelDelete');
const confirmDelete = document.getElementById('confirmDelete');
const usuariosContainer = document.getElementById('usuariosContainer');

// Elementos do perfil
const profileName = document.getElementById('profileName');
const profileFullName = document.getElementById('profileFullName');
const profileEmail = document.getElementById('profileEmail');
const profileBirth = document.getElementById('profileBirth');
const profilePassword = document.getElementById('profilePassword');

// Elementos de data de cadastro e nível de acesso
const profileCreatedAt = document.getElementById('profileCreatedAt');
const profileAccessLevel = document.getElementById('profileAccessLevel');

let currentUser = null;
let passwordVisible = false;
let allUsers = [];

// URL base da API
const API_BASE_URL = 'http://localhost:3000/api';

// Função para fazer requisições à API
async function apiRequest(endpoint, options = {}) {
    try {
        // Lógica para obter o token, como no seu exemplo de Disciplinas
        const token = localStorage.getItem('token') || sessionStorage.getItem('token');

        const defaultOptions = {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': token || '' // Garante que 'Authorization' sempre exista
            }
        };

        // Garantindo que o endpoint comece com '/'
        const finalEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
        const url = `${API_BASE_URL}${finalEndpoint}`;
        
        const response = await fetch(url, { ...defaultOptions, ...options });
        const data = await response.json();

        if (!response.ok) {
            // Tratar erro de token não encontrado/expirado (como o seu log mostra)
            if (response.status === 401 || response.status === 403) {
                alert('Sua sessão expirou ou o acesso foi negado. Por favor, faça login novamente.');
                localStorage.removeItem('token');
                sessionStorage.removeItem('token');
                window.location.href = '/login'; // Redireciona para a página de login
            }
            throw new Error(data.error || `Erro na requisição para ${endpoint}`);
        }

        return data;
    } catch (error) {
        console.error('Erro na API:', error);
        throw error;
    }
}

// Função para carregar todos os usuários
async function loadUsers() {
    try {
        // CORRIGIDO: Usando /usuarios
        const response = await apiRequest('/usuarios');

        if (response.success) {
            allUsers = response.usuarios;
            renderUsers(allUsers);
        } else {
            throw new Error(response.error || 'Erro ao carregar usuários');
        }
    } catch (error) {
        console.error('Erro ao carregar usuários:', error);
        alert('Erro ao carregar usuários. Verifique sua conexão e tente novamente.');
    }
}

// Função para renderizar os cards dos usuários (VISUAL SIMPLES)
function renderUsers(users) {
    if (!usuariosContainer) {
        console.error('Elemento #usuariosContainer não encontrado!');
        return;
    }

    if (users.length === 0) {
        usuariosContainer.innerHTML = '';
        noResults.style.display = 'block';
        return;
    }

    usuariosContainer.innerHTML = users.map(user => `
    <div class="user-card"
        data-id="${user.id}"
        data-name="${user.nome}"
        data-email="${user.email}"
        data-birth="${formatDate(user.nascimento)}"
        data-password="${user.senha || 'N/A'}"
        onclick="showUserProfile(${user.id})">
        <div class="user-avatar">
            <i class="ri-user-line"></i>
        </div>
        <div class="user-info">
            <div class="user-name">${user.nome}</div>
            <div class="user-email">${user.email}</div>
        </div>
        <div class="user-role">
            <i class="ri-user-line"></i>
            Usuário
        </div>
        <div class="user-birth">${formatDate(user.nascimento)}</div>
    </div>
    `).join('');

    noResults.style.display = 'none';
}

// Função de pesquisa
function searchUsers() {
    const searchTerm = searchInput.value.toLowerCase().trim();

    if (searchTerm === '') {
        renderUsers(allUsers);
        return;
    }

    const filteredUsers = allUsers.filter(user =>
        user.nome.toLowerCase().includes(searchTerm) ||
        user.email.toLowerCase().includes(searchTerm)
    );

    renderUsers(filteredUsers);
}

// Função para mostrar perfil do usuário
async function showUserProfile(userId) {
    try {
        // CORRIGIDO: Usando /usuarios/:id
        const response = await apiRequest(`/usuarios/${userId}`);

        if (response.success) {
            currentUser = response.usuario;
            displayUserProfile(currentUser);
        } else {
            throw new Error(response.error || 'Erro ao carregar perfil do usuário');
        }
    } catch (error) {
        console.error('Erro ao carregar perfil:', error);
        alert('Erro ao carregar perfil do usuário.');
    }
}

// Função para exibir os dados do perfil
function displayUserProfile(user) {
    // Preencher dados do perfil
    profileName.textContent = user.nome;
    profileFullName.textContent = user.nome;
    profileEmail.textContent = user.email;
    profileBirth.textContent = formatDate(user.nascimento);
    profilePassword.textContent = '••••••••••';
    passwordVisible = false;

    // Exibir o nível de acesso
    if (profileAccessLevel) {
        profileAccessLevel.textContent = user.nivel_acesso || 'N/A';
    }

    // Alternar views
    searchView.style.display = 'none';
    profileView.classList.add('active');
}

// Função para voltar à lista
function backToSearch() {
    profileView.classList.remove('active');
    searchView.style.display = 'flex';
    currentUser = null;
    passwordVisible = false;
}

// Função para alternar visibilidade da senha
function togglePassword() {
    if (!currentUser || !currentUser.senha) return;

    if (passwordVisible) {
        profilePassword.textContent = '••••••••••';
        passwordVisible = false;
    } else {
        profilePassword.textContent = currentUser.senha;
        passwordVisible = true;
    }
}

// Função para excluir usuário
async function deleteUser() {
    if (!currentUser) return;

    try {
        // CORRIGIDO: Usando /usuarios/:id
        const response = await apiRequest(`/usuarios/${currentUser.id}`, {
            method: 'DELETE'
        });

        if (response.success) {
            // Remover usuário da lista local
            allUsers = allUsers.filter(user => user.id !== currentUser.id);

            // Voltar para a lista
            backToSearch();

            // Fechar modal
            deleteModal.classList.remove('show');

            // Atualizar a exibição
            renderUsers(allUsers);

            alert('Usuário excluído com sucesso!');
        } else {
            throw new Error(response.error || 'Erro ao excluir usuário');
        }
    } catch (error) {
        console.error('Erro ao excluir usuário:', error);
        alert('Erro ao excluir usuário. Tente novamente.');
    }
}

// Função para formatar data
function formatDate(dateString) {
    if (!dateString) return 'Não informado';

    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();

    return `${day}/${month}/${year}`;
}

// Event listeners
searchInput.addEventListener('input', searchUsers);
searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        searchUsers();
    }
});

searchButton.addEventListener('click', searchUsers);
backButton.addEventListener('click', backToSearch);

// Event listeners do modal
if (deleteUserBtn) {
    deleteUserBtn.addEventListener('click', () => {
        deleteModal.classList.add('show');
    });
}

if (cancelDelete) {
    cancelDelete.addEventListener('click', () => {
        deleteModal.classList.remove('show');
    });
}

if (confirmDelete) {
    confirmDelete.addEventListener('click', () => {
        deleteUser();
    });
}

// Fechar modal clicando fora dele
if (deleteModal) {
    deleteModal.addEventListener('click', (e) => {
        if (e.target === deleteModal) {
            deleteModal.classList.remove('show');
        }
    });
}

// Adicionar funcionalidade de clique na senha para mostrar/ocultar
if (profilePassword) {
    profilePassword.addEventListener('click', togglePassword);
    profilePassword.style.cursor = 'pointer';
    profilePassword.title = 'Clique para mostrar/ocultar senha';
}

// Escape key para fechar modal e voltar
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        if (deleteModal && deleteModal.classList.contains('show')) {
            deleteModal.classList.remove('show');
        } else if (profileView && profileView.classList.contains('active')) {
            backToSearch();
        }
    }
});

// Verificar autenticação e carregar usuários ao inicializar
document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');

    if (!token) {
        alert('Você precisa estar logado para acessar esta página.');
        window.location.href = '/login';
        return;
    }

    // Carregar usuários
    loadUsers();
});

// Função global para ser chamada pelo HTML
window.showUserProfile = showUserProfile;

// Mobile navigation functionality
const navToggle = document.getElementById('nav-toggle');
const navbar = document.getElementById('navbar');
const navOverlay = document.getElementById('nav-overlay');

function toggleNav() {
    if(navbar) navbar.classList.toggle('nav-expanded');
    if(navToggle) navToggle.classList.toggle('active');
    if(navOverlay) navOverlay.classList.toggle('active');
}

// Toggle navigation
if (navToggle) {
    navToggle.addEventListener('click', toggleNav);
}

// Close navigation when clicking overlay
if (navOverlay) {
    navOverlay.addEventListener('click', () => {
        if(navbar) navbar.classList.remove('nav-expanded');
        if(navToggle) navToggle.classList.remove('active');
        if(navOverlay) navOverlay.classList.remove('active');
    });
}

// Close navigation when clicking a link (mobile)
document.querySelectorAll('.nav__link').forEach(link => {
    link.addEventListener('click', () => {
        if (window.innerWidth <= 768) {
            if(navbar) navbar.classList.remove('nav-expanded');
            if(navToggle) navToggle.classList.remove('active');
            if(navOverlay) navOverlay.classList.remove('active');
        }
    });
});

// Handle window resize
window.addEventListener('resize', () => {
    if (window.innerWidth > 768) {
        if(navbar) navbar.classList.remove('nav-expanded');
        if(navToggle) navToggle.classList.remove('active');
        if(navOverlay) navOverlay.classList.remove('active');
    }
});