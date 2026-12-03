import { redirect } from "next/navigation";

export default function RetiradaDoacao() {
    redirect("/Admin/Atendimento?aba=retirada");
}
