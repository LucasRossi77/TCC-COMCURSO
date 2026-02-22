// ============= VARIÁVEIS GLOBAIS =============
let disciplinas = [];
let disciplinaParaRemover = null;

// ============= FUNÇÃO PRINCIPAL PARA CARREGAR DISCIPLINAS =============
async function carregarDisciplinas() {
  try {
    const token = localStorage.getItem('token');

    const response = await fetch('http://localhost:3000/api/disciplinas', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': token
      }
    });

    if (!response.ok) {
      throw new Error('Erro ao buscar disciplinas do servidor');
    }

    const dados = await response.json();
    console.log('Dados recebidos da API:', dados);

    disciplinas = dados.map(d => ({
      ...d,
      ativo: normalizarStatus(d.ativo),
      icon: obterIconePorNome(d.nome)
    }));

    console.log('Disciplinas após normalização:', disciplinas);
    renderizarDisciplinas(disciplinas);

  } catch (err) {
    console.error('Erro ao carregar disciplinas:', err);
    const container = document.getElementById('listaDisciplinas');
    if (container) {
      container.innerHTML = '<div class="no-results">Não foi possível carregar as disciplinas.</div>';
    }
  }
}

// ============= FUNÇÃO PARA NORMALIZAR STATUS =============
function normalizarStatus(ativo) {
  if (ativo === true || ativo === 1 || ativo === '1' || ativo === 'true' || ativo === 'ativo') {
    return true;
  }
  if (ativo === false || ativo === 0 || ativo === '0' || ativo === 'false' || ativo === 'inativo') {
    return false;
  }
  return false;
}

// ============= FUNÇÃO PARA RENDERIZAR DISCIPLINAS =============
function renderizarDisciplinas(lista) {
  const container = document.getElementById('listaDisciplinas');
  
  if (!container) {
    console.error('Container listaDisciplinas não encontrado');
    return;
  }

  if (!lista || lista.length === 0) {
    container.innerHTML = '<div class="no-results">Nenhuma disciplina encontrada.</div>';
    return;
  }

  console.log('Renderizando disciplinas:', lista);

  container.innerHTML = lista.map(disciplina => {
    console.log(`Renderizando: ${disciplina.nome} - ativo: ${disciplina.ativo} (${typeof disciplina.ativo})`);
    
    return `
    <div class="disciplina-item ${disciplina.ativo ? 'item-ativo' : 'item-inativo'}" data-id="${disciplina.id}">
      <div class="disciplina-info">
        <i class="${disciplina.icon} disciplina-icon"></i>
        <div>
          <span class="disciplina-nome">${disciplina.nome}</span>
          <div class="disciplina-descricao">${disciplina.descricao || ''}</div>
        </div>
      </div>
      <span class="disciplina-status ${disciplina.ativo ? 'status-ativo' : 'status-inativo'}">
        ${disciplina.ativo ? 'Ativo' : 'Inativo'}
      </span>
      <div class="disciplina-actions">
        <button class="btn-action btn-editar" onclick="abrirModalEditarDisciplina(${disciplina.id})" title="Editar">
          <i class="ri-edit-line"></i>
        </button>
        <button class="btn-action btn-remover" onclick="abrirModalRemoverDisciplina(${disciplina.id})" title="Remover">
          <i class="ri-delete-bin-line"></i>
        </button>
      </div>
    </div>`;
  }).join('');
  
  console.log('Disciplinas renderizadas com sucesso');
}

// ============= FUNÇÃO DE PESQUISA =============
function pesquisarDisciplinas(termo) {
  console.log('Pesquisando por:', termo);
  
  if (!disciplinas || disciplinas.length === 0) {
    console.log('Nenhuma disciplina carregada para pesquisar');
    return;
  }

  const termoLower = termo.toLowerCase().trim();

  if (termoLower === '') {
    console.log('Termo vazio, exibindo todas as disciplinas');
    renderizarDisciplinas(disciplinas);
    return;
  }

  const disciplinasFiltradas = disciplinas.filter(disciplina =>
    disciplina.nome.toLowerCase().includes(termoLower) ||
    (disciplina.descricao && disciplina.descricao.toLowerCase().includes(termoLower))
  );

  console.log(`Encontradas ${disciplinasFiltradas.length} disciplinas`);
  renderizarDisciplinas(disciplinasFiltradas);
}

// ============= FUNÇÕES PARA MODAIS =============
function abrirModalNovaDisciplina() {
  console.log('Abrindo modal nova disciplina');
  const modal = document.getElementById('modalNovaDisciplina');
  if (modal) {
    modal.style.display = 'flex';
    modal.classList.add('show');
  }
}

function abrirModalEditarDisciplina(id) {
  console.log('Tentando abrir modal para editar disciplina ID:', id);
  
  const disciplina = disciplinas.find(d => Number(d.id) === Number(id));
  
  if (!disciplina) {
    console.error('Disciplina não encontrada:', id);
    console.log('Disciplinas disponíveis:', disciplinas.map(d => ({ id: d.id, nome: d.nome })));
    return;
  }
  
  console.log('Disciplina encontrada para edição:', disciplina);
  
  const editarId = document.getElementById('editarId');
  const editarNome = document.getElementById('editarNome');
  const editarDescricao = document.getElementById('editarDescricao');
  const editarStatus = document.getElementById('editarStatus');
  
  if (editarId) editarId.value = disciplina.id;
  if (editarNome) editarNome.value = disciplina.nome;
  if (editarDescricao) editarDescricao.value = disciplina.descricao || '';
  if (editarStatus) {
    editarStatus.value = disciplina.ativo ? 'ativo' : 'inativo';
    console.log('Status definido no select:', editarStatus.value);
  }

  const modal = document.getElementById('modalEditarDisciplina');
  if (modal) {
    modal.style.display = 'flex';
    modal.classList.add('show');
  }
}

function abrirModalRemoverDisciplina(id) {
  console.log('Abrindo modal remover disciplina ID:', id);
  
  const disciplina = disciplinas.find(d => Number(d.id) === Number(id));
  if (!disciplina) {
    console.error('Disciplina não encontrada para remoção:', id);
    return;
  }

  disciplinaParaRemover = id;
  const nomeRemover = document.getElementById('nomeRemover');
  if (nomeRemover) {
    nomeRemover.textContent = disciplina.nome;
  }
  
  const modal = document.getElementById('modalRemoverDisciplina');
  if (modal) {
    modal.style.display = 'flex';
    modal.classList.add('show');
  }
}

function fecharModal(modalId) {
  console.log('Fechando modal:', modalId);
  const modal = document.getElementById(modalId);
  if (!modal) return;
  
  modal.style.display = 'none';
  modal.classList.remove('show');
  
  if (modalId === 'modalNovaDisciplina') {
    const form = document.getElementById('formNovaDisciplina');
    if (form) form.reset();
  }
  if (modalId === 'modalEditarDisciplina') {
    const form = document.getElementById('formEditarDisciplina');
    if (form) form.reset();
  }
}

// ============= FUNÇÃO PARA OBTER ÍCONES =============
function obterIconePorNome(nome) {
  const icones = {
    'física': 'ri-book-open-line',
    'química': 'ri-flask-line',
    'biologia': 'ri-leaf-line',
    'história': 'ri-time-line',
    'matemática': 'ri-calculator-line',
    'português': 'ri-book-2-line',
    'geografia': 'ri-earth-line',
    'inglês': 'ri-global-line',
    'educação física': 'ri-run-line',
    'arte': 'ri-palette-line'
  };
  
  const nomeKey = nome.toLowerCase();
  return icones[nomeKey] || 'ri-book-line';
}

// ============= FUNÇÃO PARA CONFIRMAR REMOÇÃO =============
async function confirmarRemocao() {
  if (!disciplinaParaRemover) return;
  
  console.log('Confirmando remoção da disciplina:', disciplinaParaRemover);
  const token = localStorage.getItem('token');
  
  try {
    const response = await fetch(`http://localhost:3000/api/disciplinas/${disciplinaParaRemover}`, {
      method: 'DELETE',
      headers: {
        'Authorization': token
      }
    });
    
    if (!response.ok) throw new Error('Erro ao remover disciplina');
    
    console.log('Disciplina removida com sucesso');
    await carregarDisciplinas();
    fecharModal('modalRemoverDisciplina');
    disciplinaParaRemover = null;
  } catch (err) {
    console.error('Erro ao remover disciplina:', err);
  }
}

// ============= FUNÇÃO PARA CRIAR DISCIPLINA =============
async function criarDisciplina(event) {
  event.preventDefault();
  console.log('Criando nova disciplina');
  
  const nomeInput = document.getElementById('novaNome');
  const descricaoInput = document.getElementById('novaDescricao');
  
  if (!nomeInput || !descricaoInput) {
    console.error('Campos do formulário não encontrados');
    return;
  }
  
  const nome = nomeInput.value;
  const descricao = descricaoInput.value;
  const token = localStorage.getItem('token');
  
  console.log('Dados para criar:', { nome, descricao, ativo: true });
  
  try {
    const response = await fetch('http://localhost:3000/api/disciplinas', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': token
      },
      body: JSON.stringify({
        nome,
        descricao,
        ativo: true
      })
    });
    
    if (!response.ok) throw new Error('Erro ao criar disciplina');
    
    const novaDisciplina = await response.json();
    console.log('Disciplina criada:', novaDisciplina);
    
    await carregarDisciplinas();
    fecharModal('modalNovaDisciplina');
  } catch (err) {
    console.error('Erro ao criar disciplina:', err);
  }
}

// ============= FUNÇÃO PARA EDITAR DISCIPLINA =============
async function editarDisciplina(event) {
  event.preventDefault();
  console.log('Iniciando edição de disciplina');
  
  const idInput = document.getElementById('editarId');
  const nomeInput = document.getElementById('editarNome');
  const descricaoInput = document.getElementById('editarDescricao');
  const statusInput = document.getElementById('editarStatus');
  
  if (!idInput || !nomeInput || !descricaoInput || !statusInput) {
    console.error('Campos do formulário de edição não encontrados');
    return;
  }
  
  const id = idInput.value;
  const nome = nomeInput.value;
  const descricao = descricaoInput.value;
  const status = statusInput.value;
  const ativo = status === 'ativo';
  const token = localStorage.getItem('token');
  
  console.log('Dados para editar:', { 
    id, 
    nome, 
    descricao, 
    status, 
    ativo,
    'status === ativo': status === 'ativo'
  });
  
  try {
    const response = await fetch(`http://localhost:3000/api/disciplinas/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': token
      },
      body: JSON.stringify({
        nome,
        descricao,
        ativo
      })
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('Erro da API:', errorText);
      throw new Error(`Erro ao atualizar disciplina: ${response.status} ${errorText}`);
    }
    
    const disciplinaAtualizada = await response.json();
    console.log('Resposta da API após edição:', disciplinaAtualizada);
    
    const index = disciplinas.findIndex(d => Number(d.id) === Number(id));
    if (index !== -1) {
      disciplinas[index] = {
        ...disciplinas[index],
        nome,
        descricao,
        ativo: normalizarStatus(ativo)
      };
      console.log('Disciplina atualizada localmente:', disciplinas[index]);
      
      renderizarDisciplinas(disciplinas);
    }
    
    setTimeout(() => {
      carregarDisciplinas();
    }, 500);
    
    fecharModal('modalEditarDisciplina');
    
  } catch (err) {
    console.error('Erro ao editar disciplina:', err);
  }
}

// ============= FUNÇÃO PARA ATUALIZAR STATUS VISUAL =============
function atualizarStatusVisual(id, ativo) {
  console.log(`Atualizando status visual da disciplina ${id} para ${ativo ? 'ativo' : 'inativo'}`);
  
  const item = document.querySelector(`[data-id="${id}"]`);
  if (!item) {
    console.error('Item não encontrado no DOM:', id);
    return;
  }
  
  const statusSpan = item.querySelector('.disciplina-status');
  if (statusSpan) {
    statusSpan.classList.remove('status-ativo', 'status-inativo');
    statusSpan.classList.add(ativo ? 'status-ativo' : 'status-inativo');
    statusSpan.textContent = ativo ? 'Ativo' : 'Inativo';
    console.log('Status visual atualizado com sucesso');
  }
  
  item.classList.remove('item-ativo', 'item-inativo');
  item.classList.add(ativo ? 'item-ativo' : 'item-inativo');
}

// ============= EVENT LISTENERS =============
function inicializarEventListeners() {
  console.log('Inicializando event listeners');
  
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', function(e) {
      pesquisarDisciplinas(e.target.value);
    });
    console.log('Event listener de pesquisa adicionado');
  }

  const formNova = document.getElementById('formNovaDisciplina');
  if (formNova) {
    formNova.addEventListener('submit', criarDisciplina);
    console.log('Event listener de criação adicionado');
  }

  const formEditar = document.getElementById('formEditarDisciplina');
  if (formEditar) {
    formEditar.addEventListener('submit', editarDisciplina);
    console.log('Event listener de edição adicionado');
  }

  window.addEventListener('click', function(e) {
    const modals = ['modalNovaDisciplina', 'modalEditarDisciplina', 'modalRemoverDisciplina'];
    modals.forEach(modalId => {
      const modal = document.getElementById(modalId);
      if (modal && e.target === modal && modal.classList.contains('show')) {
        fecharModal(modalId);
      }
    });
  });

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      const modals = ['modalNovaDisciplina', 'modalEditarDisciplina', 'modalRemoverDisciplina'];
      modals.forEach(modalId => {
        const modal = document.getElementById(modalId);
        if (modal && modal.classList.contains('show')) {
          fecharModal(modalId);
        }
      });
    }
  });
  
  console.log('Todos os event listeners inicializados');
}

// ============= INICIALIZAÇÃO =============
document.addEventListener('DOMContentLoaded', function() {
  console.log('DOM carregado, inicializando aplicação');
  carregarDisciplinas();
  inicializarEventListeners();
});

// Mobile navigation functionality
const navToggle = document.getElementById('nav-toggle');
const navbar = document.getElementById('navbar');
const navOverlay = document.getElementById('nav-overlay');

function toggleNav() {
  navbar.classList.toggle('nav-expanded');
  navToggle.classList.toggle('active');
  navOverlay.classList.toggle('active');
}

if (navToggle) {
  navToggle.addEventListener('click', toggleNav);
}

if (navOverlay) {
  navOverlay.addEventListener('click', () => {
    navbar.classList.remove('nav-expanded');
    navToggle.classList.remove('active');
    navOverlay.classList.remove('active');
  });
}

document.querySelectorAll('.nav__link').forEach(link => {
  link.addEventListener('click', () => {
    if (window.innerWidth <= 768) {
      navbar.classList.remove('nav-expanded');
      navToggle.classList.remove('active');
      navOverlay.classList.remove('active');
    }
  });
});

window.addEventListener('resize', () => {
  if (window.innerWidth > 768) {
    navbar.classList.remove('nav-expanded');
    navToggle.classList.remove('active');
    navOverlay.classList.remove('active');
  }
});