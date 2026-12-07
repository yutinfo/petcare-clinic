import en from "@/lib/i18n/messages/en.json";
import th from "@/lib/i18n/messages/th.json";

type DocLabelProps =
  | { document?: "invoice"; name: keyof typeof th.invoice }
  | { document: "vaccinationCertificate"; name: keyof typeof th.vaccinationCertificate };

/** ป้ายบนเอกสารใช้ไทยบรรทัดบนและอังกฤษบรรทัดล่างทุกภาษาหน้าจอ */
export function DocLabel(props: DocLabelProps) {
  const [primary, secondary] = props.document === "vaccinationCertificate"
    ? [th.vaccinationCertificate[props.name], en.vaccinationCertificate[props.name]]
    : [th.invoice[props.name], en.invoice[props.name]];
  return (
    <span className="inline-block align-top leading-tight">
      <span className="block" lang="th">{primary}</span>
      <span className="block text-xs font-normal text-stone-500" lang="en">{secondary}</span>
    </span>
  );
}
