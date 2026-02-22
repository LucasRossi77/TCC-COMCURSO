// ============= VARIÁVEIS GLOBAIS =============
let materias = [];
let disciplinas = []; // Adicionado para armazenar disciplinas
let idMateriaEditando = null;
let modoEdicao = false;

// ============= FUNÇÃO PARA CARREGAR DISCIPLINAS =============
async function carregarDisciplinas() {
  const token = localStorage.getItem('token');

  if (!token) {
    console.error('Token de autenticação não encontrado.');
    return [];
  }

  try {
    console.log('Carregando disciplinas...');
    
    const response = await fetch('http://localhost:3000/api/disciplinas', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        // CORREÇÃO: Adicionando 'Bearer ' ao token
        'Authorization': token
      }
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Erro ao buscar disciplinas do servidor.');
    }

    const dados = await response.json();
    console.log('Disciplinas recebidas:', dados);
    
    disciplinas = dados;
    preencherSelectDisciplinas();
    return dados;

  } catch (err) {
    console.error('Erro ao carregar disciplinas:', err);
    return [];
  }
}

// ============= FUNÇÃO PARA PREENCHER SELECT DE DISCIPLINAS =============
function preencherSelectDisciplinas() {
  const selectDisciplina = document.getElementById('disciplina-materia');
  
  if (!selectDisciplina) {
    console.error('Select de disciplinas não encontrado');
    return;
  }

  // Limpar opções existentes (exceto a primeira)
  selectDisciplina.innerHTML = '<option value="">Selecione uma disciplina</option>';
  
  // Adicionar disciplinas do banco
  disciplinas.forEach(disciplina => {
    const option = document.createElement('option');
    option.value = disciplina.id;
    option.textContent = disciplina.nome;
    selectDisciplina.appendChild(option);
  });
}

// ============= FUNÇÃO PRINCIPAL PARA CARREGAR MATÉRIAS =============
async function carregarMaterias() {
  const token = localStorage.getItem('token');

  if (!token) {
    console.error('Token de autenticação não encontrado. Redirecionando para login.');
    window.location.href = '/login/login/login.html'; 
    return;
  }

  try {
    const container = document.getElementById('lista-materias');
    if (container) {
      container.innerHTML = '<div class="loading">Carregando matérias...</div>';
    }

    const response = await fetch('http://localhost:3000/api/materias', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        // CORREÇÃO: Adicionando 'Bearer ' ao token
        'Authorization': token
      }
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Erro ao buscar matérias do servidor.');
    }

    const dados = await response.json();
    console.log('Dados recebidos da API:', dados);
    
    materias = dados.map(d => ({
      ...d,
      ativo: normalizarStatus(d.ativo),
      icon: obterIconePorNome(d.nome)
    }));

    renderizarMaterias(materias);

  } catch (err) {
    console.error('Erro ao carregar matérias:', err);
    const container = document.getElementById('lista-materias');
    if (container) {
      container.innerHTML = `<div class="nenhuma-materia">Não foi possível carregar as matérias. Erro: ${err.message}</div>`;
    }
  }
}

// ============= FUNÇÃO PARA RENDERIZAR MATÉRIAS =============
function renderizarMaterias(listaMaterias) {
  const container = document.getElementById('lista-materias');
  
  if (!container) {
    console.error('Container lista-materias não encontrado no DOM');
    return;
  }

  if (!listaMaterias || listaMaterias.length === 0) {
    container.innerHTML = '<div class="nenhuma-materia">Nenhuma matéria encontrada.</div>';
    return;
  }

  const html = listaMaterias.map((materia, index) => {
    // Buscar nome da disciplina pelo ID
    const disciplina = disciplinas.find(d => d.id === materia.id_disciplina);
    const nomeDisciplina = disciplina ? disciplina.nome : (materia.disciplina || 'N/A');
    
    return `
    <div class="materia-item" style="--i: ${index}">
      <div class="materia-info">
        <div class="materia-nome">${materia.nome}</div>
        <div class="materia-disciplina">${nomeDisciplina}</div>
        <div class="materia-descricao">${materia.descricao || 'Sem descrição'}</div>
        <div class="materia-status ${materia.ativo ? 'status-ativo' : 'status-inativo'}">
          ${materia.ativo ? 'Ativo' : 'Inativo'}
        </div>
      </div>
      <div class="materia-actions">
        <button class="btn-action btn-editar" onclick="editarMateria(${materia.id})">
          <i class="fas fa-edit"></i> Editar
        </button>
        <button class="btn-action btn-remover" onclick="confirmarRemocao(${materia.id})">
          <i class="fas fa-trash"></i> Remover
        </button>
      </div>
    </div>
  `;
  }).join('');

  container.innerHTML = html;
  console.log(`${listaMaterias.length} matérias renderizadas`);
}

// ============= FUNÇÃO PARA NORMALIZAR STATUS =============
function normalizarStatus(status) {
  if (typeof status === 'boolean') return status;
  if (typeof status === 'string') {
    return status.toLowerCase() === 'true' || status.toLowerCase() === 'ativo' || status === '1';
  }
  if (typeof status === 'number') return status === 1;
  return false;
}

// ============= FUNÇÃO PARA OBTER ÍCONE =============
function obterIconePorNome(nome) {
  const icones = {
    'matemática': 'fa-calculator',
    'português': 'fa-book',
    'física': 'fa-atom',
    'química': 'fa-flask',
    'biologia': 'fa-leaf',
    'história': 'fa-landmark',
    'geografia': 'fa-globe',
    'literatura': 'fa-feather-alt'
  };
  return icones[nome.toLowerCase()] || 'fa-book';
}

// ============= FUNÇÃO DE PESQUISA =============
function pesquisarMaterias() {
  const termoPesquisa = document.getElementById('input-pesquisa').value.toLowerCase();
  
  if (!termoPesquisa.trim()) {
    renderizarMaterias(materias);
    return;
  }

  const materiasFiltradas = materias.filter(materia => {
    const disciplina = disciplinas.find(d => d.id === materia.id_disciplina);
    const nomeDisciplina = disciplina ? disciplina.nome.toLowerCase() : '';
    
    return materia.nome.toLowerCase().includes(termoPesquisa) ||
           nomeDisciplina.includes(termoPesquisa) ||
           (materia.descricao && materia.descricao.toLowerCase().includes(termoPesquisa));
  });

  renderizarMaterias(materiasFiltradas);
}

// ============= FUNÇÕES DO MODAL =============
function abrirModalNovaMateria() {
  idMateriaEditando = null;
  modoEdicao = false;
  
  document.getElementById('modal-titulo').textContent = 'Nova Matéria';
  document.getElementById('form-materia').reset();
  document.getElementById('ativo-materia').checked = true;
  atualizarToggleLabel();
  document.getElementById('modal-materia').style.display = 'block';
  
  console.log('Modal aberto para NOVA matéria');
}

function editarMateria(id) {
  const materia = materias.find(m => m.id === id);
  if (!materia) {
    console.error('Matéria não encontrada:', id);
    alert('Matéria não encontrada!');
    return;
  }

  idMateriaEditando = parseInt(id);
  modoEdicao = true;
  
  document.getElementById('modal-titulo').textContent = 'Editar Matéria';
  document.getElementById('nome-materia').value = materia.nome;
  // CORREÇÃO: Preencher o select com o ID da disciplina
  document.getElementById('disciplina-materia').value = materia.id_disciplina || ''; 
  document.getElementById('descricao-materia').value = materia.descricao || '';
  document.getElementById('ativo-materia').checked = materia.ativo;
  atualizarToggleLabel();
  document.getElementById('modal-materia').style.display = 'block';
  
  console.log(`Modal aberto para EDITAR matéria ID: ${idMateriaEditando}`);
}

function fecharModal() {
  document.getElementById('modal-materia').style.display = 'none';
  document.getElementById('form-materia').reset();
  
  idMateriaEditando = null;
  modoEdicao = false;
  
  console.log('Modal fechado - variáveis resetadas');
}

// ============= FUNÇÃO PARA CRIAR NOVA MATÉRIA (POST) =============
async function criarMateria(dadosMateria) {
  const token = localStorage.getItem('token');
  
  if (!token) {
    alert('Token de autenticação não encontrado. Faça login novamente.');
    return false;
  }

  try {
    console.log('Criando nova matéria:', dadosMateria);
    
    const response = await fetch('http://localhost:3000/api/materias', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // CORREÇÃO: Adicionando 'Bearer ' ao token
        'Authorization': token
      },
      body: JSON.stringify(dadosMateria)
    });

    console.log('Response status:', response.status);
    
    if (!response.ok) {
      const errorData = await response.json();
      console.error('Erro na resposta:', errorData);
      throw new Error(errorData.error || 'Erro ao criar matéria');
    }

    const resultado = await response.json();
    console.log('Matéria criada com sucesso:', resultado);
    
    alert('Matéria criada com sucesso!');
    await carregarMaterias();
    return true;

  } catch (error) {
    console.error('Erro ao criar matéria:', error);
    alert('Erro ao criar matéria: ' + error.message);
    return false;
  }
}

// ============= FUNÇÃO PARA ATUALIZAR MATÉRIA (PUT) =============
async function atualizarMateria(id, dadosMateria) {
  const token = localStorage.getItem('token');
  
  if (!token) {
    alert('Token de autenticação não encontrado. Faça login novamente.');
    return false;
  }

  try {
    console.log('Atualizando matéria ID:', id, 'com dados:', dadosMateria);
    
    const response = await fetch(`http://localhost:3000/api/materias/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        // CORREÇÃO: Adicionando 'Bearer ' ao token
        'Authorization': token
      },
      body: JSON.stringify(dadosMateria)
    });

    console.log('Response status:', response.status);

    if (!response.ok) {
      const errorData = await response.json();
      console.error('Erro na resposta:', errorData);
      throw new Error(errorData.error || 'Erro ao atualizar matéria');
    }

    const resultado = await response.json();
    console.log('Matéria atualizada com sucesso:', resultado);
    
    alert('Matéria atualizada com sucesso!');
    await carregarMaterias();
    return true;

  } catch (error) {
    console.error('Erro ao atualizar matéria:', error);
    alert('Erro ao atualizar matéria: ' + error.message);
    return false;
  }
}

// ============= FUNÇÃO PARA REMOVER MATÉRIA (DELETE) =============
async function removerMateria(id) {
  const token = localStorage.getItem('token');
  
  if (!token) {
    alert('Token de autenticação não encontrado. Faça login novamente.');
    return false;
  }

  try {
    console.log('Removendo matéria ID:', id);
    
    const response = await fetch(`http://localhost:3000/api/materias/${id}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        // CORREÇÃO: Adicionando 'Bearer ' ao token
        'Authorization': token
      }
    });

    console.log('Response status:', response.status);

    if (!response.ok) {
      const errorData = await response.json();
      console.error('Erro na resposta:', errorData);
      throw new Error(errorData.error || 'Erro ao remover matéria');
    }

    console.log('Matéria removida com sucesso');
    alert('Matéria removida com sucesso!');
    await carregarMaterias();
    return true;

  } catch (error) {
    console.error('Erro ao remover matéria:', error);
    alert('Erro ao remover matéria: ' + error.message);
    return false;
  }
}

function confirmarRemocao(id) {
  // CORREÇÃO: Usar '===' para comparação estrita e semântica
  const materia = materias.find(m => m.id === id); 
  if (!materia) {
    console.error('Matéria não encontrada:', id);
    alert('Matéria não encontrada!');
    return;
  }

  const confirmacao = confirm(`Tem certeza que deseja remover a matéria "${materia.nome}"?`);
  if (confirmacao) {
    removerMateria(id);
  }
}

// ============= FUNÇÃO PARA ATUALIZAR LABEL DO TOGGLE =============
function atualizarToggleLabel() {
  const checkbox = document.getElementById('ativo-materia');
  const label = document.getElementById('toggle-label');
  if (checkbox && label) {
    label.textContent = checkbox.checked ? 'Ativo' : 'Inativo';
  }
}

// ============= EVENT LISTENERS =============
document.addEventListener('DOMContentLoaded', async function() {
  // Carregar disciplinas primeiro, depois as matérias
  await carregarDisciplinas();
  await carregarMaterias();

  const toggleStatus = document.getElementById('ativo-materia');
  if (toggleStatus) {
    toggleStatus.addEventListener('change', atualizarToggleLabel);
  }

  const formMateria = document.getElementById('form-materia');
  if (formMateria) {
    formMateria.addEventListener('submit', async function(e) {
      e.preventDefault();
      
      const dadosMateria = {
        nome: document.getElementById('nome-materia').value.trim(),
        id_disciplina: parseInt(document.getElementById('disciplina-materia').value),
        descricao: document.getElementById('descricao-materia').value.trim(),
        ativo: document.getElementById('ativo-materia').checked
      };

      if (!dadosMateria.nome) {
        alert('Por favor, digite o nome da matéria.');
        return;
      }

      if (!dadosMateria.id_disciplina || isNaN(dadosMateria.id_disciplina)) {
        alert('Por favor, selecione uma disciplina.');
        return;
      }

      let sucesso = false;
      
      console.log('Estado atual - ID:', idMateriaEditando, 'Modo edição:', modoEdicao);
      console.log('Dados a enviar:', dadosMateria);
      
      if (modoEdicao && idMateriaEditando !== null) {
        console.log('Executando ATUALIZAÇÃO da matéria ID:', idMateriaEditando);
        sucesso = await atualizarMateria(idMateriaEditando, dadosMateria);
      } else {
        console.log('Executando CRIAÇÃO de nova matéria');
        sucesso = await criarMateria(dadosMateria);
      }

      if (sucesso) {
        fecharModal();
      }
    });
  }

  const inputPesquisa = document.getElementById('input-pesquisa');
  if (inputPesquisa) {
    inputPesquisa.addEventListener('input', pesquisarMaterias);
  }

  const modal = document.getElementById('modal-materia');
  if (modal) {
    window.addEventListener('click', function(event) {
      if (event.target === modal) {
        fecharModal();
      }
    });
  }
});

// ============= FUNÇÃO PARA DEBUG =============
function debugInfo() {
  console.log('=== DEBUG INFO ===');
  console.log('Matérias carregadas:', materias.length);
  console.log('Disciplinas carregadas:', disciplinas.length);
  console.log('Container lista-materias existe:', !!document.getElementById('lista-materias'));
  console.log('Token existe:', !!localStorage.getItem('token'));
  console.log('Token value:', localStorage.getItem('token'));
  console.log('ID matéria editando:', idMateriaEditando);
  console.log('Modo edição:', modoEdicao);
  console.log('Matérias:', materias);
  console.log('Disciplinas:', disciplinas);
}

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