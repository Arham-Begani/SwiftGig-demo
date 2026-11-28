import { t } from "../../i18n";
import { Choice } from "../../components/ui";

const roleOptions = () => [
  { value: "customer", label: t("I want to hire someone"), hint: t("Post jobs and get help from local workers") },
  { value: "worker", label: t("I'm looking for work"), hint: t("Get paid for jobs that match your skills") },
];

export default function RolePicker({ value, onChange }) {
  return <Choice value={value} onChange={onChange} options={roleOptions()} columns={1} />;
}
