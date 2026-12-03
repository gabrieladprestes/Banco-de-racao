import { redirect } from "next/navigation";

export default function ReceberDoacao() {
    redirect("/Admin/Atendimento?aba=doacao");
}
