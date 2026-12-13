import Family from "../Family";
export default function Page() {
  return <Family wa={process.env.WA_NUMBER || ""} />;
}
