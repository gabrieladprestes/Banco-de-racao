"use client";
import React, { useEffect, useState } from "react";
import { EVENTO_ERRO_LEITURA } from "../../../services/api";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import 'bootstrap/dist/css/bootstrap.min.css';
import {
    LayoutDashboard,
    Headset,
    Package,
    BarChart2,
    FileText,
    FolderOpen,
    Users,
    ClipboardList,
    UserPlus,
    Heart,
    FileSearch,
    Calendar,
    CalendarDays,
    CalendarCheck,
    ScrollText,
    LogOut,
    Menu,
    type LucideIcon,
} from "lucide-react";
import styles from "./layoutSidebar.module.css";
import logoDepartamento from "./img/logo_Bem-EstarAnimal.png";
import logoPrefeitura from "./img/logo_prefeituraVotorantim.png";

// Título mostrado no topo de cada página do admin (mesmo ícone do menu lateral)
const tituloPadrao = { texto: "Painel Administrativo", Icone: LayoutDashboard };
const titulos: Record<string, { texto: string; Icone: LucideIcon }> = {
    "/Admin/DashboardAdmin": tituloPadrao,
    "/Admin/Atendimento": { texto: "Atendimento", Icone: Headset },
    "/Admin/ConsultaEstoque": { texto: "Consulta de Estoque", Icone: BarChart2 },
    "/Admin/CadastroProdutos": { texto: "Cadastro de Produtos", Icone: FolderOpen },
    "/Admin/ConsultaDonatario": { texto: "Consulta de Donatários", Icone: ClipboardList },
    "/Admin/ConsultaDoador": { texto: "Consulta de Doadores", Icone: FileSearch },
    "/Admin/AgendamentosRetirada": { texto: "Calendário de Retiradas", Icone: CalendarDays },
    "/Admin/GerenciarAgendas": { texto: "Gerenciar Agendas", Icone: CalendarCheck },
    "/Admin/HistoricoRetiradas": { texto: "Histórico", Icone: ScrollText },
};

// Grupo do menu de cada página: o grupo da página atual abre sozinho
const grupoDaPagina: Record<string, string> = {
    "/Admin/ConsultaEstoque": "estoque",
    "/Admin/CadastroProdutos": "estoque",
    "/Admin/ConsultaDonatario": "donatarios",
    "/Admin/ConsultaDoador": "doadores",
    "/Admin/AgendamentosRetirada": "agendamentos",
    "/Admin/GerenciarAgendas": "agendamentos",
    "/Admin/HistoricoRetiradas": "agendamentos",
};

export default function PrivateLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const { texto: tituloTexto, Icone: TituloIcone } = titulos[pathname] ?? tituloPadrao;
    const [openMenu, setOpenMenu] = useState<string | null>(grupoDaPagina[pathname] ?? null);
    const [sidebarOpen, setSidebarOpen] = useState(false);

    // Ao mudar de página (pelo menu, pelo Dashboard ou pelo navegador), abre o grupo dela.
    // Ajuste de estado durante a renderização: padrão recomendado pelo React no lugar de useEffect.
    const [paginaAnterior, setPaginaAnterior] = useState(pathname);
    if (pathname !== paginaAnterior) {
        setPaginaAnterior(pathname);
        if (grupoDaPagina[pathname]) setOpenMenu(grupoDaPagina[pathname]);
    }

    const toggle = (key: string) => setOpenMenu(openMenu === key ? null : key);
    // No celular, fecha a sidebar ao clicar em um link
    const fechar = () => setSidebarOpen(false);

    // Destaque da página atual
    const ativo = (href: string) => (pathname === href ? styles.linkAtivo : "");
    const grupoAtivo = (grupo: string) => (grupoDaPagina[pathname] === grupo ? styles.menuBtnAtivo : "");

    return (
        <>
            {sidebarOpen && <div className={styles.overlay} onClick={fechar} />}

            <aside className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarMobileOpen : ''}`} id="sidebar">
                <div className={styles.sidebarHeader}>
                    <div className={styles.logos}>
                        <Image src={logoDepartamento} alt="Departamento de Proteção e Bem-Estar Animal" className={styles.logo} />
                        <Image src={logoPrefeitura} alt="Prefeitura Municipal de Votorantim" className={styles.logo} />
                    </div>
                    <h2>Banco de Ração</h2>
                </div>

                <nav className={styles.sidebarNav}>
                    <Link href="/Admin/DashboardAdmin" className={`${styles.submenuLink} ${ativo("/Admin/DashboardAdmin")}`} onClick={fechar}>
                        <LayoutDashboard size={16} /> Dashboard
                    </Link>

                    <Link href="/Admin/Atendimento" className={`${styles.submenuLink} ${ativo("/Admin/Atendimento")}`} onClick={fechar}>
                        <Headset size={16} /> Atendimento
                    </Link>

                    <div>
                        <button type="button" className={`${styles.menuBtn} ${grupoAtivo('estoque')}`} onClick={() => toggle('estoque')}>
                            <Package size={16} /> Controle de Estoque
                        </button>
                        <div className={openMenu === 'estoque' ? styles.submenuOpen : styles.submenu}>
                            <Link href="/Admin/ConsultaEstoque" className={ativo("/Admin/ConsultaEstoque")} onClick={fechar}><BarChart2 size={14} /> Consulta de Estoque</Link>
                            <span className={styles.submenuLinkDisabled}><FileText size={14} /> Relatórios de Estoque</span>
                            <Link href="/Admin/CadastroProdutos" className={ativo("/Admin/CadastroProdutos")} onClick={fechar}><FolderOpen size={14} /> Cadastro de Produtos</Link>
                        </div>
                    </div>

                    <div>
                        <button type="button" className={`${styles.menuBtn} ${grupoAtivo('donatarios')}`} onClick={() => toggle('donatarios')}>
                            <Users size={16} /> Donatários
                        </button>
                        <div className={openMenu === 'donatarios' ? styles.submenuOpen : styles.submenu}>
                            <Link href="/Admin/ConsultaDonatario" className={ativo("/Admin/ConsultaDonatario")} onClick={fechar}><ClipboardList size={14} /> Consulta de Donatários</Link>
                            <span className={styles.submenuLinkDisabled}><UserPlus size={14} /> Cadastro de Donatário</span>
                        </div>
                    </div>

                    <div>
                        <button type="button" className={`${styles.menuBtn} ${grupoAtivo('doadores')}`} onClick={() => toggle('doadores')}>
                            <Heart size={16} /> Doadores
                        </button>
                        <div className={openMenu === 'doadores' ? styles.submenuOpen : styles.submenu}>
                            <Link href="/Admin/ConsultaDoador" className={ativo("/Admin/ConsultaDoador")} onClick={fechar}><FileSearch size={14} /> Consulta de Doadores</Link>
                            <span className={styles.submenuLinkDisabled}><UserPlus size={14} /> Cadastro de Doador</span>
                        </div>
                    </div>

                    <div>
                        <button type="button" className={`${styles.menuBtn} ${grupoAtivo('agendamentos')}`} onClick={() => toggle('agendamentos')}>
                            <Calendar size={16} /> Agendamentos
                        </button>
                        <div className={openMenu === 'agendamentos' ? styles.submenuOpen : styles.submenu}>
                            <Link href="/Admin/AgendamentosRetirada" className={ativo("/Admin/AgendamentosRetirada")} onClick={fechar}><CalendarDays size={14} /> Calendário de Retiradas</Link>
                            <Link href="/Admin/GerenciarAgendas" className={ativo("/Admin/GerenciarAgendas")} onClick={fechar}><CalendarCheck size={14} /> Gerenciar Agendas</Link>
                            <Link href="/Admin/HistoricoRetiradas" className={ativo("/Admin/HistoricoRetiradas")} onClick={fechar}><ScrollText size={14} /> Histórico de Retiradas</Link>
                        </div>
                    </div>
                </nav>

                <div className={styles.sidebarFooter}>
                    {/* Ainda não existe página de login: por enquanto volta para a Home */}
                    <Link href="/" className={styles.btnSair}>
                        <LogOut size={15} /> Sair
                    </Link>
                </div>
            </aside>

            <div className={styles.base}>
                <header className={styles.topbar}>
                    <div className="d-flex align-items-center gap-3">
                        <button type="button" className={styles.hamburger} onClick={() => setSidebarOpen(true)} aria-label="Abrir menu"><Menu size={20} /></button>
                        <h1><TituloIcone size={22} className={styles.tituloIcone} aria-hidden /> {tituloTexto}</h1>
                    </div>
                    <span className="text-muted small">Olá, Administrador</span>
                </header>

                <main className={styles.content}>
                    <AvisoErroLeitura />
                    {children}
                </main>

                <footer className={styles.footer}>
                    Banco de Ração — Prefeitura de Votorantim
                </footer>
            </div>
        </>
    );
}

// Faixa no topo quando não dá para ler os dados do servidor (servidor desligado, banco fora do ar...)
function AvisoErroLeitura() {
    const [mensagem, setMensagem] = useState("");
    useEffect(() => {
        const ouvir = (e: Event) => setMensagem((e as CustomEvent<string>).detail);
        window.addEventListener(EVENTO_ERRO_LEITURA, ouvir);
        return () => window.removeEventListener(EVENTO_ERRO_LEITURA, ouvir);
    }, []);
    if (!mensagem) return null;
    return (
        <div className={styles.avisoErro} role="alert">
            <span>Não foi possível carregar os dados: {mensagem}</span>
            <button type="button" onClick={() => window.location.reload()}>Tentar de novo</button>
            <button type="button" onClick={() => setMensagem("")} aria-label="Fechar aviso">×</button>
        </div>
    );
}
