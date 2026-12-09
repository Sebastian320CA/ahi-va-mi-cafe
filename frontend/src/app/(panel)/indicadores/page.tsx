import { redirect } from "next/navigation";

// Indicators now live on the Resumen page. Kept so old links keep working.
export default function IndicatorsRedirect() {
  redirect("/resumen");
}
