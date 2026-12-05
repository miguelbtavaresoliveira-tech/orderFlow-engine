

interface Pedido {
    id: string;
    product: string;
    quantity: number;
    createAt: Date;
}

type heardEvent<T> = (payload: T) => void;


class BarramentoEventos {
    private ouvintes: Record<string, heardEvent<any>[]> = {}

    private atrasoRedeMs: number

    constructor(atrasoRedesMs: number = 2000) {
        this.atrasoRedeMs = atrasoRedesMs
    }

    public assinar<T>(nomeEvento: string, callback: heardEvent<T>): void {
        if (!this.ouvintes[nomeEvento]){
            this.ouvintes[nomeEvento] = []
        }

        this.ouvintes[nomeEvento].push(callback)
    }

    public publicar<T>(nomeEvento: string, payload: T): void {
        const inscritos = this.ouvintes[nomeEvento] || [];

        for (const callback of inscritos) {
            setTimeout(() => {
                callback(payload);
            }, this.atrasoRedeMs)
        }
    }
}


class ServicoPedidos {
    private pedidos: Pedido[] = [];
    private barramento: BarramentoEventos;

    constructor(barramento: BarramentoEventos) {
        this.barramento = barramento
    }

    public criarPedido(id: string, product: string, quantity: number): Pedido {
        const novoPedido ={
            id,
            product,
            quantity,
            createAt: new Date(),
        }

        this.pedidos.push(novoPedido)
        console.log(`[PEDIDOS - ESCRITA] Pedido ${id} (${quantity} x ${product}) salvo com sucesso!`)

        this.barramento.publicar<Pedido>("PEDIDO_CRIADO", novoPedido)

        return novoPedido
    }
}

class ServicoEstoque {
    private inventario: Record<string, number> = {}

    constructor(barramento: BarramentoEventos, estoqueInicial: Record<string, number>) {
        this.inventario = {...estoqueInicial};

        barramento.assinar<Pedido>("PEDIDO_CRIADO", (pedido) => {
            this.baixarEstoque(pedido)
        })
    }

    private baixarEstoque(pedido: Pedido): void {
        const saldoAtual = this.inventario[pedido.product] ?? 0;
        this.inventario[pedido.product] = Math.max(0, saldoAtual - pedido.quantity);

        console.log(`\n[ESTOQUE - LEITURA] Evento recebido! Baixa de ${pedido.quantity} X ${pedido.product}. Novo saldo: ${this.inventario[pedido.product]}`)
    }

    public consultarSaldo(produto: string): number {
        const saldo = this.inventario[produto] ?? 0
        console.log(`[ESTOQUE - LEITURA] Saldo atual de "${produto}": ${saldo} unidades`)
        return saldo
    }
}

function aguardar(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
}

async function executarSimulacao() {
    const barramento = new BarramentoEventos(2000)

    const servicosPedidos = new ServicoPedidos(barramento)
    const servicoEstoque = new ServicoEstoque(barramento, {'Teclado Mecânico': 10})

    console.log("--- INICIO DA SIMULAÇÂO ---")
    servicoEstoque.consultarSaldo("Teclado Mecânico")

    servicosPedidos.criarPedido("PED-001", "Teclado Mecânico", 3)

    await aguardar(1000)
    servicoEstoque.consultarSaldo("Teclado Mecânico")

    await aguardar(1500);
    servicoEstoque.consultarSaldo("Teclado Mecânico");
    console.log("--- FIM DA SIMULAÇÃO ---");
}

executarSimulacao()