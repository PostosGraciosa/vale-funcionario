// URL base da API intermediária (Starlette)
const API_BASE_URL = "http://localhost:8001";

// Elementos do formulário
const selectEmpresa = document.getElementById("empresa");
const selectFuncionario = document.getElementById("funcionario");
const inputCnpj = document.getElementById("cnpj");

// ------------------------------------------------------------------
// Funções auxiliares
// ------------------------------------------------------------------

// Gera número do vale
function gerarNumeroVale() {
    let data = new Date();
    let ano = data.getFullYear();
    let mes = String(data.getMonth() + 1).padStart(2, "0");
    let dia = String(data.getDate()).padStart(2, "0");

    let codigo = Math.random()
        .toString(36)
        .substring(2, 10)
        .toUpperCase();

    return `VG-${ano}${mes}${dia}-${codigo}`;
}

// Formata data para impressão (dd/mm/aaaa)
function formatarData(data) {
    let partes = data.split("-");
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

// Formata data no formato yyyy-mm-dd usando hora local
function formatarDataISO(data) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
}

// Calcula o ciclo mensal (26 até 25) com base em uma data fornecida
function obterCicloMensal(dataVale) {
    const [ano, mes, dia] = dataVale.split("-").map(Number);

    let startDate, endDate;

    if (dia >= 26) {
        startDate = new Date(ano, mes - 1, 26);
        endDate = new Date(ano, mes, 25);
    } else {
        startDate = new Date(ano, mes - 2, 26);
        endDate = new Date(ano, mes - 1, 25);
    }

    return {
        start_date: formatarDataISO(startDate),
        end_date: formatarDataISO(endDate)
    };
}

// ------------------------------------------------------------------
// Geração dos templates de impressão
// ------------------------------------------------------------------

// Gera o HTML para o vale A4
function gerarHtmlA4(dados) {
    return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <title>Vale Funcionário</title>
        <link rel="stylesheet" href="css/print.css">
    </head>
    <body>
        <div class="folha">
            <div class="cabecalho">
                <img src="img/logo.png" class="logo" alt="Logo">
                <h1>VALE FUNCIONÁRIO</h1>
            </div>
            <div class="dados">
                <p><strong>Empresa:</strong> <span>${dados.empresa}</span></p>
                <p><strong>CNPJ:</strong> <span>${dados.cnpj}</span></p>
                <div class="linha">
                    <p class="numero-vale"><strong>CÓDIGO DE CONTROLE:</strong> <span>${dados.numero}</span></p>
                    <p><strong>Data:</strong> <span>${dados.data}</span></p>
                </div>
            </div>
            <div class="declaracao">
                <h2>DECLARAÇÃO</h2>
                <p>Eu, <strong>${dados.funcionario}</strong>, declaro estar ciente do motivo descrito neste documento e autorizo o desconto do valor de: <strong>R$ ${dados.valor}</strong> em minha folha de pagamento, conforme as normas internas da empresa e a legislação vigente.</p>
                <h3>Motivo do Vale:</h3>
                <div class="motivo">${dados.motivo}</div>
            </div>
            <div class="valor">
                <strong>Valor do Vale:</strong> R$ ${dados.valor}
            </div>
            <div class="assinaturas">
                <div>_________________________________<br>Assinatura do Funcionário</div>
                <div>_________________________________<br>Responsável pela Empresa</div>
            </div>
        </div>
    </body>
    </html>`;
}

// Gera o HTML para o cupom térmico
function gerarHtmlTermico(dados) {
    return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <title>Vale Funcionário - Impressão Térmica</title>
        <link rel="stylesheet" href="css/termica.css">
    </head>
    <body>
        <div class="cupom">
            <div class="cabecalho">
                <img src="img/logo.png" class="logo" alt="Logo">
                <h2>POSTOS GRACIOSA</h2>
                <h3>VALE DE FUNCIONÁRIO</h3>
            </div>
            <hr>
            <p><strong>Posto:</strong><br>${dados.empresa}</p>
            <p><strong>CNPJ:</strong><br>${dados.cnpj}</p>
            <p><strong>Código de Controle:</strong> ${dados.numero}</p>
            <p><strong>Data:</strong> ${dados.data}</p>
            <hr>
            <p><strong>Funcionário</strong></p>
            <p class="destaque">${dados.funcionario}</p>
            <hr>
            <p><strong>Valor</strong></p>
            <p class="valor">R$ ${dados.valor}</p>
            <hr>
            <p><strong>Motivo</strong></p>
            <div class="motivo">${dados.motivo}</div>
            <hr>
            <h4>DECLARAÇÃO</h4>
            <p class="texto">Eu, <strong>${dados.funcionario}</strong>, declaro estar ciente do motivo descrito neste documento e autorizo o desconto do valor de <strong>R$ ${dados.valor}</strong> em minha folha de pagamento, conforme as normas internas da empresa e a legislação vigente.</p>
            <div class="assinatura">______________________________<br>Funcionário</div>
            <div class="assinatura">______________________________<br>Responsável</div>
            <hr>
            <div class="rodape">Documento emitido eletronicamente.<br>Sistema de Emissão de Vales</div>
        </div>
    </body>
    </html>`;
}

// Função genérica para imprimir com PrintJS
function imprimirVale(dados, destino) {
    let html = "";
    if (destino === "a4") {
        html = gerarHtmlA4(dados);
    } else if (destino === "termico") {
        html = gerarHtmlTermico(dados);
    }

    printJS({
        printable: html,
        type: "raw-html",
        css: destino === "a4" ? "css/print.css" : "css/termica.css",
        onPrintDialogClose: () => {
            // Opcional: limpar localStorage
            localStorage.removeItem("valeAtual");
        }
    });
}

// ------------------------------------------------------------------
// Carregamento de subsidiárias e funcionários
// ------------------------------------------------------------------

async function carregarSubsidiarias() {
    try {
        const response = await fetch(`${API_BASE_URL}/subsidiarias`);

        if (!response.ok) {
            throw new Error("Falha ao carregar as subsidiárias");
        }

        const subsidiaries = await response.json();

        // Limpa opções atuais
        selectEmpresa.innerHTML = '<option value="">Selecione o posto</option>';

        subsidiaries.forEach((subsidiary) => {
            let option = document.createElement("option");
            option.value = subsidiary.name;
            option.textContent = subsidiary.name;
            option.dataset.id = subsidiary.id;
            option.dataset.cnpj = subsidiary.cnpj;
            selectEmpresa.appendChild(option);
        });

    } catch (error) {
        alert("Não foi possível carregar as subsidiárias. Verifique sua conexão.");
        console.error(error);
    }
}

async function carregarFuncionarios(subsidiarieId) {
    try {
        const response = await fetch(
            `${API_BASE_URL}/subsidiarias/${subsidiarieId}/funcionarios`
        );

        if (!response.ok) {
            throw new Error("Falha ao carregar os funcionários");
        }

        const employees = await response.json();

        // Limpa opções atuais
        selectFuncionario.innerHTML = '<option value="">Selecione o funcionário</option>';

        employees.forEach((employee) => {
            let option = document.createElement("option");
            option.value = employee.id;
            option.textContent = employee.name;
            selectFuncionario.appendChild(option);
        });

    } catch (error) {
        alert("Não foi possível carregar os funcionários. Verifique sua conexão.");
        console.error(error);
    }
}

// ------------------------------------------------------------------
// Eventos
// ------------------------------------------------------------------

// Quando muda a subsidiária
selectEmpresa.addEventListener("change", function () {
    const opcaoSelecionada = this.options[this.selectedIndex];

    // Preenche CNPJ
    inputCnpj.value = opcaoSelecionada.dataset.cnpj || "";

    // Limpa funcionários
    selectFuncionario.innerHTML = '<option value="">Selecione o funcionário</option>';

    if (opcaoSelecionada.dataset.id) {
        carregarFuncionarios(opcaoSelecionada.dataset.id);
    }
});

// ------------------------------------------------------------------
// Emissão do vale
// ------------------------------------------------------------------

async function emitirVale(destino) {
    // Validação do formulário
    if (!document.getElementById("formVale").checkValidity()) {
        document.getElementById("formVale").reportValidity();
        return;
    }

    // Obtém dados selecionados
    const empresaOption = selectEmpresa.options[selectEmpresa.selectedIndex];
    const funcionarioOption = selectFuncionario.options[selectFuncionario.selectedIndex];

    const subsidiarieId = empresaOption.dataset.id;
    const employeeId = funcionarioOption.value;
    const funcionarioNome = funcionarioOption.textContent;

    const valorVale = document.getElementById("valor").value;
    const numeroGerado = gerarNumeroVale();
    const dataValeISO = document.getElementById("dataVale").value;
    const dataFormatada = formatarData(dataValeISO);

    // Calcula o ciclo mensal baseado na data do vale
    const { start_date, end_date } = obterCicloMensal(dataValeISO);

    // Monta objeto para o backend
    const body = {
        sheets: [
            {
                employee_id: parseInt(employeeId, 10),
                start_date: start_date,
                end_date: end_date,
                subsidiarie_id: parseInt(subsidiarieId, 10),
                operational_error_adjustment: valorVale
            }
        ]
    };

    try {
        // Registra o desconto na planilha mensal via API intermediária
        const response = await fetch(`${API_BASE_URL}/vales`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(body)
        });

        if (!response.ok) {
            let errorDetail = "Erro ao registrar o vale na planilha.";
            try {
                const errorData = await response.json();
                if (errorData.detail) {
                    errorDetail = errorData.detail;
                }
            } catch {
                // mantém mensagem padrão
            }
            throw new Error(errorDetail);
        }

        // Se a requisição for bem-sucedida, monta os dados para impressão
        const dadosVale = {
            empresa: empresaOption.value,
            cnpj: inputCnpj.value,
            funcionario: funcionarioNome,
            valor: valorVale,
            motivo: document.getElementById("motivo").value,
            numero: numeroGerado,
            data: dataFormatada
        };

        // Salva no localStorage (opcional)
        localStorage.setItem("valeAtual", JSON.stringify(dadosVale));

        // Chama a impressão via PrintJS
        imprimirVale(dadosVale, destino);

    } catch (error) {
        alert(error.message || "Não foi possível registrar o vale. Tente novamente.");
        console.error(error);
    }
}

// Botão A4
document.getElementById("btnA4").addEventListener("click", function () {
    emitirVale("a4");
});

// Botão Impressora Térmica
document.getElementById("btnTermica").addEventListener("click", function () {
    emitirVale("termico");
});

// ------------------------------------------------------------------
// Inicialização
// ------------------------------------------------------------------

// Define data atual como padrão
(function definirDataAtual() {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, "0");
    const dia = String(hoje.getDate()).padStart(2, "0");
    document.getElementById("dataVale").value = `${ano}-${mes}-${dia}`;
})();

// Carrega as subsidiárias ao iniciar
carregarSubsidiarias();