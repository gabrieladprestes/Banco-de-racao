export const paraISO = (data: Date) => {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
};

export const parseDataLocal = (data: string) => {
    const [ano, mes, dia] = data.split("-").map(Number);
    return new Date(ano, mes - 1, dia);
};

export const getTodayDate = () => paraISO(new Date());

export const formatarData = (data: string) => data.split("-").reverse().join("/");

export const ehMesAtual = (data: string) => data.slice(0, 7) === getTodayDate().slice(0, 7);

export const diasAte = (data: string) => {
    const hoje = parseDataLocal(getTodayDate());
    return Math.round((parseDataLocal(data).getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
};


export const dataRelativa = (dias: number) => {
    const data = new Date();
    data.setDate(data.getDate() + dias);
    return paraISO(data);
};

export const diaDoMesAtual = (dia: number) => {
    const hoje = new Date();
    const ultimoDia = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate();
    return paraISO(new Date(hoje.getFullYear(), hoje.getMonth(), Math.min(dia, ultimoDia)));
};

export const dataNoMesAtual = (dia: number) => {
    const hoje = getTodayDate();
    const diaValido = Math.min(dia, Number(hoje.slice(8)));
    return `${hoje.slice(0, 8)}${String(diaValido).padStart(2, '0')}`;
};
