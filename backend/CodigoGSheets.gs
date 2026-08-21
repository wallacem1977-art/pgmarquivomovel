/*
* CÓDIGO GOOGLE APPS SCRIPT PARA O SISTEMA DE ARQUIVO MÓVEL COM CONTROLE DE USUÁRIOS
* ==========================================================
*/

function doPost(e) {
  try {
    var payloadString = e.postData.contents;
    var payload = JSON.parse(payloadString);
    var action = payload.action;
    var data = payload.data;
    
    var spreadSheet = SpreadsheetApp.getActiveSpreadsheet();
    
    // ABA HISTORICO
    var sheet = spreadSheet.getSheetByName("Historico");
    if (!sheet) {
      sheet = spreadSheet.insertSheet("Historico");
      sheet.appendRow(["Data e Hora do Registro", "Ação", "Número do PA", "Data (Solicitação/Entrada)", "Solicitante", "Destino", "Posição no Arquivo", "Possui Apenso", "Apensos", "Observação"]);
      sheet.getRange("A1:J1").setFontWeight("bold").setBackground("#e2e8f0");
    }

    // ABA USUARIOS
    var sheetUsers = spreadSheet.getSheetByName("Usuarios");
    if (!sheetUsers) {
      sheetUsers = spreadSheet.insertSheet("Usuarios");
      sheetUsers.appendRow(["Usuario", "Senha", "Role"]);
      sheetUsers.getRange("A1:C1").setFontWeight("bold").setBackground("#e2e8f0");
      // Criar o admin padrao pra nao trancar ninguem
      sheetUsers.appendRow(["admin", "admin", "Administrador"]);
    }
    
    var timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm:ss");

    // ===== GESTÃO DE USUÁRIOS =====

    if (action === 'LOGIN') {
      var username = data.username;
      var password = data.password;
      var usersData = sheetUsers.getDataRange().getValues();
      for (var i = 1; i < usersData.length; i++) {
        if (String(usersData[i][0]).toLowerCase() === String(username).toLowerCase() && String(usersData[i][1]) === String(password)) {
          return ContentService.createTextOutput(JSON.stringify({status: "SUCCESS", role: usersData[i][2]})).setMimeType(ContentService.MimeType.JSON);
        }
      }
      return ContentService.createTextOutput(JSON.stringify({status: "ERROR", message: "Usuário ou senha inválidos."})).setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'LISTAR_USUARIOS') {
      var usersData = sheetUsers.getDataRange().getValues();
      var usersList = [];
      for (var i = 1; i < usersData.length; i++) {
        if(usersData[i][0]) {
          usersList.push({
            usuario: usersData[i][0],
            role: usersData[i][2]
          });
        }
      }
      return ContentService.createTextOutput(JSON.stringify({status: "SUCCESS", usuarios: usersList})).setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'CADASTRAR_USUARIO') {
      var usersData = sheetUsers.getDataRange().getValues();
      for (var i = 1; i < usersData.length; i++) {
        if (String(usersData[i][0]).toLowerCase() === String(data.usuario).toLowerCase()) {
          return ContentService.createTextOutput(JSON.stringify({status: "ERROR", message: "Nome de usuário já existe no sistema!"})).setMimeType(ContentService.MimeType.JSON);
        }
      }
      sheetUsers.appendRow([data.usuario, data.senha, data.role]);
      return ContentService.createTextOutput(JSON.stringify({status: "SUCCESS", message: "Usuário cadastrado com sucesso."})).setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'ALTERAR_USUARIO') {
       var usersData = sheetUsers.getDataRange().getValues();
       for (var i = 1; i < usersData.length; i++) {
         if (String(usersData[i][0]).toLowerCase() === String(data.usuario).toLowerCase()) {
           sheetUsers.getRange(i + 1, 3).setValue(data.novaRole); // Coluna 3 tem a Role
           return ContentService.createTextOutput(JSON.stringify({status: "SUCCESS", message: "Tipo alterado!"})).setMimeType(ContentService.MimeType.JSON);
         }
       }
       return ContentService.createTextOutput(JSON.stringify({status: "ERROR", message: "Usuário não encontrado."})).setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'EXCLUIR_USUARIO') {
       var usersData = sheetUsers.getDataRange().getValues();
       for (var i = 1; i < usersData.length; i++) {
         if (String(usersData[i][0]).toLowerCase() === String(data.usuario).toLowerCase()) {
           // Proteção contra deletar a si proprio no frontend (mas é bom prevenir no backend tb se quisessemos)
           sheetUsers.deleteRow(i + 1);
           return ContentService.createTextOutput(JSON.stringify({status: "SUCCESS", message: "Usuário removido!"})).setMimeType(ContentService.MimeType.JSON);
         }
       }
       return ContentService.createTextOutput(JSON.stringify({status: "ERROR", message: "Usuário não encontrado."})).setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'ALTERAR_SENHA') {
       var usersData = sheetUsers.getDataRange().getValues();
       for (var i = 1; i < usersData.length; i++) {
         if (String(usersData[i][0]).toLowerCase() === String(data.usuario).toLowerCase()) {
           if (String(usersData[i][1]) === String(data.senhaAntiga)) {
             sheetUsers.getRange(i + 1, 2).setValue(data.novaSenha);
             return ContentService.createTextOutput(JSON.stringify({status: "SUCCESS", message: "Senha alterada com sucesso!"})).setMimeType(ContentService.MimeType.JSON);
           } else {
             return ContentService.createTextOutput(JSON.stringify({status: "ERROR", message: "A senha atual informada está incorreta."})).setMimeType(ContentService.MimeType.JSON);
           }
         }
       }
       return ContentService.createTextOutput(JSON.stringify({status: "ERROR", message: "Usuário não encontrado."})).setMimeType(ContentService.MimeType.JSON);
    }

    // ===== GESTÃO DE PA =====

    if (action === 'SAIDA') {
      var numPA = data.numeroPA ? "'" + data.numeroPA : "";
      var linha = [
        timestamp,
        "SAIDA",
        numPA,
        data.dataSolicitacao,
        data.quemSolicitou,
        data.destino,
        "-", // Posição vazia
        data.possuiApenso,
        data.apensos || "-",
        data.observacao || "-"
      ];
      sheet.appendRow(linha);
      return ContentService.createTextOutput(JSON.stringify({status: "SUCCESS", message: "Saída Registrada com sucesso."})).setMimeType(ContentService.MimeType.JSON);
    } 
    
    else if (action === 'ENTRADA') {
      var numPA = data.numeroPA ? "'" + data.numeroPA : "";
      var linha = [
        timestamp,
        "ENTRADA",
        numPA,
        data.dataEntrada,
        data.quemSolicitouArq,
        "-", // Destino vazio
        data.posicaoPA,
        data.possuiApenso,
        data.apensos || "-",
        data.observacao || "-"
      ];
      sheet.appendRow(linha);
      return ContentService.createTextOutput(JSON.stringify({status: "SUCCESS", message: "Entrada Registrada com sucesso."})).setMimeType(ContentService.MimeType.JSON);
    }
    
    else if (action === 'CONSULTA') {
      var numeroPA = payload.numeroPA;
      var acaoFiltro = payload.acaoFiltro || "TODAS";
      var dataInicio = payload.dataInicio;
      var dataFim = payload.dataFim;
      var dadosHistorico = sheet.getDataRange().getValues();
      var historicoPA = [];
      
      var limite = !numeroPA ? 200 : dadosHistorico.length;
      var coletados = 0;
      
      var rawSearch = String(numeroPA || "").trim().toLowerCase();
      if (rawSearch.startsWith("'")) rawSearch = rawSearch.substring(1);
      var cleanSearch = rawSearch.replace(/[^a-zA-Z0-9]/g, '');

      // Itera de trás pra frente (mais recentes primeiro), pulando o cabeçalho
      for (var i = dadosHistorico.length - 1; i >= 1; i--) {
        var row = dadosHistorico[i];
        if (!row[1]) continue;
        
        var rowPA = String(row[2] || "").trim();
        if (rowPA.startsWith("'")) rowPA = rowPA.substring(1);
        var rawRowPA = rowPA.toLowerCase();
        var cleanRowPA = rawRowPA.replace(/[^a-zA-Z0-9]/g, '');

        var rawApensos = String(row[8] || "").trim().toLowerCase();
        var cleanApensos = rawApensos.replace(/[^a-zA-Z0-9]/g, '');

        var matchTipo = 'GERAL';
        var matchPA = false;

        if (!rawSearch) {
          matchPA = true;
          matchTipo = 'GERAL';
        } else {
          // Correspondência no PA Principal (exata, parcial ou normalizada)
          var matchInPA = rawRowPA === rawSearch || 
                          rawRowPA.includes(rawSearch) || 
                          (cleanSearch && cleanRowPA.includes(cleanSearch));
          
          // Correspondência nos Apensos
          var matchInApensos = rawApensos.includes(rawSearch) || 
                               (cleanSearch && cleanApensos.includes(cleanSearch));

          if (matchInPA) {
            matchPA = true;
            matchTipo = 'PA';
          } else if (matchInApensos) {
            matchPA = true;
            matchTipo = 'APENSO';
          }
        }

        var matchAction = (acaoFiltro === "TODAS") || (String(row[1]).toUpperCase() === String(acaoFiltro).toUpperCase());
        var matchData = checkDateInRange(row[3], dataInicio, dataFim);

        if (matchPA && matchAction && matchData) {
          historicoPA.push({
            rowId: i + 1, // Número real da linha na planilha (1-indexed)
            acao: row[1],
            numeroPA: rowPA,
            dataAcao: formatDateIfDateObject(row[3]), // Pega a Data informada no form
            responsavel: row[4],
            localDestino: row[5], // Destino
            posicao: row[6], // Posicao
            possuiApenso: row[7],
            apensos: row[8] || "-",
            observacao: row[9] || "-",
            matchTipo: matchTipo
          });
          
          coletados++;
          if (coletados >= limite) break;
        }
      }
      
      // Reverter para manter a ordem cronológica esperada pelo front-end (do mais antigo pro mais novo)
      historicoPA.reverse();
      
      return ContentService.createTextOutput(JSON.stringify({status: "SUCCESS", dados: { historico: historicoPA }})).setMimeType(ContentService.MimeType.JSON);
    }
    
    else if (action === 'EDITAR_REGISTRO') {
      var rowId = parseInt(data.rowId);
      if (!rowId || isNaN(rowId) || rowId < 2) {
        return ContentService.createTextOutput(JSON.stringify({status: "ERROR", message: "ID da linha inválido para edição."})).setMimeType(ContentService.MimeType.JSON);
      }

      var totalRows = sheet.getLastRow();
      if (rowId > totalRows) {
        return ContentService.createTextOutput(JSON.stringify({status: "ERROR", message: "Linha não encontrada na planilha."})).setMimeType(ContentService.MimeType.JSON);
      }

      // Coluna B (2) = Ação | C (3) = Número PA | D (4) = Data | E (5) = Responsável
      // F (6) = Destino | G (7) = Posição | H (8) = Possui Apenso | I (9) = Apensos | J (10) = Observação
      var numPA = data.numeroPA ? "'" + data.numeroPA : "";
      sheet.getRange(rowId, 2).setValue(data.acao || "");
      sheet.getRange(rowId, 3).setValue(numPA);
      sheet.getRange(rowId, 4).setValue(data.dataAcao || "");
      sheet.getRange(rowId, 5).setValue(data.responsavel || "");
      sheet.getRange(rowId, 6).setValue(data.localDestino || "-");
      sheet.getRange(rowId, 7).setValue(data.posicao || "-");
      sheet.getRange(rowId, 9).setValue(data.apensos || "-");
      sheet.getRange(rowId, 10).setValue(data.observacao || "-");

      return ContentService.createTextOutput(JSON.stringify({status: "SUCCESS", message: "Registro atualizado com sucesso."})).setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({status: "ERROR", message: "Ação não reconhecida."})).setMimeType(ContentService.MimeType.JSON);

  } catch(err) {
    return ContentService.createTextOutput(JSON.stringify({status: "ERROR", message: err.toString()})).setMimeType(ContentService.MimeType.JSON);
  }
}

// Utilitário para formatar a data que vem da planilha caso seja objeto Date.
function formatDateIfDateObject(val) {
  if (val && Object.prototype.toString.call(val) === "[object Date]") {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), "dd/MM/yyyy");
  }
  return val; 
}

function parseDateValue(val) {
  if (!val) return null;
  if (Object.prototype.toString.call(val) === "[object Date]") return val;
  var s = String(val).trim();
  if (s.indexOf('/') > -1) {
    var parts = s.split('/');
    if (parts.length === 3) {
      return new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
    }
  } else if (s.indexOf('-') > -1) {
    var parts = s.split('-');
    if (parts.length === 3) {
      return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    }
  }
  return null;
}

function checkDateInRange(rowVal, dtInicio, dtFim) {
  if (!dtInicio && !dtFim) return true;
  var dRow = parseDateValue(rowVal);
  if (!dRow) return true;
  
  if (dtInicio) {
    var dIni = parseDateValue(dtInicio);
    if (dIni && dRow.getTime() < dIni.setHours(0,0,0,0)) return false;
  }
  if (dtFim) {
    var dEnd = parseDateValue(dtFim);
    if (dEnd && dRow.getTime() > dEnd.setHours(23,59,59,999)) return false;
  }
  return true;
}
