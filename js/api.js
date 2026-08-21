/**
 * api.js
 * Lida exclusivamente com as requisições HTTP para a API gerada no Google Apps Script.
 */

window.API = {

    /**
     * Retorna a URL salva na configuração ou erro se não tiver.
     */
    getUrl: () => {
        const url = localStorage.getItem('gasApiUrl');
        if (!url) {
            alert('Atenção: A URL da API do Google não está configurada! Por favor, vá em "Configurar API".');
            return null;
        }
        return url;
    },

    /**
     * Função base para disparar POST.
     * Importante: Usamos content-type text/plain para evitar o erro de CORS (preflight OPTIONS) do Google Script.
     */
    postData: async (payload) => {
        const url = window.API.getUrl();
        if (!url) return null;

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify(payload)
            });
            const data = await response.json();
            return data;
        } catch (error) {
            console.error('Erro na requisição da API:', error);
            alert('Falha na comunicação com o banco de dados. Verifique sua conexão e a URL configurada.');
            return null;
        }
    },

    /**
     * Envia solicitação de Entrada
     */
    registrarEntrada: async (dados) => {
        const payload = { action: 'ENTRADA', data: dados };
        return await window.API.postData(payload);
    },

    /**
     * Envia solicitação de Saída
     */
    registrarSaida: async (dados) => {
        const payload = { action: 'SAIDA', data: dados };
        return await window.API.postData(payload);
    },

    /**
     * Realiza a consulta do PA, filtro de ação e período opcional
     */
    consultarPA: async (numeroPA, acaoFiltro, dataInicio = '', dataFim = '') => {
        const payload = { action: 'CONSULTA', numeroPA, acaoFiltro, dataInicio, dataFim };
        return await window.API.postData(payload);
    },

    /**
     * Funcionalidades de Gestão de Usuários
     */
    login: async (username, password) => {
        const payload = { action: 'LOGIN', data: { username, password } };
        return await window.API.postData(payload);
    },

    listarUsuarios: async () => {
        const payload = { action: 'LISTAR_USUARIOS' };
        return await window.API.postData(payload);
    },

    cadastrarUsuario: async (usuario, senha, role) => {
        const payload = { action: 'CADASTRAR_USUARIO', data: { usuario, senha, role } };
        return await window.API.postData(payload);
    },

    alterarUsuario: async (usuario, novaRole) => {
        const payload = { action: 'ALTERAR_USUARIO', data: { usuario, novaRole } };
        return await window.API.postData(payload);
    },

    alterarSenha: async (usuario, senhaAntiga, novaSenha) => {
        const payload = { action: 'ALTERAR_SENHA', data: { usuario, senhaAntiga, novaSenha } };
        return await window.API.postData(payload);
    },

    excluirUsuario: async (usuario) => {
        const payload = { action: 'EXCLUIR_USUARIO', data: { usuario } };
        return await window.API.postData(payload);
    },

    /**
     * Edita um registro existente na planilha pelo rowId
     */
    editarRegistro: async (dados) => {
        const payload = { action: 'EDITAR_REGISTRO', data: dados };
        return await window.API.postData(payload);
    }
};
