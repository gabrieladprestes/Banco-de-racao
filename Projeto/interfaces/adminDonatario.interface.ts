export type EspeciePet = "Cachorro" | "Gato";
export type PortePet = "Pequeno" | "Médio" | "Grande";
export type IdadePet = "Filhote" | "Adulto" | "Sênior";
export type SexoPet = "M" | "F";

export interface IAdminPet {
    id: number;
    nome: string;
    especie: EspeciePet;
    porte: PortePet;
    porteInformado?: boolean;
    idade?: IdadePet | null;
    sexo?: SexoPet | null;
    castrado?: boolean | null;
    vacinado?: boolean | null;
    microchip?: string | null;
    sinPatinhas?: string | null;
}

export interface IAdminDonatario {
    id: number;
    nome: string;
    cpf: string;
    telefone: string;
    endereco: string;
    email?: string;
    cep?: string;
    cadUnico?: string;
    dataNascimento?: string;
    foto?: string;
    pets: IAdminPet[];
}


export interface IAdminDonatarioForm {
    nome: string;
    cpf: string;
    cadUnico: string;
    dataNascimento: string;
    telefone: string;
    email: string;
    cep: string;
}

export interface IAdminPetForm {
    nome: string;
    especie: EspeciePet | "";
    porte: PortePet | "";
    idade: IdadePet | "";
    sexo: SexoPet | "";
    castrado: "sim" | "nao" | "";
    vacinado: "sim" | "nao" | "";
    microchip: string;
    sinPatinhas: string;
}
