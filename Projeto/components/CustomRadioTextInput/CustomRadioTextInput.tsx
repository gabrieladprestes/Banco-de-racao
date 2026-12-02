import styles from "./CustomRadioTextInput.module.css";
import { Field, useFormikContext } from "formik"

interface CustomRadioTextInputProps {
    title: string;
    name: string;
    firstValue: string;
    firstLabel: string;
    secondValue: string;
    secondLabel: string;
    placeholder: string;
    maxLength?: number;
}

// Radio com um campo de texto que só fica habilitado quando a primeira opção está marcada.
// O texto fica no campo "<name>_texto" do Formik (ex.: microchipado -> microchipado_texto).
export const CustomRadioTextInput = (props: CustomRadioTextInputProps) => {
    const { values, setFieldValue } = useFormikContext<Record<string, string>>();
    const isFirstSelected = values[props.name] === props.firstValue;
    const campoTexto = `${props.name}_texto`;

    return(
        <div>
            <span className={styles.radio_title} >{props.title}</span>
            <label className={styles.radio_label} >
                <Field type="radio" name={props.name} value={props.firstValue} />
                <span className={styles.styled_radio} ></span>
                {props.firstLabel}
            </label>

            <label className={styles.radio_label} >
                <Field type="radio" name={props.name} value={props.secondValue} onChange={() => {setFieldValue(props.name, props.secondValue); setFieldValue(campoTexto, "");}} />
                <span className={styles.styled_radio} ></span>
                {props.secondLabel}
            </label>

            <Field
                type="text"
                name={campoTexto}
                className={isFirstSelected ? styles.text_input : styles.disabled_text_input}
                placeholder={isFirstSelected ? props.placeholder : ""}
                disabled={!isFirstSelected}
                maxLength={props.maxLength}
            />
        </div>
    )
}
