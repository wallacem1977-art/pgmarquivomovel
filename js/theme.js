/**
 * theme.js
 * Gerencia a alternância entre modo claro e modo escuro.
 */

function carregarTema() {
    const temaSalvo = localStorage.getItem('app_theme');
    if (temaSalvo === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
    }
}

function alternarTema() {
    const temaAtual = document.documentElement.getAttribute('data-theme');
    const novoTema = temaAtual === 'dark' ? 'light' : 'dark';
    
    if (novoTema === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        localStorage.setItem('app_theme', 'dark');
    } else {
        document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('app_theme', 'light');
    }
    
    atualizarIconeTema(novoTema);
}

function atualizarIconeTema(tema) {
    const icone = document.getElementById('iconeTema');
    if (icone) {
        if (tema === 'dark') {
            icone.classList.remove('fa-moon');
            icone.classList.add('fa-sun');
        } else {
            icone.classList.remove('fa-sun');
            icone.classList.add('fa-moon');
        }
    }
}

// Executa imediatamente para evitar piscar tela branca antes da renderização
carregarTema();

document.addEventListener('DOMContentLoaded', () => {
    // Configura o ícone inicial com base no tema carregado
    const temaAtual = document.documentElement.getAttribute('data-theme') || 'light';
    atualizarIconeTema(temaAtual);
    
    const btnTema = document.getElementById('btnTema');
    if (btnTema) {
        btnTema.addEventListener('click', (e) => {
            e.preventDefault();
            alternarTema();
        });
    }
});
