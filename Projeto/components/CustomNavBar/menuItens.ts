export type MenuSubItem = {
    rotulo: string
    href: string
}

export type MenuCategoria = {
    rotulo: string
    href?: string
    itens?: MenuSubItem[]
}

export const categoriasMenu: MenuCategoria[] = [
    {
        rotulo: 'Quem Somos',
        href: '#',
        itens: [
            { rotulo: 'Sobre o Projeto', href: '#' },
            { rotulo: 'Sobre o DPBEA', href: '#' },
            { rotulo: 'Estrutura e Equipe', href: '#' },
            { rotulo: 'Nossos Mascotes Sol e Lua', href: '#' },
            { rotulo: 'Notícias e Eventos', href: '#' },
            { rotulo: 'Seja Voluntário', href: '#' },
            { rotulo: 'Perguntas Frequentes', href: '#' },
        ],
    },
    {
        rotulo: 'Adoção Responsável',
        href: '#',
        itens: [
            { rotulo: 'Como Adotar', href: '#' },
            { rotulo: 'Quiz: encontre seu pet ideal', href: '#' },
            { rotulo: 'Animais para Adoção', href: '#' },
            { rotulo: 'Lar Temporário', href: '#' },
            { rotulo: 'Festa do Pijama', href: '#' },
            { rotulo: 'Passeio Divertido', href: '#' },
        ],
    },
    {
        rotulo: 'Pets Perdidos e Encontrados',
        href: '#',
        itens: [
            { rotulo: 'Perdi Meu Pet', href: '#' },
            { rotulo: 'Encontrei um Pet', href: '#' },
            { rotulo: 'Mapa Interativo da Região', href: '#' },
            { rotulo: 'Gerenciamento de Pets', href: '#' },
        ],
    },
    {
        rotulo: 'Banco de Ração',
        href: '/',
        itens: [
            { rotulo: 'Sou Doador', href: '/PerfilDoador' },
            { rotulo: 'Solicitar Doação', href: '/PerfilDonatario' },
            { rotulo: 'Transparência das Doações', href: '#' },
        ],
    },
    {
        rotulo: 'Assistência Veterinária',
        itens: [
            { rotulo: 'Atendimento Clínico', href: '#' },
            { rotulo: 'Castração Gratuita', href: '#' },
            { rotulo: 'Mutirões de Castração', href: '#' },
            { rotulo: 'Vacinação Antirrábica', href: '#' },
            { rotulo: 'Microchip e Registro do Pet', href: '#' },
            { rotulo: 'Clínicas Credenciadas', href: '#' },
        ],
    },
]

export const itemEntrar = {
    rotulo: 'Login / Cadastro',
    href: '/login',
}
