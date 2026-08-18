// URL base da API
const API_BASE_URL = "http://localhost:8000";

// Chave da API (substitua pela chave real)
const API_KEY = "Od9%l7-4>:#Z";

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
    // Converte a string yyyy-mm-dd para partes numéricas para evitar problema de fuso
    const [ano, mes, dia] = dataVale.split("-").map(Number);

    let startDate, endDate;

    if (dia >= 26) {
        // Se o dia é >= 26, o ciclo começa no dia 26 do mês atual e termina no dia 25 do mês seguinte
        startDate = new Date(ano, mes - 1, 26);
        endDate = new Date(ano, mes, 25); // mês seguinte, dia 25
    } else {
        // Se o dia é < 26, o ciclo começou no dia 26 do mês anterior e termina no dia 25 do mês atual
        startDate = new Date(ano, mes - 2, 26);
        endDate = new Date(ano, mes - 1, 25);
    }

    return {
        start_date: formatarDataISO(startDate),
        end_date: formatarDataISO(endDate)
    };
}

// ------------------------------------------------------------------
// Carregamento de subsidiárias e funcionários
// ------------------------------------------------------------------

async function carregarSubsidiarias() {
    try {
        const response = await fetch(`${API_BASE_URL}/api-key/subsidiaries`, {
            method: "GET",
            headers: {
                "x-api-key": API_KEY
            }
        });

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
            `${API_BASE_URL}/api-key/subsidiaries/${subsidiarieId}/employees/status/1`,
            {
                method: "GET",
                headers: {
                    "x-api-key": API_KEY
                }
            }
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
        // Registra o desconto na planilha mensal
        const response = await fetch(`${API_BASE_URL}/api-key/monthly_sheets/bulk`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                "x-api-key": API_KEY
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

        localStorage.setItem("valeAtual", JSON.stringify(dadosVale));

        // Abre a aba de impressão
        window.open(destino, "_blank");

    } catch (error) {
        alert(error.message || "Não foi possível registrar o vale. Tente novamente.");
        console.error(error);
    }
}

// Botão A4
document.getElementById("btnA4").addEventListener("click", function () {
    emitirVale("imprimir.html");
});

// Botão Impressora Térmica
document.getElementById("btnTermica").addEventListener("click", function () {
    emitirVale("termica.html");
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