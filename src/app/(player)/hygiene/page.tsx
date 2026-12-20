import { redirect } from "next/navigation";

/** L'hygiène de vie vit dans « Ma carte » ; les anciens liens y mènent. */
export default function HygienePage() {
  redirect("/carte#ma-journee");
}
