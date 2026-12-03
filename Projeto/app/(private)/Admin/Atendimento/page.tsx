import { Suspense } from "react";
import { AdminAtendimento } from "@/components/AdminAtendimento/AdminAtendimento";

export default function Atendimento() {
    return (
        <Suspense>
            <AdminAtendimento />
        </Suspense>
    );
}
