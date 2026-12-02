// Copiado do módulo da Home (bem-estar-animal-vercel-main/componentes/CustomNavBar/menuItens.ts)
//
// Fonte única do menu horizontal. Para incluir/alterar uma opção, edite aqui.
// - "href" na categoria: o título é um link; sem "href" o título só abre o dropdown.
// - Itens com href "#" ainda não têm página.
//
// Neste projeto (módulo Banco de Ração):
// - As páginas dos outros módulos ainda não existem aqui, então estão com "#".
//   O caminho original de cada uma está no comentário ao lado, para quando os módulos forem juntados.
// - A categoria "Banco de Ração" aponta para as páginas deste módulo.

export type MenuSubItem = {
    rotulo: string
    href: string
}

export type MenuCategoria = {
    rotulo: string
    href?: string
    itens?: MenuSubItem[] // sem itens = link simples, sem dropdown
}

export const categoriasMenu: MenuCategoria[] = [
    {
        rotulo: 'Quem Somos',
        href: '#', // original: /sobrenos
        itens: [
            { rotulo: 'Sobre o Projeto', href: '#' },              // original: /projeto
            { rotulo: 'Sobre o DPBEA', href: '#' },                // original: /sobrenos
            { rotulo: 'Estrutura e Equipe', href: '#' },           // original: /quem-somos/estrutura-e-equipe
            { rotulo: 'Nossos Mascotes Sol e Lua', href: '#' },    // original: /quem-somos/mascotes-sol-e-lua
            { rotulo: 'Notícias e Eventos', href: '#' },           // original: /quem-somos/noticias-e-eventos
            { rotulo: 'Seja Voluntário', href: '#' },              // original: /quem-somos/seja-voluntario
            { rotulo: 'Perguntas Frequentes', href: '#' },         // original: /quem-somos/perguntas-frequentes
        ],
    },
    {
        rotulo: 'Adoção Responsável',
        href: '#', // original: /adocao-responsavel
        itens: [
            { rotulo: 'Como Adotar', href: '#' },                  // original: /adocao-responsavel#adocao
            { rotulo: 'Quiz: encontre seu pet ideal', href: '#' }, // original: /filtro
            { rotulo: 'Animais para Adoção', href: '#' },          // original: /meetinpet
            { rotulo: 'Lar Temporário', href: '#' },               // original: /adocao-responsavel#lar-temporario
            { rotulo: 'Festa do Pijama', href: '#' },              // original: /adocao-responsavel#festa-do-pijama
            { rotulo: 'Passeio Divertido', href: '#' },            // original: /adocao-responsavel#passeio
        ],
    },
    {
        rotulo: 'Pets Perdidos e Encontrados',
        href: '#', // original: /adote
        itens: [
            { rotulo: 'Perdi Meu Pet', href: '#' },                // original: /adote
            { rotulo: 'Encontrei um Pet', href: '#' },             // original: /registro-pet-encontrado
            { rotulo: 'Mapa Interativo da Região', href: '#' },    // original: /mapa
            { rotulo: 'Gerenciamento de Pets', href: '#' },
        ],
    },
    {
        rotulo: 'Banco de Ração',
        href: '/', // original: /racao (no projeto deles, a página que representa este módulo)
        itens: [
            { rotulo: 'Sou Doador', href: '/PerfilDoador' },
            { rotulo: 'Solicitar Doação', href: '/PerfilDonatario' },
            { rotulo: 'Transparência das Doações', href: '#' },
        ],
    },
    {
        rotulo: 'Assistência Veterinária',
        itens: [
            { rotulo: 'Atendimento Clínico', href: '#' },          // original: /assistencia-veterinaria/atendimento-clinico
            { rotulo: 'Castração Gratuita', href: '#' },           // original: /assistencia-veterinaria/castracao-gratuita
            { rotulo: 'Mutirões de Castração', href: '#' },        // original: /assistencia-veterinaria/mutiroes-de-castracao
            { rotulo: 'Vacinação Antirrábica', href: '#' },        // original: /assistencia-veterinaria/vacinacao-antirrabica
            { rotulo: 'Microchip e Registro do Pet', href: '#' },  // original: /assistencia-veterinaria/microchip-e-registro
            { rotulo: 'Clínicas Credenciadas', href: '#' },        // original: /assistencia-veterinaria/clinicas-credenciadas
        ],
    },
]

// Acesso para qualquer pessoa (ex.: solicitar adoção). O painel administrativo
// (/menuAdm) é só para quem tem perfil de administrador, depois do login.
export const itemEntrar = {
    rotulo: 'Login / Cadastro',
    href: '/login',
}
