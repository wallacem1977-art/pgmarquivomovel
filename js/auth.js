/**
 * auth.js
 * Script para verificar a sessão do usuário e gerenciar o fluxo de Login/Logout e Controle de Acessos (RBAC)
 */

document.addEventListener('DOMContentLoaded', () => {
    
    // Ajuste para identificar página: se for vazio, index ou barrinha
    const path = window.location.pathname;
    const isLoginPage = path.endsWith('index.html') || path.endsWith('/') || path.split('/').pop() === '';
    const isDashboard = path.endsWith('dashboard.html');

    if (isLoginPage) {
        if (localStorage.getItem('userLogado')) {
            window.location.href = 'dashboard.html';
        }

        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const user = document.getElementById('username').value.trim();
                const pass = document.getElementById('password').value.trim();
                const errorDiv = document.getElementById('loginError');
                const btnSubmit = loginForm.querySelector('button[type="submit"]');

                if (!window.API.getUrl()) {
                    errorDiv.textContent = "URL da API não configurada. Use admin/admin para acessar a configuração temporária ou cadastre no source code.";
                    
                    // Fallback para admin configurar a API caso perca o banco
                    if (user.toLowerCase() === 'admin' && pass === 'admin') {
                        localStorage.setItem('userLogado', 'admin');
                        localStorage.setItem('userRole', 'Administrador');
                        window.location.href = 'dashboard.html';
                        return;
                    }

                    errorDiv.style.display = 'block';
                    return;
                }

                if(user && pass) {
                    btnSubmit.disabled = true;
                    btnSubmit.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Autenticando...';
                    
                    try {
                        const req = await window.API.login(user, pass);
                        
                        if (req && req.status === 'SUCCESS') {
                            localStorage.setItem('userLogado', user);
                            localStorage.setItem('userRole', req.role);
                            window.location.href = 'dashboard.html';
                        } else {
                            // Proteção caso tenha sobrado o cache da API antiga que não conhece o comando LOGIN
                            if (user.toLowerCase() === 'admin' && pass === 'admin' && req && req.message === 'Ação não reconhecida.') {
                                alert("O sistema detectou que sua API antiga ainda está salva.\nVocê será redirecionado ao painel em MODO DE SEGURANÇA para colar o Link da Nova Implantação gerada no Google.");
                                localStorage.setItem('userLogado', 'admin');
                                localStorage.setItem('userRole', 'Administrador');
                                window.location.href = 'dashboard.html';
                                return;
                            }
                            
                            errorDiv.textContent = req ? req.message : "Erro na comunicação com servidor.";
                            errorDiv.style.display = 'block';
                        }
                    } catch (err) {
                        if (user.toLowerCase() === 'admin' && pass === 'admin') {
                            alert("O sistema encontrou um erro crítico de conexão com o banco antigo.\nVocê entrará em MODO DE SEGURANÇA para colar sua Nova Implantação.");
                            localStorage.setItem('userLogado', 'admin');
                            localStorage.setItem('userRole', 'Administrador');
                            window.location.href = 'dashboard.html';
                            return;
                        }

                        errorDiv.textContent = "Erro de conexão.";
                        errorDiv.style.display = 'block';
                    } finally {
                        btnSubmit.disabled = false;
                        btnSubmit.innerHTML = 'Acessar Sistema';
                    }
                }
            });
        }
    }

    if (isDashboard) {
        const userLogado = localStorage.getItem('userLogado');
        const userRole = localStorage.getItem('userRole');

        if (!userLogado || !userRole) {
            window.location.href = 'index.html';
            return;
        }

        const loggedUserSpan = document.getElementById('loggedUser');
        if(loggedUserSpan) {
            loggedUserSpan.textContent = userLogado + ` (${userRole})`;
        }

        // --- RBAC (CONTROLE DE ACESSOS) ---
        const menuSaida = document.getElementById('menu-saida');
        const menuEntrada = document.getElementById('menu-entrada');
        const menuConsulta = document.getElementById('menu-consulta');
        const menuUsuarios = document.getElementById('menu-usuarios');
        const menuConfig = document.getElementById('menu-config');
        
        const saidaViewObj = document.getElementById('saida-view');
        const consultaViewObj = document.getElementById('consulta-view');

        // Limpar actives default
        document.querySelectorAll('.sidebar-menu a').forEach(a => a.classList.remove('active'));
        document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));

        const authRole = userRole.trim().toLowerCase();

        const menuPrincipal = document.getElementById('menu-principal');
        const principalViewObj = document.getElementById('principal-view');

        if (authRole === 'administrador') {
            // Tudo liberado
            if(menuUsuarios) menuUsuarios.style.display = 'block';
            if(menuConfig) menuConfig.style.display = 'block';
            
            if(menuPrincipal) menuPrincipal.querySelector('a').classList.add('active');
            if(principalViewObj) principalViewObj.classList.add('active');
            document.getElementById('pageTitle').textContent = 'Sistema de Controle do Arquivo Móvel';

        } else if (authRole === 'usuário normal' || authRole === 'usuario normal') {
            // Esconde admin panels
            if(menuUsuarios) menuUsuarios.style.display = 'none';
            if(menuConfig) menuConfig.style.display = 'none';
            
            if(menuPrincipal) menuPrincipal.querySelector('a').classList.add('active');
            if(principalViewObj) principalViewObj.classList.add('active');
            document.getElementById('pageTitle').textContent = 'Sistema de Controle do Arquivo Móvel';

        } else {
            // Super Restrito (Consulta ou desconhecido)
            if(menuSaida) menuSaida.style.display = 'none';
            if(menuEntrada) menuEntrada.style.display = 'none';
            if(menuUsuarios) menuUsuarios.style.display = 'none';
            if(menuConfig) menuConfig.style.display = 'none';
            
            if(menuPrincipal) menuPrincipal.querySelector('a').classList.add('active');
            if(principalViewObj) principalViewObj.classList.add('active');
            
            const pt = document.getElementById('pageTitle');
            if(pt) pt.textContent = 'Sistema de Controle do Arquivo Móvel';
        }

        // Lógica de logout
        const btnLogout = document.getElementById('btnLogout');
        if (btnLogout) {
            btnLogout.addEventListener('click', (e) => {
                e.preventDefault();
                localStorage.removeItem('userLogado');
                localStorage.removeItem('userRole');
                window.location.href = 'index.html';
            });
        }
    }
});
